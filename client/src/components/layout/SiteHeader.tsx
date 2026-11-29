"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Heart, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import { mainNav } from "@/config/site";
import { cn } from "@/lib/utils";
import { selectCartCount, selectWishlist } from "@/store";
import { useAppSelector } from "@/store/hooks";
import { Logo } from "./Logo";

/**
 * Public header. `overlay` renders transparent over a dark hero and turns solid
 * once the page scrolls.
 */
export interface HeaderUser {
  name: string;
  initials: string;
  /** The signed-in user's home (their portal). */
  href: string;
}

export function SiteHeader({ overlay = false, user = null }: { overlay?: boolean; user?: HeaderUser | null }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSection, setMobileSection] = useState<string | null>(null);
  const cartCount = useAppSelector(selectCartCount);
  const wishCount = useAppSelector(selectWishlist).length;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close menus when the route changes (state adjusted during render, not in an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMobileOpen(false);
    setOpenMenu(null);
  }

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const solid = !overlay || scrolled || openMenu !== null;
  const fg = solid ? "text-ink" : "text-white";

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow] duration-300",
        solid ? "bg-paper/95 shadow-[0_1px_0_rgba(22,24,28,0.08)] backdrop-blur" : "bg-transparent",
      )}
      onMouseLeave={() => setOpenMenu(null)}
    >
      {/* utility bar */}
      <div className={cn("hidden border-b text-[11px] lg:block", solid ? "border-line bg-ink text-white/80" : "border-white/10 text-white/70")}>
        <div className="container-page flex h-8 items-center justify-between">
          <p>Free shipping on parts over $99 · Members save up to 15% on rentals</p>
          <div className="flex items-center gap-5">
            <Link href="/locations" className="hover:text-white">Locations</Link>
            <Link href="/for-business" className="hover:text-white">For business</Link>
            <Link href="/membership" className="hover:text-white">Membership</Link>
            {user ? (
              <Link href={user.href} className="hover:text-white">Signed in as {user.name}</Link>
            ) : (
              <Link href="/login" className="hover:text-white">Sign in</Link>
            )}
          </div>
        </div>
      </div>

      <div className="container-page flex h-16 items-center gap-6 lg:h-[72px]">
        <Logo tone={solid ? "dark" : "light"} />

        <nav className="hidden flex-1 items-center gap-1 lg:flex" aria-label="Main">
          {mainNav.map((item) => {
            const hasMenu = "columns" in item;
            // Query-string links (e.g. Gear = /parts?group=gear) share a path with another item, so only plain paths mark active.
            const active = !item.href.includes("?") && pathname.startsWith(item.href);
            return (
              <div key={item.label} onMouseEnter={() => setOpenMenu(hasMenu ? item.label : null)}>
                <Link
                  href={item.href}
                  className={cn(
                    "relative flex h-[72px] items-center gap-1 px-3 text-[13px] font-semibold uppercase tracking-[0.1em] transition-colors",
                    fg,
                    "hover:text-brass",
                    active && "text-brass",
                  )}
                  aria-expanded={hasMenu ? openMenu === item.label : undefined}
                  onFocus={() => setOpenMenu(hasMenu ? item.label : null)}
                >
                  {item.label}
                  {hasMenu && <ChevronDown className="h-3.5 w-3.5 opacity-60" />}
                </Link>
              </div>
            );
          })}
        </nav>

        <div className={cn("ml-auto flex items-center gap-1", fg)}>
          <Link href="/parts" className="hidden h-10 w-10 items-center justify-center rounded-full hover:bg-ink/5 sm:flex" aria-label="Search parts">
            <Search className="h-5 w-5" />
          </Link>
          <Link href="/account/wishlist" className="relative hidden h-10 w-10 items-center justify-center rounded-full hover:bg-ink/5 sm:flex" aria-label="Wishlist">
            <Heart className="h-5 w-5" />
            {wishCount > 0 && <CountDot n={wishCount} />}
          </Link>
          <Link
            href={user?.href ?? "/login"}
            className="hidden h-10 min-w-10 items-center justify-center rounded-full hover:bg-ink/5 sm:flex"
            aria-label={user ? `My account (${user.name})` : "Sign in"}
            title={user?.name}
          >
            {user ? <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brass text-[11px] font-bold text-ink">{user.initials}</span> : <User className="h-5 w-5" />}
          </Link>
          <Link href="/cart" className="relative flex h-10 w-10 items-center justify-center rounded-full hover:bg-ink/5" aria-label={`Cart, ${cartCount} items`}>
            <ShoppingBag className="h-5 w-5" />
            {cartCount > 0 && <CountDot n={cartCount} />}
          </Link>
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-6 w-6" />
          </button>
        </div>
      </div>

      {/* desktop mega menu */}
      <AnimatePresence>
        {openMenu && (
          <motion.div
            key={openMenu}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="absolute inset-x-0 top-full hidden border-t border-line bg-paper shadow-xl lg:block"
          >
            <div className="container-page grid grid-cols-4 gap-10 py-10">
              {megaColumns(openMenu).map((col) => (
                  <div key={col.title}>
                    <p className="eyebrow mb-4 text-muted">{col.title}</p>
                    <ul className="space-y-2.5">
                      {col.links.map((l) => (
                        <li key={l.href}>
                          <Link href={l.href} className="text-[15px] font-medium text-ink hover:text-brass-strong">
                            {l.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              <div className="relative col-start-4 overflow-hidden rounded-md bg-ink p-6 text-white">
                <p className="eyebrow text-brass">Members</p>
                <p className="display mt-2 text-3xl">Save 15% on every rental</p>
                <Link href="/membership" className="mt-4 inline-block text-sm font-semibold text-brass underline-offset-4 hover:underline">
                  Join Road Club →
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            className="fixed inset-0 z-50 bg-ink/60 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileOpen(false)}
          >
            <motion.aside
              className="absolute inset-y-0 right-0 flex w-[88%] max-w-sm flex-col bg-paper"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "tween", duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              aria-label="Mobile menu"
            >
              <div className="flex h-16 items-center justify-between border-b border-line px-4">
                <Logo />
                <button type="button" className="flex h-10 w-10 items-center justify-center" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                  <X className="h-6 w-6" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto px-4 py-2" aria-label="Mobile">
                {mainNav.map((item) => {
                  const cols = "columns" in item ? item.columns : null;
                  const open = mobileSection === item.label;
                  return (
                    <div key={item.label} className="border-b border-line">
                      {cols ? (
                        <button
                          type="button"
                          className="flex w-full items-center justify-between py-4 text-left text-sm font-bold uppercase tracking-[0.1em]"
                          onClick={() => setMobileSection(open ? null : item.label)}
                          aria-expanded={open}
                        >
                          {item.label}
                          <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
                        </button>
                      ) : (
                        <Link href={item.href} className="block py-4 text-sm font-bold uppercase tracking-[0.1em]">
                          {item.label}
                        </Link>
                      )}
                      {cols && open && (
                        <div className="space-y-5 pb-5">
                          <Link href={item.href} className="block text-sm font-semibold text-brass-strong">
                            View all {item.label.toLowerCase()} →
                          </Link>
                          {cols.map((col) => (
                            <div key={col.title}>
                              <p className="eyebrow mb-2 text-muted">{col.title}</p>
                              <ul className="space-y-2">
                                {col.links.map((l) => (
                                  <li key={l.href}>
                                    <Link href={l.href} className="text-[15px]">
                                      {l.label}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                <div className="space-y-3 py-6 text-[15px]">
                  <Link href="/locations" className="block">Locations</Link>
                  <Link href="/membership" className="block">Membership</Link>
                  <Link href="/for-business" className="block">For business</Link>
                  <Link href="/account/wishlist" className="block">Wishlist</Link>
                </div>
              </nav>
              <div className="border-t border-line p-4">
                <Link href={user?.href ?? "/login"} className="flex h-12 items-center justify-center rounded-sm bg-ink text-xs font-bold uppercase tracking-[0.1em] text-white">
                  {user ? `My account · ${user.name}` : "Sign in / Create account"}
                </Link>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

function megaColumns(label: string) {
  const item = mainNav.find((n) => n.label === label);
  return item && "columns" in item ? item.columns : [];
}

function CountDot({ n }: { n: number }) {
  return (
    <span className="tabular absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brass px-1 text-[10px] font-bold text-ink">
      {n > 99 ? "99+" : n}
    </span>
  );
}
