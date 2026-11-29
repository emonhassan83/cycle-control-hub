"use client";

import Link from "next/link";
import { useState } from "react";
import { Drawer, Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import { StatusTag } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
import { formatDate, formatPrice } from "@/lib/utils";

export interface HistoryItem {
  kind: "Booking" | "Order";
  ref: string;
  date: string;
  status: string;
  total: number;
}

export interface CustomerRow {
  id: string;
  name: string;
  bookings: number;
  orders: number;
  spend: number;
  lastActivity: string;
  history: HistoryItem[];
}

export function CustomersTable({ rows }: { rows: CustomerRow[] }) {
  const [open, setOpen] = useState<CustomerRow | null>(null);

  const columns: ColumnsType<CustomerRow> = [
    { title: "Customer", dataIndex: "name", render: (v: string) => <span className="font-semibold">{v}</span> },
    { title: "Bookings", dataIndex: "bookings", align: "right" },
    { title: "Orders", dataIndex: "orders", align: "right" },
    { title: "Spend", dataIndex: "spend", align: "right", render: (v: number) => formatPrice(v) },
    { title: "Last activity", dataIndex: "lastActivity", render: (v: string) => formatDate(v) },
    { title: "", align: "right", render: (_, r) => <Button variant="outline" size="sm" onClick={() => setOpen(r)}>History</Button> },
  ];

  return (
    <>
      <Table<CustomerRow> rowKey="id" columns={columns} dataSource={rows} pagination={{ pageSize: 10, hideOnSinglePage: true }} scroll={{ x: 560 }} />
      <Drawer title={open ? `${open.name}: history` : ""} open={!!open} onClose={() => setOpen(null)} size="default" destroyOnHidden>
        {open && (
          <ul className="divide-y divide-line">
            {open.history.map((h) => (
              <li key={h.ref} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span>
                  {h.kind === "Booking" ? (
                    <Link href={`/staff/bookings/${h.ref}`} className="font-semibold hover:text-brass-strong">{h.ref}</Link>
                  ) : (
                    <span className="font-semibold">{h.ref}</span>
                  )}
                  <span className="block text-xs text-muted">{h.kind} · {formatDate(h.date)} · {formatPrice(h.total, { cents: true })}</span>
                </span>
                <StatusTag status={h.status} />
              </li>
            ))}
          </ul>
        )}
      </Drawer>
    </>
  );
}
