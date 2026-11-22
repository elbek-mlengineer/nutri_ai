# Security & Data Protection Specification

## 1. Threat Model & Defense In Depth

Recipe Finder handles both public consumer queries and sensitive administrative operations, user private recipes, and operational logs. Security is implemented across multiple layers.

```mermaid
flowchart TD
    Client["Clients (Web / Admin)"] --> Gateway["NestJS API Gateway"]
    
    subgraph GatewayShields["Security Perimeter"]
        Helmet["Security Headers (Helmet: HSTS, CSP, X-Frame)"]
        Cors["CORS Whitelist Policy"]
        RateLimit["Rate Limiting (Throttler)"]
        Sanitizer["DTO Validation & Input Sanitization"]
    end
    
    Gateway --> GatewayShields
    GatewayShields --> Router["Route Guards"]
    
    subgraph AuthorizationLayer["Auth & RBAC Guards"]
        JwtAuth["JwtAuthGuard (Access Token Verification)"]
        AdminAuth["AdminGuard (Argon2id Session / Role: ADMIN | SUPER_ADMIN)"]
        Ownership["OwnershipGuard (Resource userId == Current User)"]
    end
    
    Router --> AuthorizationLayer
    AuthorizationLayer --> Core["Services & Business Logic"]
    Core --> DB[("PostgreSQL via Prisma ORM (Prepared Statements)")]
```

---

## 2. Authentication & Credential Architecture

### 2.1 Consumer Authentication
- **Google Sign-In**: Tokens are verified using Google's public key endpoint (`google-auth-library`). Tokens must match the application's client ID.
- **Telegram Login Widget**: Telegram passes signed auth data (`id`, `first_name`, `username`, `auth_date`, `hash`). The backend computes an HMAC-SHA256 signature using `SHA256(bot_token)` as secret. Auth data older than 24 hours is rejected.
- **Account Linking**: Users can link both Google and Telegram. A provider identity cannot be attached to more than one user account. Unlinking the last identity is blocked.

### 2.2 Administrator Authentication
- **Password Storage**: Passwords are hashed using **Argon2id** (memory cost 64MB, iterations 3, parallelism 4) with unique cryptographically random salts. Plaintext passwords are never logged, echoed, or stored.
- **Bootstrap Security**: Initial `SUPER_ADMIN` is created via a dedicated local CLI script (`scripts/bootstrap-superadmin.ts`) using environment variables or interactive prompts. No public self-registration exists.
- **Password Resets**: Password reset tokens are single-use, hashed in storage, and strictly expire within 15 minutes. Resetting a password invalidates all existing active admin sessions.

---

## 3. Session Management & Token Rotation

- **Access Tokens**: Short-lived (15 minutes), signed using HMAC-SHA256 with an environment secret (`JWT_SECRET`).
- **Refresh Tokens**: Long-lived (30 days), stored as cryptographically hashed entries in `UserSession`.
- **Replay Protection**: When a refresh token is used, it is rotated. If an already-rotated token is received again, the entire session chain is immediately revoked as a suspected compromise.
- **Session Revocation**: Users can view all active sessions (IP, device user-agent, last activity) and revoke individual sessions or all remote sessions.

---

## 4. Authorization & IDOR Prevention

- **Strict Resource Ownership**: Every endpoint accessing personal data (`/my-recipes/:id`, `/favorites/:id`, `/cooking-sessions/:id`) verifies that `resource.userId === authenticatedUser.id`.
- **Public vs Private Isolation**:
  - `PublicRecipe` is visible to all users (read-only for non-admins).
  - `PrivateRecipe` is strictly visible only to its creator (`userId`). It is completely excluded from search, matching, and sitemap queries.
- **Server-Side Enforcement**: UI checks exist solely for user experience; all permissions are authoritatively enforced in NestJS guards.

---

## 5. Input Validation, Sanitization & Injection Prevention

- **Prisma Parameterized Queries**: All SQL queries use Prisma's strongly typed, parameterized query builder, rendering SQL injection impossible.
- **DTO Validation**: Every incoming request payload is validated using NestJS `ValidationPipe` with `class-validator` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`).
- **XSS & Content Security**:
  - Markdown descriptions and steps are sanitized before rendering.
  - Safe security headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Strict-Transport-Security: max-age=31536000`.

---

## 6. Privacy & Data Minimization

- **Zero Unsolicited Tracking**: No third-party ad trackers or invasive analytics pixels.
- **Search History Consent**: Users can toggle search history ON or OFF in their profile. Disabling history halts new history creation. Historical entries can be cleared with a single click.
- **Account Deletion (Right to be Forgotten)**: Permanent deletion purges all personal recipes, favorites, ratings, sessions, search history, and personal suggestions.
