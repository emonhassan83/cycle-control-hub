import { AuditTable } from "@/components/admin/AuditTable";
import { PageHeader } from "@/components/portal/ui";
import { getAuditLog } from "@/lib/data/admin";

export const metadata = { title: "Audit log" };

export default async function AuditLogPage() {
  const rows = await getAuditLog(100);
  return (
    <>
      <PageHeader title="Audit log" description="Immutable record of privileged actions taken on the platform. Showing the latest 100 entries." />
      <AuditTable rows={rows} />
    </>
  );
}
