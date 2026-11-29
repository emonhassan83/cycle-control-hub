"use client";

import { App, Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import { CreditCard, Download } from "lucide-react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
import { formatDate, formatPrice } from "@/lib/utils";

export interface CardRow {
  id: string;
  brand: string;
  last4: string;
  exp: string;
  isDefault: boolean;
}

export interface InvoiceRow {
  id: string;
  number: string;
  date: string;
  description: string;
  amount: number;
  status: string;
  billedToCompany: boolean;
}

export function BillingView({ cards, invoices }: { cards: CardRow[]; invoices: InvoiceRow[] }) {
  const { message } = App.useApp();

  const columns: ColumnsType<InvoiceRow> = [
    { title: "Invoice", dataIndex: "number", render: (v: string) => <span className="font-semibold">{v}</span> },
    { title: "Date", dataIndex: "date", render: (v: string) => formatDate(v) },
    { title: "Description", dataIndex: "description" },
    { title: "Billed to", dataIndex: "billedToCompany", render: (v: boolean) => (v ? "Company" : "Personal") },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
    { title: "Amount", dataIndex: "amount", align: "right", render: (v: number) => formatPrice(v, { cents: true }) },
    {
      title: "",
      align: "right",
      render: (_, r) => (
        <Button variant="ghost" size="sm" aria-label={`Download ${r.number}`} onClick={() => message.info(`${r.number} PDF download is a Phase 1 stub.`)}>
          <Download className="h-4 w-4" aria-hidden="true" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Panel
        title="Payment methods"
        description="Card payments are processed by Stripe. Phase 1 shows sample data only."
        action={<Button variant="outline" size="sm" onClick={() => message.info("Payment method management opens Stripe's secure portal in Phase 3.")}>Manage payment methods</Button>}
      >
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {cards.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-md border border-line p-4">
              <CreditCard className="h-6 w-6 text-brass-strong" aria-hidden="true" />
              <span className="flex-1 text-sm">
                <span className="font-semibold">{c.brand}</span> ending {c.last4}
                <span className="block text-xs text-muted">Expires {c.exp}</span>
              </span>
              {c.isDefault && <StatusTag status="active" label="Default" />}
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Invoices" bodyClassName="p-2 sm:p-4">
        <Table<InvoiceRow> rowKey="id" columns={columns} dataSource={invoices} pagination={{ pageSize: 8, hideOnSinglePage: true }} scroll={{ x: 720 }} />
      </Panel>
    </div>
  );
}
