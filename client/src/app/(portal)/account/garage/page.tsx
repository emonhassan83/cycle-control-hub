import type { Metadata } from "next";
import { GarageManager, type ServiceRecord } from "@/components/account/GarageManager";
import { PageHeader } from "@/components/portal/ui";
import { getMakes, getServiceOfferings } from "@/lib/data/catalog";
import { getGarage, getWorkOrders } from "@/lib/data/ops";
import { workOrderTotal } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "My Garage" };

export default async function AccountGaragePage() {
  const user = await requireRole("customer", "/account");
  const [garage, orders, makes, offerings] = await Promise.all([
    getGarage({ customerId: user.id }),
    getWorkOrders({ customerId: user.id }),
    getMakes(),
    getServiceOfferings(),
  ]);

  const history: Record<string, ServiceRecord[]> = {};
  for (const v of garage) {
    const label = `${v.year} ${v.make} ${v.model}`;
    history[v.id] = orders
      .filter((w) => w.status === "completed" && w.vehicle === label)
      .map((w) => ({
        id: w.id,
        number: w.number,
        date: w.scheduledFor,
        services: w.serviceIds.map((s) => offerings.find((o) => o.id === s)?.name ?? s).join(", "),
        mileage: w.mileage,
        total: workOrderTotal(w),
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  return (
    <>
      <PageHeader title="My Garage" description="Your bikes, service reminders and digital service history." />
      <GarageManager customerId={user.id} vehicles={garage} history={history} makes={makes} />
    </>
  );
}
