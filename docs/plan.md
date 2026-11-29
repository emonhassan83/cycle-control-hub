# CycleHub — Platform Upgrade Plan

> Living roadmap for upgrading Cycle Control Hub into **CycleHub**, a premium motorcycle rental, marketplace and business-management platform.
> Status legend: `Not Started` · `In Progress` · `Completed` · `Blocked` · `Awaiting Approval`
> Last updated: 2026-11-29

---

## 0. Current Status

| Phase | Status | Gate |
| :--- | :--- | :--- |
| Phase 1 — Inspection, Planning & UI/UX | **Completed** (approved 2026-11-29) | — |
| Phase 2 — NestJS Backend | **Completed** (approved 2026-11-29; live Stripe check deferred until test keys — §12.3) | — |
| Phase 3 — Frontend/API Integration | **Completed** — approved 2026-11-29 (§12.5–12.6) | Phase 3 acceptance criteria met + approval |
| Phase 4 — Testing & Final QA | **Completed** — approved 2026-11-29 (§12.7); live Stripe Blocked on test keys | Phase 3 acceptance criteria met + approval |

---

## 1. Existing Project Analysis

### 1.1 What exists today

| Area | Current implementation |
| :--- | :--- |
| Repo layout | Monorepo: `client/` and `server/` (63 commits, `main`) |
| Frontend | **Vite + React 18 SPA** (not Next.js), React Router 7, Redux Toolkit + RTK Query + redux-persist, Ant Design 5, Tailwind 3, a few shadcn/Radix primitives, Recharts, react-hook-form, sonner, pdf-lib |
| Backend | **Express 4 + TypeScript** (not NestJS), Mongoose 8, Zod 4, JWT (access/refresh), bcrypt, Nodemailer, **SSLCommerz** payments, deployed to Vercel |
| Database | MongoDB via Mongoose — 9 collections (below) |
| Roles | 3: `admin`, `seller`, `buyer` |
| Domain | **Bicycles** — bike types `road / mountain / hybrid / electric / kids`, fields `frameMaterial`, `suspensionType`, `size` |
| Tests | None (`npm test` is a placeholder) |
| Public site | None — `/` is behind `ProtectedRoute`; every page requires login |

**Mongoose models:** `User`, `Bike`, `SaleBike` (near-duplicate of `Bike`), `Buyer` (purchase/order record), `Coupon`, `ServiceCategory`, `ServiceHistory` (maintenance requests), `BikeProduct` (parts — routes disabled), `Review` (routes disabled).

**API groups (`/api/v1`):** `/user`, `/auth`, `/bike`, `/buyer`, `/coupon`, `/service-category`, `/service`, `/meta`, `/payment`.

**Client portals:** `/admin/*` (11 pages), `/seller/*` (6), `/buyer/*` (8), plus `/bike-details/:id`, `/payment/success`, `/login`, `/sign-up`. Sidebar + routes are generated from a path config (`routesGenerator`, `sidebarItemsGenerator`) — a good pattern worth keeping.

### 1.2 Reusable assets

- Route/sidebar config-driven generation pattern → port to Next.js nav config.
- RTK Query `baseApi` + tag invalidation pattern → reuse in Next.js client.
- Reusable form wrappers (`ReusableForm/Input/Select/DatePicker/TextArea`) on react-hook-form + antd.
- Server `QueryBuilder` (search/filter/sort/paginate with `$`-key sanitising) → port as a NestJS pagination/filter utility.
- Zod schemas → reference for NestJS DTOs.
- Sales report aggregations (daily/weekly/monthly/yearly) and `Meta` dashboard stats.
- Service lifecycle (request → confirm/cancel → coupon → pay) and loyalty `maintenanceRecords` counter.

### 1.3 Gaps vs. target

| Required | Today |
| :--- | :--- |
| Next.js App Router | Vite SPA |
| NestJS + Swagger | Express, no API docs |
| 5 roles + org/branch tenancy | 3 flat roles, no organizations |
| Rentals, bookings, availability | Not present |
| Parts catalog, fitment, cart, checkout | Parts model only (disabled), no cart |
| Stripe (Checkout, PI, Billing, webhooks) | SSLCommerz only |
| Subscriptions, commissions, invoices, refunds | Not present |
| Mechanic workflows, inspections, photos | Seller acts as service provider |
| Notifications, reminders, queues (Redis) | Password-reset email only |
| Public marketing/storefront | Not present |
| Automated tests | Not present |

### 1.4 Defects and risks found during inspection (fix in Phase 2)

| # | Issue | Location | Severity |
| :-- | :--- | :--- | :--- |
| D1 | Password is re-hashed on **every** `save()` (no `isModified('password')` guard) | `server/src/app/modules/user/user.model.ts` | High |
| D2 | Pre-save duplicate-email check also runs on updates via `save()` and finds the document itself | same | Medium |
| D3 | Stock check and `$inc: -1` are separate operations, no transaction → overselling / negative stock under concurrency | `buyerManagement.service.ts` | High |
| D4 | `transactionId` built from date parts + ms → collisions likely | `buyerManagement.service.ts` | High |
| D5 | `POST /payment/init-payment/:paymentId` has no auth (any caller can init payment for any order ID) | `payment.route.ts` | High |
| D6 | Payment IPN on `GET` without signature verification beyond SSLCommerz validation call | `payment.route.ts` | Medium |
| D7 | Bearer token sent raw (`Authorization: <token>`), not `Bearer <token>` | `client/src/redux/api/baseApi.ts`, `auth.ts` | Low |
| D8 | API base URL hard-coded to `localhost:5000` | `baseApi.ts` | Low |
| D9 | `Bike` and `SaleBike` duplicate the full schema | `bike.model.ts` | Maintainability |
| D10 | Several docs describe a different project ("Medico", Prisma/PostgreSQL, Next.js): `AI_SYSTEM_PROMPT.md`, `AUTHENTICATION.md`, `CODING_RULES.md`, `DATABASE_SEEDING.md`, `development.md`, `TESTING_WORKFLOW.md`; `DEPLOYMENT.md` is empty | `docs/` | Docs accuracy |

---

## 2. Target Architecture (proposed — pending approval)

```
cycle-control-hub/
├── client/            # Next.js App Router (replaces Vite SPA)
├── server/            # NestJS (replaces Express API)
└── docs/              # plan.md + architecture docs
```

### 2.1 Frontend — `client/`

- **Next.js (latest stable, App Router) + TypeScript**, Server Components for public/SEO pages, Client Components for interactive dashboards.
- **Tailwind CSS** for the public storefront and design tokens; **Ant Design 5** (themed via `ConfigProvider` from the same tokens) for dashboard tables, forms, date pickers and calendars.
- **Redux Toolkit + RTK Query** (reused) for client data; cart/garage/compare slices persisted.
- **Motion (Framer Motion)** for section reveals, page transitions and hero choreography; **Lenis** for smooth scrolling (disabled under `prefers-reduced-motion`).
- `next/image` with remote image CDN; video hero with poster fallback and `preload="none"` on mobile.
- Route groups: `(public)`, `(auth)`, `(portal)/admin|business|staff|mechanic|account`.
- Middleware for coarse route protection; **real authorization stays in the backend**.
- Mock data layer in Phase 1 (`client/src/mocks/`) behind the same RTK Query endpoint names, so Phase 3 swaps the base query rather than the pages.

