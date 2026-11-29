import type { Metadata } from "next";
import { CustomersTable, type CustomerRow } from "@/components/staff/CustomersTable";
import { PageHeader, Panel } from "@/components/portal/ui";
import { getBookings, getOrders } from "@/lib/data/ops";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Customers" };

export default async function StaffCustomersPage() {
  const user = await requireRole("staff", "/staff");
  const scope = { organizationId: user.organizationId, branchIds: user.branchIds };
  const [bookings, orders] = await Promise.all([getBookings(scope), getOrders(scope)]);

  // Only customers with a booking or order at this branch are listed.
  const map = new Map<string, CustomerRow>();
  const ensure = (id: string, name: string) => {
    let row = map.get(id);
    if (!row) {
      row = { id, name, bookings: 0, orders: 0, spend: 0, lastActivity: "0000-00-00", history: [] };
      map.set(id, row);
    }
    return row;
  };
  for (const b of bookings) {
    const r = ensure(b.customerId, b.customerName);
    r.bookings += 1;
    if (b.status !== "cancelled") r.spend += b.total;
    r.lastActivity = b.start > r.lastActivity ? b.start : r.lastActivity;
    r.history.push({ kind: "Booking", ref: b.reference, date: b.start, status: b.status, total: b.total });
  }
  for (const o of orders) {
    const r = ensure(o.customerId, o.customerName);
    r.orders += 1;
    if (o.status !== "cancelled") r.spend += o.total;
    r.lastActivity = o.createdAt > r.lastActivity ? o.createdAt : r.lastActivity;
    r.history.push({ kind: "Order", ref: o.number, date: o.createdAt, status: o.status, total: o.total });
  }
  const rows = [...map.values()]
    .map((r) => ({ ...r, history: r.history.sort((a, b) => b.date.localeCompare(a.date)) }))
    .sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));

  return (
    <>
      <PageHeader title="Customers" description="Customers with bookings or orders at your branch." />
      <Panel bodyClassName="p-4 sm:p-5">
        <CustomersTable rows={rows} />
      </Panel>
    </>
  );
}
