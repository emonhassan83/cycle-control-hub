"use client";

import { useMemo, useState } from "react";
import { Select, Table, type TableColumnsType } from "antd";
import type { AuditEntry } from "@/lib/mock/admin";
import { formatDate, titleCase } from "@/lib/utils";
import { emptyText, FilterBar, SearchBox, statusOptions, TableCard } from "./shared";

type Row = AuditEntry & { orgName?: string };

export function AuditTable({ rows }: { rows: Row[] }) {
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<string>();
  const [actor, setActor] = useState<string>();

  const actors = useMemo(() => [...new Set(rows.map((r) => r.actor))].map((a) => ({ value: a, label: a })), [rows]);
  const data = useMemo(
    () =>
      rows.filter(
        (r) =>
          (!category || r.category === category) &&
          (!actor || r.actor === actor) &&
          (!q || `${r.action} ${r.target} ${r.ip}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [rows, q, category, actor],
  );

  const columns: TableColumnsType<Row> = [
    { title: "When", dataIndex: "at", sorter: (a, b) => a.at.localeCompare(b.at), defaultSortOrder: "descend", render: (v: string) => formatDate(v, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) },
    { title: "Actor", dataIndex: "actor", render: (v) => <span className="font-semibold">{v}</span> },
    { title: "Action", dataIndex: "action", render: (v: string) => <code className="text-xs">{v}</code> },
    { title: "Category", dataIndex: "category", render: (v: string) => titleCase(v) },
    { title: "Target", dataIndex: "target" },
    { title: "Organization", dataIndex: "orgName", render: (v?: string) => v ?? "-" },
    { title: "IP", dataIndex: "ip", render: (v: string) => <code className="text-xs">{v}</code> },
  ];

  return (
    <TableCard>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="Search action, target or IP" />
        <Select allowClear placeholder="Category" value={category} onChange={setCategory} className="w-40" options={statusOptions(["business", "user", "billing", "catalog", "settings", "security"])} />
        <Select allowClear placeholder="Actor" value={actor} onChange={setActor} className="w-40" options={actors} />
      </FilterBar>
      <Table rowKey="id" columns={columns} dataSource={data} scroll={{ x: 980 }} pagination={{ pageSize: 10, hideOnSinglePage: true }} locale={emptyText("No audit entries match these filters.")} />
    </TableCard>
  );
}
