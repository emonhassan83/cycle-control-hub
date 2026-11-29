import type { Metadata } from "next";
import { Landmark, Wallet } from "lucide-react";
import { ConnectButton } from "@/components/business/ConnectButton";
import { FinanceTables } from "@/components/business/FinanceTables";
import { PageHeader, StatCard, StatusTag } from "@/components/portal/ui";
import { getFinance } from "@/lib/data/business";
import { formatPrice } from "@/lib/utils";

export const metadata: Metadata = { title: "Finance" };

export default async function FinancePage() {
  const { account, payouts, transactions, invoices } = await getFinance();

  const earning = transactions.filter((t) => t.status === "succeeded" && ["rental", "order", "service"].includes(t.type));
  const fees = ["rental", "order", "service"].map((type) => {
    const rows = earning.filter((t) => t.type === type);
    const gross = rows.reduce((s, t) => s + t.amount, 0);
    const fee = rows.reduce((s, t) => s + t.fee, 0);
    return { type, gross, fee, net: gross - fee };
  });

  return (
    <>
      <PageHeader title="Finance" description="Payouts, fees and invoices for your organisation." actions={account.status !== "active" ? <ConnectButton /> : undefined} />
      {account.status !== "active" && (
        <div role="status" className="mb-6 rounded-md border border-caution bg-caution-soft p-4 text-sm text-[#8a520f]">
          <p className="font-bold">Connect a bank account to receive payouts</p>
          <p className="mt-1">Customer payments are held for you until Stripe Connect onboarding is complete. Your share is transferred automatically afterwards.</p>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Paid out" value={formatPrice(account.paid, { cents: true })} icon={<Wallet className="h-4 w-4" />} tone="dark" />
        <StatCard label="Awaiting transfer" value={formatPrice(account.pending, { cents: true })} hint="Owed to you, not yet transferred" />
        <StatCard label="Commission" value={`${(account.commissionBps / 100).toFixed(1)}%`} hint="Platform fee on each sale" />
        <StatCard label="Stripe Connect" value={<StatusTag status={account.status} className="text-sm" />} icon={<Landmark className="h-4 w-4" />} hint={account.connected ? "Account created" : "Not connected"} />
      </div>
      <div className="mt-6">
        <FinanceTables
          transactions={transactions}
          payouts={payouts}
          invoices={invoices}
          fees={fees}
          refunds={transactions.filter((t) => t.type === "refund").map((t) => ({ ...t, amount: Math.abs(t.amount) }))}
          commissionPct={account.commissionBps / 100}
        />
      </div>
    </>
  );
}
