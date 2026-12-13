"""Bake YOLO-World ingredient text embeddings into a standalone fast .pt model.

After running this once, `apps/ml/artifacts/yolov8s-worldv2-ingredients.pt`
contains all ingredient class embeddings directly inside the weights:
  - No CLIP download or loading at runtime
  - ~0.5s model startup instead of waiting for CLIP
  - ~300ms CPU inference per photo
"""

from __future__ import annotations

from pathlib import Path

from ultralytics import YOLO, YOLOWorld

from vision import ARTIFACT_DIR, BAKED_WORLD_MODEL_PATH, PROMPT_TO_SLUG, WORLD_MODEL_PATH


def main() -> None:
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
    prompts = list(PROMPT_TO_SLUG.keys())
    print(f"Loading {WORLD_MODEL_PATH} and baking {len(prompts)} ingredient classes...")
    model = YOLOWorld(str(WORLD_MODEL_PATH))
    model.set_classes(prompts)
    model.save(str(BAKED_WORLD_MODEL_PATH))
    print(f"Saved baked YOLO model to: {BAKED_WORLD_MODEL_PATH}")

    # Verify loading the baked model with standard YOLO() (no CLIP required)
    verify = YOLO(str(BAKED_WORLD_MODEL_PATH))
    print(f"Verified standalone load: {len(verify.names)} classes ready!")


if __name__ == "__main__":
    main()
