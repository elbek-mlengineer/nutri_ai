# Recipe Finder — System Architecture

## 1. High-Level Architecture Overview

Recipe Finder is architected as a modular monorepo using **pnpm workspaces**, separating concerns into consumer applications, administrative applications, backend services, and shared libraries:

```
                            +-------------------------------------+
                            |             CLIENT TIER             |
                            +-------------------------------------+
                            |                                     |
               +------------+------------+           +------------+------------+
               |        apps/web         |           |        apps/admin       |
               | (Consumer App: React/   |           | (Admin Portal: React/   |
               |  Tailwind/shadcn/Vite/  |           |  Tailwind/shadcn/Vite/  |
               |  TanStack Query/i18n)   |           |  TanStack Query/i18n)   |
               +------------+------------+           +------------+------------+
                            |                                     |
                            +------------------+------------------+
                                               |
                                               v HTTP/REST (JSON)
                                    /api/v1 (CORS, Rate Limit, Auth)
                            +-------------------------------------+
                            |            BACKEND TIER             |
                            |             (apps/api)              |
                            |       NestJS Modular Monolith       |
                            +-------------------------------------+
                            | Controllers, Services, Guards, DTOs |
                            | AuthModule (Google, Telegram, Admin)|
                            | IngredientModule (Catalog, Search)  |
                            | RecipeModule (Matching Engine)      |
                            | CookingModule (Sessions, Timer)     |
                            | MyRecipeModule (Wizard, Autosave)   |
                            | AdminModule (Review, Import, Audit) |
                            | MediaModule (Cloudflare R2 / S3)    |
                            | NotificationModule & ErrorReports   |
                            +-------------------------------------+
                                       |              |
                    Prisma ORM Client  |              | S3 API
                                       v              v
                            +----------------+ +------------------+
                            |   PostgreSQL   | |  Cloudflare R2   |
                            | (Docker/Port   | |  (Media Objects, |
                            |  5433, ACID)   | |   Image Storage) |
                            +----------------+ +------------------+
```

---

## 2. Monorepo Structure

```
recipe-finder/
├── apps/
│   ├── web/               # Consumer web application (React, Vite, Tailwind CSS, TanStack Query)
│   ├── admin/             # Administrator dashboard (React, Vite, Tailwind CSS, Lucide, Charts)
│   └── api/               # NestJS REST API modular monolith
├── packages/
│   ├── contracts/         # Shared TypeScript DTOs, interfaces, API route contracts, enums
│   ├── database/          # Prisma schema, migrations, seed scripts, client wrapper
│   ├── ui/                # Shared UI primitives, Tailwind presets, design system tokens
│   └── config/            # Shared ESLint, Prettier, TypeScript base configurations
├── infra/
│   └── compose/           # docker-compose.yml for local PostgreSQL & dev services
├── docs/                  # Authoritative architectural and operational documentation
├── scripts/               # Operational utilities (superadmin bootstrap, dataset validation)
├── package.json           # Root workspace configuration
├── pnpm-workspace.yaml    # Monorepo workspace definitions
└── README.md
```

---

## 3. Technology Choices & Justification

| Layer | Technology | Justification |
| :--- | :--- | :--- |
| **Package Management** | `pnpm` workspaces | Strict dependency resolution, fast hard-linked store, native monorepo workspace protocol (`workspace:*`). |
| **Backend Framework** | `NestJS` (Node.js 22 + TypeScript) | Enterprise-grade modular monolith architecture, native dependency injection, decorators for Swagger/OpenAPI, class-validator DTOs, built-in guards/interceptors. |
| **Database & ORM** | `PostgreSQL 16` + `Prisma ORM` | Strong relational integrity, foreign key cascades, unique constraints, jsonb query support, typed migration tracking. |
| **Consumer Frontend** | `React 18/19`, `Vite`, `React Router` | Fast client HMR, modular routing, responsive UI, clean state management. |
| **Styling & Components**| `Tailwind CSS`, `shadcn/ui`, `lucide-react` | Accessible headless primitives (Radix UI under the hood), customizable token system (Natural Green, Warm Cream, Terracotta Gold). |
| **Server State & Cache**| `TanStack Query (React Query)` | Query deduplication, background re-fetching, optimistic updates, cache invalidation. |
| **Authentication** | Dual Identity Engine | Google OAuth 2.0 & Telegram Login widget for consumers; Argon2id email/password with single-use reset tokens for administrators. |
| **Object Storage** | `Cloudflare R2` (S3 API compatible) | Zero egress fees, fast global delivery, private/public bucket separation. Local mock driver for offline testing. |

---

## 4. Matching Engine Architecture

The core value proposition relies on rule-based ingredient matching:

```mermaid
flowchart TD
    UserSelection["User Selected Ingredients (Canonical IDs)"] --> Engine["Matching Engine (/api/v1/recipes/match)"]
    Catalog["Published Recipes with Canonical RecipeIngredients"] --> Engine
    
    subgraph EvaluationPerRecipe["Per-Recipe Evaluation"]
        ReqCheck{"Are ALL Required Ingredients in User Selection?"}
        ReqCheck -- Yes --> FullMatch["Full Match (Completeness: 100%)"]
        ReqCheck -- No --> CountMissing["Count Missing Required Ingredients"]
        CountMissing -- "Missing == 1 or 2" --> PartialMatch["Partial Match (Label Missing IDs)"]
        CountMissing -- "Missing > 2" --> Discard["Excluded from Default Results"]
    end
    
    Engine --> EvaluationPerRecipe
    FullMatch --> Ranker["Smart Ranker: Score = f(Completeness, MissingCount, PrimaryMatch, Rating, Quality)"]
    PartialMatch --> Ranker
    Ranker --> Sorter["Sorter: Smart Ranking | Relevance | Rating | Prep Time"]
    Sorter --> Paginator["Paginator: 6 initial + 6 per 'Load More'"]
```

---

## 5. Security & Boundary Architecture

1. **Role Separation**:
   - `USER`: consumer endpoints (`/api/v1/auth/*`, `/api/v1/recipes/*`, `/api/v1/my-recipes/*`, `/api/v1/cooking-sessions/*`).
   - `ADMIN`: administration endpoints (`/api/v1/admin/*`).
   - `SUPER_ADMIN`: administrative user management and critical taxonomy operations.
2. **Session Security**:
   - HTTP-only, secure, `SameSite=Lax` cookies for Refresh Tokens.
   - Short-lived Access Tokens (15 min) in memory or Authorization header.
   - Rotation with token family tracking: detecting token reuse automatically revokes the entire session chain.
3. **Data Boundary Enforcement**:
   - Private personal recipes (`PrivateRecipe`) are strictly partitioned by `userId`.
   - Never included in search queries, sitemaps, or public slugs.
   - Soft deletion with 7-day recovery grace period before permanent purge.
