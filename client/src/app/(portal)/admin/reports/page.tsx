import { ReportsView } from "@/components/admin/ReportsView";
import { PageHeader } from "@/components/portal/ui";
import { getOverview } from "@/lib/data/admin";

export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  const { months } = await getOverview();
  return (
    <>
      <PageHeader title="Reports" description="Paid revenue by stream across the platform. Motorcycle sales and fleet utilisation are not reported separately yet." />
      <ReportsView series={months} />
    </>
  );
}
