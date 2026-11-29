# API Guidelines

Conventions for the CycleHub REST API (`server/`, NestJS). The live, complete route reference is **Swagger** at `/api/v1/docs` (JSON at `/api/v1/docs-json`); this file covers the conventions and the route families. Implementation notes for developers are in `server/README.md`.

## 1. Base URL, versioning and auth

| Environment | Base URL |
| :--- | :--- |
| Local | `http://localhost:5000/api/v1` |
| Production | `https://<api-domain>/api/v1` (not deployed yet, see `docs/DEPLOYMENT.md`) |

- Everything requires authentication unless the route is public.
- Send the access token as `Authorization: Bearer <token>`. The refresh token is an `httpOnly` cookie used only by `/auth/refresh` and `/auth/logout`. Details: `docs/AUTHENTICATION.md`.
- Organization (`/org/*`) routes act on the caller's own organization. `X-Organization-Id` is only needed if the user has several memberships and only selects among them.
- Browser CORS allows the origins in `CORS_ORIGINS`, methods `GET POST PUT PATCH DELETE`, headers `Content-Type`, `Authorization`, `X-Organization-Id`, `X-Request-Id`, `Idempotency-Key`, with credentials.

## 2. Response envelope

Every non-streamed response is wrapped by `EnvelopeInterceptor`.

Single item or list:

```json
{ "success": true, "data": { "id": "6650...", "name": "..." } }
```

Paginated list:

```json
{
  "success": true,
  "data": [ { "id": "6650..." } ],
  "meta": { "page": 1, "limit": 20, "total": 45, "totalPages": 3 }
}
```

- Documents use `id` (not `_id`); ObjectIds and dates are strings (ISO-8601, UTC). `passwordHash`, `tokenHash` and `__v` are never returned.
- **Money is integer USD cents.** The client formats it.
- Actions without a resource return a small object, e.g. `{ "signedOut": true }`.

## 3. Error format

```json
{ "success": false, "statusCode": 400, "message": "Validation failed",
  "errors": [ { "path": "password", "message": "password must be 8-72 characters and include a letter and a number" } ] }
```

`errors` appears only for validation failures. Other errors are `{ success: false, statusCode, message }`. No stack traces are returned.

| Status | When |
| :--- | :--- |
| 400 | DTO validation failed (unknown fields are rejected), malformed id, Mongoose cast/validation error, invalid or expired token |
| 401 | Missing, invalid or expired access token; blocked user; bad credentials |
| 403 | Wrong role or missing permission; no active organization membership; inactive organization |
| 404 | Not found, **including records that belong to another organization or an unassigned branch** (no existence leak) |
| 409 | Duplicate key (unique index) or a conflict such as an already-booked unit |
| 429 | Rate limit exceeded |
| 500 | Unexpected error; set `DEBUG_ERRORS=1` locally to print it |

## 4. Pagination, search and sorting

List endpoints that use `paginate()` accept:

| Param | Default | Notes |
| :--- | :--- | :--- |
| `page` | 1 | Minimum 1 |
| `limit` | 20 | 1 to 100 |
| `sort` | endpoint default | Field name, prefix `-` for descending (`-createdAt`). Only allow-listed fields apply; others are ignored |
| `q` | none | Case-insensitive free-text search over the endpoint's allow-listed fields (max 100 chars, regex-escaped) |

Endpoint-specific filters (status, branch, category, dates, ...) are documented per route in Swagger. Query values are never passed straight into Mongo filters.

## 5. Route families

| Prefix | Who | Examples |
| :--- | :--- | :--- |
| `/health` | Public | DB connectivity check |
| `/auth/*` | Public / cookie / Bearer | register, login, refresh, logout, forgot/reset password, verify email, change password, me |
| `/catalog/*` | Public | makes, models, categories, brands, experiences |
| `/rentals/*` | Public | `search`, `offers/:id`, `offers/:id/availability`, `quote` |
| `/products/*`, `/listings/*`, `/branches/*`, `/services` | Public | parts and fitment (`/products/:slug/fits`), marketplace listings, branch pages, service offerings |
| `/reviews/*`, `/plans` | Public | published reviews, subscription plans |
| `/payments/config`, `/payments/webhook` | Public | payment mode; Stripe webhook (signature-verified, not for browsers) |
| `/me/*` | Signed-in user, own records only | profile, company, licence, cart and checkout, orders, invoices, bookings, service bookings, garage, wishlist, notifications, reviews, payments, subscription, dashboard |
| `/organizations/apply` | Signed-in user | apply to register a business |
| `/org/*` | Business members (permission-gated) | organization, branches, members, inventory, listings, rental rates and extras, bookings (handover, return), products, stock, suppliers, purchase orders, orders and refunds, coupons, service offerings, work orders, payouts, transactions, subscription, reviews, analytics |
| `/admin/*` | Super admin (audited) | organizations (approval), users, catalog, coupons, reviews moderation, plans and Stripe price sync, subscriptions, payments, refunds, webhook events, analytics |
| `/uploads/signature` | Signed-in user | Cloudinary signed-upload parameters (files never pass through the API) |
| `/cron/daily` | Vercel Cron only | `Authorization: Bearer $CRON_SECRET` |

Public routes read a valid token if one is sent (for example to personalise), but never require it.

## 6. Design rules for new endpoints

- Add a DTO (class-validator + Swagger decorators) for every body and query; route ids use `ObjectIdPipe`.
- Choose the prefix by audience: public, `/me`, `/org` (with `@Permissions`), or `/admin` (with `@Roles('super_admin')`).
- In `/org` services start every query from `scope(t)` and use `found()`, so cross-org access is a 404. Add a cross-org test.
- Return lean documents and use `Paginated` for lists. Keep money in cents.
- Payment-related writes must be idempotent (idempotency keys for Stripe, unique `WebhookEvent`).
- Privileged writes call `AuditService.log`.
- Use `PATCH` for partial updates, `PUT` for replacing a sub-resource (cart items, checklist, company, licence), `POST` for actions (`/cancel`, `/refund`, `/checkout`).
