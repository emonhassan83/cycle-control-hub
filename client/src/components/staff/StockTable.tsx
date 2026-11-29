"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { App, Form, Input, InputNumber, Modal, Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import { StatusTag } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
import { adjustStock } from "@/lib/actions/staff";
import { cn } from "@/lib/utils";

export interface StockRow {
  id: string;
  branchId: string;
  branchName?: string;
  productId: string;
  name: string;
  sku: string;
  onHand: number;
  reserved: number;
  reorderPoint: number;
}

export function StockTable({ rows }: { rows: StockRow[] }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<StockRow | null>(null);
  const [form] = Form.useForm<{ count: number; note?: string }>();

  const low = (r: StockRow) => r.onHand - r.reserved <= r.reorderPoint;

  const columns: ColumnsType<StockRow> = [
    { title: "Part", dataIndex: "name", render: (v: string, r) => <span className={cn(low(r) && "font-semibold")}>{v}<span className="block text-xs font-normal text-muted">{r.sku}{r.branchName ? ` · ${r.branchName}` : ""}</span></span> },
    { title: "On hand", dataIndex: "onHand", align: "right" },
    { title: "Reserved", dataIndex: "reserved", align: "right" },
    { title: "Reorder at", dataIndex: "reorderPoint", align: "right" },
    { title: "Status", render: (_, r) => (low(r) ? <StatusTag status="low_stock" label={r.onHand === 0 ? "Out of stock" : "Low stock"} /> : <StatusTag status="active" label="OK" />) },
    {
      title: "",
      align: "right",
      render: (_, r) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setEditing(r);
            form.setFieldsValue({ count: r.onHand, note: "" });
          }}
        >
          Report count
        </Button>
      ),
    },
  ];

  return (
    <>
      <Table<StockRow>
        rowKey="id"
        columns={columns}
        dataSource={rows}
        size="middle"
        pagination={{ pageSize: 8, hideOnSinglePage: true }}
        scroll={{ x: 640 }}
        rowClassName={(r) => (low(r) ? "bg-caution-soft/40" : "")}
      />
      <Modal
        title={editing ? `Report count: ${editing.name}` : ""}
        open={!!editing}
        onCancel={() => setEditing(null)}
        okText="Save count"
        confirmLoading={saving}
        onOk={async () => {
          const v = await form.validateFields();
          if (!editing) return;
          const delta = v.count - editing.onHand;
          if (delta === 0) return setEditing(null);
          setSaving(true);
          const res = await adjustStock({ productId: editing.productId, branchId: editing.branchId, delta, reason: v.note?.trim() || "Stock count" });
          setSaving(false);
          if (!res.ok) return message.error(res.error);
          message.success(`Count saved: ${v.count} on hand`);
          setEditing(null);
          router.refresh();
        }}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" className="pt-2">
          <Form.Item name="count" label="Counted on shelf" rules={[{ required: true, message: "Enter the counted quantity" }, { type: "number", min: 0, message: "Cannot be negative" }]}>
            <InputNumber className="!w-full" size="large" min={0} precision={0} />
          </Form.Item>
          <Form.Item name="note" label="Note (optional)">
            <Input.TextArea rows={2} placeholder="e.g. damaged unit removed" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
