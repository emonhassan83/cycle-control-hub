import type { Metadata } from "next";
import { getBizScope } from "@/components/business/scope";
import { RatesClient } from "@/components/business/RatesClient";
import { PageHeader } from "@/components/portal/ui";
import { getDurationDiscounts, getSeasonalRules } from "@/lib/data/business";
import { getInsuranceOptions, searchRentals } from "@/lib/data/catalog";
import { MOCK_TODAY } from "@/lib/mock/ops";

export const metadata: Metadata = { title: "Rates & rules" };

export default async function RatesPage() {
  const { user, scope } = await getBizScope();
  const [offers, seasons, discounts, insurance] = await Promise.all([
    searchRentals(),
    getSeasonalRules(scope),
    getDurationDiscounts(scope),
    getInsuranceOptions(),
  ]);
  const rates = offers
    .filter((o) => o.branch.organizationId === user.organizationId)
    .map(({ offer, model, branch }) => ({
      id: offer.id,
      model: `${model.make} ${model.model}`,
      branchName: branch.city,
      dailyRate: offer.dailyRate,
      weeklyRate: offer.weeklyRate,
      deposit: offer.deposit,
      mileageLimitPerDay: offer.mileageLimitPerDay,
      overagePerMile: offer.overagePerMile,
    }));

  return (
    <>
      <PageHeader title="Rates & rules" description="Daily and weekly pricing, deposits and mileage rules, plus seasonal pricing, discounts and insurance." />
      <RatesClient
        rates={rates}
        seasons={seasons.map(({ id, name, start, end, adjustmentPct }) => ({ id, name, start, end, adjustmentPct }))}
        discounts={discounts.map(({ id, minDays, discountPct }) => ({ id, minDays, discountPct }))}
        insurance={insurance.map(({ tier, name, pricePerDay, deductible }) => ({ tier, name, pricePerDay, deductible }))}
        today={MOCK_TODAY}
      />
    </>
  );
}
