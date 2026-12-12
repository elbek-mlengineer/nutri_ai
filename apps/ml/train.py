"""Train and evaluate the LightGBM Recipe Ranker model.

Reads datasets/recipes_dataset.json, generates realistic synthetic user pantry
scenarios (full match, missing staples, category substitutions, partial matches,
hard negatives), trains a LightGBM regressor, evaluates RMSE / NDCG@5 / Top-1
on held-out unseen recipes, and saves the artifact bundle to:
  apps/ml/artifacts/recipe_ranker.joblib
"""

from __future__ import annotations

import json
import random
from pathlib import Path
from typing import Dict, List, Sequence, Set, Tuple

import joblib
import lightgbm as lgb
import numpy as np
from sklearn.metrics import mean_absolute_error, mean_squared_error

from features import (
    FEATURE_NAMES,
    RecipeIngredientInfo,
    RecipeRecord,
    build_ingredient_category_map,
    build_tfidf_vectorizer,
    extract_pair_features,
    find_category_substitutions,
)


ROOT_DIR = Path(__file__).resolve().parents[2]
DATASET_PATH = ROOT_DIR / "datasets" / "recipes_dataset.json"
ARTIFACT_DIR = Path(__file__).resolve().parent / "artifacts"
ARTIFACT_PATH = ARTIFACT_DIR / "recipe_ranker.joblib"


def load_recipes(path: Path) -> List[RecipeRecord]:
    raw = json.loads(path.read_text(encoding="utf-8"))
    recipes: List[RecipeRecord] = []
    for idx, item in enumerate(raw):
        ings = tuple(
            RecipeIngredientInfo(
                slug=str(i["slug"]).strip().lower(),
                category=str(i.get("category", "other")).strip().lower(),
                is_primary=bool(i.get("isPrimary", False)),
                is_required=bool(i.get("isRequired", True)),
                is_staple=bool(i.get("isStaple", False)),
            )
            for i in item.get("ingredients", [])
        )
        recipes.append(
            RecipeRecord(
                recipe_id=f"dataset-{idx}",
                title_uz=item.get("titleUz", ""),
                title_en=item.get("titleEn", ""),
                cuisine=item.get("cuisine", "UZBEK"),
                difficulty=item.get("difficulty", "MEDIUM"),
                total_time_minutes=int(item.get("prepTimeMinutes", 0))
                + int(item.get("cookTimeMinutes", 0)),
                ingredients=ings,
            )
        )
    return recipes


def compute_ground_truth_relevance(
    user_set: Set[str],
    recipe: RecipeRecord,
    ingredient_categories: Dict[str, str],
) -> float:
    """Smooth ground-truth culinary feasibility score in [0.0, 1.0].

    Used to label synthetic pantry scenarios consistently so LightGBM learns
    the nonlinear interaction between primary/required/staple coverage,
    category substitutions, and TF-IDF distinctiveness.
    """
    required = [ing for ing in recipe.ingredients if ing.is_required]
    primary = [ing for ing in recipe.ingredients if ing.is_primary]
    non_staple_req = [ing for ing in required if not ing.is_staple]
    optional = [ing for ing in recipe.ingredients if not ing.is_required]

    if not required:
        return 0.0

    matched_req = [ing for ing in required if ing.slug in user_set]
    matched_prim = [ing for ing in primary if ing.slug in user_set]
    matched_non_staple = [ing for ing in non_staple_req if ing.slug in user_set]
    matched_opt = [ing for ing in optional if ing.slug in user_set]

    req_cov = len(matched_req) / len(required)
    prim_cov = len(matched_prim) / len(primary) if primary else req_cov
    non_staple_cov = (
        len(matched_non_staple) / len(non_staple_req) if non_staple_req else req_cov
    )
    opt_cov = len(matched_opt) / len(optional) if optional else 1.0

    subs = find_category_substitutions(user_set, recipe.ingredients, ingredient_categories)
    sub_bonus = 0.0
    if subs:
        # Category substitution recovers ~65% of a missing required non-staple ingredient
        sub_bonus = min(0.22, (0.65 * len(subs)) / max(len(non_staple_req), 1) * 0.45)

    missing_non_staple = len(non_staple_req) - len(matched_non_staple)
    missing_primary = len(primary) - len(matched_prim)

    # Core weighted score
    score = (
        0.38 * prim_cov
        + 0.32 * non_staple_cov
        + 0.22 * req_cov
        + 0.08 * opt_cov
        + sub_bonus
    )

    # Sharp penalty if too many non-staple or primary ingredients are missing (unsubstituted)
    effective_missing_ns = max(0, missing_non_staple - len(subs))
    if effective_missing_ns >= 3:
        score *= 0.45
    elif effective_missing_ns == 2:
        score *= 0.78
    elif effective_missing_ns == 1:
        score *= 0.90

    if missing_primary >= 2 and len(subs) == 0:
        score *= 0.55

    # If user has none of the non-staple ingredients, dish cannot be made
    if len(matched_non_staple) == 0 and len(subs) == 0:
        score = min(score, 0.08)

    return float(np.clip(score, 0.0, 1.0))


