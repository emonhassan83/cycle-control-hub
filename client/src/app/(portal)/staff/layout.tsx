import type { Metadata } from "next";
import { PortalShell } from "@/components/portal/PortalShell";
import { getNotifications } from "@/lib/data/ops";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = {
  title: { default: "Operations", template: "%s · Operations · CycleHub" },
  robots: { index: false, follow: false },
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("staff", "/staff");
  const notifications = await getNotifications();
  return (
    <PortalShell user={user} notifications={notifications}>
      {children}
    </PortalShell>
  );
}
