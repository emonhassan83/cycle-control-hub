# Database & Seeding

CycleHub stores data in **MongoDB Atlas** through Mongoose 9. Atlas runs as a replica set, which the API needs for transactions (bookings, stock, webhooks).

## Databases

| Database | Purpose | Rules |
| :--- | :--- | :--- |
| `cyclehub` (`MONGODB_DB`) | All CycleHub collections | The only database the API, seed and migration scripts write to |
| Legacy bicycle database (the name inside `DATABASE_URL`) | Old Cycle Control Hub data | Never written. Only read by `npm run migrate:users` |

`DATABASE_URL` is the Atlas connection string; `MONGODB_DB` selects the database. Schemas and indexes are defined only in `server/src/database/schemas/*.schema.ts`, and registered in `server/src/database/models.ts`. See `docs/plan.md` section 4 for the data model.

## Seeding (`npm run seed`)

Run from `server/`:

```bash
npm run seed              # loads demo data; refuses if the database already has collections
npm run seed -- --reset   # drops the whole MONGODB_DB database first, then seeds
```

Safety rules built into `server/scripts/seed.ts`:

- It writes only to `MONGODB_DB`, and refuses if that name equals the legacy database named in `DATABASE_URL` (or `cycle-control-manager`).
- It refuses to run with `NODE_ENV=production` unless `--allow-production` is passed. Do not do that without owner approval.
- It refuses a non-empty database unless `--reset` is given. **`--reset` drops the entire database.** Check `MONGODB_DB` first.
- After inserting, it runs `syncIndexes()` so all indexes (unique, TTL, compound) exist.

### What is seeded

Data comes from `server/scripts/fixtures/demo-data.json` (exported once from the Phase 1 client mocks; amounts converted to cents, dates shifted so "today" matches the day you seed) and is loaded by `server/scripts/seed-data.ts`. It creates:

- Two operating organizations (with branches, fleet, rental rates, parts with fitment, stock, orders, bookings, work orders) and three more in the approval queue.
- Users for every role, the catalog (makes, models, categories, brands), plans, coupons (`WELCOME10`, 10% off platform-wide; `RIDE25`, $25 off Iron Horizon parts over $100) and reviews. Seeded held deposits carry a simulated payment-intent id.

### Demo accounts (development only)

All seeded users share the password `Password123`. **Never use these accounts or this password outside local or demo environments.**

| Account | Role |
| :--- | :--- |
| `admin@cyclehub.example` | super admin |
| `owner@ironhorizon.example` | business owner |
| `riley@ironhorizon.example` | staff |
| `sam@ironhorizon.example` | mechanic |
| `jordan@example.com` | customer |

## Legacy user migration (`npm run migrate:users`)

Copies accounts from the legacy `users` collection into `cyclehub`. Nothing else from the legacy database is migrated (bicycle collections stay untouched, decision Q2).

```bash
npm run migrate:users             # DRY RUN (default): prints what would happen, writes nothing
npm run migrate:users -- --apply  # performs the copy
```

- Roles: `admin` becomes `super_admin`, `seller` becomes `business_owner` plus a `pending` organization (no branch yet; the owner adds branches during onboarding), `buyer` becomes `customer`.
- bcrypt hashes are kept, so users keep their passwords. Soft-deleted legacy users are skipped. Users already migrated (same `legacyId`) or whose email already exists are skipped, so re-running is safe.
- The legacy database is only read. Target and legacy database names must differ.
- **Do not run `--apply` without owner approval** (plan task 2.16). The dry run reported 6 users (3 sellers) at the time of writing.

## Indexes

- Mongoose `autoIndex` is **on** in development and test, **off** when `NODE_ENV=production` (so serverless cold starts do not build indexes).
- `npm run seed` runs `syncIndexes()`. For a database that already has data (for example production), run `npm run db:indexes`, which only creates/updates indexes; see `docs/DEPLOYMENT.md`.
- Indexes that matter for correctness, not just speed: `UnitDayLock` unique `(unit, day)` (double-booking guard) and its TTL on `expiresAt` (unpaid holds), `WebhookEvent` unique `(provider, eventId)` (webhook idempotency), unique user email, `Counter`-based references, refresh and auth-token TTLs. Without them the guarantees in `server/README.md` do not hold.

## Resetting a local database

Use `npm run seed -- --reset` against a **personal development database** only. Tests never touch Atlas; they use an in-memory database (see `docs/TESTING_WORKFLOW.md`).
