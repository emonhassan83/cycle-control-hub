import { SettingsForm } from "@/components/admin/SettingsForm";
import { PageHeader } from "@/components/portal/ui";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Platform settings" description="Defaults that apply across all businesses. Changes are recorded in the audit log." />
      <SettingsForm />
    </>
  );
}
