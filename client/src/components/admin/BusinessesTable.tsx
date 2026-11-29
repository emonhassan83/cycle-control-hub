"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { App, Button, Select, Table, type TableColumnsType } from "antd";
import { StatusTag } from "@/components/portal/ui";
import { formatPrice } from "@/lib/utils";
import type { Organization } from "@/types";
import { emptyText, FilterBar, SearchBox, statusOptions, TableCard } from "./shared";

export function BusinessesTable({ initial }: { initial: Organization[] }) {
  const { message, modal } = App.useApp();
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<string>();
  const [plan, setPlan] = useState<string>();

  const setOrgStatus = (id: string, next: Organization["status"]) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status: next } : r)));

  const approve = (o: Organization) => {
    setOrgStatus(o.id, "approved");
    message.success(`${o.name} approved`);
  };
  const suspend = (o: Organization) =>
    modal.confirm({
      title: `Suspend ${o.name}?`,
      content: "Listings are hidden and new bookings are blocked until the business is reinstated.",
      okText: "Suspend",
      okButtonProps: { danger: true },
      onOk: () => {
        setOrgStatus(o.id, "suspended");
        message.warning(`${o.name} suspended`);
      },
    });

  const data = useMemo(
    () =>
      rows.filter(
        (r) =>
          (!status || r.status === status) &&
          (!plan || r.plan === plan) &&
          (!q || `${r.name} ${r.ownerName} ${r.email}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [rows, q, status, plan],
  );

  const columns: TableColumnsType<Organization> = [
    {
      title: "Business",
      dataIndex: "name",
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (v, r) => (
        <Link href={`/admin/businesses/${r.id}`} className="font-semibold hover:text-brass-strong">
          {v}
        </Link>
      ),
    },
    { title: "Owner", dataIndex: "ownerName" },
    { title: "Plan", dataIndex: "plan", render: (v: string) => <StatusTag status={v} /> },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
    { title: "Stripe Connect", dataIndex: "stripeConnect", render: (v: string) => <StatusTag status={v} /> },
    { title: "Branches", dataIndex: "branchCount", align: "right", sorter: (a, b) => a.branchCount - b.branchCount },
    { title: "Fleet", dataIndex: "fleetSize", align: "right", sorter: (a, b) => a.fleetSize - b.fleetSize },
    { title: "Monthly GMV", dataIndex: "monthlyGmv", align: "right", sorter: (a, b) => a.monthlyGmv - b.monthlyGmv, render: (v: number) => formatPrice(v) },
    { title: "Commission", dataIndex: "commissionRate", align: "right", render: (v: number) => `${(v * 100).toFixed(1)}%` },
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      width: 220,
      render: (_, r) => (
        <div className="flex gap-1">
          <Link href={`/admin/businesses/${r.id}`}>
            <Button size="small">View</Button>
          </Link>
          {r.status !== "approved" && (
            <Button size="small" type="primary" onClick={() => approve(r)}>
              {r.status === "suspended" ? "Reinstate" : "Approve"}
            </Button>
          )}
          {r.status !== "suspended" && (
            <Button size="small" danger onClick={() => suspend(r)}>
              Suspend
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <TableCard>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="Search business or owner" />
        <Select allowClear placeholder="Status" value={status} onChange={setStatus} options={statusOptions(["approved", "pending", "suspended"])} className="w-36" />
        <Select allowClear placeholder="Plan" value={plan} onChange={setPlan} options={statusOptions(["starter", "pro", "enterprise"])} className="w-36" />
      </FilterBar>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={data}
        scroll={{ x: 1180 }}
        pagination={{ pageSize: 8, hideOnSinglePage: true }}
        locale={emptyText("No businesses match these filters.")}
      />
    </TableCard>
  );
}
