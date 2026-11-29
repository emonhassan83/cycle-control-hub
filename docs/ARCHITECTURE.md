# CycleHub Architecture

CycleHub is a motorcycle rental, marketplace (new and used bikes, parts and gear) and business-management platform. It was upgraded in place from Cycle Control Hub, a bicycle sales app (Vite + Express + SSLCommerz). The legacy code is preserved in the git tag `legacy-v1`.

Decisions and roadmap: `docs/plan.md`. Developer conventions: `server/README.md`, `client/README.md`.

## 1. System overview

```mermaid
graph TD
    Browser["Browser"]
    Client["Next.js 16 client (Vercel)<br/>App Router, React 19"]
    API["NestJS 12 API (Vercel serverless)<br/>/api/v1"]
    DB[("MongoDB Atlas<br/>database cyclehub")]
    Stripe["Stripe<br/>Checkout, Billing, Connect"]
    Cloud["Cloudinary<br/>media"]
    SMTP["SMTP<br/>transactional email"]
    Cron["Vercel Cron"]

    Browser --> Client
    Client -->|"REST + Bearer token (server-side only)"| API
    Browser -->|"signed direct upload"| Cloud
    API --> DB
    API --> Stripe
    Stripe -->|"webhooks"| API
    API --> SMTP
    API -->|"signs upload params"| Cloud
    Cron -->|"POST /cron/daily"| API
```

| Layer | Technology |
| :--- | :--- |
| Client | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4, Ant Design 6, Redux Toolkit, Motion, Lenis |
| API | NestJS 12 (ESM), TypeScript 6, Mongoose 9, class-validator DTOs, Swagger, Helmet, throttler, pino logging |
| Data | MongoDB Atlas (replica set, transactions) |
| Payments | Stripe only, USD, test mode until launch. Checkout, manual-capture deposits, Billing, Connect (Express) |
| Media | Cloudinary signed direct uploads |
| Hosting | Vercel for both apps; no Docker, no Redis |

## 2. Current status

| Part | State |
| :--- | :--- |
| `client/` | Phases 1 and 3 complete: all public pages and five portals read the API; real sign-in through first-party session cookies |
| `server/` | Phase 2 built: all modules, seeded to Atlas, API tests for critical paths; live Stripe test-mode verification pending |
| Integration | Phase 3 complete; Phase 4 (testing and QA) in progress |

## 3. Client architecture

- **Route groups:** `(public)` storefront, `(auth)` login/register/forgot password, and `(portal)/{admin,business,staff,mechanic,account}`. Each portal layout calls `requireRole` (`src/lib/session.ts`).
- **Data layer:** pages are Server Components calling async functions in `src/lib/data/*`. They call the API server-side through `src/lib/api/client.ts` (the browser never calls the API; mutations are Server Actions in `src/lib/actions/*`). Portal data functions take a `Scope` mirroring the backend's tenant scope.
- **State:** Redux holds only client state (cart, compare, wishlist, selected vehicle), persisted to localStorage and rehydrated after mount.
- **Navigation:** portal sidebars from `src/config/portals.ts`, public navigation from `src/config/site.ts`.
- **Media:** every image is a `MediaKey` resolved by `src/lib/media.ts` (generated artwork now, Cloudinary photos later).
- **Design system:** tokens in `src/app/globals.css`, mirrored for Ant Design in `src/theme/antd.ts`.

## 4. API architecture

```
Request -> Helmet / CORS / cookie-parser
        -> ThrottlerGuard -> JwtAuthGuard -> AccessGuard   (global)
        -> ValidationPipe (DTO whitelist) -> Controller -> Service -> Mongoose
        -> EnvelopeInterceptor  /  AllExceptionsFilter
```

- **Modules** (`src/modules/*`): auth, users, organizations (branches, memberships), catalog, inventory (units, listings), rentals (rates, availability, bookings, handover/return), products (fitment, stock, suppliers, purchase orders), orders (cart, checkout, invoices, coupons), maintenance (service offerings, work orders), payments (Stripe checkout, deposits, refunds, billing, Connect, webhooks), engagement (reviews, wishlist, garage, alerts), analytics, and core (audit, notifications, mail, uploads, cron, payment hooks).
- **Database module:** one global `DatabaseModule` registers every schema (`src/database/schemas/*`) and an atomic `ReferenceService` for human-readable references (`CH-R-`, `CH-O-`, `CH-W-`, `CH-PO-`, `CH-INV-`).
- **Cross-module contracts** keep modules decoupled: `PaymentsService`, `PaymentHooks`, `StockService`, `NotificationsService`, `AuditService`, `CronRegistry`. Signatures are fixed; see `server/README.md`.
- **Config:** environment is validated with zod at boot (`src/config/env.ts`).

