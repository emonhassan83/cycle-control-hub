"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { App, Button, Select, Table, type TableColumnsType } from "antd";
import { StatusTag } from "@/components/portal/ui";
import { setOrganizationStatus } from "@/lib/actions/admin";
import type { AdminOrg } from "@/lib/data/admin-types";
import { formatDate } from "@/lib/utils";
import { emptyText, FilterBar, SearchBox, statusOptions, TableCard } from "./shared";

export function BusinessesTable({ rows }: { rows: AdminOrg[] }) {
  const { message, modal } = App.useApp();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>();
  const [plan, setPlan] = useState<string>();
  const [busy, setBusy] = useState<string>();

  const change = async (o: AdminOrg, next: "approved" | "suspended" | "rejected") => {
    setBusy(o.id);
    const r = await setOrganizationStatus(o.id, next);
    setBusy(undefined);
    if (r.ok) message.success(`${o.name} ${next}`);
    else message.error(r.error);
  };
  const confirm = (o: AdminOrg, next: "suspended" | "rejected") =>
    modal.confirm({
      title: `${next === "suspended" ? "Suspend" : "Reject"} ${o.name}?`,
      content: next === "suspended" ? "Listings are hidden and new bookings are blocked until the business is reinstated." : "The applicant is notified by email.",
      okText: next === "suspended" ? "Suspend" : "Reject",
      okButtonProps: { danger: true },
      onOk: () => change(o, next),
    });

  const data = useMemo(
    () =>
      rows.filter(
        (r) =>
          (!status || r.status === status) &&
          (!plan || r.planCode === plan) &&
          (!q || `${r.name} ${r.ownerName} ${r.email}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [rows, q, status, plan],
  );

  const columns: TableColumnsType<AdminOrg> = [
    {
      title: "Business",
      dataIndex: "name",
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (v, r) => (
        <Link href={`/admin/businesses/${r.id}`} className="font-semibold hover:text-brass-strong">{v}</Link>
      ),
    },
    { title: "Owner", dataIndex: "ownerName" },
    { title: "Plan", dataIndex: "planCode", render: (v: string) => <StatusTag status={v} /> },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
    { title: "Stripe Connect", dataIndex: "stripeConnect", render: (v: string) => <StatusTag status={v} /> },
    { title: "Branches", dataIndex: "branchCount", align: "right", sorter: (a, b) => a.branchCount - b.branchCount },
    { title: "Fleet", dataIndex: "fleetSize", align: "right", sorter: (a, b) => a.fleetSize - b.fleetSize },
    { title: "Commission", dataIndex: "commissionBps", align: "right", render: (v: number | null) => (v === null ? "Plan default" : `${(v / 100).toFixed(1)}%`) },
    { title: "Applied", dataIndex: "createdAt", sorter: (a, b) => a.createdAt.localeCompare(b.createdAt), render: (v: string) => formatDate(v) },
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      width: 250,
      render: (_, r) => (
        <div className="flex gap-1">
          <Link href={`/admin/businesses/${r.id}`}><Button size="small">View</Button></Link>
          {r.status !== "approved" && (
            <Button size="small" type="primary" loading={busy === r.id} onClick={() => change(r, "approved")}>
              {r.status === "suspended" ? "Reinstate" : "Approve"}
            </Button>
          )}
          {r.status === "approved" && (
            <Button size="small" danger disabled={busy === r.id} onClick={() => confirm(r, "suspended")}>Suspend</Button>
          )}
          {r.status === "pending" && (
            <Button size="small" danger disabled={busy === r.id} onClick={() => confirm(r, "rejected")}>Reject</Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <TableCard>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="Search business or owner" />
        <Select allowClear placeholder="Status" value={status} onChange={setStatus} options={statusOptions(["pending", "approved", "suspended", "rejected"])} className="w-36" />
        <Select allowClear placeholder="Plan" value={plan} onChange={setPlan} options={statusOptions(["starter", "pro", "enterprise"])} className="w-36" />
      </FilterBar>
      <Table rowKey="id" columns={columns} dataSource={data} scroll={{ x: 1260 }} pagination={{ pageSize: 10, hideOnSinglePage: true }} locale={emptyText("No businesses match these filters.")} />
    </TableCard>
  );
}
