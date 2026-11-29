import type { Metadata } from "next";
import { AvailabilityCalendar } from "@/components/business/AvailabilityCalendar";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getCalendar } from "@/lib/data/business";

export const metadata: Metadata = { title: "Availability calendar" };

const DAYS = 21;

export default async function CalendarPage() {
  const start = new Date();
  const days = Array.from({ length: DAYS }, (_, i) => new Date(Date.UTC(start.getFullYear(), start.getMonth(), start.getDate() + i)).toISOString().slice(0, 10));
  const { units, bookings, branches } = await getCalendar(days[0], days[DAYS - 1]);

  return (
    <>
      <PageHeader title="Availability calendar" description="The next 21 days across your rentable fleet, from live bookings." />
      <Panel bodyClassName="p-4">
        <AvailabilityCalendar days={days} units={units} bookings={bookings} branches={branches} />
      </Panel>
    </>
  );
}
