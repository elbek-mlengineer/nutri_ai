"""Shared feature engineering for Recipe Finder ML Ranker (v2).

Used identically during offline training (train.py) and online inference (main.py)
so there is zero training-serving skew.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, FrozenSet, Iterable, List, Mapping, Sequence, Set, Tuple

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer


FEATURE_NAMES: List[str] = [
    "required_coverage",
    "primary_coverage",
    "primary_prominence",
    "optional_coverage",
    "total_coverage",
    "core_required_coverage",
    "missing_required_count",
    "missing_primary_count",
    "missing_core_count",
    "matched_count",
    "matched_primary_count",
    "user_utilization_ratio",
    "selected_in_primary_ratio",
    "tfidf_cosine_sim",
    "idf_weighted_coverage",
    "category_sub_coverage",
    "effective_required_coverage",
    "jaccard_similarity",
    "recipe_ingredient_count",
    "user_ingredient_count",
]

# Universal background seasonings/oils that never define a dish by themselves
# (e.g., having only cooking-oil + salt must not match French Fries without potato).
BACKGROUND_STAPLE_SLUGS: FrozenSet[str] = frozenset(
    {"salt", "black-pepper", "cooking-oil", "water"}
)


def get_hero_primary_ingredients(
    ingredients: Sequence["RecipeIngredientInfo"],
) -> List["RecipeIngredientInfo"]:
    """Return dish-defining primary ingredients, excluding background seasonings when others exist."""
    raw_primary = [ing for ing in ingredients if ing.is_primary]
    hero = [ing for ing in raw_primary if ing.slug not in BACKGROUND_STAPLE_SLUGS]
    return hero if hero else raw_primary


def get_core_required_ingredients(
    ingredients: Sequence["RecipeIngredientInfo"],
) -> List["RecipeIngredientInfo"]:
    """Return required ingredients excluding background seasonings (keeps hero staples like egg/potato/rice)."""
    required = [ing for ing in ingredients if ing.is_required]
    core = [
        ing
        for ing in required
        if ing.slug not in BACKGROUND_STAPLE_SLUGS and (ing.is_primary or not ing.is_staple)
    ]
    return core if core else required

# Culinarily safe substitution groups.
# Broad categories like "vegetables", "dairy-eggs", or "sauces-condiments" contain
# incompatible items (e.g., egg vs cheese, potato vs garlic, chocolate vs mayonnaise),
# so substitutions are strictly limited to culinarily interchangeable ingredients.
CULINARY_SUBSTITUTION_GROUPS: Tuple[Tuple[str, FrozenSet[str]], ...] = (
    ("meat", frozenset({"beef", "lamb", "horse-meat", "turkey", "chicken"})),
    ("cheese", frozenset({"cheese", "mozzarella", "feta", "parmesan"})),
    ("cultured-dairy", frozenset({"yogurt", "sour-cream", "cream"})),
    ("fresh-herbs", frozenset({"cilantro", "parsley", "dill", "basil", "mint"})),
    ("oils-fats", frozenset({"cooking-oil", "olive-oil", "butter", "lamb-fat"})),
    ("citrus", frozenset({"lemon", "lime"})),
    (
        "noodles-pasta",
        frozenset({"spaghetti", "fettuccine", "udon-noodles", "ramen-noodles", "rice-noodles"}),
    ),
    ("flatbread", frozenset({"lavash", "tortilla", "bread"})),
    ("nuts", frozenset({"walnuts", "pistachios", "peanuts"})),
    ("dried-fruits", frozenset({"raisins", "dried-apricots"})),
    ("seafood", frozenset({"salmon", "carp", "mackerel", "tuna"})),
    ("legumes", frozenset({"beans", "chickpeas", "mung-beans", "red-lentils"})),
    ("squash", frozenset({"zucchini", "eggplant"})),
    ("leafy-greens", frozenset({"spinach", "lettuce", "cabbage"})),
    ("alliums", frozenset({"onion", "green-onion"})),
)

SLUG_TO_SUB_GROUP: Dict[str, Tuple[str, FrozenSet[str]]] = {
    slug: (group_name, members)
    for group_name, members in CULINARY_SUBSTITUTION_GROUPS
    for slug in members
}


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


def compute_primary_prominence(
    user_set: Set[str],
    primary: Sequence[RecipeIngredientInfo],
    fallback_ratio: float,
) -> float:
    """Position-weighted primary ingredient coverage.

    Earlier primary ingredients in a recipe (e.g., tomato #1 in Achchiq-chuchuk)
    carry higher prominence than trailing primaries (e.g., tomato #6 in Dimlama).
    """
    if not primary:
        return fallback_ratio
    weights = [1.0 / (1.0 + 0.15 * idx) for idx in range(len(primary))]
    total_weight = sum(weights)
    matched_weight = sum(
        w for w, ing in zip(weights, primary) if ing.slug in user_set
    )
    return matched_weight / total_weight if total_weight > 0 else 0.0


def find_category_substitutions(
    user_slugs: Set[str],
    recipe_ingredients: Sequence[RecipeIngredientInfo],
    ingredient_categories: Mapping[str, str],
) -> List[Dict[str, str]]:
    """Find culinarily valid substitutions for missing required ingredients.

    Guardrails:
    - Requires at least 1 exact matched primary ingredient (or 2+ matched required
      ingredients) so completely unrelated recipes never receive substitution credit.
    - Only substitutes within CULINARY_SUBSTITUTION_GROUPS (never egg->cheese or
      potato->carrot).
    """
    hero_primary = get_hero_primary_ingredients(recipe_ingredients)
    matched_primary = sum(1 for ing in hero_primary if ing.slug in user_slugs)
    matched_core = sum(
        1 for ing in get_core_required_ingredients(recipe_ingredients) if ing.slug in user_slugs
    )
    if matched_primary == 0 and matched_core < 2:
        return []

    recipe_slugs = {ing.slug for ing in recipe_ingredients}
    unused_user_slugs = sorted(user_slugs - recipe_slugs)
    if not unused_user_slugs:
        return []

    substitutions: List[Dict[str, str]] = []
    used_subs: Set[str] = set()

    for ing in recipe_ingredients:
        if not ing.is_required or ing.slug in user_slugs:
            continue
        # Only suggest meaningful substitutions (skip minor staples unless primary)
        if ing.is_staple and not ing.is_primary:
            continue

        group_entry = SLUG_TO_SUB_GROUP.get(ing.slug)
        if not group_entry:
            continue

        group_name, group_members = group_entry
        candidates = [
            slug
            for slug in unused_user_slugs
            if slug in group_members and slug not in used_subs
        ]
        if candidates:
            sub = candidates[0]
            used_subs.add(sub)
            substitutions.append(
                {
                    "missing": ing.slug,
                    "substitute": sub,
                    "category": ingredient_categories.get(ing.slug, group_name),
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
    """Compute the 20-dimensional feature vector for a (user_ingredients, recipe) pair."""
    user_set = {s.strip().lower() for s in user_slugs if s and s.strip()}
    ings = recipe.ingredients
    recipe_set = {ing.slug for ing in ings}

    required = [ing for ing in ings if ing.is_required]
    primary = get_hero_primary_ingredients(ings)
    optional = [ing for ing in ings if not ing.is_required]
    core_required = get_core_required_ingredients(ings)

    matched_all = [ing for ing in ings if ing.slug in user_set]
    matched_req = [ing for ing in required if ing.slug in user_set]
    matched_prim = [ing for ing in primary if ing.slug in user_set]
    matched_opt = [ing for ing in optional if ing.slug in user_set]
    matched_core = [ing for ing in core_required if ing.slug in user_set]

    total_count = max(len(ings), 1)
    req_count = max(len(required), 1)
    prim_count = max(len(primary), 1)
    core_count = max(len(core_required), 1)
    user_count = max(len(user_set), 1)

    required_coverage = len(matched_req) / req_count
    primary_coverage = len(matched_prim) / prim_count if primary else required_coverage
    primary_prominence = compute_primary_prominence(user_set, primary, required_coverage)
    optional_coverage = len(matched_opt) / len(optional) if optional else 1.0
    total_coverage = len(matched_all) / total_count
    core_required_coverage = (
        len(matched_core) / core_count if core_required else required_coverage
    )

    missing_required_count = float(len(required) - len(matched_req))
    missing_primary_count = float(len(primary) - len(matched_prim))
    missing_core_count = float(len(core_required) - len(matched_core))
    matched_count = float(len(matched_all))
    matched_primary_count = float(len(matched_prim))
    user_utilization_ratio = len(matched_all) / user_count
    selected_in_primary_ratio = len(matched_prim) / user_count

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

    # Culinary-safe substitution coverage for missing required ingredients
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
            primary_prominence,
            optional_coverage,
            total_coverage,
            core_required_coverage,
            missing_required_count,
            missing_primary_count,
            missing_core_count,
            matched_count,
            matched_primary_count,
            user_utilization_ratio,
            selected_in_primary_ratio,
            tfidf_cosine_sim,
            idf_weighted_coverage,
            category_sub_coverage,
            effective_required_coverage,
            jaccard_similarity,
            float(len(ings)),
            float(len(user_set)),
        ],
        dtype=np.float32,
    )
