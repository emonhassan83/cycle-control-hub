import type { Metadata } from "next";
import { GarageManager, type ServiceRecord } from "@/components/account/GarageManager";
import { PageHeader } from "@/components/portal/ui";
import { dollars, day, toGarageVehicle } from "@/lib/api/mappers";
import { getGarageHistory, getMyGarage } from "@/lib/data/account";
import { getMakes } from "@/lib/data/catalog";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "My Garage" };

export default async function AccountGaragePage() {
  await requireRole("customer", "/account");
  const [raw, makes] = await Promise.all([getMyGarage(), getMakes()]);
  const garage = raw.map(toGarageVehicle);
  const histories = await Promise.all(garage.map((g) => getGarageHistory(g.id)));

  const history: Record<string, ServiceRecord[]> = {};
  garage.forEach((v, i) => {
    history[v.id] = histories[i]!
      .filter((w) => w.status === "completed")
      .map((w) => ({
        id: w.id,
        number: w.number,
        date: day(w.scheduledFor),
        services: ((w.serviceIds ?? []) as { name: string }[]).map((s) => s.name).join(", ") || "Service",
        mileage: w.mileage ?? 0,
        total: dollars(((w.partsUsed ?? []) as { quantity: number; unitPrice: number }[]).reduce((n, p) => n + p.quantity * p.unitPrice, 0) + Math.round((w.laborHours ?? 0) * (w.laborRate ?? 0))),
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  });

  return (
    <>
      <PageHeader title="My Garage" description="Your bikes, service reminders and digital service history." />
      <GarageManager vehicles={garage} history={history} makes={makes} />
    </>
  );
}
