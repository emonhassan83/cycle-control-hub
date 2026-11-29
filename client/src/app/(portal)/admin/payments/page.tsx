import { PaymentsView } from "@/components/admin/PaymentsView";
import { PageHeader } from "@/components/portal/ui";
import { getAdminPayments, getAdminRefunds, getWebhookEvents } from "@/lib/data/admin";

export const metadata = { title: "Payments" };

export default async function PaymentsPage() {
  const [payments, refunds, events] = await Promise.all([getAdminPayments(), getAdminRefunds(), getWebhookEvents()]);
  return (
    <>
      <PageHeader title="Payments" description="Money movement across all businesses, refunds, and the Stripe webhook log. Test mode." />
      <PaymentsView payments={payments} refunds={refunds} events={events} />
    </>
  );
}
