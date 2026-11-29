import type { Metadata } from "next";
import { BillingView } from "@/components/account/BillingView";
import { PageHeader } from "@/components/portal/ui";
import { dollars } from "@/lib/api/mappers";
import { getMyInvoices, getMyPayments } from "@/lib/data/account";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Billing & invoices" };

const PURPOSE: Record<string, string> = { order: "Order", booking: "Rental", work_order: "Service", subscription: "Membership" };

export default async function AccountBillingPage() {
  await requireRole("customer", "/account");
  const [invoices, payments] = await Promise.all([getMyInvoices(), getMyPayments()]);

  return (
    <>
      <PageHeader title="Billing & invoices" description="Your invoices and payment history." />
      <BillingView
        invoices={invoices.map((i) => ({
          id: i.id,
          number: i.number,
          date: i.issuedAt,
          description: ((i.lines ?? []) as { description: string }[]).map((l) => l.description).join(", "),
          amount: dollars(i.total),
          status: i.status,
          billedToCompany: !!i.billTo?.company,
        }))}
        payments={payments.map((p) => ({ id: p.id, date: p.createdAt, purpose: PURPOSE[p.purpose] ?? p.purpose, amount: dollars(p.amount), status: p.status }))}
      />
    </>
  );
}
