# Database Schema Design Specification

## 1. Overview
The database layer uses **PostgreSQL 16** managed via **Prisma ORM**. The schema enforces strict referential integrity, indexes for high-frequency matching patterns, unique constraints to prevent duplicates, and explicit foreign key cascading rules.

---

## 2. Entity-Relationship Diagram (Conceptual)

```mermaid
erDiagram
    User ||--o{ AuthIdentity : has
    User ||--o{ UserSession : owns
    User ||--o| UserPreference : configures
    User ||--o{ Favorite : saves
    User ||--o{ RecipeRating : rates
    User ||--o{ SearchHistory : records
    User ||--o{ PrivateRecipe : creates
    User ||--o{ CookingSession : tracks
    User ||--o{ Notification : receives
    User ||--o{ ErrorReport : files

    Ingredient ||--o{ IngredientTranslation : translates
    Ingredient ||--o{ IngredientAlias : has
    IngredientCategory ||--o{ Ingredient : categorizes
    Ingredient ||--o{ RecipeIngredient : used_in

    PublicRecipe ||--o{ RecipeTranslation : localized_as
    PublicRecipe ||--o{ RecipeIngredient : contains
    PublicRecipe ||--o{ RecipeStep : steps
    PublicRecipe ||--o{ RecipeMedia : images
    PublicRecipe ||--o{ RecipeVersion : revisions
    PublicRecipe ||--o{ RecipeSlugHistory : slugs
    PublicRecipe ||--o{ RecipeRating : rated_by
    PublicRecipe ||--o{ Favorite : favorited_by
    PublicRecipe ||--o{ CookingSession : cooked_in

    AdminUser ||--o{ AuditLog : audits
    AdminUser ||--o{ ImportBatch : imports
```

---

## 3. Core Models & Field Definitions

### 3.1 Authentication & User Management
- **User**:
  - `id`: UUID (Primary Key)
  - `email`: String (Optional, unique if present)
  - `displayName`: String
  - `avatarUrl`: String (Optional)
  - `status`: Enum (`ACTIVE`, `DEACTIVATED`, `DELETED`)
  - `createdAt`, `updatedAt`, `deletedAt`: DateTime
- **AuthIdentity**:
  - `id`: UUID (Primary Key)
  - `userId`: UUID (FK to User, `onDelete: Cascade`)
  - `provider`: Enum (`GOOGLE`, `TELEGRAM`)
  - `providerUserId`: String
  - `providerEmail`: String (Optional)
  - `providerData`: JSONB
  - Unique Constraint: `(provider, providerUserId)`
- **UserSession**:
  - `id`: UUID (Primary Key)
  - `userId`: UUID (FK to User, `onDelete: Cascade`)
  - `refreshTokenHash`: String
  - `ipAddress`: String
  - `userAgent`: String
  - `deviceInfo`: String
  - `lastActivityAt`: DateTime
  - `expiresAt`: DateTime
  - `revokedAt`: DateTime (Optional)
- **UserPreference**:
  - `id`: UUID (Primary Key)
  - `userId`: UUID (Unique FK to User, `onDelete: Cascade`)
  - `language`: Enum (`UZ`, `RU`, `EN`, default: `UZ`)
  - `theme`: Enum (`LIGHT`, `DARK`, `SYSTEM`, default: `SYSTEM`)
  - `historyEnabled`: Boolean (default: `true`)
  - `notifySuggestions`: Boolean (default: `true`)
  - `notifyReports`: Boolean (default: `true`)
  - `notifySecurity`: Boolean (default: `true`)

### 3.2 Ingredient Taxonomy
- **IngredientCategory**:
  - `id`: UUID (Primary Key)
  - `slug`: String (Unique)
  - `nameUz`, `nameRu`, `nameEn`: String
  - `displayOrder`: Int
- **Ingredient**:
  - `id`: UUID (Primary Key)
  - `slug`: String (Unique)
  - `categoryId`: UUID (FK to IngredientCategory)
  - `nameUz`, `nameRu`, `nameEn`: String
  - `isStaple`: Boolean (default: `false` — salt, water, cooking oil flag)
  - `status`: Enum (`APPROVED`, `PENDING_REVIEW`, `ARCHIVED`)
  - `createdAt`, `updatedAt`: DateTime
- **IngredientAlias**:
  - `id`: UUID (Primary Key)
  - `ingredientId`: UUID (FK to Ingredient, `onDelete: Cascade`)
  - `alias`: String (Lowercased, trimmed)
  - `locale`: Enum (`UZ`, `RU`, `EN`, `ALL`)
  - Unique: `(ingredientId, alias)`
  - Index: `(alias)` for fast synonym lookup
