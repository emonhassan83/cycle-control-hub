# CycleHub — Web Client

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS 4 · Ant Design 6 · Redux Toolkit · Motion · Lenis.

> Phase 3 status: every page reads the NestJS API in `../server`. See `../docs/plan.md` for the roadmap and decisions.

## Commands

```bash
npm run dev        # http://localhost:3000
npm run build      # production build (also type-checks)
npm run start      # serve the production build
npm run lint       # eslint (flat config, next/core-web-vitals + typescript)
npm run typecheck  # tsc --noEmit
```

Env vars: see `.env.example`. `API_BASE_URL` (default `http://localhost:5000/api/v1`) and `GATEWAY_SECRET` (same value as the API) are server-only; the browser never calls the API. Only `NEXT_PUBLIC_*` values reach the browser — never put secrets there. `INSECURE_COOKIES=1` drops the `Secure` cookie flag so a production build works over plain http on localhost (browser tests only; never in a deployment).

Browser tests (Playwright, all roles × Chromium/Firefox/WebKit × desktop/phone) live in `../e2e`; see `docs/TESTING_WORKFLOW.md`.

To run locally, start the API first (`cd ../server && npm run start:dev`), then `npm run dev`. Seeded accounts use the password `Password123` and are listed on `/login` in development.

## Structure

```
src/
  app/
    (public)/        storefront: home, rentals, motorcycles, parts, cart, checkout, service, …
    (auth)/          login, register, forgot-password, reset-password, verify-email
    (portal)/        admin | business | staff | mechanic | account  (one layout per role)
  components/
    layout/          SiteHeader, SiteFooter, PageIntro, Logo
    commerce/        cards (Rental/Listing/Product/Experience), actions (cart/wishlist/compare), VehicleSelector
    portal/          PortalShell, PageHeader, StatCard, Panel, StatusTag, charts
    media/           Media (photo or generated art), BikeArt, SceneArt
    motion/          Reveal, SmoothScroll
    ui/              Button/ButtonLink, Badge, SectionHeading, Price, Rating, StockBadge, EmptyState
  config/            site.ts (public nav), portals.ts (portal sidebars — single source of truth)
  lib/
    api/             client.ts (server-only API gateway: api/apiPage/apiOrNull/apiAll, ApiError), mappers.ts (API → UI types, cents → dollars)
    data/            read functions per area (catalog, account, business, staff, mechanic, admin, me)
    actions/         Server Actions per area, wrapped in run() from result.ts
    auth/tokens.ts   cookie names and options for the access/refresh tokens
    media.ts         media registry (MediaKey → photo src or generated artwork)
    session.ts       getSession (GET /auth/me), requireRole, requireUser
    auth-actions.ts  login, register, sign-out, forgot/reset password, verify email
  proxy.ts           silently refreshes an expired access token before rendering
    utils.ts         cn, formatPrice, formatDate, fitsVehicle, vehicleHref, slugify, titleCase
  store/             Redux: cart, compare, wishlist, selected vehicle (persisted to localStorage)
  theme/antd.ts      Ant Design theme mirroring the CSS tokens
  types/index.ts     domain types (match docs/plan.md §4)
```

## Conventions

- **Data**: pages call `src/lib/data/*` (server-only), which call the API through `src/lib/api/client.ts` and convert with `mappers.ts`. Public catalog reads pass `{ auth: false, revalidate: 60 }`; detail pages use `apiOrNull` → `notFound()`. The API scopes every list by organization, branch, assignee or customer, so pages just call the right endpoint.
- **Mutations**: Server Actions in `src/lib/actions/<area>.ts` wrap API calls in `run()` (returns `{ ok, data } | { ok: false, error, fieldErrors }`) and then `revalidatePath`. Client components show `error` with antd `message`. Send money to the API in cents (`cents()`).
- **Payments**: checkout endpoints return `checkoutUrl` (Stripe) or, in the API's simulation mode, `null` + `paymentId` → redirect to `/checkout/pay/[paymentId]`, a labelled test-payment page.
- **Server first**: pages are Server Components; add `"use client"` only to interactive leaves. `params` and `searchParams` are **Promises** in Next 16 (`const { slug } = await params`).
- **Images**: always `<Media mediaKey=… />` inside a `relative` sized box. Keys: `scene-{mountains|desert|coast|forest|keys|dusk|workshop}`, `bike-{category}-{paint}`, `part-*` / `gear-*` / `acc-*`.
- **Public pages** start with `<PageIntro>` (dark band — the header overlays it) or a custom dark hero.
- **Portal pages** start with `<PageHeader>`; use Ant Design for tables/forms/date pickers, `StatusTag` for statuses, `Panel`/`StatCard` for layout. Navigation comes from `src/config/portals.ts`.
- **Animation**: use `<Reveal>` for scroll-in; don't use Motion `whileInView` (it did not trigger reliably here). Respect reduced motion.
- **Styling**: tokens live in `src/app/globals.css` (`bg-asphalt`, `text-brass`, `border-line`, `display`, `eyebrow`, `container-page`, `field-light`/`field-dark`…). Ant Design CSS sits in `@layer antd`, below Tailwind utilities.
- **React 19 lint**: no synchronous `setState` inside `useEffect`; derive state, adjust during render, or use event handlers.
- **Ant Design 6**: some v5 props were renamed (e.g. `Alert` `title`, `Drawer` `size`); check `node_modules/antd/es/<component>/*.d.ts` when unsure.
- **Auth**: the Next server is the gateway. Login stores the API's access token (`ch_at`, 14 min) and rotating refresh token (`ch_rt`) in first-party httpOnly cookies; `proxy.ts` refreshes before rendering. Portal layouts call `requireRole`; the API enforces RBAC and tenant isolation.
- **Money**: the API uses integer cents, UI types use dollars (mappers convert). USD via `formatPrice`. Stripe test mode only.
- **Client state**: Redux holds the guest cart (synced to the server cart at checkout), compare, the selected vehicle and a local wishlist mirror (saved to `/me/wishlist` when signed in).
