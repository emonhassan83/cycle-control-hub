# Authentication & Authorization

How sign-in, sessions and access control work in CycleHub. The API implements all of this (Phase 2). The client signs in through a server-side gateway (section 7).

Source of truth in code: `server/src/modules/auth/*`, `server/src/common/{access,guards,tenant,decorators}.ts`.

---

## 1. Overview

| Piece | Detail |
| :--- | :--- |
| Access token | HS256 JWT, 15 minutes (`ACCESS_TOKEN_TTL`), payload `{ sub, role }`. Sent as `Authorization: Bearer <token>`. |
| Refresh token | Opaque random value in an `httpOnly` cookie named `ch_rt` (path `/api/v1/auth`), 30 days (`REFRESH_TOKEN_TTL_DAYS`). Only its SHA-256 hash is stored. |
| Passwords | bcrypt (`BCRYPT_SALT_ROUNDS`, default 12), hashed only when set or changed. 8-72 characters with at least one letter and one digit. |
| Rate limits | Global 120 requests/min. `register`, `login`, `reset-password`, `verify-email`, `change-password`: 10/min. `forgot-password`: 5/min. `refresh`: 30/min. In-memory per instance (best effort). |

---

## 2. Endpoints (`/api/v1/auth`)

| Method | Path | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/register` | Public | Create a `customer` account, send a verification email, sign in |
| `POST` | `/login` | Public | Returns `{ accessToken, user }` and sets the `ch_rt` cookie |
| `POST` | `/refresh` | Cookie | Rotates the refresh cookie, returns a new access token |
| `POST` | `/logout` | Cookie | Revokes the refresh-token family and clears the cookie |
| `POST` | `/forgot-password` | Public | Emails a reset link (30 min). Always returns success, so accounts cannot be discovered |
| `POST` | `/reset-password` | Public | Sets a new password from the emailed token |
| `POST` | `/verify-email` | Public | Confirms an email address from the emailed token (48 h) |
| `POST` | `/change-password` | Bearer | Needs the current password; signs out every session |
| `GET` | `/me` | Bearer | Current user plus active organization memberships |

Full request and response shapes are in Swagger (`/api/v1/docs`).

---

## 3. Session lifecycle

1. `login` or `register` issues an access token and a refresh token. The refresh token starts a new **family** (a chain of rotated tokens).
2. The Next.js server holds the session (section 7) and calls `refresh` when the access token is missing or expired. The browser never talks to the API.
3. Every `refresh` marks the presented token as used and issues a new one in the same family.
4. **Reuse detection:** presenting an already-used or revoked token revokes the whole family and returns 401. The user must sign in again.
5. `logout`, `reset-password`, `change-password` and invite activation revoke refresh tokens. Password changes also invalidate access tokens issued earlier (`passwordChangedAt`), and `JwtAuthGuard` re-reads the user on every request, so blocked users are rejected immediately.

API cookie flags: `httpOnly`; in production `Secure` and `SameSite=None`, in development `SameSite=Lax`. The Next server reads this cookie from the API response and does not forward it to the browser. The API accepts re-use of a just-rotated token for 15 s (parallel requests); later reuse revokes the family. `refresh` and `logout` also reject a browser `Origin` that is not in `CORS_ORIGINS` (CSRF defence).

Login uses one error for unknown email and wrong password, and compares against a dummy hash for unknown emails to equalise timing. Blocked users and users still in `invited` status cannot sign in.

---

## 4. Password reset, email verification and invites

- **Reset:** `forgot-password` creates a single-use token (30 min) and emails `APP_URL/reset-password?token=...`. `reset-password` consumes it.
- **Verification:** registration emails `APP_URL/verify-email?token=...` (48 h).
- **Invite:** when an owner adds a staff member or mechanic, the user is created with status `invited` and receives `APP_URL/reset-password?token=...&invite=1` (7 days). Setting a password activates the account and marks the email verified.
- Tokens are random, stored only as SHA-256 hashes, single use, and expire through a TTL index.
- Without `EMAIL` / `APP_PASS` configured, the API logs emails instead of sending them.

---

## 5. Roles and memberships

A user has one platform **role**, which decides the portal:

| Role | Portal |
| :--- | :--- |
| `super_admin` | `/admin` |
| `business_owner` | `/business` |
| `staff` | `/staff` |
| `mechanic` | `/mechanic` |
| `customer` | `/account` |

Business roles are granted per organization through a **membership** with a membership role: `owner`, `staff` or `mechanic`. Staff and mechanic memberships can be limited to specific branches (`branchIds`). Registration always creates a `customer`.

### Permissions

Defined in `server/src/common/access.ts` (`PERMISSIONS`, `MEMBERSHIP_PERMISSIONS`). Summary:

| Membership role | Permissions |
| :--- | :--- |
| `owner` | All of them |
| `staff` | `org:read`, `inventory:read`, `inventory:status`, `rentals:read`, `rentals:manage`, `rentals:handover`, `stock:read`, `stock:adjust`, `orders:read`, `orders:fulfil`, `maintenance:read`, `customers:read` |
| `mechanic` | `org:read`, `inventory:read`, `stock:read`, `maintenance:read`, `maintenance:work` |

Owner-only permissions: `org:manage`, `branches:manage`, `members:manage`, `inventory:write`, `listings:write`, `rates:write`, `products:write`, `suppliers:manage`, `orders:refund`, `maintenance:manage`, `finance:read`, `billing:manage`, `analytics:read`, `reviews:respond`.

---

## 6. Guards and tenant resolution

Global guard order: `ThrottlerGuard`, then `JwtAuthGuard`, then `AccessGuard`.

- **`JwtAuthGuard`** authenticates the Bearer token and re-checks the user. Everything requires authentication unless marked `@Public()`. On public routes a valid token is still read, and a bad token is treated as anonymous.
- **`AccessGuard`** enforces `@Roles(...)` (platform role, used by `/admin/*`) and `@Permissions(...)` (organization permissions, used by `/org/*`).
- **Tenant resolution:** for `@Permissions` routes the active organization comes from the caller's own active memberships, never from a client-supplied id alone. The optional `X-Organization-Id` header only selects among the caller's memberships. v1 supports one active business membership per user; with several, the header is required. Suspended or rejected organizations are refused (403).
- The guard puts a `TenantContext` on the request (`organizationId`, `membershipRole`, `branchIds`, `permissions`). Owners have `branchIds: null` (all branches); staff and mechanics only see assigned branches (none assigned means nothing visible).

### Cross-organization access returns 404

Services in `/org/*` start every query from `scope(t)` (`server/src/common/tenant.ts`) and use `found()`, so another organization's record, or one in a branch the caller is not assigned to, is a **404**, never 403. `assertBranchInScope` guards writes that take a `branchId`. Mechanics are further limited to their own work orders; customers only see records where `customerId` / `userId` is their own id. `server/README.md` has the rules developers must follow.

Super-admin routes (`/admin/*`) are role-gated and audited.

---

## 7. Client session

The browser never calls the API (gateway pattern). Server Components, Server Actions and `client/src/proxy.ts` call it server-side through `client/src/lib/api/client.ts`. Login, register, logout and password reset are Server Actions (`client/src/lib/auth-actions.ts`).

| Cookie | Content | Flags |
| :--- | :--- | :--- |
| `ch_at` | API access token (14 min) | `httpOnly`, `SameSite=Lax`, `Secure` in production, path `/` |
| `ch_rt` | Rotating refresh token | same |

These are first-party cookies set by the Next.js server, so no cross-site cookie is needed between the client and API domains. `proxy.ts` refreshes silently when `ch_at` is missing and `ch_rt` exists. Portal layouts call `requireRole` (`src/lib/session.ts`), which redirects to `/login?next=...` or to the user's own portal. Authorization stays in the backend; client route guards only improve navigation.

With `GATEWAY_SECRET` set on both apps, every server-side call sends the visitor IP (`X-Client-IP` plus `X-Gateway-Secret`), so the API rate-limits and audits by browser IP; without the secret those headers are ignored. Login and register are limited to 10/min per client IP.
