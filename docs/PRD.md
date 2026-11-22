# Recipe Finder — Product Requirements Document (PRD)

## 1. Executive Summary
**Recipe Finder** is a modern, multilingual web application with a core product promise:
> *"Discover what you can cook with the ingredients you already have."*

The application enables home cooks and food enthusiasts to select ingredients they currently have on hand, then instantly discovers recipes they can prepare—prioritizing full matches, identifying near matches (missing 1–2 required ingredients), and scaling quantities dynamically to serving sizes. The platform highlights authentic Uzbek national cuisine alongside a diverse catalog of international dishes, with localized experiences in Uzbek (O'zbekcha), Russian (Русский), and English.

---

## 2. Target Audience & Personas
1. **Home Cooks & Busy Professionals**: Need quick ideas for dinner based on whatever is left in their fridge or pantry.
2. **Lovers of Uzbek & Regional Cuisine**: Want authentic recipes for Palov, Somsa, Sho'rva, Manti, Mastava, Dimlama, Tuxum barak with exact proportions and cooking guides.
3. **Novice Cooks**: Appreciate step-by-step interactive cooking mode with timers, wake-lock screen retention, and clear missing-ingredient cues.
4. **Recipe Curators & Admins**: Food specialists managing canonical ingredient taxonomies, recipe versions, translations, dataset imports, and moderation queues.

---

## 3. Core Functional Requirements

### 3.1 Ingredient Selection & Catalog
- **Canonical Ingredient Graph**: Unified canonical ingredient entities with localized names (`uz`, `ru`, `en`), approved aliases/synonyms, transliterations (e.g. *piyoz / luk / onion*), categories (Vegetables, Meats, Dairy, Grains, etc.), and status.
- **Smart Ingredient Selector**: Search-as-you-type, category browsing, popular quick-select chips, multi-select tags, clear all, and responsive tray.
- **No Inventory Overhead**: Users only select ingredient presence; no measurement tracking (grams, pieces) at search time.
- **Ingredient Suggestions**: Users can suggest missing ingredients. Suggestions go into an admin review queue (`PENDING` -> `APPROVED` / `MERGED` / `REJECTED`).

### 3.2 Recipe Matching Engine
- **Deterministic Rule-Based Matching**:
  - **Full Match**: All required canonical ingredients are present in the user's selection (subject to staple pantry rules if enabled).
  - **Partial Match**: Missing exactly 1 or 2 required ingredients. Missing ingredients are explicitly flagged with badge & counts.
  - Optional ingredients do not downgrade a Full Match.
- **Classification Axes**:
  - `REQUIRED` vs `OPTIONAL`
  - `PRIMARY` vs `AUXILIARY`
- **Smart Ranking & Deterministic Sorting**:
  - Smart Ranking Score = Match completeness, missing required count, primary ingredient coverage, recipe quality/ratings, and tie-breaking by recipe ID.
  - Sorting options: Smart Ranking, Matching Relevance, Rating, Total Time.
- **Four Core MVP Filters**:
  1. Match Status: Full vs Partial
  2. Cuisine Scope: Uzbek National vs International
  3. Total Preparation/Cooking Time (e.g. <=30m, <=60m, any)
  4. Difficulty: Easy, Medium, Hard
- **Pagination**: 6 initial results per match type, "Load More" adds 6, stable server-side keys.

### 3.3 Recipe Experience & Detail
- Localized titles, descriptions, cuisine, times, difficulty, structured quantities, step-by-step instructions with photos.
- **Dynamic Serving Scaling**: Base servings scale ingredient amounts cleanly; supports numeric, ranges, and qualitative ("to taste").
- **Kitchen-Friendly Cooking Mode**: Large step view, step completion tracking, optional Screen Wake Lock API, single active cooking timer (start/pause/reset/adjust), and safe session persistence.
- **Cooking Sessions & Lifecycle**: Persistent session state (`ACTIVE`, `COMPLETED`, `CANCELLED`, `EXPIRED`). One active session per recipe/user. 30-day active timeout, 90-day retention.
- **Completion Experience**: Step summary, optional star rating (1–5), optional favorite action.
- **Public & SEO Access**: Public recipes visible without login, localized slugs, hreflang, OpenGraph metadata, structured JSON-LD data.

### 3.4 User Personalization & Private Recipes
- **Favorites**: Add/remove public recipes, search, sort, filter.
- **Ratings**: 1 to 5 stars, one per public recipe per user, auto-aggregating average and count.
- **Search History**: User toggleable (ON/OFF), up to 100 entries, re-run with live catalog matching, single/all deletion.
- **My Recipes (Private Recipes)**:
  - 5-stage creation wizard: Basic info -> Ingredients & Quantities -> Cooking steps -> Media & Metadata -> Preview & Finalize.
  - Lifecycle: `DRAFT` / `READY`.
  - Hybrid autosave: debounced server sync, conflict detection, local recovery cache.
  - Strictly private: isolated from public search, indexing, and community feed.

### 3.5 Administration & Operations
- Separate administrative interface (`/admin`).
- Role-Based Access Control: `USER`, `ADMIN`, `SUPER_ADMIN`.
- Superadmin bootstrap script / seed procedure.
- Recipe CRUD & version-safe publication snapshots.
- Canonical ingredient taxonomy management & synonym merging.
- Ingredient suggestion approval queue.
- User error report management (recipe inaccuracies, translations, missing items).
- Dataset import pipeline: CSV/JSON upload, validation, duplicate detection, batch preview, and draft-only import.
- Multilingual translation review queue with provider-swappable AI translation adapter.
- Media review & Cloudflare R2 / local S3-compatible storage pipeline.
- Audit logs for administrative actions.

---

## 4. Non-Functional Requirements
- **Performance**: Sub-100ms API matching queries on typical catalog sizes, optimized index scans, zero N+1 database queries.
- **Security**: Argon2id password hashing for admins, Google & Telegram cryptographic verification for consumers, secure HTTP-only cookies, JWT refresh token rotation with replay detection, CSRF protection, OWASP input sanitization, least-privilege RBAC.
- **Reliability & Concurrency**: PostgreSQL ACID transactions, optimistic lock/revision tracking for recipe drafts and cooking sessions.
- **Accessibility**: WCAG 2.2 AA target, high contrast palette, focus indicators, keyboard-accessible modals and trays, screen-reader semantic landmarks.
- **Internationalization**: 100% UI coverage in Uzbek (`uz`), Russian (`ru`), and English (`en`), with browser auto-detection and persistent user preference.
