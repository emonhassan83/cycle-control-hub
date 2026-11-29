import { AuditTable } from "@/components/admin/AuditTable";
import { PageHeader } from "@/components/portal/ui";
import { getAuditLog } from "@/lib/data/admin";
import { getOrganizations } from "@/lib/data/catalog";

export const metadata = { title: "Audit log" };

export default async function AuditLogPage() {
  const [log, orgs] = await Promise.all([getAuditLog(), getOrganizations()]);
  const rows = log.map((e) => ({ ...e, orgName: orgs.find((o) => o.id === e.organizationId)?.name }));
  return (
    <>
      <PageHeader title="Audit log" description="Immutable record of privileged actions taken on the platform." />
      <AuditTable rows={rows} />
    </>
  );
}