## 5. Roles, tenancy and security

Five roles map to five portals: `super_admin` (`/admin`), `business_owner` (`/business`), `staff` (`/staff`), `mechanic` (`/mechanic`), `customer` (`/account`). Business roles are per-organization memberships, optionally limited to branches.

- Authorization is enforced **in the backend**. The client only guides navigation.
- Every `/org/*` query starts from `scope(t)` (organization, plus assigned branches for staff and mechanics). Cross-organization access returns **404**.
- Authentication: 15-minute access JWT + rotating refresh cookie with reuse detection. See `docs/AUTHENTICATION.md`.
- Input validation on every DTO, Mongo operators never reach filters, Helmet, strict CORS allow-list, rate limits, audit log for privileged actions, secrets only in server env.

## 6. Data model

Collections live in the `cyclehub` database. Main groups (full table: `docs/plan.md` section 4):

| Group | Models |
| :--- | :--- |
| Identity | User, RefreshToken, AuthToken, Organization, Branch, Membership, AuditLog |
| Catalog | Make, VehicleModel, Category, Brand, Experience |
| Fleet and rentals | InventoryUnit, Listing, RentalRate, RentalExtra, Booking, UnitDayLock |
| Parts and stock | Product (with fitment), StockLevel, StockMovement, Supplier, PurchaseOrder |
| Commerce | Cart, Order, Invoice, Payment, Refund, Coupon, Plan, Subscription |
| Operations and engagement | ServiceOffering, WorkOrder, GarageVehicle, Review, WishlistItem, Notification |
| Infrastructure | WebhookEvent, Counter |

The authoritative list is `MODEL_SCHEMAS` in `server/src/database/models.ts`. The plan's section 4 is the original proposal and differs in places (for example fitment and agreements/inspections are not separate collections).

Legacy bicycle collections are left untouched. Only users are migrated (`admin` to `super_admin`, `seller` to `business_owner` with a pending organization, `buyer` to `customer`); see `docs/DATABASE_SEEDING.md`.

## 7. Key flows

**Rental booking and double-booking guard.** Booking runs in a transaction that inserts one `UnitDayLock` per unit per day (unique on `unitId + day`); a duplicate key aborts the booking with a 409. Unpaid bookings' locks carry `expiresAt` and are removed by a TTL index; payment success clears it.

**Stock.** Checkout reserves stock with a conditional `$inc` on `StockLevel` (never read-then-write). Payment success commits the reservation; expiry or cancel releases it.

**Payment and money flow.**

```mermaid
sequenceDiagram
    actor C as Customer
    participant API as API
    participant S as Stripe
    participant DB as MongoDB

    C->>API: POST /me/checkout (or booking, service pay)
    API->>DB: reserve stock / create pending order + payment
    API->>S: create Checkout Session (idempotency key)
    S-->>C: hosted checkout URL
    C->>S: pay
    S->>API: POST /payments/webhook (signed)
    API->>DB: record WebhookEvent (unique eventId)
    API->>DB: payment hooks settle order, stock, invoice (idempotent)
    API->>S: Connect transfer to each business (gross - commission)
```

The customer pays the platform; after the charge each business receives a Connect transfer of gross minus commission (organization override, then plan, then `PLATFORM_COMMISSION_BPS`). Businesses without an active Connect account get `skipped` transfers. Security deposits are manual-capture holds placed at handover and captured or released at return. Without a Stripe key (non-production) payments settle through `POST /payments/:id/simulate` using the same code path as a webhook.

**Background work without queues.** There is no Redis or worker process. Expiring holds use TTL indexes and Stripe `checkout.session.expired`; a protected daily Vercel Cron job (`GET /api/v1/cron/daily`) sweeps holds, expired checkouts, reminders and price alerts. Jobs register through `CronRegistry` and must be safe to re-run.

**Uploads.** The browser uploads straight to Cloudinary using parameters from `POST /uploads/signature`; files never pass through the API.

## 8. Known limitations

See `docs/plan.md` sections 12.2 and 12.3 for the maintained list. Highlights: live Stripe test-mode verification pending; transfers to businesses without Connect are skipped with no catch-up job; product variants and multi-organization memberships deferred; legal pages are placeholders; imagery is generated artwork until media is supplied.
