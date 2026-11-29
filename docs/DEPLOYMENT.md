# Deployment

Target: **Vercel** for both apps (owner decision, `docs/plan.md` section 12.3), MongoDB Atlas, Stripe (test mode only until launch) and Cloudinary.

> **Status: nothing has been deployed yet.** This guide is based on the code and configuration in the repo. Items marked *Unverified* have not been tried on Vercel; confirm them on the first deployment and update this file.

## Topology

| Piece | Host | Notes |
| :--- | :--- | :--- |
| Web client (`client/`) | Vercel project, root directory `client` | Next.js, zero config |
| API (`server/`) | Vercel project, root directory `server` | NestJS as a serverless function. *Unverified:* Vercel's zero-config NestJS support is expected to detect `src/main.ts` (which calls `app.listen`); if it does not, a small serverless entry that exports the Nest app will be needed |
| Database | MongoDB Atlas | Database `cyclehub` (`MONGODB_DB`) |
| Payments | Stripe | Test keys only; the API rejects `sk_live_` keys at boot |
| Media | Cloudinary | Signed direct uploads from the browser |

The client and API are on **different domains**, so CORS and cookie settings below matter.

## 1. Atlas

- Use the same cluster as development but only the `cyclehub` database (or a dedicated production database via `MONGODB_DB`). Never the legacy database name.
- Network access: Vercel functions use dynamic IPs, so Atlas must allow connections from them. The simple option is `0.0.0.0/0` with strong credentials (a least-privilege database user for `MONGODB_DB`); a stricter option is Vercel's static IPs or private networking if the plan supports it. *Unverified.*
- The cluster must be a replica set (Atlas default) for transactions.

## 2. Indexes

`autoIndex` is **off** when `NODE_ENV=production`, so indexes are not built on cold starts. Correctness depends on them: the unit-day lock unique index and its TTL, webhook event uniqueness, unique emails, token TTLs.

- For a fresh database: run `npm run seed` from a local machine with `DATABASE_URL` and `MONGODB_DB` pointing at the target. It builds all indexes via `syncIndexes()`. The seed refuses `NODE_ENV=production`, refuses a non-empty database without `--reset`, and loads **demo data**, so it is suitable only for demo or staging environments.
- For a real production database (no demo data), or after a deploy that changes schema indexes, run `npm run db:indexes` from a local machine with `DATABASE_URL` and `MONGODB_DB` pointing at the target. It only creates/updates indexes and never touches data.
- Re-run after any schema index change.

## 3. API project (`server/`)

Vercel settings: root directory `server`, framework preset NestJS (or auto-detected). Build uses `npm run build` (`nest build` to `dist/`).

`server/vercel.json` already defines the cron:

```json
{ "crons": [{ "path": "/api/v1/cron/daily", "schedule": "0 9 * * *" }] }
```

### Environment variables

Names and defaults are in `server/.env.example`. Set these in the Vercel project (never commit values):

| Variable | Production notes |
| :--- | :--- |
| `NODE_ENV` | `production` (Vercel sets this for production deployments; it enables `Secure` cookies and disables autoIndex) |
| `DATABASE_URL`, `MONGODB_DB` | Atlas URI and database name |
| `APP_URL` | Public URL of the client (used in emails and Stripe redirects) |
| `CORS_ORIGINS` | Comma-separated list of exact client origins, e.g. the production client URL. Include no wildcards. Credentials are enabled |
| `JWT_ACCESS_SECRET` | New random value, 32+ characters, different from development |
| `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL_DAYS`, `BCRYPT_SALT_ROUNDS` | Defaults are fine |
| `EMAIL`, `APP_PASS` | SMTP sender. Without them emails are only logged, so password reset and invites will not reach users |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Test mode (`sk_test_...`) and the webhook signing secret of the registered endpoint (section 5). If the key is unset, payments run in simulation mode (non-production only), so production needs it |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Signed uploads |
| `CRON_SECRET` | Random, 16+ characters. Vercel Cron sends it as `Authorization: Bearer <CRON_SECRET>`; without it `/api/v1/cron/daily` returns 503 |
| `GATEWAY_SECRET` | Optional, 16+ characters, same value as the client's. Lets the API rate-limit and audit by the browser IP the client forwards |
| `PLATFORM_COMMISSION_BPS`, `TAX_RATE_BPS` | Basis points |

### Cookies and domains

The browser never calls the API: the Next.js client calls it server-side, and the session cookies (`ch_at`, `ch_rt`) are first-party cookies set by the client (`httpOnly`, `SameSite=Lax`, `Secure` in production). No cross-site cookie setup is needed, and the API can be on any domain served over HTTPS. The API still issues its own `ch_rt` cookie (`SameSite=None` in production, path `/api/v1/auth`), which the client reads from the response. `refresh` and `logout` reject any browser `Origin` not in `CORS_ORIGINS`.

### Cron

Vercel Cron calls `GET /api/v1/cron/daily` once a day (the Hobby plan allows daily crons only) with `Authorization: Bearer <CRON_SECRET>`; the route also accepts `POST` for manual runs. The job sweeps expired holds and checkouts, reminders and price alerts, and is safe to re-run. Check the response and function logs after the first scheduled run (not yet verified on Vercel).

### Serverless limits to remember

No Redis or workers; rate limiting is in-memory per instance (best effort). Request bodies are limited (about 4.5 MB), which is why uploads go browser to Cloudinary. See `server/README.md` (Serverless notes).

## 4. Client project (`client/`)

Root directory `client`, framework Next.js, build `npm run build`.

| Variable | Value |
| :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | Public client URL (metadata) |
| `API_BASE_URL` | `https://<api-domain>/api/v1` (server-only) |
| `GATEWAY_SECRET` | Same value as the API's `GATEWAY_SECRET` (16+ characters, server-only) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Test publishable key |

Only `NEXT_PUBLIC_*` values are exposed to the browser. Never set `INSECURE_COOKIES=1` in a deployment: it exists only to run a production build over plain http on localhost for browser tests. Without Stripe keys, payments run in simulation mode and the client shows a labelled test-payment page.

## 5. Stripe webhook endpoint

1. In the Stripe dashboard (test mode) add an endpoint: `https://<api-domain>/api/v1/payments/webhook`.
2. Subscribe it to the same events used for local forwarding. The authoritative list is the `--events` argument in the Payments section of `server/README.md`.
3. Copy the endpoint's signing secret into `STRIPE_WEBHOOK_SECRET` and redeploy.
4. Enable Connect (Express, US) and configure the Customer Portal in the test dashboard, then create plan prices with `POST /api/v1/admin/plans/:code/sync-stripe` for each plan (as a super admin).

The webhook route verifies signatures against the raw body (`rawBody: true` in `main.ts`). *Unverified on Vercel:* confirm raw-body handling works in the serverless runtime with a Stripe test event.

## 6. Checklist for the first deployment

- [ ] Atlas network access and database user in place; correct `MONGODB_DB`
- [ ] Indexes created (section 2)
- [ ] API env vars set; `GET /api/v1/health` returns `db: "up"`
- [ ] Swagger reachable at `/api/v1/docs` (decide whether to keep it public)
- [ ] `CORS_ORIGINS` and `APP_URL` match the deployed client; sign in and refresh work across domains
- [ ] Stripe webhook registered; a test checkout settles and a repeated event is a no-op
- [ ] Cron runs and returns 200 with the secret, 403 without it
- [ ] Cloudinary signed upload works
- [ ] No demo accounts or `Password123` in any environment that is not a demo
- [ ] Update this file with what was verified, and `docs/plan.md`
