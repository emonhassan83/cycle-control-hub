# Coding Rules

Conventions for this repo. Where a topic is covered in depth elsewhere, this file summarizes and links.

- Backend conventions: `server/README.md`
- Client conventions: `client/README.md`
- Plan and decisions: `docs/plan.md`

## General

- TypeScript everywhere, strict mode. No `any` unless a library's types force it, and then comment why.
- Comments explain **why**, not what. Reference plan sections or defect ids where a rule exists for a reason.
- No secrets in the repo or in the client. Only `NEXT_PUBLIC_*` values reach the browser. Keep real values in `.env` files (git-ignored); commit only `.env.example`.
- Keep changes focused and reuse existing patterns. Do not touch unrelated code.
- Never write to the legacy bicycle database. CycleHub uses its own `MONGODB_DB` database.
- Git: conventional commit messages (`feat:`, `fix:`, `docs:`, `refactor:`), small commits, work on the phase branch.

## Server (NestJS, `server/`)

**Modules and imports**
- One folder per domain in `src/modules/<domain>/` (controller, service, DTOs, module). Schemas live only in `src/database/schemas/`.
- ESM: relative imports end in `.js` (`import { M } from '../../database/models.js'`).
- Inject models through the global `DatabaseModule` (`@InjectModel(M.Booking)`). Modules talk through the contracts below, not by importing each other's internals.

**Validation and errors**
- Every body and query is a class-validator DTO with Swagger decorators. The global `ValidationPipe` whitelists and rejects unknown fields.
- Route ids go through `ObjectIdPipe`. Never pass raw query objects into Mongo filters; use allow-lists (`paginate()` takes `sortable` and `searchFields`).
- Throw Nest HTTP exceptions. `AllExceptionsFilter` shapes the error body.

**Responses**
- Return lean documents. `EnvelopeInterceptor` wraps them as `{ success: true, data }`, or `{ success: true, data, meta }` for `new Paginated(...)` (use `paginate()` from `common/pagination.ts`). It also renames `_id` to `id` and strips `passwordHash` and `tokenHash`.

**Money and dates**
- Money is **integer USD cents** everywhere. Format only at the edge (client `formatPrice`).
- Dates are UTC. Rental days are `YYYY-MM-DD` strings in day locks.

**Tenant isolation (critical)**
- In `/org/*` services every query on organization-owned data starts from `scope(t)`. Look records up with `findOne({ _id, ...scope(t) })` and pass misses to `found()` so cross-org access is a 404.
- Call `assertBranchInScope(t, branchId)` before any write that takes a `branchId` from the body.
- Customer endpoints (`/me/*`) filter by the caller's own id.
- Privileged writes (`/admin/*`, finance, role changes) call `AuditService.log`.

**Concurrency and payments**
- No read-then-write on stock. Use conditional `$inc` through `StockService`.
- Rental double booking is prevented by unique `UnitDayLock` documents inserted in the booking transaction. Pass `{ session }` to every operation inside a transaction.
- Stripe calls carry idempotency keys. Webhooks are de-duplicated by `WebhookEvent.eventId`. `PaymentHooks` handlers run inside the webhook transaction and **must be idempotent**.

**Cross-module contracts (do not change signatures)**
`PaymentsService`, `PaymentHooks`, `StockService`, `NotificationsService`, `AuditService`, `CronRegistry`, `ReferenceService`. See `server/README.md`.

**Checks:** `npm run typecheck` and `npm run lint` (oxlint, type-aware) must pass.

## Client (Next.js 16, `client/`)

- Read `client/README.md` first, and `client/node_modules/next/dist/docs/` before using Next APIs. This Next version has breaking changes.
- **Data layer:** pages call async functions in `src/lib/data/*`. They call the API server-side via `src/lib/api/client.ts`; pages never fetch from the browser, and mutations are Server Actions in `src/lib/actions/*`. Portal data functions take a `Scope` that mirrors the backend's tenant scope.
- **Server first:** pages are Server Components; add `"use client"` only to interactive leaves. `params` and `searchParams` are Promises (`const { slug } = await params`).
- **Media:** always `<Media mediaKey=... />` inside a `relative` sized box. Keys are registered in `src/lib/media.ts`.
- **Animation:** use `<Reveal>` for scroll-in (not Motion `whileInView`) and respect reduced motion.
- **Styling:** use the tokens in `src/app/globals.css`. Ant Design CSS sits in `@layer antd`, below Tailwind utilities. Use Ant Design for portal tables, forms and date pickers. Check `node_modules/antd/es/<component>/*.d.ts` when a v5 prop does not work (v6 renamed some).
- **React 19 lint:** no synchronous `setState` inside `useEffect`. Derive state, adjust during render, or use event handlers.
- **Navigation:** portal sidebars come only from `src/config/portals.ts`; public navigation from `src/config/site.ts`.
- **State:** Redux holds client-only state (cart, compare, wishlist, selected vehicle). Server data does not go in Redux.
- **Security:** authorization is enforced by the backend. Client role checks (`requireRole`) are navigation only. Never put secrets in `NEXT_PUBLIC_*`.
- **Checks before finishing:** `npm run typecheck`, `npm run lint`, `npm run build`.

## Docs

Update `docs/plan.md` (task statuses and change log) and the relevant doc when behavior or conventions change. Do not duplicate content between docs; link instead.
