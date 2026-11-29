"use client";

import { useMemo, useState } from "react";
import { Alert, Select, Table, Tabs, type TableColumnsType } from "antd";
import { StatusTag } from "@/components/portal/ui";
import type { AdminPayment, AdminRefund, AdminWebhookEvent } from "@/lib/data/admin-types";
import { formatDate, formatPrice, titleCase } from "@/lib/utils";
import { emptyText, FilterBar, SearchBox, statusOptions, TableCard } from "./shared";

const webhookTag: Record<string, { status: string; label: string }> = {
  processed: { status: "succeeded", label: "Processed" },
  processing: { status: "processing", label: "Processing" },
  ignored: { status: "neutral", label: "Ignored (duplicate)" },
  failed: { status: "failed", label: "Failed" },
};

const when = { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" } as const;

export function PaymentsView({ payments, refunds, events }: { payments: AdminPayment[]; refunds: AdminRefund[]; events: AdminWebhookEvent[] }) {
  const [q, setQ] = useState("");
  const [purpose, setPurpose] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [evStatus, setEvStatus] = useState<string>();

  const txData = useMemo(
    () =>
      payments.filter(
        (t) =>
          (!purpose || t.purpose === purpose) &&
          (!status || t.status === status) &&
          (!q || `${t.id} ${t.customer} ${t.businesses}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [payments, purpose, status, q],
  );
  const evData = useMemo(() => events.filter((e) => !evStatus || e.status === evStatus), [events, evStatus]);

  const txColumns: TableColumnsType<AdminPayment> = [
    { title: "Payment", dataIndex: "id", render: (v: string) => <code className="text-xs font-semibold">{v.slice(-8)}</code> },
    { title: "Customer", dataIndex: "customer", render: (v: string) => v || "-" },
    { title: "Business", dataIndex: "businesses", render: (v: string) => v || "-" },
    { title: "Type", dataIndex: "purpose", render: (v: string) => titleCase(v) },
    { title: "Amount", dataIndex: "amount", align: "right", sorter: (a, b) => a.amount - b.amount, render: (v: number) => formatPrice(v, { cents: true }) },
    { title: "Refunded", dataIndex: "refunded", align: "right", render: (v: number) => (v ? formatPrice(v, { cents: true }) : "-") },
    { title: "Platform fee", dataIndex: "fee", align: "right", render: (v: number) => formatPrice(v, { cents: true }) },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
    { title: "Date", dataIndex: "createdAt", sorter: (a, b) => a.createdAt.localeCompare(b.createdAt), render: (v: string) => formatDate(v, when) },
  ];

  return (
    <Tabs
      items={[
        {
          key: "tx",
          label: "Payments",
          children: (
            <TableCard>
              <FilterBar>
                <SearchBox value={q} onChange={setQ} placeholder="Search customer or business" />
                <Select allowClear placeholder="Type" value={purpose} onChange={setPurpose} className="w-40" options={statusOptions(["order", "booking", "work_order", "subscription"])} />
                <Select allowClear placeholder="Status" value={status} onChange={setStatus} className="w-44" options={statusOptions(["pending", "succeeded", "failed", "expired", "refunded", "partially_refunded"])} />
              </FilterBar>
              <Table rowKey="id" columns={txColumns} dataSource={txData} scroll={{ x: 1000 }} pagination={{ pageSize: 10, hideOnSinglePage: true }} locale={emptyText("No payments match these filters.")} />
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
                scroll={{ x: 740 }}
                pagination={{ pageSize: 10, hideOnSinglePage: true }}
                locale={emptyText("No refunds issued.")}
                columns={[
                  { title: "Payment", dataIndex: "paymentId", render: (v: string) => <code className="text-xs font-semibold">{v.slice(-8)}</code> },
                  { title: "Business", dataIndex: "business", render: (v: string) => v || "-" },
                  { title: "Amount", dataIndex: "amount", align: "right", render: (v: number) => formatPrice(v, { cents: true }) },
                  { title: "Reason", dataIndex: "reason", render: (v: string) => v || "-" },
                  { title: "Requested by", dataIndex: "requestedBy", render: (v: string) => v || "-" },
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
                description="Every Stripe event id is stored on first receipt. A repeated delivery of the same id is acknowledged and ignored, so retries never double-charge, double-refund or double-fulfil an order."
              />
              <TableCard>
                <FilterBar>
                  <Select allowClear placeholder="Result" value={evStatus} onChange={setEvStatus} className="w-44" options={Object.entries(webhookTag).map(([value, t]) => ({ value, label: t.label }))} />
                </FilterBar>
                <Table
                  rowKey="id"
                  dataSource={evData}
                  scroll={{ x: 820 }}
                  pagination={{ pageSize: 10, hideOnSinglePage: true }}
                  locale={emptyText("No webhook events received yet. Stripe is not connected in simulation mode.")}
                  columns={[
                    { title: "Event id", dataIndex: "eventId", render: (v: string) => <code className="text-xs">{v}</code> },
                    { title: "Type", dataIndex: "type" },
                    { title: "Received", dataIndex: "createdAt", render: (v: string) => formatDate(v, when) },
                    { title: "Result", dataIndex: "status", render: (v: string) => <StatusTag {...(webhookTag[v] ?? { status: v })} /> },
                    { title: "Attempts", dataIndex: "attempts", align: "right" },
                    { title: "Error", dataIndex: "error", render: (v: string) => v || "-" },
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