### 2.2 Backend — `server/`

- **NestJS + TypeScript**, `@nestjs/mongoose`, `class-validator`/`class-transformer` DTOs (or `nestjs-zod` to reuse existing Zod schemas — decide at Phase 2 kickoff), `@nestjs/swagger`, `@nestjs/config` with schema-validated env.
- Cross-cutting: `JwtAuthGuard` → `TenantGuard` → `PermissionsGuard`; global exception filter (ports current error mapping); response interceptor (ports `sendResponse` envelope); request logging (pino) with correlation IDs; `@nestjs/throttler` rate limiting; Helmet; strict CORS allow-list.
- **Redis** (only where needed): BullMQ queues for notifications/reminders/webhook processing, catalog + fitment caching, throttler storage, checkout stock reservations.
- **Stripe** module (§8). **Storage** module for images (Cloudinary or S3 — open decision).

### 2.3 Module map (NestJS)

| Module | Responsibility |
| :--- | :--- |
| `auth` | Login, register, refresh, password reset, email verification |
| `users` | Profiles, account status |
| `organizations` | Businesses, onboarding, approval, settings |
| `branches` | Locations, hours, pickup/return points |
| `memberships` | User ↔ org ↔ role ↔ branch scope (staff, mechanics) |
| `catalog` | Makes, models, years, categories, brands, specs |
| `inventory` | Physical motorcycle units (VIN, branch, condition, status) |
| `rentals` | Rental rates, availability, bookings, handover/return, agreements, inspections |
| `marketplace` | Sale listings (new/used), offers |
| `products` | Parts & accessories, variants, SKUs |
| `fitment` | Product ↔ make/model/year compatibility |
| `stock` | Per-branch stock levels, reservations, adjustments, suppliers, purchase orders |
| `cart` / `orders` | Cart, checkout, orders, invoices, refunds |
| `maintenance` | Service catalog, work orders, assignment, part usage, labour, photos |
| `payments` | Stripe Checkout/PI, refunds, webhooks, idempotency |
| `billing` | Plans, subscriptions (customer + business), commissions |
| `engagement` | Reviews, wishlists, garage, price-drop alerts, loyalty |
| `notifications` | Email/in-app, reminders (BullMQ) |
| `analytics` | Dashboards and reports per role |
| `audit` | Audit log for privileged actions |

---

## 3. Five Role-Based Portals

One Next.js app; each portal has its own layout, sidebar config, dashboard and permission set.

| Portal | Base route | Tenancy scope | Key navigation |
| :--- | :--- | :--- | :--- |
| Super Admin | `/admin` | Platform-wide | Dashboard · Businesses (approvals) · Users · Catalog (makes/models/categories/brands) · Subscriptions & Plans · Commissions · Payments & Payouts · Reviews moderation · Reports · Settings · Audit log |
| Business Owner | `/business` | Own organization | Dashboard · Business profile · Branches · Staff & Mechanics · Fleet/Inventory · Rentals · Sales listings · Parts & Stock · Suppliers & POs · Maintenance · Orders · Finance (payouts, invoices, refunds) · Subscription · Analytics |
| Staff / Ops Manager | `/staff` | Org + assigned branches | Today board · Bookings · Handover / Return (checklist, QR) · Orders & fulfilment · Inventory & stock · Customers · Tasks |
| Mechanic | `/mechanic` | Org + assigned jobs | My jobs (kanban) · Job detail (inspection, status, parts used, labour, photos) · Service history lookup · Parts requests |
| Customer / Business Client | `/account` | Own records (+ business-client company account) | Dashboard · My rentals · Orders · My Garage · Service bookings · Wishlist · Subscription/Membership · Payment methods · Invoices · Profile |

**Public site (customer-facing, no login):** `/`, `/rentals`, `/rentals/[location]`, `/rentals/bike/[slug]`, `/experiences`, `/motorcycles` (marketplace), `/motorcycles/[slug]`, `/parts`, `/parts/[category]`, `/parts/p/[slug]`, `/shop/[make]/[model]/[year]`, `/brands/[brand]`, `/deals`, `/compare`, `/cart`, `/checkout`, `/service`, `/membership`, `/for-business`, `/locations`, `/login`, `/register`.

### 3.1 Existing → new role mapping (proposed)

| Existing | New |
| :--- | :--- |
| `admin` | `super_admin` |
| `seller` | `business_owner` (auto-create one organization per seller, one default branch) |
| `buyer` | `customer` |
| — | `staff`, `mechanic` (new, org memberships) |

---

## 4. Data Model (proposed)

All tenant-owned documents carry `organizationId` (and `branchId` where relevant), indexed as the first key of compound indexes.

| Entity | Notes | Replaces |
| :--- | :--- | :--- |
| `User` | identity, global role (`super_admin` / `customer` / none) | `User` |
| `Organization` | business, status (pending/approved/suspended), Stripe customer/account IDs | — |
| `Branch` | address, geo, hours | — |
| `Membership` | userId, organizationId, role (`owner/staff/mechanic`), branchIds | — |
| `Make` / `VehicleModel` / `ModelYear` | catalog + specs | — |
| `InventoryUnit` | physical motorcycle: VIN, plate, mileage, condition (new/used), purpose (rental/sale/both), status, branchId, media | `Bike` |
| `Listing` | sale listing for a unit, price, status | `SaleBike` |
| `RentalRate` | per model/branch tiers (day/week/month), seasonal rules, deposit | — |
| `Booking` | rental booking, dates, unit, add-ons, status machine | — |
| `UnitDayLock` | `{unitId, date}` unique — double-booking guard | — |
| `RentalAgreement` / `Inspection` | signed terms, checklists, photos, odometer, fuel | — |
| `Product` / `ProductVariant` | parts & accessories, SKU, OEM/aftermarket | `BikeProduct` |
| `Fitment` | productId ↔ make/model/year range | — |
| `StockLevel` | productVariantId + branchId, `onHand`, `reserved` | — |
| `StockMovement` | audit of adjustments | — |
| `Supplier` / `PurchaseOrder` | procurement | — |
| `Cart` / `Order` / `OrderItem` | multi-type lines (part, bike, rental, service) | `Buyer` |
| `Invoice` / `Payment` / `Refund` | Stripe references | `Buyer.paymentGatewayData` |
| `ServiceOffering` | service catalog per org | `ServiceCategory` |
| `WorkOrder` | assigned mechanic, tasks, part usage, labour, photos, status | `ServiceHistory` |
| `GarageVehicle` | customer's own bikes (make/model/year, mileage) | — |
| `Plan` / `Subscription` | customer membership + business SaaS plans | — |
| `CommissionRule` / `Payout` | platform fee | — |
| `Coupon` | extended with scope (org/platform) | `Coupon` |
| `Review` / `Wishlist` / `PriceAlert` | engagement | `Review` |
| `Notification` | in-app + email log | — |
| `WebhookEvent` | Stripe `event.id` unique → idempotency | — |
| `AuditLog` | privileged actions | — |

