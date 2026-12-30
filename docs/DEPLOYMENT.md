# Deployment & Operations Guide

## 1. Local Development Setup

### Prerequisites
- Node.js >= 20 (Node.js 22 LTS recommended)
- pnpm >= 9 or 10
- Docker & Docker Compose

### Step-by-Step Local Initialization
1. **Start Dedicated Database**:
   ```bash
   docker compose -f infra/compose/docker-compose.yml up -d
   ```
   PostgreSQL starts on `127.0.0.1:5433` (database: `recipe_finder`, user: `postgres`, password: `postgres`).
2. **Install Workspace Dependencies**:
   ```bash
   pnpm install
   ```
3. **Run Prisma Migrations & Seed Data**:
   ```bash
   pnpm --filter @recipe-finder/database db:migrate
   pnpm --filter @recipe-finder/database db:seed
   ```
4. **Bootstrap Superadmin**:
   ```bash
   pnpm --filter @recipe-finder/database run bootstrap:admin
   ```
5. **Start Applications in Development Mode**:
   ```bash
   # Starts API (port 4000), Web consumer app (port 3000), Admin portal (port 3001)
   pnpm dev
   ```

---

## 2. Production Deployment Architecture (Docker Compose VPS)

```
                            [ Reverse Proxy: Nginx / Caddy (HTTPS 443) ]
                                         |
                +------------------------+------------------------+
                |                                                 |
                v                                                 v
        [ apps/web : 3000 ]                               [ apps/admin : 3001 ]
        (SSR / Static SPA)                                (Static Admin SPA)
                |                                                 |
                +------------------------+------------------------+
                                         |
                                         v
                                  [ apps/api : 4000 ]
                               (NestJS Modular Monolith)
                                         |
                                         v
                                [ PostgreSQL 16 : 5432 ]
                                (Docker Volume: pgdata)
```

---

## 3. Environment Variables Specification

See `.env.example` in repository root for full list:
- `DATABASE_URL`: `postgresql://postgres:postgres@localhost:5433/recipe_finder?schema=public`
- `PORT`: `4000`
- `NODE_ENV`: `development` | `production` | `test`
- `JWT_SECRET`: 64-char cryptographically random secret string
- `JWT_ACCESS_EXPIRY`: `15m`
- `JWT_REFRESH_EXPIRY`: `30d`
- `SUPERADMIN_EMAIL`: Initial superadmin email for seed script
- `SUPERADMIN_PASSWORD`: Initial superadmin password for seed script
- `GOOGLE_CLIENT_ID`: Google OAuth client ID (optional for test mock mode)
- `TELEGRAM_BOT_TOKEN`: Telegram bot token for auth hash verification (optional for test mock mode)
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`: Cloudflare R2 credentials (optional for dev local mock storage)

---

## 4. Curated Recipe Image Assets

- Curated AI-generated recipe illustrations are included in `apps/api/uploads/recipes/generated/`, and served by the existing API static route `/uploads/recipes/generated/`. Do not exclude this curated directory from deployment. Ordinary user/admin uploads elsewhere in `apps/api/uploads/` remain ignored by Git and should use the normal persistent upload storage.
- The catalog stores portable relative URLs for curated illustrations, not local filesystem paths or hardcoded localhost URLs. Set `VITE_API_URL` in each frontend build to the reachable API origin (with or without `/api/v1`). Web and Admin resolve curated paths against it.
- In same-origin deployments, ensure the reverse proxy forwards `/uploads/` to the API service. License information for externally sourced recipe photos is maintained in `docs/recipe-image-attributions-20261225.json` and displayed under the recipe hero photo in the consumer app; generated images show an AI illustration label.
