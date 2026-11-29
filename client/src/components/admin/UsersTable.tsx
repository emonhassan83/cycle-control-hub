"use client";

import { useMemo, useState } from "react";
import { App, Button, Select, Table, type TableColumnsType } from "antd";
import { StatusTag } from "@/components/portal/ui";
import { roleLabels } from "@/config/portals";
import { setUserStatus } from "@/lib/actions/admin";
import type { AdminUser } from "@/lib/data/admin-types";
import { formatDate } from "@/lib/utils";
import type { Role } from "@/types";
import { emptyText, FilterBar, SearchBox, statusOptions, TableCard } from "./shared";

const roleOptions = (Object.keys(roleLabels) as Role[]).map((r) => ({ value: r, label: roleLabels[r] }));

export function UsersTable({ rows }: { rows: AdminUser[] }) {
  const { message, modal } = App.useApp();
  const [q, setQ] = useState("");
  const [role, setRole] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [busy, setBusy] = useState<string>();

  const change = async (u: AdminUser, next: "active" | "blocked") => {
    setBusy(u.id);
    const r = await setUserStatus(u.id, next);
    setBusy(undefined);
    if (r.ok) message.success(`${u.name} ${next === "blocked" ? "blocked" : "unblocked"}`);
    else message.error(r.error);
  };
  const block = (u: AdminUser) =>
    modal.confirm({
      title: `Block ${u.name}?`,
      content: "They are signed out and cannot sign in until unblocked.",
      okText: "Block",
      okButtonProps: { danger: true },
      onOk: () => change(u, "blocked"),
    });

  const data = useMemo(
    () =>
      rows.filter(
        (r) =>
          (!role || r.role === role) &&
          (!status || r.status === status) &&
          (!q || `${r.name} ${r.email} ${r.orgName}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [rows, q, role, status],
  );

  const columns: TableColumnsType<AdminUser> = [
    { title: "Name", dataIndex: "name", sorter: (a, b) => a.name.localeCompare(b.name), render: (v) => <span className="font-semibold">{v}</span> },
    { title: "Email", dataIndex: "email" },
    { title: "Role", dataIndex: "role", render: (v: Role) => <StatusTag status="brass" label={roleLabels[v] ?? v} /> },
    { title: "Organization", dataIndex: "orgName", render: (v: string) => v || "-" },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
    { title: "Joined", dataIndex: "createdAt", sorter: (a, b) => a.createdAt.localeCompare(b.createdAt), render: (v: string) => formatDate(v) },
    { title: "Last active", dataIndex: "lastActiveAt", render: (v: string) => (v ? formatDate(v) : "-") },
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      width: 110,
      render: (_, u) =>
        u.role === "super_admin" ? (
          <span className="text-xs text-muted">Protected</span>
        ) : u.status === "blocked" ? (
          <Button size="small" loading={busy === u.id} onClick={() => change(u, "active")}>Unblock</Button>
        ) : (
          <Button size="small" danger loading={busy === u.id} onClick={() => block(u)}>Block</Button>
        ),
    },
  ];

  return (
    <TableCard>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="Search name, email or business" />
        <Select allowClear placeholder="Role" value={role} onChange={setRole} options={roleOptions} className="w-44" />
        <Select allowClear placeholder="Status" value={status} onChange={setStatus} options={statusOptions(["active", "blocked"])} className="w-36" />
      </FilterBar>
      <Table rowKey="id" columns={columns} dataSource={data} scroll={{ x: 1000 }} pagination={{ pageSize: 10, hideOnSinglePage: true }} locale={emptyText("No users match these filters.")} />
    </TableCard>
  );
}