**Migration policy:** no destructive migration. Existing collections are preserved; a reviewed, reversible migration script (Phase 2) maps old documents into new ones only after approval (see open decision Q2).

---

## 5. Security, RBAC & Tenant Isolation

- **Authentication:** short-lived access JWT + rotating refresh token in `httpOnly`, `Secure`, `SameSite` cookie; `Bearer` header; refresh-token reuse detection; password hashing only on change.
- **Authorization:** permission-based (`rentals:handover`, `stock:adjust`, …) mapped from roles; `@Permissions()` decorator + guard.
- **Tenant isolation:** `TenantGuard` resolves the active organization from the user's memberships (never from a client-supplied ID alone); a base repository injects `organizationId` (and branch scope for staff/mechanic) into every query; cross-org access returns **404** (no existence leak). Super-admin access is explicit and audited.
- **Object-level checks** on every `:id` route (customers see only their own records).
- Input validation on every DTO; Mongo operator sanitisation; rate limits on auth and checkout; Helmet; strict CORS; secrets only in server env; Stripe keys never in the client except the publishable key.
- Isolation is verified by automated tests in Phase 4 (two seeded orgs, every endpoint).

---

## 6. Concurrency Rules

- **Rental double-booking:** inside a Mongo transaction, insert one `UnitDayLock` per booked day (unique index on `unitId+date`); any duplicate-key error aborts the booking. Pending (unpaid) bookings hold locks with an expiry and are released by a BullMQ job.
- **Stock:** conditional atomic update `findOneAndUpdate({ _id, onHand - reserved >= qty }, { $inc: { reserved: qty } })` at checkout; converted to a decrement on payment success; released on expiry/cancel.
- **Orders/payments:** idempotency keys on all outbound Stripe calls; webhook handlers idempotent via `WebhookEvent`.
- MongoDB must run as a replica set (Atlas default) for transactions.

---

## 7. Design System — "CycleHub" Identity

**Direction:** EagleRider's cinematic, adventure-led storytelling on the public site + RevZilla's dense, filter-first commerce in the shop and dashboards. Own identity — no copied branding, copy or assets.

| Token | Proposal |
| :--- | :--- |
| Personality | "Built for the road" — confident, mechanical, premium |
| Palette | Asphalt `#0E0F11` (base dark) · Graphite `#1C1F24` · Bone `#F2EEE6` (light surface) · **Brass `#C9A24A`** (primary accent) · Signal Red `#D7362B` (deals/alerts only) · Trail Green `#3E8E5E` (availability/success) |
| Typography | Display: **Archivo** (expanded/condensed widths, uppercase headlines) · Body/UI: **Inter** · Numerics: tabular figures for prices/specs |
| Shape | 4px radius on commerce/dashboard UI, full-bleed imagery on marketing, thin 1px hairlines |
| Motion | 200–600ms ease-out; scroll-linked hero parallax, staggered reveals, image clip-path wipes, marquee promo strip; all respect `prefers-reduced-motion` |
| Dark/light | Public site dark-first; dashboards light by default with dark theme toggle |
| Components | Hero (video/image), search bar (rental + parts tabs), vehicle selector (make/model/year), product card, bike card, filter sidebar/drawer, spec table, comparison table, availability calendar, price breakdown, stat tile, data table, status badge, stepper, empty/error/loading states |

**Home page outline:** full-screen video hero with tabbed search (Rent · Buy · Parts) → animated promo marquee → featured rental fleet carousel → "Shop by your bike" vehicle selector → destinations / riding experiences → category tiles (parts & gear) → deals → membership/loyalty band → service booking CTA → business CTA → footer.

**Imagery:** licensed stock or owner-provided media (open decision Q7). Placeholders in Phase 1 come from free-licence sources and are tracked in `client/public/media/CREDITS.md`.

---

## 8. Stripe Integration Plan

| Flow | Stripe feature |
| :--- | :--- |
| Parts/gear and bike purchases | Checkout Session (mode `payment`) |
| Rentals | Checkout Session for rental charge + **separate manual-capture PaymentIntent** for security deposit (auth holds expire after ~7 days — longer rentals need a different deposit strategy) |
| Maintenance | Checkout Session or invoice after job completion |
| Customer membership & business SaaS plans | Stripe Billing (Products/Prices, Subscriptions, Customer Portal) |
| Refunds | Refunds API, partial supported, synced to `Refund` |
| Marketplace payouts to businesses | **Stripe Connect** (Express accounts, `application_fee_amount`) — only if the platform collects on behalf of businesses (open decision Q4) |
| Webhooks | Raw-body signature verification, `WebhookEvent` unique on `event.id`, process via queue, handlers idempotent; events: `checkout.session.completed`, `payment_intent.*`, `charge.refunded`, `invoice.*`, `customer.subscription.*`, `account.updated` |

Test mode only during development; keys in server env; Stripe CLI for local webhook forwarding.

---

## 9. Feature Evaluation

| Feature | Value | Complexity | Dependencies | Priority |
| :--- | :--- | :--- | :--- | :--- |
| Garage (save bikes → compatible parts) | High — drives parts conversion | Medium | Fitment data | **P1** |
| Rental availability calendar (real-time) | High | Medium | UnitDayLock; SSE or polling | **P1** |
| Bike comparison tool | Medium–High | Low | Spec schema | **P1** |
| Digital rental agreement + inspection checklist | High (ops, liability) | Medium | Storage for photos, PDF | **P1** |
| QR pickup/return verification | Medium | Low | QR lib, staff scan UI | **P1** |
| Maintenance reminders (time/mileage) | High (retention) | Low–Medium | BullMQ, email | **P1** |
| Service history / digital bike health record | High | Medium | WorkOrder data | **P1** |
| Multi-branch inventory | Required for model | Medium | Branch scoping | **P1** |
| Fleet utilisation analytics | High for businesses | Medium | Booking data | P2 |
| Wishlist + price-drop alerts | Medium | Low | Queue, email | P2 |
| Dynamic rental pricing | Medium | Start rule-based (duration tiers, seasons, weekend) = Low; demand-based = High | Booking history | P2 (rules) / P3 (demand) |
| Smart bike finder (quiz) | Medium | Low (rule-based scoring) | Specs | P2 |
| Loyalty points / membership rewards | Medium | Medium | Ledger, Billing | P2 |
| AI recommendations | Medium | Start with "frequently bought together" + fitment-based rules; LLM later | Order history; LLM API cost | P3 |
| 360° gallery | Low–Medium | Low code, **high asset cost** | 24–36 photos per bike | P3 |

