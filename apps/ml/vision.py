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
    "rib": "beef",
    "meatball": "minced-beef",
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
                    os.environ.get("VISION_MODEL_MODE", "custom").strip().lower() == "custom"
                    and CUSTOM_MODEL_PATH.exists()
                )

                if use_custom:
                    from ultralytics import YOLO

                    model = YOLO(str(CUSTOM_MODEL_PATH))
                    self._model = model
                    self._model_name = f"custom-yolo11m-{len(model.names)}cls"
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

    @staticmethod
    def _box_iou(a: Tuple[float, float, float, float], b: Tuple[float, float, float, float]) -> float:
        ix1 = max(a[0], b[0])
        iy1 = max(a[1], b[1])
        ix2 = min(a[2], b[2])
        iy2 = min(a[3], b[3])
        iw = max(0.0, ix2 - ix1)
        ih = max(0.0, iy2 - iy1)
        inter = iw * ih
        if inter <= 0.0:
            return 0.0
        area_a = max(0.0, (a[2] - a[0]) * (a[3] - a[1]))
        area_b = max(0.0, (b[2] - b[0]) * (b[3] - b[1]))
        union = area_a + area_b - inter
        return inter / union if union > 0.0 else 0.0

    @classmethod
    def _merge_nms(
        cls,
        raw_dets: List[Dict[str, object]],
        iou_thresh: float = 0.48,
        same_slug_iou_thresh: float = 0.35,
    ) -> List[Dict[str, object]]:
        """Cross-tile class-agnostic + same-slug NMS keeping highest confidence boxes."""
        ordered = sorted(raw_dets, key=lambda d: -float(d["confidence"]))
        kept: List[Dict[str, object]] = []
        for cand in ordered:
            c_box = tuple(cand["bbox"])  # type: ignore[arg-type]
            c_slug = str(cand["slug"])
            suppressed = False
            for prev in kept:
                p_box = tuple(prev["bbox"])  # type: ignore[arg-type]
                overlap = cls._box_iou(c_box, p_box)
                if overlap >= iou_thresh or (str(prev["slug"]) == c_slug and overlap >= same_slug_iou_thresh):
                    suppressed = True
                    break
            if not suppressed:
                kept.append(cand)
        return kept

    def detect_bytes(
        self,
        image_bytes: bytes,
        conf: float = 0.35,
        iou: float = 0.65,
        max_detections: int = 100,
        sliced: bool = True,
    ) -> Dict[str, object]:
        self._ensure_loaded()

        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        width, height = image.size

        # Build views: full image + 2x2 overlapping zoomed quadrants (SAHI-style)
        views: List[Tuple[Image.Image, Tuple[float, float, float, float]]] = [
            (image, (0.0, 0.0, 1.0, 1.0))
        ]
        if sliced and width >= 200 and height >= 200:
            tile_coords = [
                (0.0, 0.0, 0.60, 0.60),  # top-left
                (0.40, 0.0, 1.0, 0.60),  # top-right
                (0.0, 0.40, 0.60, 1.0),  # bottom-left
                (0.40, 0.40, 1.0, 1.0),  # bottom-right
            ]
            for tx1, ty1, tx2, ty2 in tile_coords:
                crop = image.crop(
                    (
                        int(round(tx1 * width)),
                        int(round(ty1 * height)),
                        int(round(tx2 * width)),
                        int(round(ty2 * height)),
                    )
                )
                views.append((crop, (tx1, ty1, tx2, ty2)))

        t0 = time.perf_counter()
        results = self._model.predict(
            source=[v[0] for v in views],
            conf=conf,
            iou=iou,
            # IMPORTANT: keep agnostic_nms=False here so non-food boxes (tray, bowl,
            # plate, container) never suppress real food boxes (e.g. meat) before
            # whitelist filtering! Cross-class food NMS runs right after filtering.
            agnostic_nms=False,
            max_det=max_detections,
            verbose=False,
        )
        inference_ms = round((time.perf_counter() - t0) * 1000.0, 1)

        raw_detections: List[Dict[str, object]] = []

        for (view_img, (vx1, vy1, vx2, vy2)), res in zip(views, results):
            vw, vh = view_img.size
            tile_w_norm = vx2 - vx1
            tile_h_norm = vy2 - vy1
            names = res.names or {}
            boxes = res.boxes
            if boxes is None or len(boxes) == 0:
                continue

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

                # Map tile-local pixel coordinates back to global [0..1] normalized coords
                gx1 = vx1 + (x1 / max(vw, 1)) * tile_w_norm
                gy1 = vy1 + (y1 / max(vh, 1)) * tile_h_norm
                gx2 = vx1 + (x2 / max(vw, 1)) * tile_w_norm
                gy2 = vy1 + (y2 / max(vh, 1)) * tile_h_norm

                norm_bbox = [
                    round(max(0.0, min(1.0, gx1)), 4),
                    round(max(0.0, min(1.0, gy1)), 4),
                    round(max(0.0, min(1.0, gx2)), 4),
                    round(max(0.0, min(1.0, gy2)), 4),
                ]
                raw_detections.append(
                    {
                        "slug": slug,
                        "label": raw_label,
                        "confidence": conf_pct,
                        "bbox": norm_bbox,
                    }
                )

        detections = self._merge_nms(raw_detections)

        best_by_slug: Dict[str, float] = {}
        for det in detections:
            slug = str(det["slug"])
            conf_pct = float(det["confidence"])
            if slug not in best_by_slug or conf_pct > best_by_slug[slug]:
                best_by_slug[slug] = conf_pct

        detected_slugs = [
            slug for slug, _ in sorted(best_by_slug.items(), key=lambda kv: -kv[1])
        ]

        return {
            "modelName": f"{self._model_name}-2x2" if sliced else self._model_name,
            "inferenceMs": inference_ms,
            "imageWidth": width,
            "imageHeight": height,
            "detectedSlugs": detected_slugs,
            "detections": detections,
        }


detector = IngredientVisionDetector()