def generate_training_pairs(
    recipes: Sequence[RecipeRecord],
    all_slugs: Sequence[str],
    cat_to_slugs: Dict[str, List[str]],
    ingredient_categories: Dict[str, str],
    rng: random.Random,
    samples_per_recipe: int = 120,
) -> Tuple[List[Set[str]], List[RecipeRecord], List[float]]:
    """Generate diverse, realistic (user_pantry, recipe, target_score) triplets."""
    user_sets: List[Set[str]] = []
    target_recipes: List[RecipeRecord] = []
    labels: List[float] = []

    for recipe in recipes:
        req = [i for i in recipe.ingredients if i.is_required]
        non_staple_req = [i for i in req if not i.is_staple]
        staple_req = [i for i in req if i.is_staple]
        prim = [i for i in recipe.ingredients if i.is_primary]
        opt = [i for i in recipe.ingredients if not i.is_required]
        recipe_slugs = {i.slug for i in recipe.ingredients}

        for _ in range(samples_per_recipe):
            scenario = rng.choices(
                [
                    "full_match",
                    "missing_staples",
                    "missing_1_req",
                    "category_sub",
                    "missing_2_req",
                    "partial_low",
                    "hard_negative",
                    "random_negative",
                ],
                weights=[16, 12, 16, 14, 12, 10, 12, 8],
                k=1,
            )[0]

            pantry: Set[str] = set()

            if scenario == "full_match":
                pantry.update(i.slug for i in req)
                for o in opt:
                    if rng.random() < 0.5:
                        pantry.add(o.slug)
                # Add 0-5 random extra fridge items
                extras = rng.sample(all_slugs, k=rng.randint(0, 5))
                pantry.update(extras)

            elif scenario == "missing_staples":
                pantry.update(i.slug for i in non_staple_req)
                if staple_req:
                    keep = rng.sample(staple_req, k=rng.randint(0, max(0, len(staple_req) - 1)))
                    pantry.update(i.slug for i in keep)
                pantry.update(rng.sample(all_slugs, k=rng.randint(0, 4)))

            elif scenario == "missing_1_req":
                pantry.update(i.slug for i in req)
                if non_staple_req:
                    drop = rng.choice(non_staple_req)
                    pantry.discard(drop.slug)
                pantry.update(rng.sample(all_slugs, k=rng.randint(0, 4)))

            elif scenario == "category_sub":
                pantry.update(i.slug for i in req)
                candidates = [i for i in non_staple_req if len(cat_to_slugs.get(i.category, [])) > 1]
                if candidates:
                    drop = rng.choice(candidates)
                    pantry.discard(drop.slug)
                    alt_pool = [s for s in cat_to_slugs[drop.category] if s not in recipe_slugs]
                    if alt_pool:
                        pantry.add(rng.choice(alt_pool))
                pantry.update(rng.sample(all_slugs, k=rng.randint(0, 3)))

            elif scenario == "missing_2_req":
                pantry.update(i.slug for i in req)
                k_drop = min(2, len(non_staple_req))
                if k_drop > 0:
                    for drop in rng.sample(non_staple_req, k=k_drop):
                        pantry.discard(drop.slug)
                pantry.update(rng.sample(all_slugs, k=rng.randint(0, 4)))

            elif scenario == "partial_low":
                k_keep = max(1, int(len(req) * rng.uniform(0.25, 0.55)))
                for keep in rng.sample(req, k=min(k_keep, len(req))):
                    pantry.add(keep.slug)
                pantry.update(rng.sample(all_slugs, k=rng.randint(1, 5)))

            elif scenario == "hard_negative":
                # Pantry from a different random recipe (often shares salt/onion/oil)
                other = rng.choice(recipes)
                if other.recipe_id == recipe.recipe_id and len(recipes) > 1:
                    other = recipes[(recipes.index(recipe) + 1) % len(recipes)]
                pantry.update(i.slug for i in other.ingredients if i.is_required)

            else:  # random_negative
                pantry.update(rng.sample(all_slugs, k=rng.randint(2, 8)))

            label = compute_ground_truth_relevance(pantry, recipe, ingredient_categories)
            # Small realistic noise to prevent brittle step-functions
            noisy_label = float(np.clip(label + rng.gauss(0.0, 0.015), 0.0, 1.0))

            user_sets.append(pantry)
            target_recipes.append(recipe)
            labels.append(noisy_label)

    return user_sets, target_recipes, labels


