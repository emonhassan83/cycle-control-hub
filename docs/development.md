# Development Guide

Local setup for the two apps. Phase status and decisions are in `docs/plan.md`.

## Prerequisites

- **Node.js 20 or newer** (`engines` in `server/package.json`). The project is developed on Node 24.
- npm (each app has its own `package-lock.json`; there is no root workspace).
- A MongoDB Atlas cluster (replica set) for the API. Create a personal development database; never point local work at production.
- Optional: Stripe CLI (only for live Stripe test-mode work), SMTP credentials, Cloudinary account.

## Setup

```bash
# API
cd server
npm install
cp .env.example .env        # fill DATABASE_URL, JWT_ACCESS_SECRET (32+ chars); the rest is optional
npm run seed                # demo data into MONGODB_DB (see docs/DATABASE_SEEDING.md)
npm run start:dev           # http://localhost:5000/api/v1

# Web client (separate terminal)
cd client
npm install
cp .env.example .env.local
npm run dev                 # http://localhost:3000
```

`.env` files are git-ignored. Only `.env.example` files are committed.

## Environment variables

The API validates its environment with zod at boot and refuses to start on bad config. Full list and comments: `server/.env.example`.

| Variable | Notes |
| :--- | :--- |
| `DATABASE_URL`, `MONGODB_DB` | Atlas URI; database name (default `cyclehub`) |
| `APP_URL`, `CORS_ORIGINS` | Client URL (emails, Stripe redirects) and allowed browser origins (comma separated) |
| `JWT_ACCESS_SECRET` | At least 32 characters. Also `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL_DAYS`, `BCRYPT_SALT_ROUNDS` |
| `EMAIL`, `APP_PASS` | SMTP (Gmail app password). Empty means emails are logged, not sent |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Test keys only (`sk_test_...`; live keys are rejected). Empty means simulation mode |
| `CLOUDINARY_*` | Signed uploads |
| `CRON_SECRET` | Protects `/api/v1/cron/daily` (16+ characters) |
| `PLATFORM_COMMISSION_BPS`, `TAX_RATE_BPS` | Basis points (1000 = 10%) |

Optional on the API: `GATEWAY_SECRET` (16+ characters) to rate-limit by the browser IP the client forwards.

Client (`client/.env.example`): `API_BASE_URL` (server-only), `GATEWAY_SECRET` (same value as the API's, server-only), `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`. Only `NEXT_PUBLIC_*` values reach the browser, so never put secrets there.

## Running

| App | URL | Notes |
| :--- | :--- | :--- |
| Client | `http://localhost:3000` | Reads the API server-side; sign in with a seeded demo account on `/login` |
| API | `http://localhost:5000/api/v1` | Health check: `GET /api/v1/health` |
| Swagger | `http://localhost:5000/api/v1/docs` | OpenAPI JSON at `/api/v1/docs-json` |

The browser never calls the API; the Next.js server does. To exercise the API directly, use Swagger (Authorize with the access token from `POST /auth/login`) or any HTTP client to exercise the API. Demo accounts are in `docs/DATABASE_SEEDING.md`.

## Payments locally

Without `STRIPE_SECRET_KEY` the API runs payments in **simulation mode**: checkouts return `checkoutUrl: null`, and `POST /api/v1/payments/:id/simulate` with `{ "outcome": "succeeded" | "expired" }` settles them through the same code path as a webhook. `GET /api/v1/payments/config` reports the mode.

For real Stripe test-mode flows (test key, Stripe CLI webhook forwarding, Connect, Customer Portal, plan price sync), follow the Payments section of `server/README.md`. This has not been verified end to end yet (plan task 2.11).

## Useful scripts

Server (`server/`):

| Script | Purpose |
| :--- | :--- |
| `npm run start:dev` | Watch mode |
| `npm run build` / `npm run start:prod` | Compile to `dist/` / run it |
| `npm run typecheck`, `npm run lint` | `tsc --noEmit`; oxlint (type-aware) |
| `npm run format` | Prettier |
| `npm test`, `npm run test:e2e` | Unit specs; API tests (see `docs/TESTING_WORKFLOW.md`) |
| `npm run seed`, `npm run migrate:users` | See `docs/DATABASE_SEEDING.md` |

Client (`client/`): `npm run dev`, `build`, `start`, `lint`, `typecheck`.

## Troubleshooting

- API exits at boot with "Invalid environment configuration": read the listed variables; the usual cause is a missing or short `JWT_ACCESS_SECRET`.
- Transactions fail locally: the database must be a replica set (Atlas is; a plain local `mongod` is not).
- Browser requests blocked by CORS: add the client origin to `CORS_ORIGINS`.
- A 500 with no detail: set `DEBUG_ERRORS=1` to print it to stderr.
- Next.js behaves unexpectedly: this Next version has breaking changes; see `client/node_modules/next/dist/docs/` and `client/README.md`.
