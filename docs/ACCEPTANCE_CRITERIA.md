# Acceptance Criteria & Verification Gates

The application is accepted only when all the following criteria are demonstrably verified:

## 1. Consumer Experience Acceptance
- [ ] **Public Homepage**: Renders cleanly, highlights popular Uzbek and international recipes, and provides a direct entry into the ingredient selector.
- [ ] **Ingredient Selection UX**: Search by typing Uzbek, Russian, or English names (e.g. `piyoz`, `luk`, `onion`); categories group ingredients logically; selected chips can be removed or cleared.
- [ ] **Deterministic Matching**:
  - Selecting `Eggs`, `Tomatoes`, `Cooking oil` finds Omelette/Shakshuka as **Full Match** (0 missing required).
  - Selecting `Rice`, `Beef`, `Carrots`, `Cooking oil` (without Onions) displays Uzbek Palov as **Partial Match** (Missing: 1 ingredient — Onion).
  - Recipes missing >2 required ingredients are excluded from default results.
- [ ] **Search Filters & Sorting**:
  - Filter by Full vs Partial match.
  - Filter by Uzbek National vs International.
  - Filter by max preparation time (<=30m, <=60m).
  - Filter by difficulty (Easy, Medium, Hard).
  - Sort by Smart Ranking, Relevance, Rating, and Time.
- [ ] **Serving Scaler**: Adjusting servings from 4 to 2 on a recipe scales quantities precisely (e.g., 400g rice -> 200g rice; qualitative strings like "to taste" remain intact).
- [ ] **Cooking Mode & Sessions**:
  - Dedicated kitchen-friendly step-by-step view with large touch controls.
  - Progress tracks completed steps and resumes exactly where left off upon reload.
  - Active cooking timer functions accurately with Start/Pause/Reset.
  - "Keep screen awake" Wake Lock API toggles when supported.
  - Completion screen updates session status to `COMPLETED` and allows optional rating.
- [ ] **My Recipes**:
  - 5-stage creation wizard allows creating private drafts.
  - Autosaves revisions safely to the server.
  - Private recipes are isolated to the creator and never exposed publicly.
- [ ] **Multilingual Support**: Switching between Uzbek, Russian, and English translates all UI text instantly.

## 2. Administrative Portal Acceptance
- [ ] **Secure Authentication**: Admin login enforces rate limiting and verifies Argon2id password hash. Superadmin account is seeded securely.
- [ ] **Real Dashboard Metrics**: Displays genuine counts of total recipes, published recipes, pending suggestions, and unresolved reports directly from PostgreSQL.
- [ ] **Recipe Publishing Lifecycle**: Admin can create drafts, edit structured ingredients, manage steps, preview, publish, and archive recipes.
- [ ] **Ingredient Taxonomy & Suggestion Moderation**: Admin can approve user-suggested ingredients, merge them as aliases, or reject them.
- [ ] **Dataset Import Workflow**: Admin can upload JSON/CSV datasets, preview validated items and warnings, and commit them as DRAFT recipes.
- [ ] **Error Report Handling**: Admin can view user reports and update their status with resolution notes.

## 3. Engineering & Security Acceptance
- [ ] **No Secrets Exposed**: `.env.example` provides templates; no actual keys or passwords are committed to Git.
- [ ] **TypeScript & Linting**: Monorepo builds cleanly with zero TypeScript errors.
- [ ] **Relational Integrity**: Foreign keys, cascades, unique constraints, and check constraints prevent corrupted data states.
- [ ] **Automated Tests**: Unit tests cover matching engine logic, serving calculations, and authentication; integration tests verify API endpoints.