def build_feature_matrix(
    user_sets: Sequence[Set[str]],
    recipes: Sequence[RecipeRecord],
    vectorizer,
    idf_map: Dict[str, float],
    ingredient_categories: Dict[str, str],
) -> np.ndarray:
    # Precompute recipe TF-IDF vectors for speed
    unique_recipes = {r.recipe_id: r for r in recipes}
    recipe_vecs: Dict[str, np.ndarray] = {}
    rec_ids = list(unique_recipes.keys())
    rec_corpus = [[ing.slug for ing in unique_recipes[rid].ingredients] for rid in rec_ids]
    rec_matrix = vectorizer.transform(rec_corpus).toarray()
    for rid, vec in zip(rec_ids, rec_matrix):
        recipe_vecs[rid] = vec

    user_matrix = vectorizer.transform([sorted(u) for u in user_sets]).toarray()

    rows = [
        extract_pair_features(
            user_slugs=u,
            recipe=r,
            vectorizer=vectorizer,
            idf_map=idf_map,
            ingredient_categories=ingredient_categories,
            user_tfidf_vec=u_vec,
            recipe_tfidf_vec=recipe_vecs[r.recipe_id],
        )
        for u, r, u_vec in zip(user_sets, recipes, user_matrix)
    ]
    return np.vstack(rows)


def evaluate_ranking_metrics(
    model: lgb.LGBMRegressor,
    test_recipes: Sequence[RecipeRecord],
    all_recipes: Sequence[RecipeRecord],
    all_slugs: Sequence[str],
    vectorizer,
    idf_map: Dict[str, float],
    ingredient_categories: Dict[str, str],
    rng: random.Random,
) -> Dict[str, float]:
    """Simulate real pantry queries for held-out test recipes and compute Top-1, Hit@5, NDCG@5."""
    rec_corpus = [[ing.slug for ing in r.ingredients] for r in all_recipes]
    rec_vecs = vectorizer.transform(rec_corpus).toarray()

    top1_hits = 0
    hit_at_5 = 0
    ndcg_at_5_scores: List[float] = []

    for target in test_recipes:
        # Simulate a user who has all required ingredients of target + 2 random extras
        pantry = {i.slug for i in target.ingredients if i.is_required}
        pantry.update(rng.sample(all_slugs, k=2))
        u_vec = vectorizer.transform([sorted(pantry)]).toarray()[0]

        feats = np.vstack(
            [
                extract_pair_features(
                    user_slugs=pantry,
                    recipe=r,
                    vectorizer=vectorizer,
                    idf_map=idf_map,
                    ingredient_categories=ingredient_categories,
                    user_tfidf_vec=u_vec,
                    recipe_tfidf_vec=rec_vecs[idx],
                )
                for idx, r in enumerate(all_recipes)
            ]
        )
        preds = model.predict(feats)
        ranked_indices = np.argsort(-preds)
        top5_ids = [all_recipes[i].recipe_id for i in ranked_indices[:5]]

        if top5_ids[0] == target.recipe_id:
            top1_hits += 1
        if target.recipe_id in top5_ids:
            hit_at_5 += 1

        # Compute NDCG@5 against ground truth relevance
        gt_rels = np.array(
            [
                compute_ground_truth_relevance(pantry, r, ingredient_categories)
                for r in all_recipes
            ]
        )
        top5_rels = gt_rels[ranked_indices[:5]]
        ideal_rels = np.sort(gt_rels)[::-1][:5]
        discounts = np.log2(np.arange(2, 7))
        dcg = float(np.sum(top5_rels / discounts))
        idcg = float(np.sum(ideal_rels / discounts))
        ndcg_at_5_scores.append(dcg / idcg if idcg > 0 else 1.0)

    n = max(len(test_recipes), 1)
    return {
        "top1_accuracy": round(top1_hits / n, 4),
        "hit_at_5": round(hit_at_5 / n, 4),
        "ndcg_at_5": round(float(np.mean(ndcg_at_5_scores)), 4),
    }


