"use client";

import { useState } from "react";
import { App, Button, Input, InputNumber, Table } from "antd";
import { PageHeader, Panel, StatCard, StatusTag } from "@/components/portal/ui";
import { setOrganizationCommission, setOrganizationStatus } from "@/lib/actions/admin";
import type { AdminOrgDetail, AdminPlan } from "@/lib/data/admin-types";
import { formatDate, formatPrice, titleCase } from "@/lib/utils";
import { emptyText, TableCard } from "./shared";

export function BusinessDetail({ org, plan }: { org: AdminOrgDetail; plan?: AdminPlan }) {
  const { message, modal } = App.useApp();
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");

  const change = async (next: "approved" | "suspended" | "rejected") => {
    setBusy(true);
    const r = await setOrganizationStatus(org.id, next, reason);
    setBusy(false);
    if (r.ok) {
      message.success(`${org.name} ${next}`);
      setReason("");
    } else message.error(r.error);
  };
  const confirm = (next: "suspended" | "rejected") =>
    modal.confirm({
      title: `${next === "suspended" ? "Suspend" : "Reject"} ${org.name}?`,
      content: next === "suspended" ? "Listings are hidden and new bookings are blocked." : "The applicant is notified by email.",
      okText: next === "suspended" ? "Suspend" : "Reject",
      okButtonProps: { danger: true },
      onOk: () => change(next),
    });

  const commission = org.commissionBps ?? plan?.commissionBps ?? null;
  const [overridePct, setOverridePct] = useState<number | null>(org.commissionBps === null ? null : org.commissionBps / 100);
  const saveCommission = async (pct: number | null) => {
    setBusy(true);
    const r = await setOrganizationCommission(org.id, pct === null ? null : Math.round(pct * 100));
    setBusy(false);
    if (r.ok) {
      message.success(pct === null ? "Commission reset to the plan rate" : "Commission saved");
      setOverridePct(pct);
    } else message.error(r.error);
  };

  return (
    <>
      <PageHeader
        title={org.name}
        description={`${org.ownerName} · ${org.email} · applied ${formatDate(org.createdAt)}`}
        crumbs={[{ label: "Businesses", href: "/admin/businesses" }, { label: org.name }]}
        actions={
          <>
            {org.status !== "approved" && (
              <Button type="primary" loading={busy} onClick={() => change("approved")}>
                {org.status === "suspended" ? "Reinstate" : "Approve"}
              </Button>
            )}
            {org.status === "approved" && <Button danger disabled={busy} onClick={() => confirm("suspended")}>Suspend</Button>}
            {org.status === "pending" && <Button danger disabled={busy} onClick={() => confirm("rejected")}>Reject</Button>}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Status" value={<StatusTag status={org.status} className="text-sm" />} hint={org.statusReason || undefined} />
        <StatCard label="Branches" value={org.branchCount} />
        <StatCard label="Fleet" value={org.fleetSize} hint="motorcycles" />
        <StatCard label="Stripe Connect" value={<StatusTag status={org.stripeConnect} className="text-sm" />} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="Review decision" description="Status changes are emailed to the owner and recorded in the audit log.">
          <label className="text-xs font-semibold text-muted" htmlFor="org-reason">Reason (optional)</label>
          <Input.TextArea id="org-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="Shown to the owner when suspending or rejecting" className="mt-1" />
          <p className="mt-3 text-xs text-muted">
            {org.status === "pending" ? "Approving publishes the business's branches on the storefront." : org.status === "approved" ? `Approved ${org.approvedAt ? formatDate(org.approvedAt) : ""}.` : `Currently ${org.status}.`}
          </p>
        </Panel>

        <Panel title="Plan and billing">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">Plan</dt><dd><StatusTag status={org.planCode} /></dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Price</dt><dd className="tabular">{plan ? `${formatPrice(plan.priceMonthly)} / mo` : "Custom"}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Billing email</dt><dd className="truncate">{org.email}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Phone</dt><dd>{org.phone || "-"}</dd></div>
          </dl>
        </Panel>

        <Panel title="Commission" description={org.commissionBps === null ? "Using the plan default" : "Business-specific rate"}>
          <p className="tabular text-2xl font-bold">{commission === null ? "-" : `${(commission / 100).toFixed(1)}%`}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <InputNumber min={0} max={50} step={0.5} value={overridePct} onChange={(v) => setOverridePct(v)} suffix="%" placeholder="Plan rate" aria-label="Business-specific commission" className="w-36" />
            <Button type="primary" loading={busy} disabled={overridePct === null} onClick={() => saveCommission(overridePct)}>Save</Button>
            {org.commissionBps !== null && <Button disabled={busy} onClick={() => saveCommission(null)}>Use plan rate</Button>}
          </div>
          <p className="mt-2 text-xs text-muted">Overrides the plan rate for this business only. Plan rates are edited under Subscriptions.</p>
        </Panel>
      </div>

      <Panel title="Branches" className="mt-6" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={org.branches}
            scroll={{ x: 560 }}
            locale={emptyText("No branches yet. The business has not created locations.")}
            columns={[
              { title: "Branch", dataIndex: "name" },
              { title: "City", render: (_, b) => `${b.city}, ${b.state}` },
              { title: "Phone", dataIndex: "phone" },
              { title: "Hours", dataIndex: "hours" },
              { title: "Active", dataIndex: "active", render: (v: boolean) => <StatusTag status={v ? "active" : "retired"} label={v ? "Active" : "Inactive"} /> },
            ]}
          />
        </div>
      </Panel>

      <TableCard className="mt-6">
        <h2 className="border-b border-line px-5 py-4 text-[15px] font-bold">Team</h2>
        <Table
          rowKey="id"
          size="small"
          dataSource={org.members}
          scroll={{ x: 460 }}
          pagination={{ pageSize: 8, hideOnSinglePage: true }}
          locale={emptyText("No users linked to this business.")}
          columns={[
            { title: "Name", dataIndex: "name" },
            { title: "Email", dataIndex: "email" },
            { title: "Role", dataIndex: "role", render: (v: string) => <StatusTag status="neutral" label={titleCase(v)} /> },
            { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
          ]}
        />
      </TableCard>
    </>
  );
}