- **IngredientSuggestion**:
  - `id`: UUID (Primary Key)
  - `userId`: UUID (FK to User, optional)
  - `suggestedName`: String
  - `categoryGuess`: String (Optional)
  - `notes`: String (Optional)
  - `status`: Enum (`PENDING`, `APPROVED`, `MERGED_AS_SYNONYM`, `REJECTED`)
  - `targetIngredientId`: UUID (Optional FK to Ingredient if merged)
  - `adminNotes`: String (Optional)
  - `createdAt`, `updatedAt`: DateTime

### 3.3 Public Recipe Catalog & Matching
- **PublicRecipe**:
  - `id`: UUID (Primary Key)
  - `slugUz`, `slugRu`, `slugEn`: String (Unique, indexable)
  - `cuisine`: Enum (`UZBEK`, `INTERNATIONAL`)
  - `difficulty`: Enum (`EASY`, `MEDIUM`, `HARD`)
  - `prepTimeMinutes`: Int
  - `cookTimeMinutes`: Int
  - `totalTimeMinutes`: Int
  - `baseServings`: Int (default: 4)
  - `status`: Enum (`DRAFT`, `PUBLISHED`, `ARCHIVED`)
  - `featuredImage`: String (Cloudflare R2 URL or path)
  - `averageRating`: Float (default: 0.0)
  - `ratingCount`: Int (default: 0)
  - `publishedAt`: DateTime (Optional)
  - `createdAt`, `updatedAt`: DateTime
- **RecipeTranslation**:
  - `id`: UUID (Primary Key)
  - `recipeId`: UUID (FK to PublicRecipe, `onDelete: Cascade`)
  - `locale`: Enum (`UZ`, `RU`, `EN`)
  - `title`: String
  - `description`: Text
  - `isApproved`: Boolean (default: `false`)
  - Unique: `(recipeId, locale)`
- **RecipeIngredient**:
  - `id`: UUID (Primary Key)
  - `recipeId`: UUID (FK to PublicRecipe, `onDelete: Cascade`)
  - `ingredientId`: UUID (FK to Ingredient, `onDelete: Restrict`)
  - `amountNumeric`: Decimal (Optional, e.g. 500.0)
  - `amountDisplay`: String (e.g. "500", "1/2", "to taste")
  - `unit`: String (e.g. "g", "kg", "ml", "tbsp", "tsp", "pcs")
  - `isRequired`: Boolean (default: `true`)
  - `isPrimary`: Boolean (default: `true`)
  - `displayOrder`: Int
  - `notes`: String (Optional, e.g. "diced finely")
  - Index: `(ingredientId, recipeId)` for fast reverse-matching scans
- **RecipeStep**:
  - `id`: UUID (Primary Key)
  - `recipeId`: UUID (FK to PublicRecipe, `onDelete: Cascade`)
  - `stepNumber`: Int
  - `instructionUz`, `instructionRu`, `instructionEn`: Text
  - `imageUrl`: String (Optional)
  - `durationMinutes`: Int (Optional step timer hint)
- **RecipeRating**:
  - `id`: UUID (Primary Key)
  - `recipeId`: UUID (FK to PublicRecipe, `onDelete: Cascade`)
  - `userId`: UUID (FK to User, `onDelete: Cascade`)
  - `rating`: Int (Check: 1 <= rating <= 5)
  - `createdAt`, `updatedAt`: DateTime
  - Unique: `(recipeId, userId)`
- **Favorite**:
  - `id`: UUID (Primary Key)
  - `recipeId`: UUID (FK to PublicRecipe, `onDelete: Cascade`)
  - `userId`: UUID (FK to User, `onDelete: Cascade`)
  - `createdAt`: DateTime
  - Unique: `(recipeId, userId)`

### 3.4 Interactive Cooking & Timers
- **CookingSession**:
  - `id`: UUID (Primary Key)
  - `userId`: UUID (FK to User, `onDelete: Cascade`)
  - `recipeId`: UUID (FK to PublicRecipe, `onDelete: Cascade`)
  - `servings`: Int (Selected servings)
  - `currentStep`: Int (default: 1)
  - `completedSteps`: JSONB (Array of completed step numbers, e.g. `[1, 2]`)
  - `status`: Enum (`ACTIVE`, `COMPLETED`, `CANCELLED`, `EXPIRED`)
  - `timerDeadline`: DateTime (Optional active timer end timestamp)
  - `timerDurationSeconds`: Int (Optional)
  - `timerRemainingSeconds`: Int (Optional when paused)
  - `timerIsRunning`: Boolean (default: `false`)
  - `lastActivityAt`: DateTime
  - `createdAt`, `completedAt`: DateTime
  - Unique index: `(userId, recipeId)` WHERE status = 'ACTIVE'

