"use client";

import { useState } from "react";
import { App, Button, Checkbox, InputNumber, Table, type TableColumnsType } from "antd";
import { PageHeader, Panel, StatCard, StatusTag } from "@/components/portal/ui";
import { formatDate, formatPrice, titleCase } from "@/lib/utils";
import type { Branch, Organization, Plan, PlatformUser, Transaction } from "@/types";
import { emptyText, TableCard } from "./shared";

const checklistItems = [
  "Business registration verified",
  "Owner identity (KYC) verified",
  "Insurance certificate on file",
  "Stripe Connect onboarding complete",
  "Rental terms accepted",
];

export function BusinessDetail({
  org,
  branches,
  transactions,
  users,
  plan,
  override,
}: {
  org: Organization;
  branches: Branch[];
  transactions: Transaction[];
  users: PlatformUser[];
  plan?: Plan;
  override?: { rate: number; reason: string };
}) {
  const { message, modal } = App.useApp();
  const [status, setStatus] = useState(org.status);
  const [checks, setChecks] = useState<boolean[]>(() =>
    checklistItems.map((_, i) => (org.status === "pending" ? i < 1 : i < 4 || org.stripeConnect === "active")),
  );
  const [rate, setRate] = useState<number>(override?.rate ?? org.commissionRate * 100);

  const allChecked = checks.every(Boolean);

  const approve = () => {
    setStatus("approved");
    message.success(`${org.name} approved`);
  };
  const suspend = () =>
    modal.confirm({
      title: `Suspend ${org.name}?`,
      content: "Listings are hidden and new bookings are blocked.",
      okText: "Suspend",
      okButtonProps: { danger: true },
      onOk: () => {
        setStatus("suspended");
        message.warning("Business suspended");
      },
    });

  const txColumns: TableColumnsType<Transaction> = [
    { title: "Type", dataIndex: "type", render: (v: string) => titleCase(v) },
    { title: "Reference", dataIndex: "reference" },
    { title: "Amount", dataIndex: "amount", align: "right", render: (v: number) => formatPrice(v, { cents: true }) },
    { title: "Fee", dataIndex: "fee", align: "right", render: (v: number) => formatPrice(v, { cents: true }) },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
    { title: "Date", dataIndex: "createdAt", render: (v: string) => formatDate(v) },
  ];

  return (
    <>
      <PageHeader
        title={org.name}
        description={`${org.ownerName} · ${org.email} · joined ${formatDate(org.joinedAt)}`}
        crumbs={[{ label: "Businesses", href: "/admin/businesses" }, { label: org.name }]}
        actions={
          <>
            {status !== "approved" && (
              <Button type="primary" disabled={status === "pending" && !allChecked} onClick={approve}>
                {status === "suspended" ? "Reinstate" : "Approve"}
              </Button>
            )}
            {status !== "suspended" && (
              <Button danger onClick={suspend}>
                Suspend
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Status" value={<StatusTag status={status} className="text-sm" />} />
        <StatCard label="Monthly GMV" value={formatPrice(org.monthlyGmv)} />
        <StatCard label="Fleet" value={org.fleetSize} hint={`${org.branchCount} branches`} />
        <StatCard label="Stripe Connect" value={<StatusTag status={org.stripeConnect} className="text-sm" />} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="Approval and KYC checklist" description={status === "pending" ? "All items are required before approval." : "Verification record."}>
          <ul className="space-y-2.5">
            {checklistItems.map((label, i) => (
              <li key={label}>
                <Checkbox
                  checked={checks[i]}
                  onChange={(e) => setChecks((c) => c.map((v, j) => (j === i ? e.target.checked : v)))}
                >
                  {label}
                </Checkbox>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Plan and billing">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">Plan</dt><dd><StatusTag status={org.plan} /></dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Price</dt><dd className="tabular">{plan ? `${formatPrice(plan.priceMonthly)} / mo` : "Custom"}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Billing email</dt><dd className="truncate">{org.email}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Next invoice</dt><dd>{formatDate("2026-12-01")}</dd></div>
          </dl>
        </Panel>

        <Panel title="Commission override" description={`Plan default: ${(org.commissionRate * 100).toFixed(1)}%`}>
          <div className="flex items-center gap-2">
            <InputNumber min={0} max={30} step={0.5} value={rate} onChange={(v) => setRate(v ?? 0)} suffix="%" aria-label="Commission rate" className="w-32" />
            <Button onClick={() => message.success(`Commission set to ${rate}% for ${org.name}`)}>Save</Button>
          </div>
          {override && <p className="mt-3 text-xs text-muted">Current override reason: {override.reason}</p>}
        </Panel>
      </div>

      <Panel title="Branches" className="mt-6" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={branches}
            scroll={{ x: 560 }}
            locale={emptyText("No branches yet. The business has not created locations.")}
            columns={[
              { title: "Branch", dataIndex: "name" },
              { title: "City", render: (_, b: Branch) => `${b.city}, ${b.state}` },
              { title: "Phone", dataIndex: "phone" },
              { title: "Hours", dataIndex: "hours" },
            ]}
          />
        </div>
      </Panel>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <TableCard>
          <h2 className="border-b border-line px-5 py-4 text-[15px] font-bold">Recent transactions</h2>
          <Table rowKey="id" size="small" columns={txColumns} dataSource={transactions} scroll={{ x: 620 }} pagination={{ pageSize: 6, hideOnSinglePage: true }} locale={emptyText("No transactions yet.")} />
        </TableCard>
        <TableCard>
          <h2 className="border-b border-line px-5 py-4 text-[15px] font-bold">Users</h2>
          <Table
            rowKey="id"
            size="small"
            dataSource={users}
            scroll={{ x: 460 }}
            pagination={{ pageSize: 6, hideOnSinglePage: true }}
            locale={emptyText("No users linked to this business.")}
            columns={[
              { title: "Name", dataIndex: "name" },
              { title: "Email", dataIndex: "email" },
              { title: "Role", dataIndex: "role", render: (v: string) => <StatusTag status="neutral" label={titleCase(v)} /> },
              { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
            ]}
          />
        </TableCard>
      </div>
    </>
  );
}
