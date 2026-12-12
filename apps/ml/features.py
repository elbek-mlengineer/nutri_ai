"""Shared feature engineering for Recipe Finder ML Ranker.

Used identically during offline training (train.py) and online inference (main.py)
so there is zero training-serving skew.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, Iterable, List, Mapping, Sequence, Set, Tuple

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer


FEATURE_NAMES: List[str] = [
    "required_coverage",
    "primary_coverage",
    "optional_coverage",
    "total_coverage",
    "non_staple_required_coverage",
    "missing_required_count",
    "missing_primary_count",
    "missing_non_staple_count",
    "matched_count",
    "user_utilization_ratio",
    "tfidf_cosine_sim",
    "idf_weighted_coverage",
    "category_sub_coverage",
    "effective_required_coverage",
    "jaccard_similarity",
    "recipe_ingredient_count",
]


@dataclass(frozen=True)
class RecipeIngredientInfo:
    slug: str
    category: str
    is_primary: bool
    is_required: bool
    is_staple: bool


@dataclass(frozen=True)
class RecipeRecord:
    recipe_id: str
    title_uz: str
    title_en: str
    cuisine: str
    difficulty: str
    total_time_minutes: int
    ingredients: Tuple[RecipeIngredientInfo, ...]


def _identity_tokenizer(tokens: Sequence[str]) -> Sequence[str]:
    return tokens


def _identity_preprocessor(tokens: Sequence[str]) -> Sequence[str]:
    return tokens


def build_tfidf_vectorizer(recipes: Sequence[RecipeRecord]) -> Tuple[TfidfVectorizer, Dict[str, float]]:
    """Fit a TF-IDF vectorizer over recipe ingredient slug lists."""
    corpus = [[ing.slug for ing in r.ingredients] for r in recipes]
    vectorizer = TfidfVectorizer(
        tokenizer=_identity_tokenizer,
        preprocessor=_identity_preprocessor,
        token_pattern=None,
        lowercase=False,
        sublinear_tf=True,
    )
    vectorizer.fit(corpus)
    idf_map: Dict[str, float] = {
        term: float(vectorizer.idf_[idx])
        for term, idx in vectorizer.vocabulary_.items()
    }
    return vectorizer, idf_map


def build_ingredient_category_map(recipes: Sequence[RecipeRecord]) -> Dict[str, str]:
    """Map every known ingredient slug to its canonical category."""
    cat_map: Dict[str, str] = {}
    for recipe in recipes:
        for ing in recipe.ingredients:
            if ing.slug and ing.category:
                cat_map[ing.slug] = ing.category
    return cat_map


def find_category_substitutions(
    user_slugs: Set[str],
    recipe_ingredients: Sequence[RecipeIngredientInfo],
    ingredient_categories: Mapping[str, str],
) -> List[Dict[str, str]]:
    """Find unused user ingredients that belong to the same category as a missing required ingredient."""
    recipe_slugs = {ing.slug for ing in recipe_ingredients}
    unused_user_slugs = user_slugs - recipe_slugs

    unused_by_cat: Dict[str, List[str]] = {}
    for slug in sorted(unused_user_slugs):
        cat = ingredient_categories.get(slug)
        if cat:
            unused_by_cat.setdefault(cat, []).append(slug)

    substitutions: List[Dict[str, str]] = []
    used_subs: Set[str] = set()

    for ing in recipe_ingredients:
        if not ing.is_required or ing.slug in user_slugs:
            continue
        # Only suggest meaningful substitutions (skip staples like salt/water)
        if ing.is_staple:
            continue
        candidates = [c for c in unused_by_cat.get(ing.category, []) if c not in used_subs]
        if candidates:
            sub = candidates[0]
            used_subs.add(sub)
            substitutions.append(
                {
                    "missing": ing.slug,
                    "substitute": sub,
                    "category": ing.category,
                }
            )
    return substitutions


def extract_pair_features(
    user_slugs: Iterable[str],
    recipe: RecipeRecord,
    vectorizer: TfidfVectorizer,
    idf_map: Mapping[str, float],
    ingredient_categories: Mapping[str, str],
    user_tfidf_vec: np.ndarray | None = None,
    recipe_tfidf_vec: np.ndarray | None = None,
) -> np.ndarray:
    """Compute the 16-dimensional feature vector for a (user_ingredients, recipe) pair."""
    user_set = {s.strip().lower() for s in user_slugs if s and s.strip()}
    ings = recipe.ingredients
    recipe_set = {ing.slug for ing in ings}

    required = [ing for ing in ings if ing.is_required]
    primary = [ing for ing in ings if ing.is_primary]
    optional = [ing for ing in ings if not ing.is_required]
    non_staple_required = [ing for ing in required if not ing.is_staple]

    matched_all = [ing for ing in ings if ing.slug in user_set]
    matched_req = [ing for ing in required if ing.slug in user_set]
    matched_prim = [ing for ing in primary if ing.slug in user_set]
    matched_opt = [ing for ing in optional if ing.slug in user_set]
    matched_non_staple_req = [ing for ing in non_staple_required if ing.slug in user_set]

    total_count = max(len(ings), 1)
    req_count = max(len(required), 1)
    prim_count = max(len(primary), 1)
    non_staple_req_count = max(len(non_staple_required), 1)

    required_coverage = len(matched_req) / req_count
    primary_coverage = len(matched_prim) / prim_count if primary else required_coverage
    optional_coverage = len(matched_opt) / len(optional) if optional else 1.0
    total_coverage = len(matched_all) / total_count
    non_staple_required_coverage = (
        len(matched_non_staple_req) / non_staple_req_count
        if non_staple_required
        else required_coverage
    )

    missing_required_count = float(len(required) - len(matched_req))
    missing_primary_count = float(len(primary) - len(matched_prim))
    missing_non_staple_count = float(len(non_staple_required) - len(matched_non_staple_req))
    matched_count = float(len(matched_all))
    user_utilization_ratio = len(matched_all) / max(len(user_set), 1)

    # TF-IDF cosine similarity (vectors from TfidfVectorizer are L2-normalized)
    if user_tfidf_vec is None:
        user_tfidf_vec = vectorizer.transform([sorted(user_set)]).toarray()[0]
    if recipe_tfidf_vec is None:
        recipe_tfidf_vec = vectorizer.transform([[ing.slug for ing in ings]]).toarray()[0]
    tfidf_cosine_sim = float(np.dot(user_tfidf_vec, recipe_tfidf_vec))

    # IDF-weighted required coverage
    default_idf = 2.5
    total_req_idf = sum(idf_map.get(ing.slug, default_idf) for ing in required)
    matched_req_idf = sum(idf_map.get(ing.slug, default_idf) for ing in matched_req)
    idf_weighted_coverage = matched_req_idf / total_req_idf if total_req_idf > 0 else 0.0

    # Category-level substitution coverage for missing required ingredients
    subs = find_category_substitutions(user_set, ings, ingredient_categories)
    missing_req_total = len(required) - len(matched_req)
    category_sub_coverage = (
        len(subs) / missing_req_total if missing_req_total > 0 else 0.0
    )
    effective_required_coverage = (len(matched_req) + 0.65 * len(subs)) / req_count

    union_len = len(user_set | recipe_set)
    jaccard_similarity = len(user_set & recipe_set) / union_len if union_len > 0 else 0.0

    return np.array(
        [
            required_coverage,
            primary_coverage,
            optional_coverage,
            total_coverage,
            non_staple_required_coverage,
            missing_required_count,
            missing_primary_count,
            missing_non_staple_count,
            matched_count,
            user_utilization_ratio,
            tfidf_cosine_sim,
            idf_weighted_coverage,
            category_sub_coverage,
            effective_required_coverage,
            jaccard_similarity,
            float(len(ings)),
        ],
        dtype=np.float32,
    )
