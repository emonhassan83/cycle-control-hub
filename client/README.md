# CycleHub — Web Client

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS 4 · Ant Design 6 · Redux Toolkit · Motion · Lenis.

> Phase 1 status: UI on mock data. See `../docs/plan.md` for the roadmap and decisions.

## Commands

```bash
npm run dev        # http://localhost:3000
npm run build      # production build (also type-checks)
npm run start      # serve the production build
npm run lint       # eslint (flat config, next/core-web-vitals + typescript)
npm run typecheck  # tsc --noEmit
```

Env vars: see `.env.example`. Only `NEXT_PUBLIC_*` values reach the browser — never put secrets there.

## Structure

```
src/
  app/
    (public)/        storefront: home, rentals, motorcycles, parts, cart, checkout, service, …
    (auth)/          login, register, forgot-password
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
    data/            data access (catalog.ts, ops.ts) — mocks now, API in Phase 3
    mock/            Phase 1 mock data (catalog, shop, ops). "Today" in mocks = 2026-11-28
    media.ts         media registry (MediaKey → photo src or generated artwork)
    session.ts       Phase 1 demo session (cookie) — NOT real auth
    auth-actions.ts  demo sign-in / sign-out server actions
    utils.ts         cn, formatPrice, formatDate, fitsVehicle, vehicleHref, slugify, titleCase
  store/             Redux: cart, compare, wishlist, selected vehicle (persisted to localStorage)
  theme/antd.ts      Ant Design theme mirroring the CSS tokens
  types/index.ts     domain types (match docs/plan.md §4)
```

## Conventions

- **Data**: pages call `src/lib/data/*` (async). Never import `src/lib/mock/*` directly in pages, so Phase 3 only swaps the data layer.
- **Server first**: pages are Server Components; add `"use client"` only to interactive leaves. `params` and `searchParams` are **Promises** in Next 16 (`const { slug } = await params`).
- **Images**: always `<Media mediaKey=… />` inside a `relative` sized box. Keys: `scene-{mountains|desert|coast|forest|keys|dusk|workshop}`, `bike-{category}-{paint}`, `part-*` / `gear-*` / `acc-*`.
- **Public pages** start with `<PageIntro>` (dark band — the header overlays it) or a custom dark hero.
- **Portal pages** start with `<PageHeader>`; use Ant Design for tables/forms/date pickers, `StatusTag` for statuses, `Panel`/`StatCard` for layout. Navigation comes from `src/config/portals.ts`.
- **Animation**: use `<Reveal>` for scroll-in; don't use Motion `whileInView` (it did not trigger reliably here). Respect reduced motion.
- **Styling**: tokens live in `src/app/globals.css` (`bg-asphalt`, `text-brass`, `border-line`, `display`, `eyebrow`, `container-page`, `field-light`/`field-dark`…). Ant Design CSS sits in `@layer antd`, below Tailwind utilities.
- **React 19 lint**: no synchronous `setState` inside `useEffect`; derive state, adjust during render, or use event handlers.
- **Ant Design 6**: some v5 props were renamed (e.g. `Alert` `title`, `Drawer` `size`); check `node_modules/antd/es/<component>/*.d.ts` when unsure.
- **Auth**: Phase 1 uses a demo role cookie (`/login` → pick a role). Portal layouts call `requireRole`. Real authorization is enforced by the backend from Phase 2.
- **Money**: USD via `formatPrice`. Stripe is a placeholder in Phase 1 (test mode only from Phase 3).
