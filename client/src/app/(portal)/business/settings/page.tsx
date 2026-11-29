import type { Metadata } from "next";
import { SettingsClient } from "@/components/business/SettingsClient";
import { PageHeader } from "@/components/portal/ui";
import { getOrg } from "@/lib/data/business";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const org = await getOrg();
  return (
    <>
      <PageHeader title="Settings" description="Business profile and rental policy." />
      <SettingsClient initial={org} />
    </>
  );
}
