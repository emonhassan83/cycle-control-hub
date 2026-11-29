# CycleHub API (`server/`)

NestJS 12 (ESM) · Mongoose 9 on MongoDB Atlas · Stripe (test mode) · deployed to Vercel as a serverless function.

```bash
npm install
npm run start:dev     # http://localhost:5000/api/v1 · Swagger at /api/v1/docs
npm run typecheck     # tsc --noEmit
npm run lint          # oxlint (type-aware)
npm run build         # nest build → dist/
npm run test:e2e      # API tests against an in-memory MongoDB replica set (never Atlas)
npm run seed          # demo data into MONGODB_DB (default `cyclehub`) — asks before wiping
```

Copy `.env.example` to `.env`. An existing legacy `.env` keeps working: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `BCRYPT_SALT_ROUNDS`, `EMAIL`, `APP_PASS` are reused; everything else has a safe default. CycleHub writes only to the `MONGODB_DB` database (default `cyclehub`), never to the legacy bicycle database in the URL.

## Layout

```
src/
  main.ts / app.setup.ts     bootstrap; app.setup is shared with the tests
  app.module.ts              module registry + global guards/filter/interceptor
  config/env.ts              zod-validated environment
  common/                    access (roles/permissions), decorators, guards, http (envelope, errors,
                             ObjectIdPipe), pagination, tenant (scope helpers), text (slugs)
  database/                  schemas/*.schema.ts, models.ts (registry + `M` names), DatabaseModule (global)
  modules/<domain>/          one folder per domain
test/                        e2e specs + helpers (createTestApp, signUp, signIn, bearer)
scripts/                     seed.ts, migrate-users.ts
```

## Conventions

**Imports** are ESM: relative imports end in `.js` (`import { M } from '../../database/models.js'`).

**Models** are registered once in the global `DatabaseModule`. Inject any model anywhere:

```ts
constructor(@InjectModel(M.Booking) private readonly bookings: Model<Booking>) {}
```

Schemas live in `src/database/schemas/` and are the single source of truth for collections and indexes.

**Money** is always integer USD cents. **Dates** are UTC; rental days are `YYYY-MM-DD` strings in day locks.

**Responses** are wrapped by `EnvelopeInterceptor`: `{ success: true, data }`, or `{ success: true, data, meta }` when a handler returns `new Paginated(data, meta)` (use `paginate()` from `common/pagination.ts`). Return lean documents: the interceptor converts `_id`→`id` and ObjectIds/Dates to strings and drops `passwordHash`/`tokenHash`.

**Errors**: throw Nest HTTP exceptions. `AllExceptionsFilter` also maps Mongoose validation (400), cast (400) and duplicate-key (409) errors. Set `DEBUG_ERRORS=1` to print 500s to stderr (useful in tests).

**Validation**: every body/query is a class-validator DTO with Swagger decorators. The global `ValidationPipe` whitelists and rejects unknown fields. Route ids go through `ObjectIdPipe`. Never pass raw query objects into Mongo filters.

### Route families and access

| Prefix | Who | How |
| :--- | :--- | :--- |
| public (`/catalog`, `/branches`, `/rentals/search`, `/listings`, `/products` …) | anyone | `@Public()` — a valid token is still read if sent |
| `/me/*` | the signed-in user, own records only | no decorator needed (authenticated by default); filter by `user.id` |
| `/org/*` | business members | `@Permissions('…')` + `@Tenant() t: TenantContext` |
| `/admin/*` | super admin | `@Roles('super_admin')` on the controller; audit every write |

Global guard order: `ThrottlerGuard` → `JwtAuthGuard` (Bearer access token; re-checks the user) → `AccessGuard` (roles, permissions, tenant). Everything is authenticated unless marked `@Public()`.

**Tenant isolation (critical).** In `/org/*` services, every query on organization-owned data starts from `scope(t)` (`common/tenant.ts`), which adds `organizationId` and, for staff and mechanics, `branchId: { $in: assignedBranches }`. Look records up with `findOne({ _id: id, ...scope(t) })` and pass misses to `found()`, so another organization's record is a **404**, never a 403. Before any write that takes a `branchId` from the body, call `assertBranchInScope(t, branchId)`. Mechanics are further limited to work orders where `mechanicId === t.userId`. Customers only ever see documents where `customerId`/`userId` is their own id.

Permissions per membership role are in `common/access.ts` (`MEMBERSHIP_PERMISSIONS`). Owners have all of them.

### Cross-module contracts (do not change signatures)

