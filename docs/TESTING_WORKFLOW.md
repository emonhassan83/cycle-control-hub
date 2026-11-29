# Testing Workflow

Testing is deliberately focused: critical, security-sensitive and high-risk paths only. Routine regression coverage is added later (Phase 4, `docs/plan.md` section 10).

## What is tested

| Area | Why | Where |
| :--- | :--- | :--- |
| Auth: register, no hash leakage, refresh rotation and reuse detection, single-use password reset | Security | `server/test/foundation.e2e-spec.ts` |
| Tenant isolation: cross-org and cross-branch access is 404, lists never contain other orgs' ids, mechanic and customer limits, role gates (403), `X-Organization-Id` cannot widen access | Security | `server/test/isolation.e2e-spec.ts` |
| Rental double booking: N simultaneous bookings for fewer units, exactly the available number succeed (409 for the rest); expiry releases locks; repeated settlement is a no-op | Data integrity | `server/test/booking-concurrency.e2e-spec.ts` |
| Stock oversell: concurrent checkouts never exceed on-hand; paid checkout commits stock once; expiry releases reservations | Data integrity | `server/test/stock-concurrency.e2e-spec.ts` |
| Stripe webhook: signature rejection, settlement, duplicate event delivery, different event for an already settled session | Payments | `server/test/webhook.e2e-spec.ts` |
| Pricing and payment math (cents, commission, rental and order pricing) | Money | `server/src/modules/{orders,rentals}/pricing.spec.ts`, `server/src/modules/payments/payments.math.spec.ts` |

Not covered yet: the client (no automated tests), subscription lifecycle, refunds end to end, live Stripe. Live Stripe test-mode verification is blocked on test keys (plan task 2.11).

## How the API tests run

- **Vitest 4** with two configs: `vitest.config.ts` (unit specs, `src/**/*.spec.ts`) and `vitest.config.e2e.ts` (API tests, `test/**/*.e2e-spec.ts`).
- `server/test/helpers.ts` (`createTestApp`) boots the **real app** (same guards, pipes, filter and interceptor as production) against an **in-memory MongoDB replica set** from `mongodb-memory-server`, so transactions work. It sets its own environment and uses a `cyclehub_test` database; `server/.env` is ignored under `NODE_ENV=test`.
- **Tests must never run against Atlas.** There is no configuration that points them there; do not add one.
- The first run downloads a `mongod` binary, so it is slow and needs network access. Each file starts its own replica set; files run sequentially.
- Helpers: `signUp` / `signIn` (real auth routes, but login is throttled to 10 per minute per IP), `actAs` (signs an access token for a user already in the database, for bulk tests), `createCustomer`, `bearer`. Seeded scenarios reuse the demo seed (`seedDemo`).

```bash
cd server
npm test                                   # unit specs (pricing, payments math)
npm run test:e2e                           # all API tests
npx vitest run --config ./vitest.config.e2e.ts test/isolation.e2e-spec.ts    # one API test file
npx vitest run src/modules/rentals/pricing.spec.ts                            # one unit spec
npm run typecheck && npm run lint          # also required before finishing
```

Set `DEBUG_ERRORS=1` to print 500s while debugging a failing test.

## Adding tests

- Add a test only for a critical, security-sensitive or high-risk behavior. A new `/org/*` route needs a cross-org 404 check.
- Prefer the real HTTP stack (`ctx.http`) over mocking services. Money assertions are in integer cents.
- Keep tests independent of wall-clock time where possible (the seed shifts dates relative to "today").

## Client verification (Phase 1)

There are no automated client tests. To check UI work:

1. `npm run typecheck`, `npm run lint`, `npm run build` in `client/` (all must pass).
2. Serve the production build (`npm run start`) and take screenshots with a headless browser. The Phase 1 sweep covered 95 routes at 390px and 1440px, each in a fresh context with the right demo role, checking load, console errors, horizontal overflow and broken internal links (results in `docs/plan.md` section 12.1).
3. For readable React and Ant Design warnings, check key pages in dev mode (`npm run dev`).

## Phase 4 plan (not started)

- Unit tests for pricing, availability, stock and permissions; API tests for all roles with cross-org checks on every tenant-scoped route.
- Stripe: payments, refunds, duplicate webhooks, subscription lifecycle (with test keys and Stripe CLI).
- Playwright end-to-end tests for each role's primary journeys.
- Browser matrix: Chrome, Firefox, Safari/WebKit, Edge, plus mobile; keyboard-only and reduced-motion passes; Lighthouse baseline.
- Final QA report: passed / failed / blocked / unresolved.
