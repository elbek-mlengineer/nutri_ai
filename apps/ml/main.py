"""FastAPI ML Prediction Service for Recipe Finder.

Exposes:
  - GET  /health   : service & model status + evaluation metrics
  - POST /predict  : ranks candidate recipes using the trained LightGBM v2 model
  - POST /detect   : YOLO ingredient vision detection
"""

from __future__ import annotations

from contextlib import asynccontextmanager
import asyncio
import json
import threading
from pathlib import Path
from typing import Annotated, AsyncIterator, Dict, List, Optional

import joblib
import numpy as np
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field

from features import (
    RecipeIngredientInfo,
    RecipeRecord,
    extract_pair_features,
    find_category_substitutions,
    get_hero_primary_ingredients,
)
from vision import detector

ROOT_DIR = Path(__file__).resolve().parents[2]
DATASET_PATH = ROOT_DIR / "datasets" / "recipes_dataset.json"
ARTIFACT_PATH = Path(__file__).resolve().parent / "artifacts" / "recipe_ranker.joblib"
MODEL_VERSION = "lgbm-ranker-v2"


class IngredientInput(BaseModel):
    slug: str
    category: str = "other"
    isPrimary: bool = False
    isRequired: bool = True
    isStaple: bool = False


class RecipeInput(BaseModel):
    id: str
    titleUz: str = ""
    titleEn: str = ""
    cuisine: str = "UZBEK"
    difficulty: str = "MEDIUM"
    totalTimeMinutes: int = 30
    ingredients: List[IngredientInput]


class PredictRequest(BaseModel):
    ingredientSlugs: List[str] = Field(default_factory=list)
    recipes: Optional[List[RecipeInput]] = None
    minScore: float = Field(default=0.15, ge=0.0, le=1.0)
    limit: int = Field(default=50, ge=1, le=500)


class SubstitutionSuggestion(BaseModel):
    missing: str
    substitute: str
    category: str


class RankedRecipeResult(BaseModel):
    recipeId: str
    titleUz: str
    titleEn: str
    mlScore: float  # 0..100 percentage
    rawScore: float  # 0..1
    matchedSlugs: List[str]
    matchedPrimarySlugs: List[str] = Field(default_factory=list)
    missingRequiredSlugs: List[str]
    substitutions: List[SubstitutionSuggestion]


class PredictResponse(BaseModel):
    modelVersion: str
    totalEvaluated: int
    results: List[RankedRecipeResult]


class HealthResponse(BaseModel):
    status: str
    modelLoaded: bool
    modelVersion: str
    visionLoaded: bool
    visionModel: str
    artifactPath: str
    metrics: Dict[str, object]


class VisionDetectionItem(BaseModel):
    slug: str
    label: str
    confidence: float
    bbox: List[float]


class VisionDetectResponse(BaseModel):
    modelName: str
    inferenceMs: float
    imageWidth: int
    imageHeight: int
    detectedSlugs: List[str]
    detections: List[VisionDetectionItem]


class ModelState:
    def __init__(self) -> None:
        self.bundle: Optional[Dict[str, object]] = None
        self.default_recipes: List[RecipeRecord] = []
        self.default_recipe_vecs: Optional[np.ndarray] = None
        self.recipe_vec_cache: Dict[tuple[str, ...], np.ndarray] = {}

    def load(self) -> None:
        if not ARTIFACT_PATH.exists():
            raise RuntimeError(
                f"Model artifact not found at {ARTIFACT_PATH}. Run `python train.py` first."
            )
        self.bundle = joblib.load(ARTIFACT_PATH)
        if DATASET_PATH.exists():
            raw = json.loads(DATASET_PATH.read_text(encoding="utf-8"))
            self.default_recipes = [
                RecipeRecord(
                    recipe_id=f"dataset-{idx}",
                    title_uz=item.get("titleUz", ""),
                    title_en=item.get("titleEn", ""),
                    cuisine=item.get("cuisine", "UZBEK"),
                    difficulty=item.get("difficulty", "MEDIUM"),
                    total_time_minutes=int(item.get("prepTimeMinutes", 0))
                    + int(item.get("cookTimeMinutes", 0)),
                    ingredients=tuple(
                        RecipeIngredientInfo(
                            slug=str(i["slug"]).strip().lower(),
                            category=str(i.get("category", "other")).strip().lower(),
                            is_primary=bool(i.get("isPrimary", False)),
                            is_required=bool(i.get("isRequired", True)),
                            is_staple=bool(i.get("isStaple", False)),
                        )
                        for i in item.get("ingredients", [])
                    ),
                )
                for idx, item in enumerate(raw)
            ]
            vectorizer = self.bundle["vectorizer"]
            corpus = [[ing.slug for ing in r.ingredients] for r in self.default_recipes]
            self.default_recipe_vecs = vectorizer.transform(corpus).toarray()


