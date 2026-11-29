"use client";

import { useMemo, useState } from "react";
import { Input, Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Search } from "lucide-react";
import { formatDate, formatPrice } from "@/lib/utils";

export interface HistoryRow {
  id: string;
  number: string;
  date: string;
  customerName: string;
  vehicle: string;
  services: string;
  mechanicName: string;
  mileage: number;
  total: number;
}

export function HistorySearch({ rows }: { rows: HistoryRow[] }) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    return n ? rows.filter((r) => `${r.customerName} ${r.vehicle} ${r.number}`.toLowerCase().includes(n)) : rows;
  }, [rows, q]);

  const columns: ColumnsType<HistoryRow> = [
    { title: "Job", dataIndex: "number", render: (v: string) => <span className="font-semibold">{v}</span> },
    { title: "Date", dataIndex: "date", render: (v: string) => formatDate(v) },
    { title: "Customer", dataIndex: "customerName" },
    { title: "Vehicle", dataIndex: "vehicle" },
    { title: "Services", dataIndex: "services" },
    { title: "Mileage", dataIndex: "mileage", align: "right", render: (v: number) => `${v.toLocaleString()} mi` },
    { title: "Mechanic", dataIndex: "mechanicName" },
    { title: "Total", dataIndex: "total", align: "right", render: (v: number) => formatPrice(v, { cents: true }) },
  ];

  return (
    <div>
      <Input size="large" allowClear className="mb-4" prefix={<Search className="h-4 w-4 text-muted" />} placeholder="Search by customer or vehicle" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search service history" />
      <Table<HistoryRow> rowKey="id" columns={columns} dataSource={filtered} pagination={{ pageSize: 10, hideOnSinglePage: true }} scroll={{ x: 900 }} locale={{ emptyText: "No completed jobs match." }} />
    </div>
  );
}
