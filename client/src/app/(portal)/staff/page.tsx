import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ClipboardCheck, KeyRound, ListChecks, Package, ScanLine } from "lucide-react";
import { PageHeader, Panel, StatCard, StatusTag } from "@/components/portal/ui";
import { buttonClass } from "@/components/ui/Button";
import { getBookings, getOrders, lookups } from "@/lib/data/ops";
import { getOpsTasks, MOCK_TODAY } from "@/lib/data/roles";
import { requireRole } from "@/lib/session";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Today" };

export default async function StaffTodayPage() {
  const user = await requireRole("staff", "/staff");
  const scope = { organizationId: user.organizationId, branchIds: user.branchIds };
  const [bookings, orders, tasks] = await Promise.all([getBookings(scope), getOrders(scope), getOpsTasks(scope)]);

  const pickups = bookings.filter((b) => b.status === "confirmed" && b.start === MOCK_TODAY);
  const returns = bookings.filter((b) => b.status === "checked_out" && b.end === MOCK_TODAY);
  const overdue = bookings.filter((b) => b.status === "checked_out" && b.end < MOCK_TODAY);
  const ready = orders.filter((o) => o.status === "ready_for_pickup");
  const toPack = orders.filter((o) => o.status === "paid" || o.status === "processing");
  const openTasks = tasks.filter((t) => !t.done);
  const unverified = pickups.filter((b) => !b.licenseVerified);

  const modelName = (id: string) => {
    const m = lookups.model(id);
    return m ? `${m.make} ${m.model}` : id;
  };

  type Event = { time: string; title: string; detail: string; href: string; tag: string; tagLabel: string };
  const events: Event[] = [
    ...pickups.map((b, i) => ({ time: `${String(10 + i).padStart(2, "0")}:00`, title: `Pickup ${b.reference}`, detail: `${b.customerName} · ${modelName(b.modelId)}`, href: `/staff/handover/${b.reference}`, tag: "confirmed", tagLabel: "Pickup" })),
    ...returns.map((b) => ({ time: "18:00", title: `Return ${b.reference}`, detail: `${b.customerName} · ${modelName(b.modelId)}`, href: `/staff/handover/${b.reference}`, tag: "checked_out", tagLabel: "Return" })),
    ...openTasks
      .filter((t) => t.due.startsWith(MOCK_TODAY))
      .map((t) => ({ time: t.due.slice(11, 16), title: t.title, detail: `Task · ${t.assignee}`, href: "/staff/tasks", tag: "pending", tagLabel: "Task" })),
  ].sort((a, b) => a.time.localeCompare(b.time));

  return (
    <>
      <PageHeader
        title="Today"
        description={`${user.name} · Denver · ${formatDate(MOCK_TODAY, { weekday: "long", month: "long", day: "numeric" })}`}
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
        <StatCard label="Orders ready" value={ready.length} icon={<Package className="h-5 w-5" />} hint={`${toPack.length} to pack`} />
        <StatCard label="Open tasks" value={openTasks.length} icon={<ListChecks className="h-5 w-5" />} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="Timeline" description="Pickups, returns and tasks for the day" className="lg:col-span-2">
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
                { href: "/staff/tasks", label: "Add a task" },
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