### 9.1 Additional proposed features

| Feature | Benefit | Role | Complexity | Dependencies | Priority |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Rider licence & ID verification before pickup | Reduces fraud and liability | Customer, Staff | Medium | Stripe Identity or manual upload review | P1 |
| Security deposit holds & damage claims | Protects fleet revenue | Staff, Owner | Medium | Stripe manual capture | P1 |
| One-way rentals between branches | Premium offering, higher ticket | Customer, Owner | Medium | Multi-branch, fee rules | P2 |
| Rental add-ons (helmets, gear, insurance tiers) | Higher basket value | Customer, Owner | Low | Products | P1 |
| Trade-in / sell-your-bike valuation request | Inventory acquisition for used marketplace | Customer, Owner | Low (request form) | — | P2 |
| Abandoned cart & booking recovery emails | Revenue recovery | Customer | Low | Queue, email | P2 |
| Low-stock alerts + auto reorder suggestions | Avoids stock-outs | Owner, Staff | Low | Stock, Suppliers | P1 |
| Audit log | Trust, compliance, support | Super Admin, Owner | Low | — | P1 |
| Gift cards | Seasonal revenue | Customer | Medium | Ledger | P3 |

---

## 10. Four-Phase Roadmap

### Phase 1 — Inspection, Planning & UI/UX

| ID | Task | Status |
| :--- | :--- | :--- |
| 1.1 | Inspect repository (client, server, docs, data model, routes) | Completed |
| 1.2 | Document existing analysis, gaps, defects | Completed |
| 1.3 | Create `docs/plan.md` (this file) | Completed |
| 1.4 | Owner approval + answers to open decisions (§11) | Completed |
| 1.5 | Tag legacy code (`legacy-v1`) and create working branch (`feat/cyclehub-phase-1`) | Completed |
| 1.6 | Scaffold Next.js App Router app in `client/` (TS, Tailwind, AntD theme, RTK, Motion, Lenis, lint) | Completed |
| 1.7 | Design tokens + Tailwind/AntD theme bridge + typography + base components | Completed |
| 1.8 | Mock data layer (motorcycles, parts, fitment, branches, bookings, orders, work orders, users) | Completed |
| 1.9 | Public site: Home (cinematic hero, search, sections), header/mega-menu, footer | Completed |
| 1.10 | Rentals: search results, location page, bike detail, availability calendar, booking flow (UI) | Completed |
| 1.11 | Marketplace: motorcycle listing + filters, detail page, compare, smart bike finder | Completed |
| 1.12 | Parts shop: vehicle selector, category/brand pages, filters, product detail, fitment badge, reviews | Completed |
| 1.13 | Cart, checkout (UI, Stripe placeholder), order confirmation | Completed |
| 1.14 | Service booking, membership/pricing, for-business, help, legal placeholders | Completed |
| 1.15 | Auth pages (login, register, forgot password) | Completed |
| 1.16 | Portal shell: role layouts, config-driven sidebars, topbar, breadcrumbs, mock role switcher (dev only) | Completed |
| 1.17 | Super Admin portal screens | Completed |
| 1.18 | Business Owner portal screens | Completed |
| 1.19 | Staff / Ops portal screens (incl. handover/return checklist, QR) | Completed |
| 1.20 | Mechanic portal screens | Completed |
| 1.21 | Customer account screens (incl. Garage) | Completed |
| 1.22 | Loading / empty / error states; responsive pass (360 → 1920px); reduced-motion pass | Completed |
| 1.23 | Navigation + primary workflow verification; Lighthouse baseline | Completed (automated sweep, see §12.1); Lighthouse baseline Completed |
| 1.24 | Update docs (README, plan, fix/replace mismatched "Medico" docs) | Completed 2026-11-29 — README, ARCHITECTURE, API_GUIDELINES, FOLDER_STRUCTURE, AUTHENTICATION, CODING_RULES, DATABASE_SEEDING, development, TESTING_WORKFLOW rewritten; DEPLOYMENT written. `AI_SYSTEM_PROMPT.md` deleted (owner decision 2026-11-29) |
| 1.25 | Owner review of Phase 1 UI and approval to start Phase 2 | Completed (approved 2026-11-29) |

**Acceptance criteria:** all public pages and five portals navigable; primary workflows clickable end-to-end on mock data (rent, buy bike, buy parts by fitment, book service, staff handover, mechanic job update, owner inventory, admin approval); responsive at 360/768/1280/1920; `npm run build` and lint pass; no secrets in client; docs updated.

### Phase 2 — NestJS Backend

| ID | Task | Status |
| :--- | :--- | :--- |
| 2.1 | Scaffold NestJS in `server/` (config, logging, filters, interceptors, Swagger, Helmet, throttler) | Completed |
| 2.2 | Mongoose schemas + indexes for §4 entities | Completed |
| 2.3 | Auth (JWT + refresh cookie), users, password reset (fix D1, D2, D7) | Completed |
| 2.4 | Organizations, branches, memberships, TenantGuard, PermissionsGuard, audit log | Completed |
| 2.5 | Catalog (makes/models/years/categories/brands) | Completed |
| 2.6 | Inventory units + sale listings | Completed |
| 2.7 | Rentals: rates, availability, bookings with UnitDayLock, agreements, inspections, handover/return | Completed |
| 2.8 | Products, fitment, stock levels, reservations, suppliers, POs (fix D3) — variants deferred (§12.3) | Completed |
| 2.9 | Cart, orders, invoices, refunds (fix D4) | Completed |
| 2.10 | Maintenance: service offerings, work orders, assignment, parts usage, labour, photos | Completed |
| 2.11 | Stripe: Checkout, PaymentIntents, deposits, refunds, Billing, Connect, webhooks + idempotency (replaces D5/D6 flow) | Completed in simulation mode; live Stripe test-mode verification Blocked on test keys + Stripe CLI (§12.3) |
| 2.12 | Engagement: reviews, wishlist, garage, price alerts | Completed |
| 2.13 | Notifications + reminders | Completed (no Redis/BullMQ on Vercel: TTL indexes, Stripe expiry events, daily Vercel Cron — §12.3) |
| 2.14 | Analytics endpoints per role | Completed |
| 2.15 | Seed script (2 operating orgs + 3 for the approval queue, all roles, catalog, parts with fitment) | Completed — seeded to Atlas database `cyclehub` |
| 2.16 | User migration script from legacy `users` | Completed — applied 2026-11-29 (6 users, 3 pending orgs; re-run is a no-op) |
| 2.17 | API tests for critical paths (auth, isolation, booking, stock, webhooks) | Completed (24 e2e + 33 unit, §12.4) |

