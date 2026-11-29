import { notFound } from "next/navigation";
import { BusinessDetail } from "@/components/admin/BusinessDetail";
import { getAdminOrganization, getCommissionOverrides, getOrgTransactions, getUsersForOrg } from "@/lib/data/admin";
import { getBranches, getOrganizations, getPlans } from "@/lib/data/catalog";

export async function generateStaticParams() {
  return (await getOrganizations()).map((o) => ({ id: o.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const org = await getAdminOrganization((await params).id);
  return { title: org?.name ?? "Business" };
}

export default async function BusinessDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const org = await getAdminOrganization(id);
  if (!org) notFound();
  const [branches, transactions, users, plans, overrides] = await Promise.all([
    getBranches(),
    getOrgTransactions(id),
    getUsersForOrg(id),
    getPlans("business"),
    getCommissionOverrides(),
  ]);
  return (
    <BusinessDetail
      org={org}
      branches={branches.filter((b) => b.organizationId === id)}
      transactions={transactions}
      users={users}
      plan={plans.find((p) => p.name.toLowerCase() === org.plan)}
      override={overrides.find((o) => o.organizationId === id)}
    />
  );
}
