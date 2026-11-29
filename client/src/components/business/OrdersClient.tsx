"use client";


import { ClientModal } from "@/components/portal/ClientModal";
import { App, Button, Descriptions, Drawer, Form, InputNumber, Radio, Select, Timeline } from "antd";
import { useState } from "react";
import { StatusTag } from "@/components/portal/ui";
import { formatDate, formatPrice } from "@/lib/utils";
import { DataTable, type Option } from "./kit";

export interface OrderRow {
  id: string;
  number: string;
  customerName: string;
  branchId: string;
  branchName: string;
  createdAt: string;
  fulfilment: "ship" | "pickup";
  status: string;
  items: { name: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  tax: number;
  shipping: number;
  total: number;
  refunded: number;
}

const FLOW = ["paid", "processing", "shipped", "delivered"];
const PICKUP_FLOW = ["paid", "processing", "ready_for_pickup", "delivered"];
const LABEL: Record<string, string> = {
  paid: "Payment received",
  processing: "Being prepared",
  shipped: "Shipped to customer",
  ready_for_pickup: "Ready for pickup",
  delivered: "Delivered / collected",
};

export function OrdersClient({ rows, branches }: { rows: OrderRow[]; branches: Option[] }) {
  const { message } = App.useApp();
  const [data, setData] = useState(rows);
  const [branch, setBranch] = useState<string>();
  const [openId, setOpenId] = useState<string | null>(null);
  const [refundFor, setRefundFor] = useState<OrderRow | null>(null);
  const [form] = Form.useForm<{ type: "full" | "partial"; amount?: number }>();
  const type = Form.useWatch("type", form);

  const open = data.find((o) => o.id === openId) ?? null;
  const visible = data.filter((o) => !branch || o.branchId === branch);
  const patch = (id: string, p: Partial<OrderRow>) => setData((d) => d.map((o) => (o.id === id ? { ...o, ...p } : o)));
  const refundable = (o: OrderRow) => Math.round((o.total - o.refunded) * 100) / 100;
  const canRefund = (o: OrderRow) => !["cancelled", "refunded", "pending_payment"].includes(o.status) && refundable(o) > 0;

  return (
    <>
      <div className="mb-4">
        <Select allowClear placeholder="All branches" className="w-full sm:w-56" options={branches} value={branch} onChange={setBranch} />
      </div>
      <DataTable<OrderRow>
        rowKey="id"
        dataSource={visible}
        emptyText="No orders for this branch."
        onRow={(r) => ({ onClick: () => setOpenId(r.id), className: "cursor-pointer" })}
        columns={[
          { title: "Order", dataIndex: "number", render: (v: string) => <b>{v}</b> },
          { title: "Customer", dataIndex: "customerName" },
          { title: "Branch", dataIndex: "branchName" },
          { title: "Fulfilment", dataIndex: "fulfilment", render: (v: string) => (v === "ship" ? "Ship" : "Pickup") },
          { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
          { title: "Total", dataIndex: "total", align: "right", render: (v: number) => <span className="tabular">{formatPrice(v, { cents: true })}</span> },
        ]}
      />

      <Drawer open={!!open} onClose={() => setOpenId(null)} size={480} title={open ? `Order ${open.number}` : ""} destroyOnHidden>
        {open && (
          <div className="space-y-6">
            <Descriptions column={1} size="small" bordered items={[
              { key: "c", label: "Customer", children: open.customerName },
              { key: "b", label: "Branch", children: open.branchName },
              { key: "d", label: "Placed", children: formatDate(open.createdAt) },
              { key: "f", label: "Fulfilment", children: open.fulfilment === "ship" ? "Ship to customer" : "Pickup at branch" },
              { key: "s", label: "Status", children: <StatusTag status={open.status} /> },
            ]} />
            <div>
              <h3 className="eyebrow mb-2">Items</h3>
              <ul className="divide-y divide-line text-sm">
                {open.items.map((i) => (
                  <li key={i.name} className="flex justify-between gap-3 py-2"><span>{i.quantity} x {i.name}</span><span className="tabular">{formatPrice(i.quantity * i.unitPrice, { cents: true })}</span></li>
                ))}
              </ul>
              <dl className="mt-3 space-y-1 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="tabular">{formatPrice(open.subtotal, { cents: true })}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Tax</dt><dd className="tabular">{formatPrice(open.tax, { cents: true })}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Shipping</dt><dd className="tabular">{formatPrice(open.shipping, { cents: true })}</dd></div>
                {open.refunded > 0 && <div className="flex justify-between text-signal"><dt>Refunded</dt><dd className="tabular">-{formatPrice(open.refunded, { cents: true })}</dd></div>}
                <div className="flex justify-between border-t border-line pt-2 font-bold"><dt>Total</dt><dd className="tabular">{formatPrice(open.total, { cents: true })}</dd></div>
              </dl>
            </div>
            <div>
              <h3 className="eyebrow mb-3">Timeline</h3>
              <Timeline
                items={[
                  { children: `Order placed ${formatDate(open.createdAt)}`, color: "green" },
                  ...(open.status === "cancelled"
                    ? [{ children: "Order cancelled", color: "red" }]
                    : (open.fulfilment === "ship" ? FLOW : PICKUP_FLOW)
                        .slice(0, Math.max((open.fulfilment === "ship" ? FLOW : PICKUP_FLOW).indexOf(open.status), 0) + 1)
                        .map((s) => ({ children: LABEL[s], color: "green" }))),
                  ...(open.refunded > 0 ? [{ children: `Refunded ${formatPrice(open.refunded, { cents: true })}`, color: "red" }] : []),
                ]}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="primary"
                disabled={open.fulfilment !== "ship" || !["paid", "processing"].includes(open.status)}
                onClick={() => { patch(open.id, { status: "shipped" }); message.success(`${open.number} marked as shipped.`); }}
              >
                Mark shipped
              </Button>
              <Button disabled={open.fulfilment !== "pickup" || !["paid", "processing"].includes(open.status)} onClick={() => { patch(open.id, { status: "ready_for_pickup" }); message.success(`${open.number} is ready for pickup.`); }}>
                Mark ready for pickup
              </Button>
              <Button danger disabled={!canRefund(open)} onClick={() => { form.setFieldsValue({ type: "full", amount: undefined }); setRefundFor(open); }}>Refund</Button>
            </div>
          </div>
        )}
      </Drawer>

      <ClientModal
        title={refundFor ? `Refund ${refundFor.number}` : "Refund"}
        open={!!refundFor}
        okText="Issue refund"
        okButtonProps={{ danger: true }}
        onCancel={() => setRefundFor(null)}
        destroyOnHidden
        forceRender
        onOk={async () => {
          const v = await form.validateFields();
          if (!refundFor) return;
          const amount = v.type === "full" ? refundable(refundFor) : (v.amount ?? 0);
          const total = Math.round((refundFor.refunded + amount) * 100) / 100;
          patch(refundFor.id, { refunded: total, status: total >= refundFor.total ? "refunded" : "partially_refunded" });
          message.success(`Refunded ${formatPrice(amount, { cents: true })} on ${refundFor.number}.`);
          setRefundFor(null);
        }}
      >
        {refundFor && (
          <Form form={form} layout="vertical">
            <p className="mb-3 text-sm text-muted">Refundable balance: {formatPrice(refundable(refundFor), { cents: true })}. The customer is refunded to the original payment method.</p>
            <Form.Item name="type" label="Refund type"><Radio.Group options={[{ value: "full", label: "Full" }, { value: "partial", label: "Partial" }]} /></Form.Item>
            {type === "partial" && (
              <Form.Item
                name="amount"
                label="Amount"
                rules={[
                  { required: true, message: "Enter an amount" },
                  { type: "number", min: 0.01, message: "Must be greater than zero" },
                  { type: "number", max: refundable(refundFor), message: `Cannot exceed ${formatPrice(refundable(refundFor), { cents: true })}` },
                ]}
              >
                <InputNumber className="w-full" prefix="$" step={1} precision={2} />
              </Form.Item>
            )}
          </Form>
        )}
      </ClientModal>
    </>
  );
}
