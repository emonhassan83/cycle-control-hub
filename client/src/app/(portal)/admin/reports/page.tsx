import { ReportsView } from "@/components/admin/ReportsView";
import { PageHeader } from "@/components/portal/ui";
import { getMonthlySeries } from "@/lib/data/admin";

export const metadata = { title: "Reports" };

export default async function ReportsPage() {
  const series = await getMonthlySeries();
  return (
    <>
      <PageHeader title="Reports" description="Sales, rentals, parts and service performance across the platform." />
      <ReportsView series={series} />
    </>
  );
}