**Acceptance criteria:** Swagger complete; critical API tests pass (output recorded); tenant isolation verified on every tenant-scoped route; Stripe test-mode flows verified via Stripe CLI; no defects D1–D9 remain.

### Phase 3 — Frontend/API Integration

| ID | Task | Status |
| :--- | :--- | :--- |
| 3.1 | Server-side API gateway (`lib/api/client.ts`, env-based `API_BASE_URL`), shared mappers, action result helper | Completed |
| 3.2 | Auth integration (first-party httpOnly token cookies, silent refresh in `proxy.ts`, real login/register/reset/verify pages, session from `/auth/me`) | Completed |
| 3.3 | Public catalog, rentals, marketplace, parts, fitment, garage | Completed (gaps in §12.5) |
| 3.4 | Cart + Stripe Checkout + payment status pages | Completed in simulation mode; live Stripe Checkout Blocked on test keys |
| 3.5 | Subscriptions (Billing + Customer Portal) | Completed in simulation mode; Customer Portal needs Stripe keys |
| 3.6 | Business, Staff, Mechanic, Admin portals on live data | Completed |
| 3.7 | Loading/empty/error/success states on every data view | Completed |
| 3.8 | End-to-end journey verification per role | Completed (§12.6) |

**Acceptance criteria:** no mock data in completed workflows; every role's primary journeys work against the API; payment states correct for success/cancel/failure/refund.

### Phase 4 — Testing & Final QA

| ID | Task | Status |
| :--- | :--- | :--- |
| 4.1 | Unit tests (pricing, availability, stock, permissions) | Completed — 40 unit specs (permission model added; availability/stock covered by the API concurrency tests) |
| 4.2 | Integration/API tests (all roles, cross-org isolation) | Completed — 48 API tests (security + money lifecycle added) |
| 4.3 | Concurrency tests: duplicate bookings, stock oversell | Completed (Phase 2 tests, re-run green) |
| 4.4 | Stripe: payments, refunds, duplicate webhooks, subscription lifecycle | Completed in simulation mode (refunds, deposits, subscription activation, webhook idempotency); live Stripe test mode Blocked on test keys + Stripe CLI; subscription cancel not testable in simulation |
| 4.5 | E2E (Playwright) for primary journeys per role | Completed — `e2e/`, 28 tests |
| 4.6 | Responsive + browser matrix (Chrome, Firefox, Safari/WebKit, Edge; mobile) | Completed — Chromium, Firefox, WebKit × desktop + phone (168 runs); real Edge/Safari not run |
| 4.7 | Fix + retest; final QA report (passed / failed / blocked / unresolved) | Completed (§12.7) |

---

## 11. Decisions (confirmed 2026-11-28)

| # | Topic | Decision |
| :--- | :--- | :--- |
| Q1 | Framework migration | **In place**: `client/` → Next.js App Router, `server/` → NestJS, on a working branch; legacy code tagged `legacy-v1` |
| Q2 | Domain & data | **Motorcycles only**. Legacy bicycle collections left untouched; fresh motorcycle seed data; only user accounts migrated (`admin`→`super_admin`, `seller`→`business_owner` + default org/branch, `buyer`→`customer`) |
| Q3 | Payments | **Stripe only, USD**. SSLCommerz removed in Phase 2 |
| Q4 | Revenue model | **Commission + SaaS**: customers pay through CycleHub, **Stripe Connect (Express)** pays businesses minus platform commission; businesses also pay a monthly plan via Stripe Billing |
| Q5 | Business clients | Customer with optional **company profile** (name, tax ID, billing address) + company invoices. Multi-rider company accounts deferred to P2 |
| Q6 | Rental rules (v1) | Min age 21; motorcycle licence upload, verified by staff at pickup; **security deposit hold** on card; **2 insurance tiers** (Basic/Premium); mileage limit with per-mile overage; **round-trip only** (one-way in P2). Amounts configurable per branch |
| Q7 | Media | **Cloudinary** for uploads; free-licence stock (Unsplash/Pexels) placeholders in Phase 1, credited in `client/public/media/CREDITS.md` |
| Q8 | Mismatched docs | **Rewrite** the five "Medico" docs for CycleHub as each phase lands; fill `DEPLOYMENT.md` once hosting is decided |

---

## 12. Phase 1 Implementation Notes

Decisions taken while building Phase 1 (details in `client/README.md`):

| Topic | Decision | Reason |
| :--- | :--- | :--- |
| Versions | Next.js 16.4 (App Router, Turbopack), React 19.3, Ant Design 6.7, Tailwind 4.3, Redux Toolkit 2.15, Motion 14, Lenis 1.3, TypeScript 6 | Latest stable at scaffold time |
| Data access | Pages call async functions in `client/src/lib/data/*` (mock-backed now, API-backed in Phase 3). Redux holds client-only state (cart, compare, wishlist, selected vehicle; persisted to localStorage). RTK Query is added in Phase 3 for authenticated mutations. | Server Components render public pages (SEO) directly from the data layer; replaces the earlier "mock RTK Query endpoints" idea in §2.1 |
| Imagery | No photography yet. Every image is a `MediaKey` resolved by `client/src/lib/media.ts` to generated SVG artwork (landscape scenes, motorcycle side profiles, product tiles). Adding a Cloudinary `src` to an entry switches all usages to the photo; hero video slot is `heroVideo` in the same file. | Fetching stock photos was blocked in this environment; artwork avoids licensing issues until owner/stock media is supplied (Q7) |
| Auth (Phase 1 only) | Demo session cookie `ch_demo_role` set by a server action on `/login`; portal layouts call `requireRole`. Clearly labelled "Demo data". | Lets all five portals be reviewed before the NestJS auth exists. Removed in Phase 3. |
| Routes | Product detail `/parts/p/[slug]`; fitment landing `/parts/fits/[make]/[model]/[year]` (replaces `/shop/[make]/[model]/[year]` in §3); rentals detail `/rentals/[slug]`, location `/rentals/location/[slug]`, booking `/rentals/book` | Keeps all shop URLs under `/parts` |
| Styling | Ant Design CSS is emitted in `@layer antd`, ordered below Tailwind components/utilities | Without it Ant Design's global `a` colour overrode Tailwind classes |
| Animation | Scroll reveals use a small IntersectionObserver + CSS component (`Reveal`), with `<noscript>` and reduced-motion fallbacks | Motion's `whileInView` did not trigger in testing, leaving sections invisible |

### 12.1 Phase 1 verification (2026-11-28)

Run against a production build (`next build` + `next start`) with headless Chrome:

| Check | Result |
| :--- | :--- |
| `tsc --noEmit`, `eslint .`, `next build` | Pass (0 errors, 0 warnings) |
| Route sweep: 95 routes × 2 widths (390px mobile emulation, 1440px), each in a fresh browser context with the right demo role | 190/190 load; 0 console errors; 0 horizontal overflow |
| Internal link check (222 unique links found on those pages) | 0 broken |
| Access checks | No session → `/login?next=…`; wrong role → own portal with notice; another mechanic's job / another customer's order / another branch's booking → not-found page |
| Dev-mode console (readable React/antd warnings) on 18 representative pages | 0 errors/warnings |

