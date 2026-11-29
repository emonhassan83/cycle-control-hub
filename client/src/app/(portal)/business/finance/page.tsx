import type { Metadata } from "next";
import { Landmark, Wallet } from "lucide-react";
import { FinanceTables } from "@/components/business/FinanceTables";
import { getBizScope } from "@/components/business/scope";
import { PageHeader, StatCard, StatusTag } from "@/components/portal/ui";
import { getInvoices, getOrgFinance, getPayouts } from "@/lib/data/business";
import { getTransactions } from "@/lib/data/ops";
import { formatDate, formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Finance" };

export default async function FinancePage() {
  const { scope } = await getBizScope();
  const [finance, payouts, txs, invoices] = await Promise.all([getOrgFinance(scope), getPayouts(scope), getTransactions(scope), getInvoices(scope)]);

  const earning = txs.filter((t) => t.status === "succeeded" && ["rental", "order", "service"].includes(t.type));
  const fees = ["rental", "order", "service"].map((type) => {
    const rows = earning.filter((t) => t.type === type);
    const gross = rows.reduce((s, t) => s + t.amount, 0);
    const fee = rows.reduce((s, t) => s + t.fee, 0);
    return { type, gross, fee, net: gross - fee };
  });
  const sorted = [...txs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <PageHeader title="Finance" description="Balances, payouts, fees and invoices for your organisation." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Available balance" value={formatPrice(finance?.available ?? 0, { cents: true })} icon={<Wallet className="h-4 w-4" />} tone="dark" />
        <StatCard label="Pending balance" value={formatPrice(finance?.pending ?? 0)} hint="Clears with next payout" />
        <StatCard label="Next payout" value={finance ? formatDate(finance.nextPayoutOn, { month: "short", day: "numeric" }) : "n/a"} hint="Weekly, Mondays" />
        <StatCard label="Stripe Connect" value={<StatusTag status="active" label="Active" className="text-sm" />} icon={<Landmark className="h-4 w-4" />} hint="Bank account verified" />
      </div>
      <div className="mt-6">
        <FinanceTables
          transactions={sorted}
          payouts={payouts}
          invoices={invoices}
          fees={fees}
          refunds={sorted.filter((t) => t.type === "refund")}
        />
      </div>
    </>
  );
}
