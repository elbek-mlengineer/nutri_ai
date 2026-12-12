"""Quick smoke test for the FastAPI ML service using real Uzbek/international scenarios."""

from __future__ import annotations

import json
import sys
from pathlib import Path

# Ensure apps/ml is on sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from main import PredictRequest, health, predict, state


def run_demo() -> None:
    state.load()
    h = health()
    assert h["status"] == "ok", f"Unexpected health: {h}"
    print("Health check OK:", json.dumps(h["metrics"], indent=2))

    scenarios = [
        (
            "Osh mahsulotlari (beef, rice, carrot, onion, oil, salt, cumin)",
            ["beef", "rice", "carrot", "onion", "oil", "salt", "cumin"],
        ),
        (
            "Almashtirish testi: mol go'shti yo'q, lekin qo'y go'shti bor (lamb, rice, carrot, onion)",
            ["lamb", "rice", "carrot", "onion"],
        ),
        (
            "Yengil nonushta (egg, tomato, onion, oil, salt)",
            ["egg", "tomato", "onion", "oil", "salt"],
        ),
    ]

    for label, slugs in scenarios:
        print(f"\n--- {label} ---")
        resp = predict(PredictRequest(ingredientSlugs=slugs, limit=5, minScore=0.25))
        assert len(resp.results) > 0, f"No results for {label}"
        for rank, item in enumerate(resp.results, start=1):
            subs_str = ""
            if item.substitutions:
                subs_str = " | Almashtirish: " + ", ".join(
                    f"{s.missing} -> {s.substitute}" for s in item.substitutions
                )
            print(
                f"  {rank}. {item.titleUz} ({item.titleEn}) — {item.mlScore}% "
                f"[mos: {len(item.matchedSlugs)}, yetishmaydi: {item.missingRequiredSlugs}]{subs_str}"
            )


if __name__ == "__main__":
    run_demo()
