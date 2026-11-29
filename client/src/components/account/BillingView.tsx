"use client";

import { Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import { CreditCard } from "lucide-react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { formatDate, formatPrice } from "@/lib/utils";

export interface InvoiceRow {
  id: string;
  number: string;
  date: string;
  description: string;
  amount: number;
  status: string;
  billedToCompany: boolean;
}
export interface PaymentRow {
  id: string;
  date: string;
  purpose: string;
  amount: number;
  status: string;
}

export function BillingView({ invoices, payments }: { invoices: InvoiceRow[]; payments: PaymentRow[] }) {
  const invoiceCols: ColumnsType<InvoiceRow> = [
    { title: "Invoice", dataIndex: "number", render: (v: string) => <span className="font-semibold">{v}</span> },
    { title: "Date", dataIndex: "date", render: (v: string) => formatDate(v) },
    { title: "Description", dataIndex: "description" },
    { title: "Billed to", dataIndex: "billedToCompany", render: (v: boolean) => (v ? "Company" : "Personal") },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
    { title: "Amount", dataIndex: "amount", align: "right", render: (v: number) => formatPrice(v, { cents: true }) },
  ];
  const paymentCols: ColumnsType<PaymentRow> = [
    { title: "Date", dataIndex: "date", render: (v: string) => formatDate(v) },
    { title: "For", dataIndex: "purpose" },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v === "succeeded" ? "paid" : v} /> },
    { title: "Amount", dataIndex: "amount", align: "right", render: (v: number) => formatPrice(v, { cents: true }) },
  ];

  return (
    <div className="space-y-6">
      <Panel title="Payment methods" description="Saved cards are not available yet.">
        <p className="flex items-center gap-3 text-sm text-muted">
          <CreditCard className="h-5 w-5 text-brass-strong" aria-hidden="true" /> Cards are entered at payment time and are never stored by CycleHub.
        </p>
      </Panel>
      <Panel title="Invoices" bodyClassName="p-2 sm:p-4">
        <Table<InvoiceRow> rowKey="id" columns={invoiceCols} dataSource={invoices} pagination={{ pageSize: 8, hideOnSinglePage: true }} scroll={{ x: 720 }} locale={{ emptyText: "No invoices yet." }} />
      </Panel>
      <Panel title="Payments" bodyClassName="p-2 sm:p-4">
        <Table<PaymentRow> rowKey="id" columns={paymentCols} dataSource={payments} pagination={{ pageSize: 8, hideOnSinglePage: true }} scroll={{ x: 560 }} locale={{ emptyText: "No payments yet." }} />
      </Panel>
    </div>
  );
}
