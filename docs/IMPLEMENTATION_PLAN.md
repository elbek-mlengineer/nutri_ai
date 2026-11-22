# Master Implementation Plan & Traceability Matrix

## 1. Traceability Matrix

| Req ID | Feature / Module | Spec Section | Responsible App / Package | DB Requirements | API Endpoints | Security & Auth | Tests | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-01** | Monorepo Workspace & Infra | §4, §5 | Root, packages/* | PostgreSQL on Docker (port 5433) | N/A | Environment isolation | Workspace build, typecheck | In Progress |
| **REQ-02** | Consumer Auth (Google, Telegram) | §7 | `apps/api` (AuthModule), `apps/web` | `User`, `AuthIdentity`, `UserSession` | `/api/v1/auth/*` | Provider HMAC & token validation, token rotation | Unit & Integration tests | Planned |
| **REQ-03** | Admin Auth & RBAC | §6, §8 | `apps/api` (AdminModule), `apps/admin` | `AdminUser`, `AuditLog` | `/api/v1/admin/auth/*` | Argon2id, rate limiting, no public registration | Unit & Integration tests | Planned |
| **REQ-04** | Canonical Ingredient Taxonomy | §9 | `apps/api` (IngredientModule), `apps/web` | `Ingredient`, `IngredientCategory`, `IngredientAlias` | `/api/v1/ingredients/*` | Public read, admin-only write | Unit test on alias & normalization | Planned |
| **REQ-05** | Smart Ingredient Selector UX | §10 | `apps/web` (SearchPage) | N/A | `/api/v1/ingredients/*` | Input validation | Component & E2E tests | Planned |
| **REQ-06** | Recipe Catalog & Quantities | §11 | `apps/api` (RecipeModule), `packages/database` | `PublicRecipe`, `RecipeIngredient`, `RecipeStep` | `/api/v1/recipes/*` | Public read, version snapshots | Data integrity tests | Planned |
| **REQ-07** | Deterministic Matching Engine | §12 | `apps/api` (RecipeModule) | `RecipeIngredient` (Primary/Required) | `/api/v1/recipes/match` | Strict rule engine (0 missing vs 1-2 missing) | Unit tests (100% coverage on edge cases) | Planned |
| **REQ-08** | Search UX, History & Filters | §13, §14 | `apps/web`, `apps/api` | `SearchHistory` | `/api/v1/search-history/*` | Consent toggle, 100 max entries | Integration test | Planned |
| **REQ-09** | Recipe Detail & Serving Scaling | §15 | `apps/web` | Public schema | `/api/v1/recipes/:id` | Publicly indexable, clean scaling | Unit test scaling logic | Planned |
| **REQ-10** | Kitchen Cooking Mode & Sessions | §16, §17 | `apps/web`, `apps/api` (CookingModule) | `CookingSession` | `/api/v1/cooking-sessions/*` | One active session per recipe/user | Session lifecycle tests | Planned |
| **REQ-11** | Ratings & Favorites | §19 | `apps/api`, `apps/web` | `RecipeRating`, `Favorite` | `/api/v1/favorites/*`, `/api/v1/recipes/:id/rate` | Unique per user/recipe constraints | Integration test | Planned |
| **REQ-12** | My Recipes (Private Recipes) | §20 | `apps/api`, `apps/web` | `PrivateRecipe`, `PrivateRecipeIngredient`, `PrivateRecipeStep` | `/api/v1/my-recipes/*` | Strict userId isolation, autosave revision checks | Privacy & E2E tests | Planned |
| **REQ-13** | Admin Portal & Dashboard | §22 | `apps/admin`, `apps/api` | All admin models | `/api/v1/admin/*` | Role guard (ADMIN / SUPER_ADMIN) | E2E & API tests | Planned |
| **REQ-14** | Dataset Import Pipeline | §23 | `apps/api`, `apps/admin` | `ImportBatch` | `/api/v1/admin/imports/*` | CSV/JSON validation, draft-only commit | Unit test import parser | Planned |
| **REQ-15** | Multilingual & Translation | §24 | `apps/web`, `apps/admin`, `packages/contracts` | `RecipeTranslation` | i18n dictionaries, AI translation adapter | Unapproved translations hidden from public | Translation pipeline test | Planned |
| **REQ-16** | SEO, Slugs & Public Routes | §25 | `apps/web` | `RecipeSlugHistory` | `/api/v1/recipes/:slug` | Localized slugs, hreflang, structured JSON-LD | SEO validation tests | Planned |
| **REQ-17** | In-App Notifications & Reports | §28 | `apps/api`, `apps/web` | `Notification`, `ErrorReport` | `/api/v1/notifications/*`, `/api/v1/error-reports` | User ownership check | Integration tests | Planned |
| **REQ-18** | End-to-End Verification & Audit | §39, §40 | All | All | All | Complete security, a11y, responsive verification | Full Playwright/Vitest verification | Planned |

---

## 2. Implementation Phases & Milestones

- **Phase 1: Workspace & Foundation**: Monorepo scaffolding, PostgreSQL Docker Compose on port 5433, Prisma schema, NestJS API setup, Web & Admin apps initialization, shared contracts and UI packages.
- **Phase 2: Database Schema & Core Data Seed**: Complete Prisma migration, rich Uzbek & international seed recipes (Palov, Somsa, Sho'rva, Manti, Mastava, Dimlama, Omelette, Pasta, etc.), canonical ingredients taxonomy.
- **Phase 3: Backend API & Matching Engine**: NestJS modules (Auth, Ingredients, Recipes, Cooking, MyRecipes, Admin, Notifications), deterministic matching engine with 100% unit test coverage.
- **Phase 4: Consumer Web Application**:
  - Global navigation (Sidebar desktop, Bottom nav mobile).
  - Search page with Hybrid Smart Ingredient Selector.
  - Search results with Full & Partial Match cards.
  - Recipe Detail with dynamic serving scaling.
  - Kitchen Cooking Mode with step progress, wake lock, and cooking timer.
  - Cooking completion screen with optional rating and favorite action.
  - My Recipes 5-stage creation wizard with autosave.
  - Favorites, Search History, and Profile & Settings.
- **Phase 5: Administration Web Portal**:
  - Admin login with Argon2id credentials.
  - Metrics Dashboard with real database stats.
  - Recipe management & publishing workflow.
  - Ingredient taxonomy editor & synonym merger.
  - Ingredient suggestions review queue.
  - Error reports resolution queue.
  - Dataset import system (CSV/JSON upload, preview, commit to draft).
- **Phase 6: Multilingual UI & Internationalization**: Uzbek (`uz`), Russian (`ru`), English (`en`) full UI coverage.
- **Phase 7: Comprehensive Automated & Manual Verification**: Unit, integration, E2E tests, browser checks, accessibility validation.
