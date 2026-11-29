import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { formatDate } from "@/lib/utils";

export interface TaskItem {
  id: string;
  kind: string;
  title: string;
  detail: string;
  due: string;
  href: string;
}

const tag: Record<string, { status: string; label: string }> = {
  pickup: { status: "confirmed", label: "Pickup" },
  return: { status: "checked_out", label: "Return" },
  overdue: { status: "failed", label: "Overdue" },
  licence: { status: "pending", label: "Licence" },
  order: { status: "processing", label: "Order" },
  stock: { status: "low_stock", label: "Stock" },
};

/** Read-only to-do list derived from live bookings, orders and stock (there is no task API yet). */
export function TaskList({ tasks, today }: { tasks: TaskItem[]; today: string }) {
  return (
    <Panel title="To do" description={`${tasks.length} open · generated from bookings, orders and stock`} bodyClassName="p-2 sm:p-3">
      {tasks.length === 0 ? (
        <p className="p-3 text-sm text-muted">Nothing waiting. Custom tasks are not available yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {tasks.map((t) => {
            const g = tag[t.kind] ?? tag.order;
            return (
              <li key={t.id}>
                <Link href={t.href} className="flex min-h-14 items-center gap-3 rounded-sm px-2 py-3 hover:bg-bone">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{t.title}</span>
                    <span className="block truncate text-xs text-muted">
                      {t.detail} · {t.due === today ? "today" : t.due < today ? `since ${formatDate(t.due, { month: "short", day: "numeric" })}` : formatDate(t.due, { month: "short", day: "numeric" })}
                    </span>
                  </span>
                  <StatusTag status={g.status} label={g.label} />
                  <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
