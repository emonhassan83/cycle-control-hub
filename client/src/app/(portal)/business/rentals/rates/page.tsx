import type { Metadata } from "next";
import { RatesClient } from "@/components/business/RatesClient";
import { PageHeader } from "@/components/portal/ui";
import { getRates } from "@/lib/data/business";

export const metadata: Metadata = { title: "Rates & rules" };

export default async function RatesPage() {
  const { rates, extras, branches, models } = await getRates();
  return (
    <>
      <PageHeader title="Rates & rules" description="Daily and weekly pricing, deposits and mileage rules per model and branch, plus seasonal pricing, add-ons and insurance." />
      <RatesClient rates={rates} extras={extras} branches={branches.map((b) => ({ value: b.value, label: b.name }))} models={models} today={new Date().toISOString().slice(0, 10)} />
    </>
  );
}
