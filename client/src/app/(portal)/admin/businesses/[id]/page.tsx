import { notFound } from "next/navigation";
import { BusinessDetail } from "@/components/admin/BusinessDetail";
import { getAdminOrganization, getAdminPlans } from "@/lib/data/admin";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const org = await getAdminOrganization((await params).id);
  return { title: org?.name ?? "Business" };
}

export default async function BusinessDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [org, plans] = await Promise.all([getAdminOrganization(id), getAdminPlans()]);
  if (!org) notFound();
  return <BusinessDetail org={org} plan={plans.find((p) => p.code === org.planCode)} />;
}
