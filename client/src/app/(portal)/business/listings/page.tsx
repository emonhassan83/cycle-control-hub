import type { Metadata } from "next";
import Link from "next/link";
import { ListingsClient, type ListingRow } from "@/components/business/ListingsClient";
import { getBizScope } from "@/components/business/scope";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getListingViews } from "@/lib/data/business";
import { getOrgSaleListings, lookups } from "@/lib/data/ops";
import { MOCK_TODAY } from "@/lib/mock/ops";
import { daysBetween } from "@/lib/utils";

export const metadata: Metadata = { title: "Sales listings" };

export default async function ListingsPage() {
  const { scope } = await getBizScope();
  const [listings, views] = await Promise.all([getOrgSaleListings(scope), getListingViews()]);
  const rows: ListingRow[] = listings
    .map((l) => {
      const m = lookups.model(l.modelId);
      return {
        id: l.id,
        title: m ? `${m.year} ${m.make} ${m.model}` : l.modelId,
        vinLast6: l.vinLast6,
        branchName: lookups.branch(l.branchId)?.city ?? "",
        condition: l.condition,
        status: l.status,
        price: l.price,
        msrp: l.msrp,
        daysListed: daysBetween(l.listedAt, MOCK_TODAY),
        views: views[l.id] ?? 0,
      };
    })
    .sort((a, b) => a.daysListed - b.daysListed);

  return (
    <>
      <PageHeader
        title="Sales listings"
        description="Motorcycles you are selling on the CycleHub marketplace."
        actions={<Link href="/business/listings/new" className="rounded-sm bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-ink/90">New listing</Link>}
      />
      <Panel bodyClassName="p-4">
        <ListingsClient rows={rows} />
      </Panel>
    </>
  );
}
