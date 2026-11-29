import type { Metadata } from "next";
import { BranchesClient } from "@/components/business/BranchesClient";
import { PageHeader } from "@/components/portal/ui";
import { getBranchViews } from "@/lib/data/business";

export const metadata: Metadata = { title: "Branches" };

export default async function BranchesPage() {
  const branches = await getBranchViews();
  return (
    <>
      <PageHeader title="Branches" description="Your locations, opening hours, rental rules and headcount." />
      <BranchesClient branches={branches} />
    </>
  );
}