- `PaymentsService` (`modules/payments/payments.service.ts`, global): `createCheckout`, `refund`, `holdDeposit`, `captureDeposit`, `releaseDeposit`.
- `PaymentHooks` (core, global): domains register `{ succeeded, expired, refunded? }` for their purpose (`'order' | 'booking' | 'work_order'`) in `onModuleInit`. Hooks run inside the webhook's transaction and **must be idempotent** (Stripe retries).
- `StockService` (`modules/products/stock.service.ts`, exported by `ProductsModule`): `reserve`, `commit`, `release`, `consume`, `restock`.
- `NotificationsService` (core, global): `notify({ userId, kind, title, body, link, email?, dedupeKey? })` and `notifyOrganization(orgId, roles, …)`.
- `AuditService` (core, global): `log({ actor, organizationId, action, entity, entityId, data })` for privileged writes.
- `CronRegistry` (core, global): `register(name, async () => count)` in `onModuleInit` for daily sweeps; Vercel Cron calls `GET /api/v1/cron/daily` with `Authorization: Bearer $CRON_SECRET`.
- `ReferenceService` (database, global): `next('booking' | 'order' | 'workOrder' | 'purchaseOrder' | 'invoice')` gives unique references (`CH-R-1001`, `CH-O-1001`, `CH-W-1001` …).

### Concurrency rules (docs/plan.md §6)

- **Rentals:** one `UnitDayLock` per unit per day (unique index), inserted in the booking transaction. Unpaid bookings' locks carry `expiresAt` (= `holdExpiresAt`) and the TTL monitor deletes them; on payment success, set `expiresAt: null`. The TTL monitor runs about once a minute, so on a duplicate-key error delete locks for those days whose `expiresAt < now` and retry once.
- **Stock:** conditional `$inc` on `StockLevel` (`StockService`); never read-then-write.
- **Payments:** Stripe calls carry idempotency keys; webhooks are de-duplicated by `WebhookEvent.eventId`.

Transactions: `@InjectConnection() conn: Connection` then `conn.transaction(async (session) => { … })`. Pass `{ session }` to every operation inside.

## Payments (Stripe, test mode)

Without `STRIPE_SECRET_KEY` (and outside production) payments run in **simulation mode**: checkouts return `checkoutUrl: null` and `POST /api/v1/payments/:id/simulate` `{ "outcome": "succeeded" | "expired" }` settles them through the same code path as a webhook. `GET /api/v1/payments/config` reports the mode.

To use Stripe test mode:

1. Put `STRIPE_SECRET_KEY=sk_test_…` in `.env` (live keys are rejected at boot).
2. Install the Stripe CLI and forward webhooks, then put the printed `whsec_…` in `STRIPE_WEBHOOK_SECRET`:
   ```bash
   stripe listen --forward-to localhost:5000/api/v1/payments/webhook --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,charge.refunded,refund.created,refund.updated,refund.failed,payment_intent.amount_capturable_updated,payment_intent.canceled,payment_intent.succeeded,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.paid,invoice.payment_failed,account.updated
   ```
3. In the Stripe test dashboard enable Connect (Express, US) and configure the Customer Portal.
4. Create Stripe prices for the plans: `POST /api/v1/admin/plans/:code/sync-stripe` for each plan.

Money flow: the customer pays the platform; after the charge each business receives a Connect transfer of gross − commission. Businesses without an active Connect account get `skipped` transfers (funds stay on the platform until a payout is arranged).

## Serverless notes (Vercel)

- No long-running workers or Redis: expiring holds use TTL indexes and Stripe `checkout.session.expired`; daily sweeps run from Vercel Cron (`vercel.json`).
- Rate limiting is in-memory per instance (best effort); Vercel's firewall is the outer limit.
- Uploads go browser → Cloudinary using `POST /uploads/signature`; files never pass through the API.
- `autoIndex` is off in production; indexes are created by `npm run seed` or, on a database with data, `npm run db:indexes`.
- Vercel Cron calls `GET /api/v1/cron/daily` (POST also accepted for manual runs).

## Testing

`test/helpers.ts` boots the real app against `mongodb-memory-server` (replica set, so transactions work). Tests cover only critical and security-sensitive paths:
- auth
- tenant isolation and permissions
- double booking and stock oversell
- refunds, deposits and subscriptions in simulation mode
- payment ownership, and gateway client-IP handling
- webhook idempotency

`npm run e2e:stack` (after `npm run build`) serves the API on port 5300 against a freshly seeded in-memory database for the Playwright browser tests in `../e2e`. See `docs/TESTING_WORKFLOW.md`.
