import type { Metadata } from "next";
import { PortalShell } from "@/components/portal/PortalShell";
import { getMyNotifications } from "@/lib/data/me";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = {
  title: { default: "Super Admin", template: "%s · Super Admin · CycleHub" },
  robots: { index: false, follow: false },
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("super_admin", "/admin");
  const notifications = await getMyNotifications();
  return (
    <PortalShell user={user} notifications={notifications}>
      {children}
    </PortalShell>
  );
}