def main() -> None:
    rng = random.Random(42)
    recipes = load_recipes(DATASET_PATH)
    print(f"Loaded {len(recipes)} recipes from {DATASET_PATH}")

    vectorizer, idf_map = build_tfidf_vectorizer(recipes)
    ingredient_categories = build_ingredient_category_map(recipes)
    all_slugs = sorted(ingredient_categories.keys())

    cat_to_slugs: Dict[str, List[str]] = {}
    for slug, cat in ingredient_categories.items():
        cat_to_slugs.setdefault(cat, []).append(slug)

    # Split recipes 80/20 so test evaluation is on completely UNSEEN recipes
    shuffled = list(recipes)
    rng.shuffle(shuffled)
    split_idx = int(len(shuffled) * 0.8)
    train_recipes = shuffled[:split_idx]
    test_recipes = shuffled[split_idx:]
    print(f"Split: {len(train_recipes)} train recipes, {len(test_recipes)} held-out test recipes")

    # Generate synthetic training & test pairs
    train_u, train_r, train_y = generate_training_pairs(
        train_recipes, all_slugs, cat_to_slugs, ingredient_categories, rng, samples_per_recipe=150
    )
    test_u, test_r, test_y = generate_training_pairs(
        test_recipes, all_slugs, cat_to_slugs, ingredient_categories, rng, samples_per_recipe=80
    )

    print(f"Building feature matrices ({len(train_y)} train pairs, {len(test_y)} test pairs)...")
    X_train = build_feature_matrix(train_u, train_r, vectorizer, idf_map, ingredient_categories)
    y_train = np.array(train_y, dtype=np.float32)

    X_test = build_feature_matrix(test_u, test_r, vectorizer, idf_map, ingredient_categories)
    y_test = np.array(test_y, dtype=np.float32)

    model = lgb.LGBMRegressor(
        n_estimators=300,
        learning_rate=0.05,
        num_leaves=31,
        subsample_for_bin=50000,
        colsample_bytree=0.9,
        subsample=0.9,
        random_state=42,
        n_jobs=-1,
        verbose=-1,
    )

    model.fit(
        X_train,
        y_train,
        eval_set=[(X_test, y_test)],
        callbacks=[lgb.early_stopping(stopping_rounds=25, verbose=False)],
    )

    y_pred = np.clip(model.predict(X_test), 0.0, 1.0)
    rmse = float(np.sqrt(mean_squared_error(y_test, y_pred)))
    mae = float(mean_absolute_error(y_test, y_pred))

    ranking_metrics = evaluate_ranking_metrics(
        model=model,
        test_recipes=test_recipes,
        all_recipes=recipes,
        all_slugs=all_slugs,
        vectorizer=vectorizer,
        idf_map=idf_map,
        ingredient_categories=ingredient_categories,
        rng=rng,
    )

    metrics = {
        "rmse": round(rmse, 4),
        "mae": round(mae, 4),
        **ranking_metrics,
        "train_pairs": len(train_y),
        "test_pairs": len(test_y),
        "num_recipes": len(recipes),
        "num_ingredients": len(all_slugs),
    }

    print("\n=== Evaluation Metrics (Held-Out Unseen Recipes) ===")
    for k, v in metrics.items():
        print(f"  {k}: {v}")

    print("\n=== Top Feature Importances ===")
    importances = sorted(
        zip(FEATURE_NAMES, model.feature_importances_),
        key=lambda x: -x[1],
    )
    for name, imp in importances[:8]:
        print(f"  {name}: {imp}")

    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    bundle = {
        "model": model,
        "vectorizer": vectorizer,
        "idf_map": idf_map,
        "ingredient_categories": ingredient_categories,
        "feature_names": FEATURE_NAMES,
        "metrics": metrics,
    }
    joblib.dump(bundle, ARTIFACT_PATH)
    print(f"\nSaved ML model bundle to: {ARTIFACT_PATH}")


if __name__ == "__main__":
    main()
