# Architectural Decision Records (ADRs)

## ADR-001: Monorepo Structure with pnpm Workspaces
- **Status**: Approved / Adopted
- **Context**: The application encompasses consumer frontend, admin portal, backend API, shared contracts/DTOs, and Prisma database schema. We need cohesive type safety across backend and frontends without publishing private packages to an external registry.
- **Decision**: Adopt pnpm workspaces with directories `apps/web`, `apps/admin`, `apps/api`, `packages/contracts`, `packages/database`, `packages/ui`, and `packages/config`.
- **Consequences**: Fast local builds, shared TypeScript contracts eliminating DTO drift, single version of dependencies across workspaces.

---

## ADR-002: Dual Authentication Paradigm (Consumer vs Admin)
- **Status**: Approved / Adopted
- **Context**: Consumer audience in Central Asia and globally heavily uses Google and Telegram for identity. Administrators require strict enterprise credentials with password audits, IP logging, and session revocation.
- **Decision**:
  - Consumers authenticate via Google OAuth 2.0 (ID token verification via `google-auth-library`) or Telegram Login Widget (HMAC-SHA256 signature verification with bot token). Consumers can link both providers to one account.
  - Administrators authenticate via email and password using `argon2id` hashing with rate-limited endpoints.
  - Superadmin accounts are bootstrapped strictly via an explicit CLI/seed script (`scripts/bootstrap-superadmin.ts`); no public superadmin registration endpoint exists.
- **Consequences**: High consumer conversion with zero password management for users; strong, auditable perimeter for administrative controls.

---

## ADR-003: Deterministic Rule-Based Matching over Premature ML
- **Status**: Approved / Adopted
- **Context**: Section 43 of the master prompt requires deterministic, rule-based matching for MVP. Machine learning is deferred to ML V1/V2.
- **Decision**: Implement a pure relational and algorithmic matching engine in NestJS:
  - Evaluation of `REQUIRED` vs `OPTIONAL` and `PRIMARY` vs `AUXILIARY` ingredients.
  - Identification of Full Matches (0 missing required) and Partial Matches (exactly 1 or 2 missing required).
  - Smart Ranking formula combining completeness, missing count, primary ingredient coverage, and rating scores.
- **Consequences**: Sub-millisecond execution, complete transparency ("why did this match?"), predictable sorting and pagination, zero dependency on external vector databases or Python ML runtimes for core MVP operations.

---

## ADR-004: Kitchen-Friendly Cooking Mode & Session Persistence
- **Status**: Approved / Adopted
- **Context**: Home cooks have wet or messy hands while preparing food; navigating multi-page recipes causes frustration and loss of progress.
- **Decision**:
  - Step-by-step view with large touch targets, step completion tracking, and persistent session state in PostgreSQL (`CookingSession`).
  - Screen Wake Lock API integration where supported to keep screens lit.
  - Single active cooking timer with deadline-based expiration (restorable across page reloads without relying on fragile JavaScript `setInterval` drift).
  - Lifecycle: `ACTIVE` -> `COMPLETED` / `CANCELLED` / `EXPIRED` (30 days inactivity limit).
- **Consequences**: Resilience against accidental reloads, tab closing, or mobile sleep; reliable kitchen UX.

---

## ADR-005: Private Personal Recipes (My Recipes) Isolation
- **Status**: Approved / Adopted
- **Context**: Users want to record their family recipes or meal notes privately.
- **Decision**: `PrivateRecipe` records have strict `userId` foreign keys, are excluded from the public catalog, matching engine, sitemaps, and search engines.
- **Consequences**: Zero accidental leakage of private culinary notes or personal data; full compliance with privacy-by-design.

---

## ADR-006: Local Infrastructure & Dedicated PostgreSQL Port
- **Status**: Approved / Adopted
- **Context**: Port 5432 is already occupied by a host PostgreSQL service. Local development needs isolated, reproducible Docker Compose containerization for PostgreSQL.
- **Decision**: Run Docker Compose on port 5433 (`127.0.0.1:5433:5432`) with database `recipe_finder` and credentials `postgres:postgres`.
- **Consequences**: No port collision with existing local database instances; guaranteed clean test environment.
