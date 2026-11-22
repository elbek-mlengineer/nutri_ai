# Recipe Finder (Smart Culinary AI)

> **"Discover what you can cook with the ingredients you already have."**

Recipe Finder is a complete, production-grade multilingual web application and administrative platform designed to eliminate food waste and answer the everyday kitchen question: *"What can I cook with the ingredients in my fridge?"*

The application supports authentic **Uzbek national cuisine** alongside **international cuisine**, featuring deterministic rule-based ingredient matching, kitchen-friendly cooking mode with timers and screen wake lock, dynamic serving scaling, private recipe notebooks with autosave, and a separate administrative portal.

---

## 1. System Architecture & Tech Stack

- **Monorepo Architecture**: `pnpm workspaces` separating concerns into `apps/*` and `packages/*`.
- **Frontend (Consumer App & Admin Portal)**: React 19, TypeScript, Tailwind CSS, Lucide Icons, TanStack Query, mobile-first responsive layout.
- **Backend REST API**: NestJS Modular Monolith, TypeScript, OpenAPI / Swagger documentation (`/api/docs`), Class-Validator DTOs, centralized exception handling.
- **Database**: PostgreSQL 16 managed via Prisma ORM, strict relational constraints, indexes, cascades, and seed migrations.
- **Authentication**:
  - **Consumers**: Dual Google OAuth & Telegram Login verification; refresh token rotation with token family replay protection.
  - **Administrators**: Dedicated email and password authentication with Argon2id hashing, rate limiting, and single-use 15-minute reset tokens.
- **Deterministic Rule-Based Matching Engine**:
  - **Full Match**: 100% of required ingredients present (optional ingredients do not downgrade match).
  - **Partial Match**: Missing exactly 1 or 2 required ingredients with explicit badges and missing ingredient labels.
  - Excludes recipes missing >2 required ingredients.
  - Smart Ranking formula with deterministic tie-breaking.
- **Dynamic Serving Scaler**: Proportional scaling of numeric quantities, decimals, fractions (e.g. 1/2), and qualitative notes ("to taste").
- **Interactive Cooking Mode**: Kitchen-counter friendly fullscreen step view, step progress persistence, Screen Wake Lock API ("Keep screen awake"), deadline-based step timer, and completion experience.
- **My Recipes**: 5-stage private recipe creation wizard with debounced autosave, optimistic conflict revision checks, and 7-day soft-delete recovery.

---

## 2. Monorepo Structure

```
nutri_ai/
├── apps/
│   ├── web/               # Consumer Web App (Vite + React, port 3000)
│   ├── admin/             # Administrator Portal (Vite + React, port 3001)
│   └── api/               # NestJS Modular REST API (port 4000)
├── packages/
│   ├── contracts/         # Shared TypeScript DTOs, interfaces, and enums
│   ├── database/          # Prisma schema, migrations, seed script, client wrapper
│   └── config/            # Base TypeScript, ESLint, and configuration presets
├── infra/
│   └── compose/           # docker-compose.yml (PostgreSQL 16 on port 5433)
├── docs/                  # Authoritative specifications and documentation
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DECISIONS.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_SPECIFICATION.md
│   ├── SECURITY.md
│   ├── UX_SPECIFICATION.md
│   ├── IMPLEMENTATION_PLAN.md
│   ├── ACCEPTANCE_CRITERIA.md
│   ├── TESTING_STRATEGY.md
│   ├── DEPLOYMENT.md
│   └── PROGRESS.md
├── .env.example
├── pnpm-workspace.yaml
├── package.json
└── README.md
```

---

## 3. Quick Start & Local Development

### Prerequisites
- Node.js >= 20 (Node.js 22 LTS recommended)
- pnpm >= 9 or 10 (`npm install -g pnpm`)
- Docker & Docker Compose

### Step 1: Start PostgreSQL Container
```bash
docker compose -f infra/compose/docker-compose.yml up -d
```
*Note: Starts PostgreSQL 16 on port 5433 (`127.0.0.1:5433`) to prevent collision with any existing host database.*

### Step 2: Install Workspace Dependencies & Build Contracts
```bash
pnpm install
pnpm --filter @recipe-finder/contracts run build
```

### Step 3: Run Database Migrations & Seeds
```bash
# Push schema to PostgreSQL
pnpm --filter @recipe-finder/database run db:push

# Seed authentic Uzbek & international recipes + canonical ingredients
pnpm --filter @recipe-finder/database run db:seed

# Bootstrap initial Superadmin account (Argon2id)
pnpm --filter @recipe-finder/database run bootstrap:admin
```

### Step 4: Run Automated Tests
```bash
# Runs Matching Engine, Serving Scaler, and Full API Flow integration tests
pnpm --filter @recipe-finder/api run test
```

### Step 5: Start Development Servers
```bash
# Terminal 1: NestJS API (port 4000)
pnpm --filter @recipe-finder/api run start:dev

# Terminal 2: Consumer Web App (port 3000)
pnpm --filter @recipe-finder/web run dev

# Terminal 3: Admin Portal (port 3001)
pnpm --filter @recipe-finder/admin run dev
```

---

## 4. Application Endpoints & Credentials

| Application | Local URL | Description | Default Credentials |
| :--- | :--- | :--- | :--- |
| **Consumer Web App** | `http://localhost:3000` | Public recipe search, ingredient matching, cooking mode, favorites, and profile | Google Login / One-click Demo Login |
| **Admin Portal** | `http://localhost:3001` | Dashboard metrics, recipe publishing, taxonomy, suggestions moderation, reports | `admin@recipefinder.uz` / `RecipeFinder2026!SecureAdmin` |
| **Backend REST API** | `http://localhost:4000/api/v1` | Contract-first REST API | Bearer JWT / Cookie |
| **Swagger / OpenAPI** | `http://localhost:4000/api/docs` | Interactive Swagger API documentation | Open |

---

## 5. Verification Results

- **Type Check**: `pnpm run typecheck` passes with **0 errors** across all 6 workspace packages.
- **Build**: `pnpm run build` succeeds for all apps (`apps/web`, `apps/admin`, `apps/api`, `packages/contracts`, `packages/database`).
- **Automated Tests**: **19/19 passing** (Vitest unit and full API integration tests).
- **Browser E2E Verification**:
  - Consumer app verified on `http://localhost:3000` (Search, Full/Partial match cards, serving scaling, Kitchen Cooking Mode, Wake Lock, step timer, and multilingual i18n switching).
  - Admin portal verified on `http://localhost:3001` (Argon2id login, real database metrics dashboard, recipes publication, canonical taxonomy, suggestion moderation, dataset import).

---

## 6. GitHub Pushes Notice

> ⚠️ **IMPORTANT**: In accordance with Autonomous Execution Rule #6, **GitHub pushes are the manual responsibility of the repository owner**. The agent never pushes code to remote Git repositories automatically.
