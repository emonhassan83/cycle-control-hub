import type { Metadata } from "next";
import { BillingView } from "@/components/account/BillingView";
import { PageHeader } from "@/components/portal/ui";
import { getCustomerInvoices, getSavedCards } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Billing & invoices" };

export default async function AccountBillingPage() {
  const user = await requireRole("customer", "/account");
  const [cards, invoices] = await Promise.all([getSavedCards(user.id), getCustomerInvoices(user.id)]);

  return (
    <>
      <PageHeader title="Billing & invoices" description="Saved payment methods and your invoice history." />
      <BillingView
        cards={cards.map((c) => ({ id: c.id, brand: c.brand, last4: c.last4, exp: c.exp, isDefault: c.isDefault }))}
        invoices={[...invoices].sort((a, b) => b.date.localeCompare(a.date))}
      />
    </>
  );
}
