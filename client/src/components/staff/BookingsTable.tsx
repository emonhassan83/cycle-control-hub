"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Input, Select, Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Search } from "lucide-react";
import { StatusTag } from "@/components/portal/ui";
import { formatDate, formatPrice } from "@/lib/utils";

export interface BookingRow {
  reference: string;
  customerName: string;
  bike: string;
  start: string;
  end: string;
  status: string;
  depositStatus: string;
  licenseVerified: boolean;
  total: number;
}

const statusOptions = [
  { value: "all", label: "All statuses" },
  { value: "pending_payment", label: "Pending payment" },
  { value: "confirmed", label: "Confirmed" },
  { value: "checked_out", label: "Checked out" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const short = { month: "short", day: "numeric" } as const;

export function BookingsTable({ rows }: { rows: BookingRow[] }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (status === "all" || r.status === status) &&
        (!needle || r.reference.toLowerCase().includes(needle) || r.customerName.toLowerCase().includes(needle)),
    );
  }, [rows, q, status]);

  const columns: ColumnsType<BookingRow> = [
    { title: "Reference", dataIndex: "reference", render: (v: string) => <Link href={`/staff/bookings/${v}`} className="font-semibold hover:text-brass-strong">{v}</Link> },
    { title: "Customer", dataIndex: "customerName" },
    { title: "Motorcycle", dataIndex: "bike" },
    { title: "Dates", render: (_, r) => `${formatDate(r.start, short)} to ${formatDate(r.end, short)}` },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
    { title: "Deposit", dataIndex: "depositStatus", render: (v: string) => <StatusTag status={v} /> },
    { title: "Licence", dataIndex: "licenseVerified", render: (v: boolean) => <StatusTag status={v ? "approved" : "pending"} label={v ? "Verified" : "Unverified"} /> },
    { title: "Total", dataIndex: "total", align: "right", render: (v: number) => formatPrice(v) },
  ];

  return (
    <div>
      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_220px]">
        <Input size="large" allowClear prefix={<Search className="h-4 w-4 text-muted" />} placeholder="Search by reference or customer" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search bookings" />
        <Select size="large" value={status} onChange={setStatus} options={statusOptions} aria-label="Filter by status" />
      </div>
      <Table<BookingRow> rowKey="reference" columns={columns} dataSource={filtered} pagination={{ pageSize: 10, hideOnSinglePage: true }} scroll={{ x: 900 }} locale={{ emptyText: "No bookings match." }} />
    </div>
  );
}
