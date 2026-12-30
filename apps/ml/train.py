"""Train and evaluate the LightGBM Recipe Ranker model (v2).

Reads datasets/recipes_dataset.json, generates realistic synthetic user pantry
scenarios (full match, missing staples, single/few primary discovery queries,
culinary substitutions, partial matches, staple-only negatives, zero-match hard
negatives), trains a LightGBM regressor, evaluates RMSE / NDCG@5 / Top-1 /
single-ingredient precision on held-out unseen recipes, and saves the artifact
bundle to:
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
    SLUG_TO_SUB_GROUP,
    RecipeIngredientInfo,
    RecipeRecord,
    build_ingredient_category_map,
    build_tfidf_vectorizer,
    compute_primary_prominence,
    extract_pair_features,
    find_category_substitutions,
    get_core_required_ingredients,
    get_hero_primary_ingredients,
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
    """Smooth ground-truth culinary feasibility & ingredient-focus score in [0.0, 1.0].

    Handles both:
    - Full-pantry queries (4+ ingredients): emphasizes recipe completeness and
      low missing core ingredients.
    - Focused discovery queries (1-3 ingredients, e.g. 'tomato' or 'potato, egg, tomato'):
      strongly prioritizes dishes where the selected ingredients are primary star
      ingredients, while strictly scoring zero-overlap dishes as 0.0.
    """
    required = [ing for ing in recipe.ingredients if ing.is_required]
    primary = get_hero_primary_ingredients(recipe.ingredients)
    core_req = get_core_required_ingredients(recipe.ingredients)
    optional = [ing for ing in recipe.ingredients if not ing.is_required]

    if not required or not user_set:
        return 0.0

    matched_all = [ing for ing in recipe.ingredients if ing.slug in user_set]
    if not matched_all:
        return 0.0

    matched_req = [ing for ing in required if ing.slug in user_set]
    matched_prim = [ing for ing in primary if ing.slug in user_set]
    matched_core = [ing for ing in core_req if ing.slug in user_set]
    matched_opt = [ing for ing in optional if ing.slug in user_set]

    req_cov = len(matched_req) / len(required)
    prim_cov = len(matched_prim) / len(primary) if primary else req_cov
    prim_prominence = compute_primary_prominence(user_set, primary, req_cov)
    core_cov = len(matched_core) / len(core_req) if core_req else req_cov
    opt_cov = len(matched_opt) / len(optional) if optional else 1.0

    selected_in_prim = len(matched_prim) / len(user_set)
    user_util = len(matched_all) / len(user_set)

    subs = find_category_substitutions(user_set, recipe.ingredients, ingredient_categories)
    sub_bonus = 0.0
    if subs and (len(matched_prim) >= 1 or len(matched_core) >= 1):
        sub_bonus = min(0.18, (0.60 * len(subs)) / max(len(core_req), 1) * 0.42)

    completeness = (
        0.34 * prim_prominence
        + 0.28 * core_cov
        + 0.24 * req_cov
        + 0.08 * prim_cov
        + 0.06 * opt_cov
        + sub_bonus
    )

    query_focus = 0.68 * selected_in_prim + 0.32 * user_util

    if len(user_set) <= 3:
        score = 0.70 * completeness + 0.30 * query_focus * (0.42 + 0.58 * prim_prominence)
    else:
        score = 0.88 * completeness + 0.12 * query_focus

    missing_core = len(core_req) - len(matched_core)
    effective_missing_core = max(0, missing_core - len(subs))

    if len(user_set) >= 4:
        if effective_missing_core >= 3:
            score *= 0.50
        elif effective_missing_core == 2:
            score *= 0.80
        elif effective_missing_core == 1:
            score *= 0.92
    else:
        if effective_missing_core >= 4:
            score *= 0.68
        elif effective_missing_core == 3:
            score *= 0.82
        elif effective_missing_core == 2:
            score *= 0.92

    # Demote dishes where none of the dish's primary ingredients matched
    if primary and len(matched_prim) == 0:
        score *= 0.40

    # If none of the core ingredients matched (e.g., only salt/oil matched), cap very low
    if len(matched_core) == 0:
        score = min(score, 0.10)

    return float(np.clip(score, 0.0, 1.0))


def generate_training_pairs(
    recipes: Sequence[RecipeRecord],
    all_slugs: Sequence[str],
    ingredient_categories: Dict[str, str],
    rng: random.Random,
    samples_per_recipe: int = 160,
) -> Tuple[List[Set[str]], List[RecipeRecord], List[float]]:
    """Generate diverse, realistic (user_pantry, recipe, target_score) triplets."""
    user_sets: List[Set[str]] = []
    target_recipes: List[RecipeRecord] = []
    labels: List[float] = []

    for recipe in recipes:
        req = [i for i in recipe.ingredients if i.is_required]
        core_req = get_core_required_ingredients(recipe.ingredients)
        core_slugs = {i.slug for i in core_req}
        non_primary_staples = [i for i in req if i.slug not in core_slugs]
        prim = get_hero_primary_ingredients(recipe.ingredients)
        opt = [i for i in recipe.ingredients if not i.is_required]
        recipe_slugs = {i.slug for i in recipe.ingredients}
        unrelated_slugs = [s for s in all_slugs if s not in recipe_slugs]

        for _ in range(samples_per_recipe):
            scenario = rng.choices(
                [
                    "full_match",
                    "missing_staples",
                    "missing_1_req",
                    "category_sub",
                    "missing_2_req",
                    "single_primary",
                    "few_primaries",
                    "partial_low",
                    "staple_only",
                    "hard_negative",
                    "zero_match_negative",
                ],
                weights=[14, 10, 13, 12, 10, 11, 12, 7, 5, 8, 8],
                k=1,
            )[0]

            pantry: Set[str] = set()

            if scenario == "full_match":
                pantry.update(i.slug for i in req)
                for o in opt:
                    if rng.random() < 0.5:
                        pantry.add(o.slug)
                pantry.update(rng.sample(all_slugs, k=rng.randint(0, 5)))

            elif scenario == "missing_staples":
                pantry.update(i.slug for i in core_req)
                if non_primary_staples:
                    keep = rng.sample(
                        non_primary_staples,
                        k=rng.randint(0, max(0, len(non_primary_staples) - 1)),
                    )
                    pantry.update(i.slug for i in keep)
                pantry.update(rng.sample(all_slugs, k=rng.randint(0, 4)))

            elif scenario == "missing_1_req":
                pantry.update(i.slug for i in req)
                if core_req:
                    drop = rng.choice(core_req)
                    pantry.discard(drop.slug)
                pantry.update(rng.sample(all_slugs, k=rng.randint(0, 4)))

            elif scenario == "category_sub":
                pantry.update(i.slug for i in req)
                candidates = [i for i in core_req if i.slug in SLUG_TO_SUB_GROUP]
                if candidates:
                    drop = rng.choice(candidates)
                    pantry.discard(drop.slug)
                    _, members = SLUG_TO_SUB_GROUP[drop.slug]
                    alt_pool = [s for s in members if s not in recipe_slugs]
                    if alt_pool:
                        pantry.add(rng.choice(alt_pool))
                pantry.update(rng.sample(all_slugs, k=rng.randint(0, 3)))

            elif scenario == "missing_2_req":
                pantry.update(i.slug for i in req)
                k_drop = min(2, len(core_req))
                if k_drop > 0:
                    for drop in rng.sample(core_req, k=k_drop):
                        pantry.discard(drop.slug)
                pantry.update(rng.sample(all_slugs, k=rng.randint(0, 4)))

            elif scenario == "single_primary":
                # Simulates a user selecting just 1 ingredient (e.g., "tomato")
                pool = prim if prim else req
                if pool:
                    pantry.add(rng.choice(pool).slug)

            elif scenario == "few_primaries":
                # Simulates a user selecting 2-3 ingredients (e.g., "potato, egg, tomato")
                pool = prim if prim else req
                if pool:
                    k_take = rng.randint(1, min(3, len(pool)))
                    pantry.update(i.slug for i in rng.sample(pool, k=k_take))
                if unrelated_slugs and rng.random() < 0.7:
                    pantry.update(rng.sample(unrelated_slugs, k=rng.randint(1, 2)))

            elif scenario == "partial_low":
                k_keep = max(1, int(len(req) * rng.uniform(0.25, 0.55)))
                for keep in rng.sample(req, k=min(k_keep, len(req))):
                    pantry.add(keep.slug)
                pantry.update(rng.sample(all_slugs, k=rng.randint(1, 4)))

            elif scenario == "staple_only":
                if non_primary_staples:
                    k_take = rng.randint(1, len(non_primary_staples))
                    pantry.update(i.slug for i in rng.sample(non_primary_staples, k=k_take))
                if unrelated_slugs:
                    pantry.update(rng.sample(unrelated_slugs, k=rng.randint(0, 2)))

            elif scenario == "hard_negative":
                other = rng.choice(recipes)
                if other.recipe_id == recipe.recipe_id and len(recipes) > 1:
                    other = recipes[(recipes.index(recipe) + 1) % len(recipes)]
                pantry.update(i.slug for i in other.ingredients if i.is_required)

            else:  # zero_match_negative
                if unrelated_slugs:
                    k_pick = min(len(unrelated_slugs), rng.randint(1, 6))
                    pantry.update(rng.sample(unrelated_slugs, k=k_pick))

            if not pantry:
                continue

            label = compute_ground_truth_relevance(pantry, recipe, ingredient_categories)
            # Zero-match examples stay strictly 0.0 so the model learns a sharp boundary
            if label == 0.0:
                noisy_label = 0.0
            else:
                noisy_label = float(np.clip(label + rng.gauss(0.0, 0.012), 0.0, 1.0))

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
    """Simulate full-pantry and single-ingredient queries on held-out recipes."""
    rec_corpus = [[ing.slug for ing in r.ingredients] for r in all_recipes]
    rec_vecs = vectorizer.transform(rec_corpus).toarray()

    top1_hits = 0
    hit_at_5 = 0
    ndcg_at_5_scores: List[float] = []

    for target in test_recipes:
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
        preds = np.clip(model.predict(feats), 0.0, 1.0)
        # Apply same zero-match guardrail as serving
        for idx, r in enumerate(all_recipes):
            if not any(ing.slug in pantry for ing in r.ingredients):
                preds[idx] = 0.0

        ranked_indices = np.argsort(-preds)
        top5_ids = [all_recipes[i].recipe_id for i in ranked_indices[:5]]

        if top5_ids[0] == target.recipe_id:
            top1_hits += 1
        if target.recipe_id in top5_ids:
            hit_at_5 += 1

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

    # Single-ingredient primary precision@5 across common primary ingredients
    probe_slugs = ["tomato", "potato", "egg", "chicken", "beef", "rice", "apple", "cherry"]
    single_p5_scores: List[float] = []
    for slug in probe_slugs:
        pantry = {slug}
        u_vec = vectorizer.transform([[slug]]).toarray()[0]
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
        preds = np.clip(model.predict(feats), 0.0, 1.0)
        for idx, r in enumerate(all_recipes):
            if not any(ing.slug in pantry for ing in r.ingredients):
                preds[idx] = 0.0
        ranked = [i for i in np.argsort(-preds) if preds[i] > 0.0][:5]
        if ranked:
            hits = sum(
                1
                for i in ranked
                if any(ing.slug == slug and ing.is_primary for ing in all_recipes[i].ingredients)
            )
            single_p5_scores.append(hits / len(ranked))

    n = max(len(test_recipes), 1)
    return {
        "top1_accuracy": round(top1_hits / n, 4),
        "hit_at_5": round(hit_at_5 / n, 4),
        "ndcg_at_5": round(float(np.mean(ndcg_at_5_scores)), 4),
        "single_ingredient_primary_p5": round(float(np.mean(single_p5_scores)), 4)
        if single_p5_scores
        else 1.0,
    }


def main() -> None:
    rng = random.Random(42)
    recipes = load_recipes(DATASET_PATH)
    print(f"Loaded {len(recipes)} recipes from {DATASET_PATH}")

    vectorizer, idf_map = build_tfidf_vectorizer(recipes)
    ingredient_categories = build_ingredient_category_map(recipes)
    all_slugs = sorted(ingredient_categories.keys())

    # Split recipes 80/20 so test evaluation is on completely UNSEEN recipes
    shuffled = list(recipes)
    rng.shuffle(shuffled)
    split_idx = int(len(shuffled) * 0.8)
    train_recipes = shuffled[:split_idx]
    test_recipes = shuffled[split_idx:]
    print(f"Split: {len(train_recipes)} train recipes, {len(test_recipes)} held-out test recipes")

    train_u, train_r, train_y = generate_training_pairs(
        train_recipes, all_slugs, ingredient_categories, rng, samples_per_recipe=180
    )
    test_u, test_r, test_y = generate_training_pairs(
        test_recipes, all_slugs, ingredient_categories, rng, samples_per_recipe=90
    )

    print(f"Building feature matrices ({len(train_y)} train pairs, {len(test_y)} test pairs)...")
    X_train = build_feature_matrix(train_u, train_r, vectorizer, idf_map, ingredient_categories)
    y_train = np.array(train_y, dtype=np.float32)

    X_test = build_feature_matrix(test_u, test_r, vectorizer, idf_map, ingredient_categories)
    y_test = np.array(test_y, dtype=np.float32)

    model = lgb.LGBMRegressor(
        n_estimators=400,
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
    for name, imp in importances[:10]:
        print(f"  {name}: {imp}")

    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    bundle = {
        "model": model,
        "model_version": "lgbm-ranker-v2",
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
