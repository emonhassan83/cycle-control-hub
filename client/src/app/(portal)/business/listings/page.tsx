import type { Metadata } from "next";
import Link from "next/link";
import { ListingsClient } from "@/components/business/ListingsClient";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getListings } from "@/lib/data/business";

export const metadata: Metadata = { title: "Sales listings" };

export default async function ListingsPage() {
  const rows = (await getListings()).sort((a, b) => a.daysListed - b.daysListed);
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
