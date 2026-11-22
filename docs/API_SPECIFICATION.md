# API Specification (REST /api/v1)

Base URL: `/api/v1`

All responses follow standard HTTP status codes and a consistent JSON payload structure.
Protected consumer routes require `Authorization: Bearer <access_token>` or an active session cookie.
Protected admin routes require `Authorization: Bearer <admin_token>`.

---

## 1. Authentication & Session Endpoints

### Consumer Authentication
- `POST /api/v1/auth/google`: Exchange verified Google ID token for access/refresh tokens.
- `POST /api/v1/auth/telegram`: Exchange verified Telegram Login widget auth data (hash validation) for access/refresh tokens.
- `POST /api/v1/auth/refresh`: Rotate refresh token, issue fresh access token with replay protection.
- `POST /api/v1/auth/logout`: Revoke active session and clear HTTP-only cookies.
- `GET /api/v1/auth/me`: Fetch authenticated user profile, linked identities, and preferences.

### Account Linking & Sessions
- `GET /api/v1/auth/identities`: List connected auth providers (`GOOGLE`, `TELEGRAM`).
- `POST /api/v1/auth/identities/link`: Link an additional provider (fails safely if already bound to another account).
- `DELETE /api/v1/auth/identities/:provider`: Unlink a provider (prevented if it is the sole authentication method).
- `GET /api/v1/auth/sessions`: List all active sessions with device/IP/timestamp.
- `DELETE /api/v1/auth/sessions/:sessionId`: Terminate a specific remote session.
- `DELETE /api/v1/auth/sessions`: Terminate all other sessions except current.

### Account Lifecycle
- `POST /api/v1/auth/deactivate`: Deactivate account temporarily.
- `POST /api/v1/auth/delete`: Permanently delete account, wiping personal data, favorites, ratings, and private drafts.

### Admin Authentication
- `POST /api/v1/admin/auth/login`: Admin login via email and password (Argon2id verified, rate limited).
- `POST /api/v1/admin/auth/logout`: Admin session termination.
- `POST /api/v1/admin/auth/forgot-password`: Request 15-minute single-use password reset token.
- `POST /api/v1/admin/auth/reset-password`: Reset password using token and revoke prior admin sessions.

---

## 2. Ingredients & Suggestions

- `GET /api/v1/ingredients`: Search canonical ingredients by query (with synonym/transliteration match across `uz`, `ru`, `en`) and category filter.
- `GET /api/v1/ingredients/categories`: List all ingredient categories with localized labels.
- `GET /api/v1/ingredients/popular`: Fetch frequently used staples and popular ingredients for quick-selection chips.
- `POST /api/v1/ingredients/suggestions`: Submit a new ingredient suggestion (`PENDING` queue).
- `GET /api/v1/ingredients/suggestions/my`: List suggestions submitted by the authenticated user.

---

## 3. Recipe Discovery & Matching

- `POST /api/v1/recipes/match`: Execute deterministic rule-based matching:
  - **Body**: `{ ingredientIds: string[], filters?: { matchType?: 'ALL'|'FULL'|'PARTIAL', cuisine?: 'ALL'|'UZBEK'|'INTERNATIONAL', maxTimeMinutes?: number, difficulty?: string }, sort?: 'SMART'|'RELEVANCE'|'RATING'|'TIME', page?: number, limit?: number }`
  - **Response**: `{ fullMatches: { items: RecipeCardDto[], total: number }, partialMatches: { items: RecipeCardDto[], total: number }, pagination: { page: number, limit: number } }`
- `GET /api/v1/recipes`: Browse published recipes with sorting and filtering.
- `GET /api/v1/recipes/:slugOrId`: Fetch complete public recipe details (localized title, description, structured ingredients with serving scaling, steps, images, ratings).
- `GET /api/v1/recipes/:id/servings`: Get scaled ingredient quantities for given `servings` count.

---

## 4. User Interaction (Ratings, Favorites, History)

