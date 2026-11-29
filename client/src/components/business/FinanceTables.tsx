"use client";

import { Panel, StatusTag } from "@/components/portal/ui";
import { formatDate, formatPrice, titleCase } from "@/lib/utils";
import { DataTable } from "./kit";

export interface TxRow { id: string; type: string; reference: string; amount: number; fee: number; status: string; createdAt: string }
export interface PayoutRow { id: string; reference: string; amount: number; status: string; date: string }
export interface InvoiceRow { id: string; number: string; description: string; amount: number; issuedAt: string; status: string }
export interface FeeRow { type: string; gross: number; fee: number; net: number }

const money = (v: number) => <span className="tabular">{formatPrice(v, { cents: true })}</span>;

export function FinanceTables({ transactions, payouts, invoices, fees, refunds, commissionPct }: { transactions: TxRow[]; payouts: PayoutRow[]; invoices: InvoiceRow[]; fees: FeeRow[]; refunds: TxRow[]; commissionPct: number }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Payouts" description="Your net share of each paid sale, transferred via Stripe Connect." bodyClassName="p-0">
          <DataTable<PayoutRow>
            rowKey="id"
            dataSource={payouts}
            pagination={false}
            emptyText="No payouts yet."
            columns={[
              { title: "Payment", dataIndex: "reference" },
              { title: "Date", dataIndex: "date", render: (v: string) => formatDate(v) },
              { title: "Net", dataIndex: "amount", align: "right", render: money },
              { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v === "paid" ? "succeeded" : v} /> },
            ]}
          />
        </Panel>
        <Panel title="Fees & commission" description={`Platform commission at ${commissionPct}% on your plan.`} bodyClassName="p-0">
          <DataTable<FeeRow>
            rowKey="type"
            dataSource={fees}
            pagination={false}
            emptyText="No fee data."
            columns={[
              { title: "Stream", dataIndex: "type", render: (v: string) => titleCase(v) },
              { title: "Gross", dataIndex: "gross", align: "right", render: money },
              { title: "Fees", dataIndex: "fee", align: "right", render: money },
              { title: "Net", dataIndex: "net", align: "right", render: money },
            ]}
          />
        </Panel>
      </div>

      <Panel title="Transactions" bodyClassName="p-0">
        <DataTable<TxRow>
          rowKey="id"
          dataSource={transactions}
          emptyText="No transactions yet."
          columns={[
            { title: "Date", dataIndex: "createdAt", render: (v: string) => formatDate(v) },
            { title: "Type", dataIndex: "type", render: (v: string) => titleCase(v) },
            { title: "Reference", dataIndex: "reference" },
            { title: "Amount", dataIndex: "amount", align: "right", render: money },
            { title: "Fee", dataIndex: "fee", align: "right", render: money },
            { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
          ]}
        />
      </Panel>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Panel title="Invoices" bodyClassName="p-0">
          <DataTable<InvoiceRow>
            rowKey="id"
            dataSource={invoices}
            emptyText="No invoices."
            columns={[
              { title: "Invoice", dataIndex: "number", render: (v: string, r) => <div><b>{v}</b><div className="text-xs text-muted">{r.description}</div></div> },
              { title: "Issued", dataIndex: "issuedAt", render: (v: string) => formatDate(v) },
              { title: "Amount", dataIndex: "amount", align: "right", render: money },
              { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
            ]}
          />
        </Panel>
        <Panel title="Refunds" bodyClassName="p-0">
          <DataTable<TxRow>
            rowKey="id"
            dataSource={refunds}
            emptyText="No refunds issued in this period."
            columns={[
              { title: "Date", dataIndex: "createdAt", render: (v: string) => formatDate(v) },
              { title: "Reference", dataIndex: "reference" },
              { title: "Amount", dataIndex: "amount", align: "right", render: money },
            ]}
          />
        </Panel>
      </div>
    </div>
  );
}
