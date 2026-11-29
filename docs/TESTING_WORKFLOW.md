# Testing Workflow

Testing is deliberately focused on critical, security-sensitive and high-risk paths. There is no routine regression coverage. The latest results are in `docs/plan.md` section 12.7.

## What is tested

| Area | Why | Where |
| :--- | :--- | :--- |
| Auth: register, no hash leakage, refresh rotation and reuse detection, single-use password reset | Security | `server/test/foundation.e2e-spec.ts` |
| Tenant isolation: cross-org and cross-branch access is 404, lists never contain other orgs' ids, mechanic and customer limits, role gates (403), `X-Organization-Id` cannot widen access | Security | `server/test/isolation.e2e-spec.ts` |
| Permission model: owner-only permissions (members, branches, refunds, billing, finance, rates…) never granted to staff or mechanics; mechanics only get maintenance rights | Security | `server/src/common/access.spec.ts` |
| Payments, refunds and settlement ownership: nobody can simulate or read another customer's payment; admin commission override is role-gated, validated and audited; gateway client-IP headers are ignored without the shared secret and give per-client rate limits and audit IPs with it | Security | `server/test/security.e2e-spec.ts` |
| Rental double booking: N simultaneous bookings for fewer units, exactly the available number succeed (409 for the rest); expiry releases locks; repeated settlement is a no-op | Data integrity | `server/test/booking-concurrency.e2e-spec.ts` |
| Stock oversell: concurrent checkouts never exceed on-hand; paid checkout commits stock once; expiry releases reservations | Data integrity | `server/test/stock-concurrency.e2e-spec.ts` |
| Money lifecycle in simulation mode: rental cancel refund rule (48 h), no double refund; deposit capture for overage/damage capped at the deposit, release when nothing is owed, no double return; order refunds (once, never above paid, other org → 404); membership and business subscription activation | Money | `server/test/payments-lifecycle.e2e-spec.ts` |
| Stripe webhook: signature rejection, settlement, duplicate event delivery, different event for an already settled session | Payments | `server/test/webhook.e2e-spec.ts` |
| Pricing and payment math (cents, commission, rental and order pricing) | Money | `server/src/modules/{orders,rentals}/pricing.spec.ts`, `server/src/modules/payments/payments.math.spec.ts` |
| Browser: login errors, httpOnly session cookies, silent refresh, sign-out, role gates, safe `next` redirects, cross-org/customer/branch records hidden in the UI | Security | `e2e/tests/access.spec.ts` |
| Browser journeys: parts order with coupon → test payment → paid invoice; cancelled payment stays unpaid; rental booking → payment → confirmed → cancel with refund; no licence blocks payment | Customer | `e2e/tests/customer.spec.ts` |
| Browser journeys: staff handover and return with deposit capture; mechanic moves a job and adds a note; owner adds a branch; admin approves an application and blocks a user (who then can't sign in) | Operations | `e2e/tests/operations.spec.ts` |
| Every primary page per role renders with no console errors and no horizontal scroll (desktop and phone widths) | Responsive | `e2e/tests/pages.spec.ts` |

**Not covered:**
- Live Stripe test mode: hosted Checkout, Customer Portal, Connect onboarding and transfers, real webhook delivery. This is blocked on test keys (plan task 2.11); everything runs in simulation mode.
- Subscription cancellation, because simulation mode has no cancel endpoint.
- Real Microsoft Edge and Safari. Edge is Chromium-based; WebKit stands in for Safari.
- Keyboard-only, screen-reader and Lighthouse passes.

## API tests (server)

- **Vitest 4** with two configs: `vitest.config.ts` (unit specs, `src/**/*.spec.ts`) and `vitest.config.e2e.ts` (API tests, `test/**/*.e2e-spec.ts`).
- `server/test/helpers.ts` (`createTestApp`) boots the **real app** against an **in-memory MongoDB replica set** from `mongodb-memory-server`. It uses the same guards, pipes, filter and interceptor as production, and the replica set lets transactions work. It sets its own environment and uses a `cyclehub_test` database; `server/.env` is ignored under `NODE_ENV=test`.
- **Tests must never run against Atlas.** There is no configuration that points them there; do not add one.
- The first run downloads a `mongod` binary, so it is slow and needs network access. Each file starts its own replica set; files run sequentially.
- Helpers:
  - `signUp` / `signIn` use the real auth routes, but login is throttled to 10 per minute per IP.
  - `actAs` signs an access token for a user already in the database, for bulk tests.
  - `createCustomer` and `bearer`.
  - Seeded scenarios reuse the demo seed (`seedDemo`).

```bash
cd server
npm test                                   # unit specs
npm run test:e2e                           # all API tests
npx vitest run --config ./vitest.config.e2e.ts test/isolation.e2e-spec.ts    # one API test file
npx vitest run src/modules/rentals/pricing.spec.ts                            # one unit spec
npm run typecheck && npm run lint          # also required before finishing
```

Set `DEBUG_ERRORS=1` to print 500s while debugging a failing test.

## Browser tests (`e2e/`, Playwright)

**What a run starts.** Each run starts a fresh, isolated stack:
- **API:** `npm --prefix ../server run e2e:stack` (`server/scripts/e2e-stack.ts`). It starts an in-memory MongoDB replica set, loads the demo seed, then runs the built API (`server/dist/main.js`) on port 5300 with `NODE_ENV=test`. Under `NODE_ENV=test`:
  - Atlas and SMTP are never touched.
  - Email goes to the in-memory outbox.
  - Payments run in simulation mode.
- **Web:** the client production build via `next start` on port 3300. It runs with `INSECURE_COOKIES=1`, because WebKit drops `Secure` cookies on plain-http localhost; never set this in a deployment. Before starting, the config deletes `.next/cache/fetch-cache`, so data cached by `next build` from another API isn't served.

**Projects.** There are six:
- `chromium-desktop` and `chromium-mobile` (Pixel 7)
- `firefox-desktop` and `firefox-mobile` (390 px viewport; Firefox has no mobile emulation)
- `webkit-desktop` and `webkit-mobile` (iPhone 14)

**Isolation.** Tests are independent and run in parallel against one database:
- Each test creates its own customers and records (`Api.newCustomer`, `Api.confirmedBooking`) with unique names and random future dates.
- Each test uses its own client IP: the browser sends `X-Forwarded-For`, and the API helper sends `X-Client-IP` plus the gateway secret. This keeps the per-IP login limit from colliding.

**Signing in.** Tests sign in through the real login form (`signIn` in `tests/fixtures.ts`) with the seeded accounts.

**Console errors.** The `consoleErrors` fixture collects browser errors, and journeys assert there are none. Two kinds are ignored:
- expected 404 resources;
- WebKit's reports of Next.js link prefetches (`?_rsc=`) cancelled by a navigation.

```bash
cd e2e
npm install && npm run install:browsers    # once (Playwright 1.65, ~3 browser engines)
npm run test:build                         # build server + client, then run all projects
npm test                                   # run against existing builds
npx playwright test --project=chromium-desktop tests/customer.spec.ts   # one project / file
npm run report                             # HTML report (traces and screenshots for failures)
npm run typecheck
```

The run leaves ports 5300 and 3300 free afterwards, and it doesn't conflict with a dev server on other ports. Rebuild the client (`npm --prefix ../client run build`) after client changes; `npm test` alone uses the last build.

## Adding tests

- Add a test only for a critical, security-sensitive or high-risk behavior. A new `/org/*` route needs a cross-org 404 check.
- Prefer the real HTTP stack (`ctx.http`) over mocking services. Money assertions are in integer cents.
- Keep tests independent of wall-clock time where possible (the seed shifts dates relative to "today").
- Browser tests: arrange data through the API helper, act through the UI, assert through the API where the UI is ambiguous. Never depend on another test's records or on seeded records another test mutates.