state = ModelState()


def _warmup_vision() -> None:
    try:
        detector.warmup_primary()
    except Exception:
        pass


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    if ARTIFACT_PATH.exists():
        state.load()
    # Warm up YOLO detector in a background thread so first /detect call is instant
    threading.Thread(target=_warmup_vision, daemon=True).start()
    yield


app = FastAPI(
    title="Recipe Finder ML Service",
    description="LightGBM v2 + Primary Prominence + TF-IDF + Culinary Substitution Recipe Ranker",
    version="2.0.0",
    lifespan=lifespan,
)


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    loaded = state.bundle is not None
    version = str(state.bundle.get("model_version", MODEL_VERSION)) if loaded else MODEL_VERSION
    return HealthResponse(
        status="ok" if loaded else "model_not_loaded",
        modelLoaded=loaded,
        modelVersion=version,
        visionLoaded=detector.is_loaded,
        visionModel=detector.model_name,
        artifactPath=str(ARTIFACT_PATH),
        metrics=dict(state.bundle.get("metrics", {})) if loaded else {},
    )


@app.post("/detect", response_model=VisionDetectResponse)
async def detect_ingredients(
    file: Annotated[UploadFile, File(...)],
    conf: Annotated[float, Query(ge=0.05, le=0.95)] = 0.30,
    sliced: Annotated[bool, Query()] = True,
) -> VisionDetectResponse:
    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Only image files are supported.")

    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")
    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image size must not exceed 10 MB.")

    try:
        result = await asyncio.to_thread(
            detector.detect_bytes, image_bytes, conf=conf, sliced=sliced
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"YOLO ingredient detection failed: {exc}",
        ) from exc

    return VisionDetectResponse(**result)


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest) -> PredictResponse:
    if state.bundle is None:
        if ARTIFACT_PATH.exists():
            state.load()
        else:
            raise HTTPException(
                status_code=503,
                detail="ML model is not trained yet. Run train.py first.",
            )

    model_version = str(state.bundle.get("model_version", MODEL_VERSION))
    user_slugs = sorted({s.strip().lower() for s in req.ingredientSlugs if s and s.strip()})
    user_set = set(user_slugs)

    if not user_slugs:
        return PredictResponse(
            modelVersion=model_version,
            totalEvaluated=0,
            results=[],
        )

    model = state.bundle["model"]
    vectorizer = state.bundle["vectorizer"]
    idf_map = state.bundle["idf_map"]
    ingredient_categories = dict(state.bundle["ingredient_categories"])

    # Determine candidate recipes
    if req.recipes is not None:
        candidates: List[RecipeRecord] = []
        for r in req.recipes:
            ings = []
            for i in r.ingredients:
                slug = i.slug.strip().lower()
                cat = (
                    i.category.strip().lower()
                    if i.category
                    else ingredient_categories.get(slug, "other")
                )
                if slug and cat != "other":
                    ingredient_categories.setdefault(slug, cat)
                ings.append(
                    RecipeIngredientInfo(
                        slug=slug,
                        category=cat,
                        is_primary=i.isPrimary,
                        is_required=i.isRequired,
                        is_staple=i.isStaple,
                    )
                )
            candidates.append(
                RecipeRecord(
                    recipe_id=r.id,
                    title_uz=r.titleUz,
                    title_en=r.titleEn,
                    cuisine=r.cuisine,
                    difficulty=r.difficulty,
                    total_time_minutes=r.totalTimeMinutes,
                    ingredients=tuple(ings),
                )
            )
        if not candidates:
            return PredictResponse(
                modelVersion=model_version,
                totalEvaluated=0,
                results=[],
            )
        # Reuse cached TF-IDF vectors per ingredient slug tuple to avoid rebuilding matrices every request
        missing_indices: List[int] = []
        missing_corpus: List[List[str]] = []
        rec_vec_list: List[Optional[np.ndarray]] = [None] * len(candidates)

        for idx, r in enumerate(candidates):
            key = tuple(ing.slug for ing in r.ingredients)
            cached = state.recipe_vec_cache.get(key)
            if cached is not None:
                rec_vec_list[idx] = cached
            else:
                missing_indices.append(idx)
                missing_corpus.append(list(key))

        if missing_corpus:
            computed = vectorizer.transform(missing_corpus).toarray()
            if len(state.recipe_vec_cache) > 2000:
                state.recipe_vec_cache.clear()
            for pos, idx in enumerate(missing_indices):
                key = tuple(ing.slug for ing in candidates[idx].ingredients)
                vec = computed[pos]
                state.recipe_vec_cache[key] = vec
                rec_vec_list[idx] = vec

        rec_vecs = np.vstack(rec_vec_list)  # type: ignore[arg-type]
    else:
        candidates = state.default_recipes
        rec_vecs = state.default_recipe_vecs

    if not candidates or rec_vecs is None:
        return PredictResponse(
            modelVersion=model_version,
            totalEvaluated=0,
            results=[],
        )

    u_vec = vectorizer.transform([user_slugs]).toarray()[0]

    feature_rows = [
        extract_pair_features(
            user_slugs=user_set,
            recipe=r,
            vectorizer=vectorizer,
            idf_map=idf_map,
            ingredient_categories=ingredient_categories,
            user_tfidf_vec=u_vec,
            recipe_tfidf_vec=rec_vecs[idx],
        )
        for idx, r in enumerate(candidates)
    ]
    X = np.vstack(feature_rows)
    raw_preds = np.clip(model.predict(X), 0.0, 1.0)

    # Hard zero-match guardrail: never assign a positive score to a recipe that shares
    # zero exact ingredients with the user's selected ingredients.
    for idx, recipe in enumerate(candidates):
        if not any(ing.slug in user_set for ing in recipe.ingredients):
            raw_preds[idx] = 0.0

    ranked_indices = np.argsort(-raw_preds)
    results: List[RankedRecipeResult] = []

    for idx in ranked_indices:
        score = float(raw_preds[idx])
        if score <= 0.0 or score < req.minScore:
            break
        recipe = candidates[idx]
        matched = [ing.slug for ing in recipe.ingredients if ing.slug in user_set]
        if not matched:
            continue
        hero_primary_slugs = {ing.slug for ing in get_hero_primary_ingredients(recipe.ingredients)}
        matched_primary = [
            ing.slug
            for ing in recipe.ingredients
            if ing.slug in hero_primary_slugs and ing.slug in user_set
        ]
        missing_req = [
            ing.slug
            for ing in recipe.ingredients
            if ing.is_required and ing.slug not in user_set
        ]
        subs = find_category_substitutions(user_set, recipe.ingredients, ingredient_categories)

        results.append(
            RankedRecipeResult(
                recipeId=recipe.recipe_id,
                titleUz=recipe.title_uz,
                titleEn=recipe.title_en,
                mlScore=round(score * 100.0, 1),
                rawScore=round(score, 4),
                matchedSlugs=matched,
                matchedPrimarySlugs=matched_primary,
                missingRequiredSlugs=missing_req,
                substitutions=[SubstitutionSuggestion(**s) for s in subs],
            )
        )
        if len(results) >= req.limit:
            break

    return PredictResponse(
        modelVersion=model_version,
        totalEvaluated=len(candidates),
        results=results,
    )
