import type { Metadata } from "next";
import { AvailabilityCalendar } from "@/components/business/AvailabilityCalendar";
import { getBizScope } from "@/components/business/scope";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getBranches } from "@/lib/data/catalog";
import { getBookings, getInventoryUnits, lookups } from "@/lib/data/ops";
import { MOCK_TODAY } from "@/lib/mock/ops";

export const metadata: Metadata = { title: "Availability calendar" };

const DAYS = 21;

export default async function CalendarPage() {
  const { user, scope } = await getBizScope();
  const [units, bookings, allBranches] = await Promise.all([getInventoryUnits(scope), getBookings(scope), getBranches()]);
  const branches = allBranches.filter((b) => b.organizationId === user.organizationId);

  const [y, m, d] = MOCK_TODAY.split("-").map(Number);
  const days = Array.from({ length: DAYS }, (_, i) => new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10));

  const calUnits = units
    .filter((u) => u.purpose !== "sale" && u.status !== "sold" && u.status !== "retired")
    .map((u) => {
      const model = lookups.model(u.modelId);
      return { id: u.id, label: model ? `${model.make} ${model.model}` : u.modelId, plate: `${u.plate} · ${lookups.branch(u.branchId)?.city ?? ""}`, branchId: u.branchId, status: u.status };
    })
    .sort((a, b) => a.branchId.localeCompare(b.branchId) || a.label.localeCompare(b.label));

  const active = bookings
    .filter((b) => ["pending_payment", "confirmed", "checked_out"].includes(b.status))
    .map((b) => ({ unitId: b.unitId, start: b.start, end: b.end, reference: b.reference, customerName: b.customerName }));

  return (
    <>
      <PageHeader title="Availability calendar" description="The next 21 days across your fleet. Click an available day to place a hold." />
      <Panel bodyClassName="p-4">
        <AvailabilityCalendar days={days} units={calUnits} bookings={active} branches={branches.map((b) => ({ value: b.id, label: b.name }))} />
      </Panel>
    </>
  );
}
