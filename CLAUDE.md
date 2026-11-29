# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project state — read `docs/plan.md` first

The repo is mid-upgrade from **Cycle Control Hub** (a bicycle sales/servicing app) to **CycleHub** (a motorcycle rental, marketplace and business-management platform). `docs/plan.md` is the source of truth: confirmed decisions (§11), the phase task tables with statuses, the target data model, and the known defects in the legacy code (§1.4). Work strictly phase by phase, don't start the next phase without the owner's approval, and update task statuses and the change log in `docs/plan.md` as work lands.

Decisions already made:
- **In-place migration**: `client/` becomes a Next.js App Router app and `server/` becomes NestJS, on a working branch. The legacy code is tagged `legacy-v1`.
- **Motorcycles only.** Leave the existing bicycle collections in MongoDB alone. Use fresh seed data and migrate only users (`admin`→`super_admin`, `seller`→`business_owner`, `buyer`→`customer`). Don't run destructive migrations without approval.
- **Stripe only, USD**, with Stripe Connect (Express) for business payouts plus SaaS plans. SSLCommerz is removed in Phase 2. Use test mode only.
- **Five portals**: `/admin`, `/business`, `/staff`, `/mechanic`, `/account`, plus a public storefront. RBAC and organization isolation are enforced in the backend. Cross-org access returns 404.
- **Cloudinary** hosts media.

Work happens on branch `feat/cyclehub-phase-1`. `client/` is already the new **Next.js 16** app (Phase 1, mock data). `server/` is the **NestJS 12** API (Phase 2, seeded to the Atlas database `cyclehub`). Phase 3 connects the client to it.

## Client (`client/`, Next.js 16)

Read `client/README.md` before changing the client. It covers the folder layout and the conventions: data layer, `Media` keys, `Reveal`, the Ant Design CSS layer, and Next 16 async `params`. This Next version has breaking changes. `client/node_modules/next/dist/docs/` is the reference.

```bash
npm run dev        # http://localhost:3000
npm run build      # production build + type check
npm run lint       # eslint flat config
npm run typecheck  # tsc --noEmit
```

The big picture:
- Route groups: `(public)` storefront, `(auth)`, and `(portal)/{admin,business,staff,mechanic,account}`. Each portal layout calls `requireRole` from `src/lib/session.ts`. Phase 1 uses a demo cookie chosen on `/login`, which is not real auth.
- Pages read through `src/lib/data/*`, which is mock-backed and gets swapped for the API in Phase 3. Portal data functions take a `Scope` (org/branch/customer/mechanic) that mirrors the backend's tenant isolation.
- Portal sidebars come only from `src/config/portals.ts`, and public navigation from `src/config/site.ts`.
- Redux (`src/store`) holds only client state: cart, compare, wishlist and the selected vehicle. It's persisted to localStorage and rehydrated after mount.

There are no automated tests yet. To check UI work, run a typecheck, lint and build, then take screenshots against `next start`.

## Server (`server/`, NestJS 12)

Read `server/README.md` before changing the server. It covers the layout, route families (`/me`, `/org`, `/admin`, public), tenant isolation rules, cross-module contracts, concurrency rules and Stripe setup.

```bash
npm run start:dev   # http://localhost:5000/api/v1 · Swagger at /api/v1/docs
npm run typecheck   # tsc --noEmit
npm run lint        # oxlint
npm test            # unit specs (src/**/*.spec.ts)
npm run test:e2e    # API tests on an in-memory MongoDB replica set (never Atlas)
npx vitest run --config ./vitest.config.e2e.ts test/isolation.e2e-spec.ts   # one e2e file
npm run seed        # demo data into MONGODB_DB (default cyclehub); --reset replaces it
```

The big picture:
- ESM: relative imports end in `.js`. All Mongoose models are registered once in the global `DatabaseModule` (`src/database/`); inject with `@InjectModel(M.X)`. Money is integer cents.
- Global guards: throttler → `JwtAuthGuard` (Bearer) → `AccessGuard` (`@Roles`, `@Permissions` + `@Tenant()`). Every `/org/*` query starts from `scope(t)` in `src/common/tenant.ts`; out-of-scope ids are 404.
- Payments run in simulation mode without a Stripe key (`POST /payments/:id/simulate`). Domains settle through `PaymentHooks`; daily sweeps register with `CronRegistry` (Vercel Cron, no Redis).
- `server/.env` points at Atlas: tests use an in-memory database only, and scripts must target `MONGODB_DB`. The legacy database in `DATABASE_URL` is only ever read (user migration).
- The legacy Express API and Vite client live only in the `legacy-v1` tag.

## Docs caveat

`docs/ARCHITECTURE.md`, `API_GUIDELINES.md`, `FOLDER_STRUCTURE.md` and the root `README.md` describe this project. `AI_SYSTEM_PROMPT.md`, `AUTHENTICATION.md`, `CODING_RULES.md`, `DATABASE_SEEDING.md`, `development.md` and `TESTING_WORKFLOW.md` were copied from a different project ("Medico", Prisma/PostgreSQL) and are **inaccurate**. They're scheduled to be rewritten (plan task 1.24), so don't rely on them.
