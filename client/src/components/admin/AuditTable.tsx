"use client";

import { useMemo, useState } from "react";
import { Select, Table, type TableColumnsType } from "antd";
import type { AuditEntry } from "@/lib/data/admin-types";
import { formatDate } from "@/lib/utils";
import { emptyText, FilterBar, SearchBox, TableCard } from "./shared";

export function AuditTable({ rows }: { rows: AuditEntry[] }) {
  const [q, setQ] = useState("");
  const [entity, setEntity] = useState<string>();
  const [actor, setActor] = useState<string>();

  const entities = useMemo(() => [...new Set(rows.map((r) => r.entity))].map((a) => ({ value: a, label: a })), [rows]);
  const actors = useMemo(() => [...new Set(rows.map((r) => r.actor))].map((a) => ({ value: a, label: a })), [rows]);
  const data = useMemo(
    () =>
      rows.filter(
        (r) =>
          (!entity || r.entity === entity) &&
          (!actor || r.actor === actor) &&
          (!q || `${r.action} ${r.entity} ${r.entityId} ${r.detail} ${r.ip}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [rows, q, entity, actor],
  );

  const columns: TableColumnsType<AuditEntry> = [
    { title: "When", dataIndex: "at", sorter: (a, b) => a.at.localeCompare(b.at), defaultSortOrder: "descend", render: (v: string) => formatDate(v, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) },
    { title: "Actor", dataIndex: "actor", render: (v) => <span className="font-semibold">{v}</span> },
    { title: "Action", dataIndex: "action", render: (v: string) => <code className="text-xs">{v}</code> },
    { title: "Entity", dataIndex: "entity" },
    { title: "Entity id", dataIndex: "entityId", render: (v: string) => (v ? <code className="text-xs">{v.slice(-8)}</code> : "-") },
    { title: "Reason", dataIndex: "detail", render: (v: string) => v || "-" },
    { title: "Organization", dataIndex: "orgName", render: (v: string) => v || "-" },
    { title: "IP", dataIndex: "ip", render: (v: string) => (v ? <code className="text-xs">{v}</code> : "-") },
  ];

  return (
    <TableCard>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="Search action, entity or IP" />
        <Select allowClear placeholder="Entity" value={entity} onChange={setEntity} className="w-40" options={entities} />
        <Select allowClear placeholder="Actor" value={actor} onChange={setActor} className="w-40" options={actors} />
      </FilterBar>
      <Table rowKey="id" columns={columns} dataSource={data} scroll={{ x: 1000 }} pagination={{ pageSize: 15, hideOnSinglePage: true }} locale={emptyText("No audit entries yet. Privileged actions appear here as they happen.")} />
    </TableCard>
  );
}
