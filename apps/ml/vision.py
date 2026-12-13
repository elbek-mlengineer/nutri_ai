"""Offline YOLO11 Ingredient Detector (YOLOE-11m Prompt-Free) for Recipe Finder.

Uses Ultralytics `yoloe-11m-seg-pf.pt` (Prompt-Free YOLO11, 4,585 built-in
real-world categories trained on Objects365 + LVIS + GoldG) with a strict
Nutri AI food-ingredient whitelist mapping directly to canonical DB slugs:
  - 100% offline, zero external API keys, zero CLIP download
  - ~0.4-0.6s CPU inference per photo
  - Strict whitelist filters out non-food objects (tables, bowls, hands, etc.)
  - Class-agnostic NMS prevents duplicate overlapping labels on one item
"""

from __future__ import annotations

import io
import os
import threading
import time
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from PIL import Image

ARTIFACT_DIR = Path(__file__).resolve().parent / "artifacts"
YOLOE_PF_MODEL_PATH = ARTIFACT_DIR / "yoloe-11l-seg-pf.pt"
CUSTOM_MODEL_PATH = ARTIFACT_DIR / "yolo_ingredients.pt"

# Exact YOLOE-11m Prompt-Free class names -> Nutri AI canonical DB slugs.
# Only labels present here are returned (all non-food objects & non-halal items are filtered out).
YOLOE_PF_TO_SLUG: Dict[str, str] = {
    # Vegetables
    "tomato": "tomato",
    "cherry tomato": "tomato",
    "potato": "potato",
    "sweet potato": "potato",
    "onion": "onion",
    "carrot": "carrot",
    "cucumber": "cucumber",
    "bell pepper": "bell-pepper",
    "pepper": "bell-pepper",
    "garlic": "garlic",
    "cabbage": "cabbage",
    "chinese cabbage": "cabbage",
    "cauliflower": "cabbage",
    "broccoli": "broccoli",
    "eggplant": "eggplant",
    "courgette": "zucchini",
    "pumpkin": "pumpkin",
    "beet": "beetroot",
    "mushroom": "mushrooms",
    "avocado": "avocado",
    "lettuce": "lettuce",
    "spinach": "spinach",
    "pea": "green-peas",
    "olive": "olives",
    "pickle": "pickles",
    # Fruits & Nuts
    "apple": "apple",
    "banana": "banana",
    "lemon": "lemon",
    "lime": "lime",
    "pomegranate": "pomegranate",
    "strawberry": "strawberry",
    "cherry": "cherry",
    "mango": "mango",
    "walnut": "walnuts",
    "peanut": "peanuts",
    "pistachio": "pistachios",
    "raisin": "raisins",
    "apricot": "dried-apricots",
    # Dairy & Eggs
    "egg": "egg",
    "boiled egg": "egg",
    "fried egg": "egg",
    "milk": "milk",
    "cheese": "cheese",
    "goat cheese": "cheese",
    "string cheese": "cheese",
    "cream cheese": "cream-cheese",
    "butter": "butter",
    "yoghurt": "yogurt",
    "cream": "cream",
    "whipped cream": "cream",
    "sour cream": "sour-cream",
    # Meat & Seafood (halal — pork/bacon/ham intentionally excluded)
    "beef": "beef",
    "steak": "beef",
    "meat": "beef",
    "lamb": "lamb",
    "lamb chop": "lamb",
    "chicken": "chicken",
    "poultry": "chicken",
    "chicken breast": "chicken",
    "roast chicken": "chicken",
    "chicken wing": "chicken-wings",
    "turkey": "turkey",
    "pepperoni": "pepperoni",
    "sausage": "pepperoni",
    "salami": "pepperoni",
    "fish": "carp",
    "carp": "carp",
    "salmon": "salmon",
    "tuna": "tuna",
    "shrimp": "shrimp",
    "seaweed": "nori",
    # Bakery, Pasta & Grains
    "bread": "bread",
    "baguette": "bread",
    "steamed bread": "bread",
    "pocket bread": "lavash",
    "tortilla": "tortilla",
    "flour": "flour",
    "spaghetti": "spaghetti",
    "pasta": "spaghetti",
    "macaroni": "spaghetti",
    "noodle": "ramen-noodles",
    "rice": "rice",
    "oats": "oats",
    "wheat": "wheat",
    # Legumes
    "bean": "beans",
    "garbanzo": "chickpeas",
    "lentil": "red-lentils",
    # Herbs & Spices
    "ginger": "ginger",
    "parsley": "parsley",
    "herb": "parsley",
    "basil": "basil",
    "dill": "dill",
    "mint": "mint",
    "salt": "salt",
    # Oils, Condiments & Beverages
    "oil": "cooking-oil",
    "olive oil": "olive-oil",
    "tomato sauce": "tomato-paste",
    "honey": "honey",
    "sugar": "sugar",
    "chocolate": "dark-chocolate",
    "chocolate bar": "dark-chocolate",
    "coffee": "coffee",
    "tea": "tea",
}

