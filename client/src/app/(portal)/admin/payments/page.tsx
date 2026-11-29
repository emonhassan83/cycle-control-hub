import { PaymentsView } from "@/components/admin/PaymentsView";
import { PageHeader } from "@/components/portal/ui";
import { getAllTransactions, getPayouts, getRefunds, getWebhookEvents } from "@/lib/data/admin";
import { getOrganizations } from "@/lib/data/catalog";

export const metadata = { title: "Payments & payouts" };

export default async function PaymentsPage() {
  const [transactions, payouts, refunds, events, orgs] = await Promise.all([
    getAllTransactions(),
    getPayouts(),
    getRefunds(),
    getWebhookEvents(),
    getOrganizations(),
  ]);
  return (
    <>
      <PageHeader title="Payments & payouts" description="Money movement across all businesses, plus the Stripe webhook log. Test mode, mock data." />
      <PaymentsView
        transactions={transactions}
        payouts={payouts}
        refunds={refunds}
        events={events}
        orgNames={Object.fromEntries(orgs.map((o) => [o.id, o.name]))}
      />
    </>
  );
}