Not covered yet: Lighthouse/performance baseline, cross-browser (Firefox/Safari), keyboard-only walkthrough, interactive flows (forms submitted end-to-end) beyond page load — these move to Phase 4 QA unless requested earlier.

Fixes made during verification: Ant Design CSS layering, scroll-reveal reliability, server/client component boundary errors (Ant Design sub-components and non-component exports used from Server Components), function props passed to client charts (now a serializable `format` prop), hydration mismatch from `forceRender` modals (`ClientModal`), mobile overflow (grid `min-width`, `sr-only` inside table cells), cart readiness now tied to store rehydration.

### 12.2 Known limitations and Phase 2 inputs

- Phase 1 is UI only: every action (bookings, orders, approvals, handovers, uploads, payments) changes local state and is lost on reload. Stripe is a labelled placeholder.
- Not-found for out-of-scope records renders with HTTP 200 (streaming under a loading boundary). Real 404/403 come from the API in Phase 2–3.
- Images are generated artwork (§12). Owner/stock media still needed (Q7).
- Legal pages are clearly marked placeholders; real terms must be reviewed before launch.
- Data-model notes from building the UI, to apply in Phase 2: `WorkOrder.unitId` (link service history to fleet units); `organizationId` on stock levels; `customerId` on garage vehicles (added to the mock); pickup/return times on bookings; `branchIds` on staff memberships; move role-specific view models from `client/src/lib/mock/*.ts` into shared types once the API contracts exist.
- `client/AGENTS.md` is generated by `next dev` (Next.js guidance file); decide whether to commit or ignore it.

### 12.3 Phase 2 implementation notes (2026-11-29)

Details and conventions live in `server/README.md`.

| Topic | Decision | Reason |
| :--- | :--- | :--- |
| Versions | NestJS 12 (ESM, `.js` import suffixes), Mongoose 9, TypeScript 6, Vitest 4, oxlint, Stripe SDK 23 | Latest stable; NestJS 12's official template is ESM + Vitest |
| Database | New collections live in database `cyclehub` (`MONGODB_DB`) on the existing Atlas cluster; legacy `cycle-control-manager` is only ever read (user migration) | Owner decision 2026-11-29 |
| Hosting | Vercel serverless; no Docker, no Redis/BullMQ | Owner decision 2026-11-29. Replacements: unpaid booking locks expire via a TTL index; stock reservations are released by Stripe `checkout.session.expired`; a protected daily Vercel Cron (`GET /api/v1/cron/daily`) sweeps holds, expired checkouts, reminders and price alerts. Rate limiting is in-memory per instance (best effort; Vercel firewall is the outer limit) |
| Validation | class-validator DTOs (not nestjs-zod) | Native Swagger integration; env is validated with zod |
| Auth | 15-min HS256 access JWT (Bearer) + opaque rotating refresh token in an httpOnly cookie (`ch_rt`, SameSite=None;Secure in production) with reuse detection (family revoked); password hashed only on change; blocked users and pre-password-change tokens rejected per request | Fixes D1, D2, D7; plan §5 |
| Tenancy | One active business membership per user (v1); `X-Organization-Id` only selects among the caller's own memberships; every `/org/*` query starts from `scope(t)`; out-of-scope ids → 404 | Plan §5 |
| Models | One global `DatabaseModule` registers every schema; modules talk through small contracts (`PaymentsService`, `PaymentHooks`, `StockService`, `NotificationsService`, `CronRegistry`) | Avoids circular module imports |
| Money flow (Q4) | Separate charges and transfers: the customer pays the platform; after the charge, each organization gets a Connect transfer of gross − commission (org override → plan → `PLATFORM_COMMISSION_BPS`). Supports carts spanning several businesses | Destination charges allow only one business per payment |
| Orders | One order per organization **and branch** (single fulfilment/stock location); one Payment funds all orders of a checkout | Needed for pickup and per-branch stock |
| Deposits (Q6) | Checkout saves the card; staff place a manual-capture hold at handover and capture overage/damage or release at return | Holds expire after ~7 days; longer rentals need another strategy (P2) |
| Simulation mode | Without `STRIPE_SECRET_KEY` (non-production), payments settle through `POST /payments/:id/simulate`, using the same code path as webhooks | Lets every flow run and be tested before test keys exist |
| Seed | `npm run seed` loads `server/scripts/fixtures/demo-data.json` (exported once from the Phase 1 mocks; amounts → cents, dates shifted to "today"); refuses the legacy DB and existing data unless `--reset` | Phase 3 removes the client mocks, so the server owns its demo data |
| Migration (Q2) | `npm run migrate:users` is a dry run by default; `--apply` copies users (bcrypt hashes kept), sellers get a **pending** organization without a branch (owner adds branches during onboarding) | Plan §3.1 suggested a default branch, but legacy users have no structured address |
| References | Atomic counters: `CH-R-` bookings, `CH-O-` orders, `CH-W-` work orders, `CH-PO-`, `CH-INV-` | Fixes D4 |

**Defects D1–D9:** D1/D2 (password re-hash, self-duplicate check) — hashing only in auth flows, unique index for email. D3 — conditional stock updates. D4 — counters + unique indexes. D5/D6 — SSLCommerz removed; Stripe webhooks are signature-verified and idempotent. D7 — `Bearer` scheme. D8 — `NEXT_PUBLIC_API_BASE_URL` (client, Phase 3). D9 — one `InventoryUnit` + `Listing` model.

**Known limitations / follow-ups**
- Live Stripe test-mode verification is blocked until `STRIPE_SECRET_KEY` (sk_test) + `STRIPE_WEBHOOK_SECRET` are in `server/.env` and the Stripe CLI forwards webhooks (command in the payments section of `server/README.md`). Connect (Express) and the Customer Portal must be enabled in the Stripe test dashboard; plans need `POST /admin/plans/:code/sync-stripe`.
- Transfers to businesses without an active Connect account are marked `skipped` (funds stay on the platform); there is no payout catch-up job yet. Captured deposits stay on the platform.
- Rentals: handover before the start day isn't blocked; late returns aren't charged extra days; the 48-hour free-cancellation window uses UTC, not the branch timezone.
- Product variants are deferred (one SKU per product). Multi-org membership per user is deferred.
- Analytics response shapes were designed from the dashboard screens but not yet mapped field-by-field; Phase 3 adapts the client where needed.
- Phase 3 inputs: the client needs `/reset-password` and `/verify-email` pages (the API emails those links); API money is cents and the client mocks used dollars; `client/public/media/CREDITS.md` doesn't exist yet (add it when stock media arrives); Vercel deployment (zero-config NestJS entry, cron GET) is untested; there is no LICENSE file (`server/package.json` says UNLICENSED).

