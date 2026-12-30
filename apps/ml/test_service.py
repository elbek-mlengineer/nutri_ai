"""Verification & smoke tests for the FastAPI ML service using real scenarios."""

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
    assert h.status == "ok", f"Unexpected health: {h}"
    print("Health check OK:", json.dumps(h.metrics, indent=2))

    scenarios = [
        (
            "Yagona mahsulot: pomidor (tomato)",
            ["tomato"],
        ),
        (
            "Kartoshka + tuxum + pomidor (potato, egg, tomato)",
            ["potato", "egg", "tomato"],
        ),
        (
            "Osh mahsulotlari (beef, rice, carrot, onion, cooking-oil, salt, cumin)",
            ["beef", "rice", "carrot", "onion", "cooking-oil", "salt", "cumin"],
        ),
        (
            "Almashtirish testi: mol go'shti yo'q, lekin qo'y go'shti bor (lamb, rice, carrot, onion)",
            ["lamb", "rice", "carrot", "onion"],
        ),
        (
            "Yengil nonushta (egg, tomato, onion, cooking-oil, salt)",
            ["egg", "tomato", "onion", "cooking-oil", "salt"],
        ),
    ]

    for label, slugs in scenarios:
        print(f"\n--- {label} ---")
        resp = predict(PredictRequest(ingredientSlugs=slugs, limit=6, minScore=0.10))
        assert len(resp.results) > 0, f"No results for {label}"
        slug_set = set(slugs)
        for rank, item in enumerate(resp.results, start=1):
            assert len(item.matchedSlugs) > 0, f"Zero-match leak in {label}: {item.titleUz}"
            assert slug_set.intersection(item.matchedSlugs), f"Invalid match in {label}: {item.titleUz}"
            subs_str = ""
            if item.substitutions:
                subs_str = " | Almashtirish: " + ", ".join(
                    f"{s.missing} -> {s.substitute}" for s in item.substitutions
                )
            print(
                f"  {rank}. {item.titleUz} ({item.titleEn}) — {item.mlScore}% "
                f"[mos: {item.matchedSlugs}, asosiy: {item.matchedPrimarySlugs}, "
                f"yetishmaydi: {len(item.missingRequiredSlugs)}]{subs_str}"
            )

    # Strict regression assertions for reported bugs
    tomato_resp = predict(PredictRequest(ingredientSlugs=["tomato"], limit=10, minScore=0.05))
    assert all("tomato" in r.matchedSlugs for r in tomato_resp.results), "Non-tomato dish leaked!"
    assert all("tomato" in r.matchedPrimarySlugs for r in tomato_resp.results[:5]), (
        "Top 5 tomato results must have tomato as a primary ingredient!"
    )

    pet_resp = predict(
        PredictRequest(ingredientSlugs=["potato", "egg", "tomato"], limit=20, minScore=0.05)
    )
    assert not any("kompot" in r.titleUz.lower() for r in pet_resp.results), (
        "Olchali kompot must NEVER appear for potato+egg+tomato!"
    )
    assert all(len(r.matchedPrimarySlugs) >= 1 for r in pet_resp.results[:5]), (
        "Top 5 potato+egg+tomato results must match at least one primary ingredient!"
    )
    print("\nAll ML assertions passed!")


if __name__ == "__main__":
    run_demo()
