import type { Metadata } from "next";
import { TeamClient } from "@/components/business/TeamClient";
import { PageHeader } from "@/components/portal/ui";
import { getTeam } from "@/lib/data/business";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const { members, branches } = await getTeam();
  return (
    <>
      <PageHeader title="Team" description="Staff and mechanics in your organisation, with the branches they work at." />
      <TeamClient members={members} branches={branches} />
    </>
  );
}