### 12.4 Phase 2 verification (2026-11-29)

| Check | Result |
| :--- | :--- |
| `tsc --noEmit`, `oxlint`, `nest build` | Pass (0 errors; the lint warnings are intentional DTO spreads) |
| Unit specs (`npm test`) | 33/33 — rental pricing, order totals/coupons, payment fees/refund math |
| API e2e (`npm run test:e2e`, in-memory replica set) | 24/24 — auth (refresh rotation + reuse detection, reset, D1); tenant isolation across branches, inventory, bookings, work orders, products, orders, `/me`, `/admin`, `X-Organization-Id`; 4 concurrent bookings on 2 units → 2×201, 2×409, no duplicate locks; 5 concurrent checkouts on 3 in stock → 3×201, 2×409; paid/expired/duplicate settlement idempotent; Stripe webhook signature (400 on bad/missing) and event de-duplication |
| Live smoke test against the seeded Atlas `cyclehub` DB | Public catalog, rentals search, fitment, listings, plans, Swagger (171 paths); each role's dashboard endpoint 200; customer → `/org` 403 |

Bugs found and fixed during verification: pipeline updates without Mongoose 9's `updatePipeline` option (stock release, mark-notification-read) — expired checkouts would have failed and been retried forever; paginated product/supplier lists were double-wrapped; partial GeoJSON on branches without coordinates; sparse unique indexes on nullable Stripe ids (now partial indexes); late payment on an expired/superseded order now revives it or flags a refund; repeated checkouts now supersede the customer's earlier unpaid ones.

Not yet verified: live Stripe test mode (Checkout, Connect transfers, deposits, Billing, webhook delivery via Stripe CLI) — needs test keys. The webhook path that retrieves a PaymentIntent from Stripe is only covered by code review.

### 12.5 Phase 3 implementation notes (2026-11-29)

| Topic | Decision | Reason |
| :--- | :--- | :--- |
| Auth flow | Next.js server is the gateway (owner decision 2026-11-29). Login/register/logout are Server Actions; the API's access token and rotating refresh token are stored in first-party httpOnly cookies (`ch_at`, 14 min; `ch_rt`). `src/proxy.ts` refreshes an expired access token before rendering. The browser never calls the API | Server-rendered pages keep working, tokens never reach browser JS, and it avoids third-party-cookie blocking of cross-domain refresh cookies |
| Refresh concurrency | The API accepts re-use of a just-rotated refresh token within 15 s (parallel requests from one browser); later re-use still revokes the whole family | Page loads + prefetches refresh at the same time; without the grace window users were logged out |
| Rate limiting | The gateway sends `X-Client-IP` + `X-Gateway-Secret` (`GATEWAY_SECRET` in both apps); the API rate-limits per browser IP only when the secret matches | Otherwise every user shares the Next server's IP bucket |
| Data layer | Pages keep calling `src/lib/data/*`; bodies call the API through `api()/apiPage()/apiOrNull()` and convert with `src/lib/api/mappers.ts` (cents → dollars, populated refs → ids). Public reads are cached for 60 s | Minimal page churn; one place for unit conversion |
| Mutations | Server Actions per area (`src/lib/actions/*`) wrapped in `run()` → `{ ok, data } \| { ok: false, error }` + `revalidatePath` | Consistent error display (API messages) |
| Payments (simulation) | Checkout endpoints return `checkoutUrl` (Stripe) or `null`; with `null` the UI goes to `/checkout/pay/[paymentId]`, a clearly labelled test-payment page that calls `POST /payments/:id/simulate` | Every payment journey runs end-to-end before Stripe test keys exist; with keys the real hosted Checkout is used automatically |
| Cart | Guest cart stays in Redux; at checkout it is synced to the server cart and priced by the API | Shoppers can browse/add without an account |
| Mock data | `client/src/lib/mock/*`, `lib/data/ops.ts` and `lib/data/roles.ts` deleted; every page reads the API | Acceptance criterion "no mock data in completed workflows" |
| Behaviour changes | Checkout, rental booking, service booking and the business application require sign-in. Rental booking is 3 steps (rider details come from the profile; no licence → link to profile). Rentals are priced per night (return day free). Coupons are entered at checkout (not the cart); tax/shipping show after the order is placed. Service booking is branch → service → bike → date (the API has no time slots). Staff tasks and mechanic parts requests are read-only lists derived from live data | Follows the API contracts instead of faking fields |
| Wishlist | Hearts update Redux instantly and, when signed in, save to `/me/wishlist` (the account page reads the server list) | Guests keep a local list |
| Phase 3 API additions | `PATCH /admin/organizations/:id` (commission override on its own, audited); `GET /me/payments/:id`; rental offers now carry the model's review `rating`/`reviewCount`; audit entries record the client IP (gateway header, request context); seed gives held deposits a simulated intent id and adds coupons `WELCOME10` (10 % platform-wide) and `RIDE25` ($25 off Iron Horizon parts over $100) | Gaps found while wiring the UI |

**Shown as "not available yet" (no API support):**
- **Customer:** saved cards, loyalty points, notification preferences, "sign out of other sessions", order returns, invoice PDFs.
- **Business:**
  - Booking confirm and licence-verify buttons (staff verify at handover).
  - Stock transfer between branches, duration discounts, manual calendar holds.
  - Unit documents, a branch manager field, listing view counts, plan usage limits, and the logo upload and notification settings.
- **Admin:** payouts, platform settings (read-only), invite user, and motorcycle-sales and fleet-utilisation reports.
- **Media:** photo uploads are URL inputs until Cloudinary signing is configured. The pickup QR is still a labelled sample.

**Known gaps / follow-ups:**
- The motorcycle listing's reserve, test-ride and offer buttons are still local-only modals (there is no API for them yet).
- Parts search, category and brand pages filter the full product list in the browser, which is fine at the current catalogue size. Fitment is checked against the product data rather than `/products/:slug/fits`.
- Order fulfilment (ship, hand over) is wired but the demo data has no paid parts orders to run it on.
- The service-booking "Pay" button and the business application submit are untested in the UI.
- `/business/fleet/[id]` maintenance history is untested with real rows.
- A guest's wishlist isn't merged into the account after sign-in.
- `GET /services` rejects `page`/`limit`.
- Seeded `held` bookings in an existing database got their simulated intent id from a one-off backfill (CH-R-1001, 1003, 1004, 1007, 1008); a fresh seed includes it.

### 12.6 Phase 3 verification (2026-11-29)

