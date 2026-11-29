import { SettingsForm } from "@/components/admin/SettingsForm";
import { PageHeader } from "@/components/portal/ui";
import { getAdminPlans } from "@/lib/data/admin";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const plans = (await getAdminPlans()).filter((p) => p.audience === "business");
  return (
    <>
      <PageHeader title="Platform settings" description="Platform-wide defaults. Read-only until a settings API exists." />
      <SettingsForm plans={plans} />
    </>
  );
}
