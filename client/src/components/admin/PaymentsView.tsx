"use client";

import { useMemo, useState } from "react";
import { App, Alert, Button, Select, Table, Tabs, type TableColumnsType } from "antd";
import { StatusTag } from "@/components/portal/ui";
import type { Payout, Refund, WebhookEvent } from "@/lib/mock/admin";
import { formatDate, formatPrice, titleCase } from "@/lib/utils";
import type { Transaction } from "@/types";
import { emptyText, FilterBar, SearchBox, statusOptions, TableCard } from "./shared";

const webhookTag: Record<WebhookEvent["status"], { status: string; label: string }> = {
  processed: { status: "succeeded", label: "Processed" },
  duplicate_ignored: { status: "processing", label: "Duplicate ignored" },
  failed: { status: "failed", label: "Failed (retrying)" },
};

export function PaymentsView({
  transactions,
  payouts: initialPayouts,
  refunds,
  events,
  orgNames,
}: {
  transactions: Transaction[];
  payouts: Payout[];
  refunds: Refund[];
  events: WebhookEvent[];
  orgNames: Record<string, string>;
}) {
  const { message } = App.useApp();
  const [payouts, setPayouts] = useState(initialPayouts);
  const [q, setQ] = useState("");
  const [type, setType] = useState<string>();
  const [status, setStatus] = useState<string>();
  const org = (id: string) => orgNames[id] ?? id;

  const txData = useMemo(
    () =>
      transactions
        .filter(
          (t) =>
            (!type || t.type === type) &&
            (!status || t.status === status) &&
            (!q || `${t.reference} ${orgNames[t.organizationId] ?? ""}`.toLowerCase().includes(q.toLowerCase())),
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [transactions, orgNames, type, status, q],
  );

  const txColumns: TableColumnsType<Transaction> = [
    { title: "Reference", dataIndex: "reference", render: (v) => <span className="font-semibold">{v}</span> },
    { title: "Business", dataIndex: "organizationId", render: (v: string) => org(v) },
    { title: "Type", dataIndex: "type", render: (v: string) => titleCase(v) },
    { title: "Amount", dataIndex: "amount", align: "right", sorter: (a, b) => a.amount - b.amount, render: (v: number) => formatPrice(v, { cents: true }) },
    { title: "Platform fee", dataIndex: "fee", align: "right", render: (v: number) => formatPrice(v, { cents: true }) },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
    { title: "Date", dataIndex: "createdAt", sorter: (a, b) => a.createdAt.localeCompare(b.createdAt), render: (v: string) => formatDate(v) },
  ];

  const retry = (id: string) => {
    setPayouts((ps) => ps.map((p) => (p.id === id ? { ...p, status: "pending" } : p)));
    message.success("Payout retry queued");
  };

  return (
    <Tabs
      items={[
        {
          key: "tx",
          label: "Transactions",
          children: (
            <TableCard>
              <FilterBar>
                <SearchBox value={q} onChange={setQ} placeholder="Search reference or business" />
                <Select allowClear placeholder="Type" value={type} onChange={setType} className="w-40" options={statusOptions(["rental", "order", "service", "subscription", "refund", "payout"])} />
                <Select allowClear placeholder="Status" value={status} onChange={setStatus} className="w-40" options={statusOptions(["succeeded", "pending", "failed", "refunded"])} />
              </FilterBar>
              <Table rowKey="id" columns={txColumns} dataSource={txData} scroll={{ x: 860 }} pagination={{ pageSize: 8, hideOnSinglePage: true }} locale={emptyText("No transactions match these filters.")} />
            </TableCard>
          ),
        },
        {
          key: "payouts",
          label: "Payouts",
          children: (
            <TableCard>
              <Table
                rowKey="id"
                dataSource={payouts}
                scroll={{ x: 640 }}
                pagination={false}
                locale={emptyText("No payouts yet.")}
                columns={[
                  { title: "Business", dataIndex: "organizationId", render: (v: string) => org(v) },
                  { title: "Period", dataIndex: "period" },
                  { title: "Amount", dataIndex: "amount", align: "right", render: (v: number) => formatPrice(v, { cents: true }) },
                  { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
                  { title: "Arrival", dataIndex: "arrival", render: (v: string) => formatDate(v) },
                  { title: "", key: "a", width: 90, render: (_, p: Payout) => p.status === "failed" && <Button size="small" onClick={() => retry(p.id)}>Retry</Button> },
                ]}
              />
            </TableCard>
          ),
        },
        {
          key: "refunds",
          label: "Refunds",
          children: (
            <TableCard>
              <Table
                rowKey="id"
                dataSource={refunds}
                scroll={{ x: 640 }}
                pagination={false}
                locale={emptyText("No refunds issued.")}
                columns={[
                  { title: "Reference", dataIndex: "reference", render: (v) => <span className="font-semibold">{v}</span> },
                  { title: "Business", dataIndex: "organizationId", render: (v: string) => org(v) },
                  { title: "Amount", dataIndex: "amount", align: "right", render: (v: number) => formatPrice(v, { cents: true }) },
                  { title: "Reason", dataIndex: "reason" },
                  { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
                  { title: "Date", dataIndex: "createdAt", render: (v: string) => formatDate(v) },
                ]}
              />
            </TableCard>
          ),
        },
        {
          key: "webhooks",
          label: "Webhook events",
          children: (
            <div className="space-y-4">
              <Alert
                type="info"
                showIcon
                title="Idempotent webhook handling"
                description="Every Stripe event id is stored on first receipt. A repeated delivery of the same id is acknowledged with 200 and ignored, so retries never double-charge, double-refund or double-fulfil an order."
              />
              <TableCard>
                <Table
                  rowKey="deliveryId"
                  dataSource={events}
                  scroll={{ x: 820 }}
                  pagination={{ pageSize: 8, hideOnSinglePage: true }}
                  locale={emptyText("No webhook events received yet.")}
                  columns={[
                    { title: "Event id", dataIndex: "id", render: (v) => <code className="text-xs">{v}</code> },
                    { title: "Type", dataIndex: "type" },
                    { title: "Received", dataIndex: "receivedAt", render: (v: string) => formatDate(v, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) },
                    { title: "Result", dataIndex: "status", render: (v: WebhookEvent["status"]) => <StatusTag {...webhookTag[v]} /> },
                    { title: "Note", dataIndex: "note" },
                  ]}
                />
              </TableCard>
            </div>
          ),
        },
      ]}
    />
  );
}