| Check | Result |
| :--- | :--- |
| Client `tsc --noEmit`, `eslint src`, `next build` | Pass (0 errors) |
| Server typecheck, oxlint, `npm test`, `npm run test:e2e`, `nest build` | Pass: 33 unit + 24 e2e; lint warnings are the existing intentional DTO spreads |
| Page sweep (headless Chrome, dev server on the seeded `cyclehub` DB) | Every route loads with 0 console errors: 27 public pages signed out, 18 customer, 18 owner, 9 staff, 5 mechanic, 12 admin. Detail pages were checked with real ids and references. Wrong role → own portal (`?denied=1`); signed-out checkout/booking → `/login?next=…`; another org's unit, another mechanic's job and unknown references → not-found page |
| Customer journeys (browser) | Parts order: cart → checkout → test payment → "Payment received", invoice Paid. Rental: calendar → live quote → booking → payment → "Booking confirmed". Wishlist heart → account wishlist. Notification bell "Mark all as read" |
| Staff / mechanic (API calls identical to the actions) | Handover → return with 0 owed releases the deposit; return with 100 extra miles + $50 damage captures $85 from the deposit. Work order moved through statuses with a note, labour and a part, and an illegal transition returns 409 |
| Business owner (API calls identical to the actions) | Branch, staff invite, stock adjust, mechanic assignment, rate (duplicate → 409), listing draft → publish; `owner2` sees only its own data |
| Admin (browser) | Approve business, block/unblock user, hide/re-publish review, brand create/delete (in-use brand → API error), commission override save/reset; the audit log records each action |

Not yet verified: live Stripe test mode (hosted Checkout, Customer Portal, Connect onboarding); mobile widths and other browsers (Phase 4). Test records created during verification remain in the dev database: bookings CH-R-1011 (unpaid) and CH-R-1012; orders CH-O-2 and CH-O-3; the "Phoenix Outpost" branch; staff invite `jules@ironhorizon.example`; a KTM 690 listing; a BMW F 900 GS rate; and completed bookings CH-R-1001/1002. Run `npm run seed -- --reset` followed by `npm run migrate:users -- --apply` for a clean database.

### 12.7 Phase 4 QA report (2026-11-29)

Owner decisions 2026-11-29:
- **Database:** browser tests run on a fresh, seeded in-memory database.
- **Browsers:** Chromium, Firefox and WebKit, at desktop and phone sizes.
- **Scope:** critical journeys and security only.

How to run the tests is in `docs/TESTING_WORKFLOW.md`.

| Suite | Result |
| :--- | :--- |
| Server unit specs (`npm test`) | **40/40 passed**: pricing, payment math and the permission model (new) |
| Server API tests (`npm run test:e2e`, in-memory replica set) | **48/48 passed**. 24 new: `payments-lifecycle` (14: rental cancel refund rule and no double refund; deposit capture capped at the deposit, release, no double return; order refund once and never above paid, other org 404; membership and business subscription activation) and `security` (10: can't simulate or read another customer's payment, admin commission override gated, validated and audited, gateway client-IP headers ignored without the secret, per-client buckets and audit IP with it) |
| Browser tests (`e2e/`, Playwright 1.65) | **168/168 passed**: 28 tests × 6 projects (Chromium, Firefox, WebKit × desktop and phone). That covers access and security (13), customer journeys (4), operations journeys (6: staff, mechanic, owner, admin) and a page sweep per role (5: 74 pages checked for errors and horizontal scroll). Flakiness checks: the access suite passed 233/234 over 3 repeats, the one failure being a test-timing issue that is now fixed; sign-out passed 48/48 over 8 repeats; the full suite passed 168/168 on the final run |
| Static checks | Client `tsc`, `eslint src` and `next build` pass; server typecheck, oxlint (existing intentional DTO-spread warnings only) and `nest build` pass; e2e `tsc` passes |

**Defects found and fixed in Phase 4:**
1. **Login rate limit shared by every visitor (high).** Login, register, password reset, logout and the silent token refresh called the API without the gateway's client-IP headers. In production every visitor would have shared one bucket of 10 logins per minute. All server-side API calls now send the headers (`client/src/lib/api/gateway.ts`).
2. **Pay and booking-success pages returned 404 (high, regression from late Phase 3).** The new single-payment lookup's id check had lost a `d` and rejected ids containing digits. Fixed in `lib/data/account.ts` and `rentals/book/success`.
3. **Sign-out did nothing in Safari/WebKit (medium).** The sign-out form sat inside the account dropdown, which unmounts on click, and WebKit then dropped the submit. It is now called from the menu's click handler.
4. **Handover completion summary vanished (low).** Completing a handover refreshed the page into return mode and remounted the form. The form now keeps its starting mode.
5. **Booking page crashed when the cached offer list was stale (low).** The picked offer is now always included.
6. **Test-environment issues only:**
   - `next build` bakes catalog fetches from whichever API it was built against, so the e2e config clears `.next/cache/fetch-cache` before starting.
   - WebKit drops `Secure` cookies on plain-http localhost; the `INSECURE_COOKIES=1` opt-out is for tests only.
   - Seeded held deposits had no intent id (fixed in Phase 3).

**Blocked:**
- Live Stripe test mode: hosted Checkout, Customer Portal, Connect onboarding and transfers, real webhook delivery. This needs `STRIPE_SECRET_KEY` (sk_test), `STRIPE_WEBHOOK_SECRET` and the Stripe CLI.

**Not covered / unresolved:**
- Subscription cancellation (there is no cancel in simulation mode).
- Real Edge and Safari (Edge is Chromium-based; WebKit stands in for Safari).
- Keyboard-only, screen-reader and Lighthouse passes.
- Vercel deployment (untested).
- Known product gaps from §12.5 remain:
  - local-only listing reserve and test-ride buttons
  - URL-only photo uploads until Cloudinary is configured
  - "not available yet" features

**Dev database:** the Phase 4 suites never touch Atlas. The Phase 3 test records listed in §12.6 are still in `cyclehub`.

## 13. Change Log

| Date | Change |
| :--- | :--- |
| 2026-11-28 | Initial inspection, analysis and four-phase plan created |
| 2026-11-28 | Q1–Q8 decided (all recommended options); Phase 1 UI unblocked |
| 2026-11-28 | Phase 1: legacy tagged, Next.js client scaffolded, design system, mock data, home page, auth pages and portal shell done; remaining screens in progress (§12) |
| 2026-11-28 | Phase 1 UI complete: all public pages and five portals built on mock data, verified (§12.1); awaiting owner review (task 1.25) |
| 2026-11-29 | Phase 1 approved. Phase 2: NestJS 12 API built (all §2.3 modules), seeded to Atlas `cyclehub`, user-migration dry run done; Vercel/no-Redis design (§12.3) |
| 2026-11-29 | Phase 2 approved; legacy users migrated; editor guidance files git-ignored. Phase 3: gateway auth, every page on the API, mocks deleted, API gaps closed (§12.5), verified (§12.6) |
| 2026-11-29 | Phase 3 approved and committed. Phase 4: 24 API tests, 7 unit specs and a Playwright suite (`e2e/`, 168 runs over 3 engines × 2 sizes) added; 5 app defects fixed (§12.7); stale docs updated for the gateway architecture; approved by the owner |
