import type { Metadata } from "next";
import { getBizScope } from "@/components/business/scope";
import { SettingsClient } from "@/components/business/SettingsClient";
import { PageHeader } from "@/components/portal/ui";
import { getOrgProfile } from "@/lib/data/business";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { scope } = await getBizScope();
  const profile = await getOrgProfile(scope);
  if (!profile) return <PageHeader title="Settings" description="No organisation profile found." />;
  const { organizationId: _org, ...initial } = profile;
  void _org;

  return (
    <>
      <PageHeader title="Settings" description="Business profile, rental policy and notifications." />
      <SettingsClient initial={initial} />
    </>
  );
}