- `GET /api/v1/favorites`: List authenticated user's favorited recipes with pagination and search.
- `POST /api/v1/favorites/:recipeId`: Add a recipe to favorites (idempotent).
- `DELETE /api/v1/favorites/:recipeId`: Remove recipe from favorites.
- `POST /api/v1/recipes/:recipeId/rate`: Submit or update rating (1–5 stars) for a published public recipe.
- `DELETE /api/v1/recipes/:recipeId/rate`: Remove user's rating.
- `GET /api/v1/search-history`: Retrieve last 100 searches (if enabled).
- `DELETE /api/v1/search-history/:id`: Delete a single search history entry.
- `DELETE /api/v1/search-history`: Clear entire search history.

---

## 5. Interactive Cooking Mode & Sessions

- `POST /api/v1/cooking-sessions`: Start or resume a cooking session for `recipeId` and `servings`.
- `GET /api/v1/cooking-sessions/active`: Retrieve current active cooking session (if any).
- `PATCH /api/v1/cooking-sessions/:id`: Update step progress (`currentStep`, `completedSteps`).
- `POST /api/v1/cooking-sessions/:id/timer`: Sync timer action (`start`, `pause`, `reset`, `adjust`).
- `POST /api/v1/cooking-sessions/:id/complete`: Finish cooking, mark session `COMPLETED`, return summary.
- `POST /api/v1/cooking-sessions/:id/cancel`: Cancel session.

---

## 6. Personal Recipes (My Recipes)

- `GET /api/v1/my-recipes`: List personal recipes with filter (`ALL`, `READY`, `DRAFT`) and search.
- `POST /api/v1/my-recipes`: Initialize a new recipe draft.
- `GET /api/v1/my-recipes/:id`: Fetch personal recipe details.
- `PUT /api/v1/my-recipes/:id`: Update recipe draft with optimistic revision tracking (`revision` increment).
- `DELETE /api/v1/my-recipes/:id`: Soft delete personal recipe (7-day recovery grace period).
- `POST /api/v1/my-recipes/:id/restore`: Restore soft-deleted personal recipe.

---

## 7. User Feedback & Notifications

- `POST /api/v1/error-reports`: Submit error report for recipe, step, translation, or matching.
- `GET /api/v1/notifications`: List in-app notifications with unread counts.
- `PATCH /api/v1/notifications/:id/read`: Mark notification as read.
- `POST /api/v1/notifications/mark-all-read`: Mark all notifications as read.
- `DELETE /api/v1/notifications/:id`: Delete single notification.

---

## 8. Administration Portal Endpoints (`/api/v1/admin`)

- `GET /api/v1/admin/dashboard`: Real metrics (total recipes, published, drafts, pending suggestions, reports).
- `GET /api/v1/admin/recipes`: Administrative recipe list with publication status filters.
- `POST /api/v1/admin/recipes`: Create public recipe draft.
- `PUT /api/v1/admin/recipes/:id`: Update public recipe draft.
- `POST /api/v1/admin/recipes/:id/publish`: Publish recipe snapshot and generate public slugs.
- `POST /api/v1/admin/recipes/:id/archive`: Archive recipe from public catalog.
- `GET /api/v1/admin/ingredients`: Manage canonical ingredients and aliases.
- `POST /api/v1/admin/ingredients`: Create canonical ingredient.
- `PUT /api/v1/admin/ingredients/:id`: Update canonical ingredient.
- `GET /api/v1/admin/suggestions`: List pending ingredient suggestions.
- `POST /api/v1/admin/suggestions/:id/moderate`: Approve, merge as synonym, or reject suggestion.
- `GET /api/v1/admin/reports`: List user error reports.
- `PATCH /api/v1/admin/reports/:id`: Update report status (`IN_REVIEW`, `RESOLVED`, `REJECTED`).
- `POST /api/v1/admin/imports/upload`: Upload CSV/JSON recipe dataset.
- `POST /api/v1/admin/imports/:batchId/process`: Parse, validate, detect duplicates, and preview.
- `POST /api/v1/admin/imports/:batchId/confirm`: Commit validated dataset as DRAFT recipes.
- `GET /api/v1/admin/audit-logs`: View system and admin audit trails.
- `GET /api/v1/admin/users`: View user list within privacy bounds.
- `POST /api/v1/admin/admins`: Superadmin creates new admin (restricted to `SUPER_ADMIN`).
