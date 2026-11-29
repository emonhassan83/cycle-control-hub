# CycleHub

A motorcycle **rental, marketplace and business-management platform**: customers rent and buy motorcycles, shop for parts that fit their bike, and book servicing; businesses run fleets, stock, orders and workshops; the platform owner approves businesses and earns commission and subscriptions.

CycleHub grew from Cycle Control Hub, a bicycle sales app. The original Vite + Express code is preserved in the git tag `legacy-v1`.

## Status

| Part | State |
| :--- | :--- |
| `client/` (Next.js 16) | Phases 1 and 3 done: public storefront and five role portals, every page reading the API with real sign-in |
| `server/` (NestJS 12) | Phase 2 done: full API, seed data, user migration script, API tests for critical paths. Live Stripe test-mode verification pending |
| Integration, final QA | Phase 3 done; Phase 4 (testing and QA) in progress. Live Stripe test mode is unverified (needs keys) |
| Deployment | Not deployed yet (see `docs/DEPLOYMENT.md`) |

The roadmap, decisions and task statuses are in [`docs/plan.md`](docs/plan.md).

## Tech stack

- **Client:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Ant Design 6, Redux Toolkit, Motion, Lenis
- **API:** NestJS 12, Mongoose 9, class-validator, Swagger, JWT access tokens with rotating refresh cookies
- **Data:** MongoDB Atlas (database `cyclehub`)
- **Payments:** Stripe only, USD, test mode (Checkout, Billing, Connect Express)
- **Media:** Cloudinary
- **Hosting:** Vercel (client and API)

## Portals

| Portal | Route | Who |
| :--- | :--- | :--- |
| Super admin | `/admin` | Platform owner: approvals, catalog, plans, commissions, payments, audit |
| Business | `/business` | Business owner: branches, fleet, rentals, listings, parts and stock, orders, maintenance, finance |
| Staff | `/staff` | Operations: bookings, handover and return, orders, stock |
| Mechanic | `/mechanic` | Workshop: assigned jobs, inspections, parts used |
| Account | `/account` | Customer: rentals, orders, garage, service bookings, membership |

Plus a public storefront (rentals, motorcycles for sale, parts by vehicle fitment, service booking, membership). Access control and organization isolation are enforced by the API.

## Quick start

Prerequisites: Node.js 20 or newer, and a MongoDB Atlas database for the API.

```bash
# API
cd server
npm install
cp .env.example .env      # set DATABASE_URL and JWT_ACCESS_SECRET (32+ chars)
npm run seed              # demo data
npm run start:dev         # http://localhost:5000/api/v1  (Swagger: /api/v1/docs)

# Client
cd client
npm install
cp .env.example .env.local   # set API_BASE_URL and GATEWAY_SECRET (same value as the API's)
npm run dev               # http://localhost:3000
```

The browser never calls the API: Next.js Server Components, Server Actions and `proxy.ts` call it server-side. Seeded demo accounts (development only, password `Password123`) are listed in [`docs/DATABASE_SEEDING.md`](docs/DATABASE_SEEDING.md). Full setup, environment variables and scripts: [`docs/development.md`](docs/development.md).

## Repository layout

```
client/   Next.js web app
server/   NestJS API (src/, test/, scripts/)
e2e/      Playwright browser tests
docs/     plan and engineering docs
```

Details: [`docs/FOLDER_STRUCTURE.md`](docs/FOLDER_STRUCTURE.md).

## Documentation

| Doc | Content |
| :--- | :--- |
| [`docs/plan.md`](docs/plan.md) | Roadmap, decisions, data model, status |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | System architecture and key flows |
| [`docs/API_GUIDELINES.md`](docs/API_GUIDELINES.md) | Response envelope, errors, pagination, route families |
| [`docs/AUTHENTICATION.md`](docs/AUTHENTICATION.md) | Sessions, roles, permissions, tenant isolation |
| [`docs/CODING_RULES.md`](docs/CODING_RULES.md) | Code conventions |
| [`docs/DATABASE_SEEDING.md`](docs/DATABASE_SEEDING.md) | Database, seed and user migration |
| [`docs/development.md`](docs/development.md) | Local development |
| [`docs/TESTING_WORKFLOW.md`](docs/TESTING_WORKFLOW.md) | Testing approach |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Vercel deployment guide |
| [`server/README.md`](server/README.md), [`client/README.md`](client/README.md) | App-level conventions |

## Security notes

- Secrets live only in git-ignored `.env` files; only `NEXT_PUBLIC_*` values reach the browser. The API URL and `GATEWAY_SECRET` are server-only.
- Stripe test keys only; live keys are rejected by the API at boot.
- Demo accounts are for development and review only; the login page lists them in development only.

## License

No license file is included in the repository; the API package is marked `UNLICENSED`. Confirm licensing with the project owner before reuse.
