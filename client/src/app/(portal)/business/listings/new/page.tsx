import type { Metadata } from "next";
import { ListingForm } from "@/components/business/ListingForm";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getOrg, getSellableUnits } from "@/lib/data/business";

export const metadata: Metadata = { title: "New listing" };

export default async function NewListingPage() {
  const [units, org] = await Promise.all([getSellableUnits(), getOrg()]);
  return (
    <>
      <PageHeader title="New listing" description="Publish a motorcycle for sale." crumbs={[{ label: "Sales listings", href: "/business/listings" }, { label: "New" }]} />
      {org.status !== "approved" && (
        <div role="status" className="mb-4 max-w-3xl rounded-md border border-caution bg-caution-soft p-4 text-sm text-[#8a520f]">
          Your business is pending approval. You can save drafts now, but listings can only be published once it is approved.
        </div>
      )}
      <Panel className="max-w-3xl">
        <ListingForm units={units} />
      </Panel>
    </>
  );
}
