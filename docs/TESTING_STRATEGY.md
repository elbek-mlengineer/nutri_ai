# Testing Strategy & Test Automation Plan

## 1. Multi-Tier Testing Pyramid

```
                       / \
                      /   \   E2E Browser Tests
                     / E2E \  (Playwright / Antigravity Browser)
                    /-------\
                   /         \   Integration Tests
                  /  Integ    \  (Supertest + PostgreSQL)
                 /-------------\
                /               \   Unit Tests
               /      Unit       \  (Vitest / Jest: Matching Engine, DTOs, Scaler)
              /-------------------\
```

---

## 2. Unit Testing Strategy

### 2.1 Core Matching Engine
- **Full Match Scenarios**: Ensure that when a user has all required ingredients, `matchType` evaluates to `FULL_MATCH` and `missingCount` is 0.
- **Partial Match Scenarios**: Missing 1 required ingredient -> `PARTIAL_MATCH` (missing: 1); missing 2 required ingredients -> `PARTIAL_MATCH` (missing: 2).
- **Excluded Scenarios**: Missing 3+ required ingredients -> excluded from results.
- **Optional Ingredients**: Missing an optional ingredient (e.g. coriander garnish) never converts a Full Match to a Partial Match.
- **Primary vs Auxiliary Axes**: Test that missing a primary ingredient is prioritized and penalizes smart ranking score proportionally.
- **Transliteration & Synonyms**: Ensure `luk` matches `onion`, `piyoz` matches `onion`, and `kartoshka` matches `potato`.

### 2.2 Serving Scaler Logic
- Decimal values: 500g at 4 servings -> 250g at 2 servings.
- Fractional values: 1/2 tsp at 4 servings -> 1/4 tsp at 2 servings.
- Qualitative values: "to taste", "pinch" remain unaltered.

### 2.3 Cooking Timer & Session Lifecycle
- Deadline calculation based on epoch timestamps rather than interval counts.
- Session state machine transitions (`ACTIVE` -> `COMPLETED`, `ACTIVE` -> `CANCELLED`).

---

## 3. Integration Testing Strategy

- **Prisma Schema Constraints**:
  - Test unique constraint on `(userId, recipeId)` in `Favorite`.
  - Test unique constraint on `(userId, recipeId)` in `RecipeRating`.
  - Test one active cooking session rule.
- **NestJS Auth Guards & RBAC**:
  - Unauthenticated requests to protected endpoints return `401 Unauthorized`.
  - Consumer user token accessing `/api/v1/admin/*` returns `403 Forbidden`.
  - IDOR prevention: User A attempting to update User B's `PrivateRecipe` returns `403 Forbidden` or `404 Not Found`.

---

## 4. End-to-End & Browser Verification Strategy

- Automated E2E verification test script validating:
  1. Public catalog access and recipe detail viewing.
  2. Ingredient selection and matching query execution.
  3. Filter application (Uzbek vs International, prep time).
  4. Dynamic serving scaling verification in DOM.
  5. Cooking Mode step progression and completion.
  6. Admin login, dashboard metric rendering, and recipe draft creation.
