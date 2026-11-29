import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ClipboardCheck, KeyRound, ListChecks, Package, ScanLine } from "lucide-react";
import { PageHeader, Panel, StatCard, StatusTag } from "@/components/portal/ui";
import { buttonClass } from "@/components/ui/Button";
import { getTodayBoard } from "@/lib/data/staff";
import { requireRole } from "@/lib/session";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Today" };

export default async function StaffTodayPage() {
  const user = await requireRole("staff", "/staff");
  const board = await getTodayBoard();
  const { pickups, returns, overdue, counts } = board;
  const ready = board.readyOrders;
  const unverified = pickups.filter((b) => !b.licenseVerified);
  const today = board.date;

  type Event = { time: string; title: string; detail: string; href: string; tag: string; tagLabel: string };
  const events: Event[] = [
    ...pickups.map((b) => ({ time: b.pickupTime || "09:00", title: `Pickup ${b.reference}`, detail: `${b.customerName} · ${b.bike}`, href: `/staff/handover/${b.reference}`, tag: "confirmed", tagLabel: "Pickup" })),
    ...returns.map((b) => ({ time: b.returnTime || "17:00", title: `Return ${b.reference}`, detail: `${b.customerName} · ${b.bike}`, href: `/staff/handover/${b.reference}`, tag: "checked_out", tagLabel: "Return" })),
  ].sort((a, b) => a.time.localeCompare(b.time));


  return (
    <>
      <PageHeader
        title="Today"
        description={`${user.name} · ${formatDate(today, { weekday: "long", month: "long", day: "numeric" })}`}
        actions={
          <Link href="/staff/handover" className={buttonClass({ variant: "brass", className: "h-12" })}>
            <ScanLine className="h-4 w-4" aria-hidden="true" /> Scan QR / handover
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        <StatCard label="Pickups today" value={pickups.length} icon={<KeyRound className="h-5 w-5" />} />
        <StatCard label="Returns due" value={returns.length} icon={<ClipboardCheck className="h-5 w-5" />} />
        <StatCard label="Overdue" value={overdue.length} icon={<AlertTriangle className="h-5 w-5" />} hint={overdue.length ? "Contact customer" : "All on time"} />
        <StatCard label="Orders ready" value={ready.length} icon={<Package className="h-5 w-5" />} hint={`${counts.ordersToFulfil} to pack`} />
        <StatCard label="Low stock" value={counts.lowStockItems} icon={<ListChecks className="h-5 w-5" />} hint="At or below reorder point" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="Timeline" description="Pickups and returns for the day" className="lg:col-span-2">
          {events.length === 0 ? (
            <p className="text-sm text-muted">Nothing scheduled today.</p>
          ) : (
            <ol className="space-y-1">
              {events.map((e, i) => (
                <li key={`${e.title}-${i}`}>
                  <Link href={e.href} className="flex items-center gap-4 rounded-sm px-2 py-3 hover:bg-bone">
                    <span className="tabular w-12 shrink-0 text-sm font-bold">{e.time}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{e.title}</span>
                      <span className="block truncate text-xs text-muted">{e.detail}</span>
                    </span>
                    <StatusTag status={e.tag} label={e.tagLabel} />
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <div className="space-y-6">
          <Panel title="Needs attention">
            <ul className="space-y-3 text-sm">
              {overdue.map((b) => (
                <li key={b.id} className="flex items-start justify-between gap-2">
                  <span>
                    <Link href={`/staff/bookings/${b.reference}`} className="font-semibold hover:text-brass-strong">{b.reference}</Link>
                    <span className="block text-xs text-muted">{b.customerName} overdue since {formatDate(b.end)}</span>
                  </span>
                  <StatusTag status="failed" label="Overdue" />
                </li>
              ))}
              {unverified.map((b) => (
                <li key={b.id} className="flex items-start justify-between gap-2">
                  <span>
                    <Link href={`/staff/bookings/${b.reference}`} className="font-semibold hover:text-brass-strong">{b.reference}</Link>
                    <span className="block text-xs text-muted">{b.customerName}: licence not yet verified</span>
                  </span>
                  <StatusTag status="pending" label="Licence" />
                </li>
              ))}
              {ready.map((o) => (
                <li key={o.id} className="flex items-start justify-between gap-2">
                  <span>
                    <Link href="/staff/orders" className="font-semibold hover:text-brass-strong">{o.number}</Link>
                    <span className="block text-xs text-muted">{o.customerName}: waiting for pickup</span>
                  </span>
                  <StatusTag status="ready_for_pickup" />
                </li>
              ))}
              {overdue.length + ready.length + unverified.length === 0 && <li className="text-muted">All clear.</li>}
            </ul>
          </Panel>

          <Panel title="Quick actions">
            <div className="grid gap-2">
              {[
                { href: "/staff/handover", label: "Start a handover or return" },
                { href: "/staff/bookings", label: "Search bookings" },
                { href: "/staff/orders", label: "Fulfil orders" },
                { href: "/staff/tasks", label: "See today tasks" },
              ].map((a) => (
                <Link key={a.href} href={a.href} className={buttonClass({ variant: "outline", className: "h-12 justify-start" })}>
                  {a.label}
                </Link>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