### 3.5 Personal Recipes (My Recipes)
- **PrivateRecipe**:
  - `id`: UUID (Primary Key)
  - `userId`: UUID (FK to User, `onDelete: Cascade`)
  - `title`: String
  - `description`: Text (Optional)
  - `prepTimeMinutes`: Int (Optional)
  - `cookTimeMinutes`: Int (Optional)
  - `servings`: Int (default: 4)
  - `difficulty`: Enum (`EASY`, `MEDIUM`, `HARD`, Optional)
  - `status`: Enum (`DRAFT`, `READY`)
  - `revision`: Int (default: 1)
  - `imageUrl`: String (Optional)
  - `deletedAt`: DateTime (Optional 7-day soft-delete grace period)
  - `createdAt`, `updatedAt`: DateTime
- **PrivateRecipeIngredient**:
  - `id`: UUID (Primary Key)
  - `privateRecipeId`: UUID (FK to PrivateRecipe, `onDelete: Cascade`)
  - `name`: String
  - `amount`: String
  - `unit`: String
  - `displayOrder`: Int
- **PrivateRecipeStep**:
  - `id`: UUID (Primary Key)
  - `privateRecipeId`: UUID (FK to PrivateRecipe, `onDelete: Cascade`)
  - `stepNumber`: Int
  - `instruction`: Text
  - `durationMinutes`: Int (Optional)

### 3.6 Administration, Import & Auditing
- **AdminUser**:
  - `id`: UUID (Primary Key)
  - `email`: String (Unique)
  - `passwordHash`: String (Argon2id)
  - `displayName`: String
  - `role`: Enum (`ADMIN`, `SUPER_ADMIN`)
  - `passwordResetToken`: String (Optional)
  - `passwordResetExpires`: DateTime (Optional)
  - `lastLoginAt`: DateTime (Optional)
  - `createdAt`, `updatedAt`: DateTime
- **ImportBatch**:
  - `id`: UUID (Primary Key)
  - `adminUserId`: UUID (FK to AdminUser)
  - `fileName`: String
  - `fileFormat`: Enum (`CSV`, `JSON`)
  - `totalItems`: Int
  - `importedCount`: Int (default: 0)
  - `failedCount`: Int (default: 0)
  - `status`: Enum (`PENDING`, `PARSING`, `VALIDATED`, `COMPLETED`, `FAILED`)
  - `logDetails`: JSONB
  - `createdAt`, `updatedAt`: DateTime
- **AuditLog**:
  - `id`: UUID (Primary Key)
  - `adminUserId`: UUID (FK to AdminUser, optional)
  - `action`: String (e.g. `RECIPE_PUBLISHED`, `INGREDIENT_APPROVED`, `USER_DEACTIVATED`)
  - `entityType`: String
  - `entityId`: String
  - `details`: JSONB
  - `ipAddress`: String
  - `createdAt`: DateTime
- **ErrorReport**:
  - `id`: UUID (Primary Key)
  - `userId`: UUID (FK to User, optional)
  - `recipeId`: UUID (FK to PublicRecipe, optional)
  - `category`: Enum (`INGREDIENT_ISSUE`, `STEP_INSTRUCTION`, `TRANSLATION_ERROR`, `MEDIA_ISSUE`, `MATCHING_BUG`, `OTHER`)
  - `description`: Text
  - `status`: Enum (`PENDING`, `IN_REVIEW`, `RESOLVED`, `REJECTED`)
  - `adminNotes`: Text (Optional)
  - `createdAt`, `updatedAt`: DateTime
- **Notification**:
  - `id`: UUID (Primary Key)
  - `userId`: UUID (FK to User, `onDelete: Cascade`)
  - `category`: Enum (`INGREDIENT_SUGGESTION`, `ERROR_REPORT`, `SECURITY_EVENT`)
  - `titleUz`, `titleRu`, `titleEn`: String
  - `bodyUz`, `bodyRu`, `bodyEn`: Text
  - `metadata`: JSONB (links, IDs)
  - `isRead`: Boolean (default: `false`)
  - `createdAt`: DateTime
