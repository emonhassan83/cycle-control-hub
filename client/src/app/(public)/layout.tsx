import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { CompareTray } from "@/components/marketplace/CompareTray";
import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { getMotorcycles } from "@/lib/data/catalog";
import { getSession, roleHome } from "@/lib/session";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [models, session] = await Promise.all([getMotorcycles(), getSession()]);
  const user = session ? { name: session.name, initials: session.avatarInitials, href: roleHome[session.role] } : null;
  return (
    <>
      <SmoothScroll />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-sm focus:bg-brass focus:px-4 focus:py-2 focus:text-ink"
      >
        Skip to content
      </a>
      <SiteHeader overlay user={user} />
      <main id="main">{children}</main>
      <SiteFooter />
      {/* Floating compare bar; appears once a bike is added to compare. */}
      <CompareTray models={models.map((m) => ({ id: m.id, name: `${m.make} ${m.model}`, media: m.media }))} />
    </>
  );
}