# Aliases if running an optional custom-trained YOLO11 model (VISION_MODEL_MODE=custom)
CUSTOM_CLASS_ALIASES: Dict[str, str] = {
    "fish": "carp",
    "bell_pepper": "bell-pepper",
    "bell pepper": "bell-pepper",
    "small_pepper": "chili-pepper",
    "cauliflower": "cabbage",
    "mushroom": "mushrooms",
    "eggs": "egg",
    "tomatoes": "tomato",
    "potatoes": "potato",
    "onions": "onion",
    "carrots": "carrot",
    "cucumbers": "cucumber",
}


class IngredientVisionDetector:
    """Thread-safe lazy loader & runner for offline YOLOE-11m ingredient detection."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._model = None
        self._model_name: str = "unloaded"
        self._class_to_slug: Dict[str, str] = {}
        self._strict_whitelist: bool = True
        self._load_error: Optional[str] = None

    @property
    def is_loaded(self) -> bool:
        return self._model is not None

    @property
    def model_name(self) -> str:
        return self._model_name

    @property
    def load_error(self) -> Optional[str]:
        return self._load_error

    def _ensure_loaded(self) -> None:
        if self._model is not None:
            return
        with self._lock:
            if self._model is not None:
                return
            try:
                ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
                use_custom = (
                    os.environ.get("VISION_MODEL_MODE", "yoloe").strip().lower() == "custom"
                    and CUSTOM_MODEL_PATH.exists()
                )

                if use_custom:
                    from ultralytics import YOLO

                    model = YOLO(str(CUSTOM_MODEL_PATH))
                    self._model = model
                    self._model_name = "custom-yolo11-ingredients"
                    self._strict_whitelist = False
                    self._class_to_slug = {
                        str(name).strip().lower(): CUSTOM_CLASS_ALIASES.get(
                            str(name).strip().lower(),
                            str(name).strip().lower().replace("_", "-").replace(" ", "-"),
                        )
                        for name in model.names.values()
                    }
                else:
                    from ultralytics import YOLOE

                    model = YOLOE(str(YOLOE_PF_MODEL_PATH))
                    self._model = model
                    self._model_name = "yoloe-11l-pf"
                    self._strict_whitelist = True
                    self._class_to_slug = dict(YOLOE_PF_TO_SLUG)

                self._load_error = None
            except Exception as exc:
                self._load_error = str(exc)
                raise

    def detect_bytes(
        self,
        image_bytes: bytes,
        conf: float = 0.20,
        iou: float = 0.65,
        max_detections: int = 100,
    ) -> Dict[str, object]:
        self._ensure_loaded()

        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        width, height = image.size

        t0 = time.perf_counter()
        results = self._model.predict(
            source=image,
            conf=conf,
            iou=iou,
            agnostic_nms=True,
            max_det=max_detections,
            verbose=False,
        )
        inference_ms = round((time.perf_counter() - t0) * 1000.0, 1)

        detections: List[Dict[str, object]] = []
        best_by_slug: Dict[str, float] = {}

        if results:
            res = results[0]
            names = res.names or {}
            boxes = res.boxes
            if boxes is not None and len(boxes) > 0:
                xyxy_list = boxes.xyxy.tolist()
                conf_list = boxes.conf.tolist()
                cls_list = boxes.cls.tolist()

                for xyxy, score, cls_idx in zip(xyxy_list, conf_list, cls_list):
                    raw_label = str(names.get(int(cls_idx), "")).strip()
                    key = raw_label.lower()

                    if self._strict_whitelist:
                        slug = self._class_to_slug.get(key)
                        if not slug:
                            continue  # Filter out non-food objects cleanly
                    else:
                        slug = self._class_to_slug.get(
                            key, key.replace("_", "-").replace(" ", "-")
                        )

                    conf_pct = round(float(score) * 100.0, 1)
                    x1, y1, x2, y2 = xyxy
                    norm_bbox: Tuple[float, float, float, float] = (
                        round(max(0.0, min(1.0, x1 / max(width, 1))), 4),
                        round(max(0.0, min(1.0, y1 / max(height, 1))), 4),
                        round(max(0.0, min(1.0, x2 / max(width, 1))), 4),
                        round(max(0.0, min(1.0, y2 / max(height, 1))), 4),
                    )
                    detections.append(
                        {
                            "slug": slug,
                            "label": raw_label,
                            "confidence": conf_pct,
                            "bbox": list(norm_bbox),
                        }
                    )
                    if slug not in best_by_slug or conf_pct > best_by_slug[slug]:
                        best_by_slug[slug] = conf_pct

        detections.sort(key=lambda d: -float(d["confidence"]))
        detected_slugs = [
            slug for slug, _ in sorted(best_by_slug.items(), key=lambda kv: -kv[1])
        ]

        return {
            "modelName": self._model_name,
            "inferenceMs": inference_ms,
            "imageWidth": width,
            "imageHeight": height,
            "detectedSlugs": detected_slugs,
            "detections": detections,
        }


detector = IngredientVisionDetector()
