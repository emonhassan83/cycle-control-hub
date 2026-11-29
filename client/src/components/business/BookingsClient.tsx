"use client";

import { App, Button, DatePicker, Descriptions, Drawer, Select, Timeline } from "antd";
import { useMemo, useState } from "react";
import { StatusTag } from "@/components/portal/ui";
import { formatDate, formatPrice } from "@/lib/utils";
import type { BookingStatus } from "@/types";
import { DataTable, type Option } from "./kit";

export interface BookingRow {
  id: string;
  reference: string;
  customerName: string;
  bike: string;
  branchId: string;
  branchName: string;
  start: string;
  end: string;
  status: BookingStatus;
  depositStatus: string;
  deposit: number;
  licenseVerified: boolean;
  total: number;
  insurance: string;
}

const STATUSES: BookingStatus[] = ["pending_payment", "confirmed", "checked_out", "returned", "completed", "cancelled"];
const FLOW: BookingStatus[] = ["pending_payment", "confirmed", "checked_out", "returned", "completed"];
const FLOW_LABEL: Record<string, string> = {
  pending_payment: "Booking created, awaiting payment",
  confirmed: "Booking confirmed",
  checked_out: "Bike handed over",
  returned: "Bike returned",
  completed: "Closed out, deposit settled",
};

export function BookingsClient({ rows, branches }: { rows: BookingRow[]; branches: Option[] }) {
  const { message, modal } = App.useApp();
  const [overrides, setOverrides] = useState<Record<string, Partial<BookingRow>>>({});
  const [branch, setBranch] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [range, setRange] = useState<[string, string] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const data = useMemo(() => rows.map((r) => ({ ...r, ...overrides[r.id] })), [rows, overrides]);
  const filtered = data.filter(
    (r) =>
      (!branch || r.branchId === branch) &&
      (!status || r.status === status) &&
      (!range || (r.start <= range[1] && r.end >= range[0])),
  );
  const open = data.find((r) => r.id === openId) ?? null;
  const patch = (id: string, p: Partial<BookingRow>) => setOverrides((o) => ({ ...o, [id]: { ...o[id], ...p } }));

  const confirm = (r: BookingRow) => {
    patch(r.id, { status: "confirmed", depositStatus: r.depositStatus === "none" ? "held" : r.depositStatus });
    message.success(`${r.reference} confirmed. The customer has been notified.`);
  };
  const cancel = (r: BookingRow) =>
    modal.confirm({
      title: `Cancel ${r.reference}?`,
      content: `The ${formatPrice(r.deposit)} deposit hold will be released and the booking total of ${formatPrice(r.total)} refunded to the customer.`,
      okText: "Cancel and refund",
      okButtonProps: { danger: true },
      cancelText: "Keep booking",
      onOk: () => {
        patch(r.id, { status: "cancelled", depositStatus: "released" });
        message.success(`${r.reference} cancelled and refund queued.`);
      },
    });
  const verify = (r: BookingRow) => {
    patch(r.id, { licenseVerified: true });
    message.success(`Licence verified for ${r.customerName}.`);
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-3">
        <Select allowClear placeholder="All branches" className="w-full sm:w-52" options={branches} value={branch} onChange={setBranch} />
        <Select
          allowClear
          placeholder="All statuses"
          className="w-full sm:w-48"
          value={status}
          onChange={setStatus}
          options={STATUSES.map((s) => ({ value: s, label: s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) }))}
        />
        <DatePicker.RangePicker
          className="w-full sm:w-auto"
          onChange={(_, s) => setRange(s[0] && s[1] ? [s[0], s[1]] : null)}
        />
      </div>
      <DataTable<BookingRow>
        rowKey="id"
        dataSource={filtered}
        emptyText="No bookings match these filters."
        onRow={(r) => ({ onClick: () => setOpenId(r.id), className: "cursor-pointer" })}
        columns={[
          { title: "Ref", dataIndex: "reference", render: (v: string) => <b>{v}</b> },
          { title: "Customer", dataIndex: "customerName" },
          { title: "Bike", dataIndex: "bike" },
          { title: "Branch", dataIndex: "branchName" },
          { title: "Dates", render: (_, r) => `${formatDate(r.start, { month: "short", day: "numeric" })} to ${formatDate(r.end, { month: "short", day: "numeric" })}` },
          { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
          { title: "Deposit", dataIndex: "depositStatus", render: (v: string) => <StatusTag status={v} /> },
          { title: "Licence", dataIndex: "licenseVerified", render: (v: boolean) => (v ? <StatusTag status="approved" label="Verified" /> : <StatusTag status="attention" label="Unverified" />) },
          { title: "Total", dataIndex: "total", align: "right", render: (v: number) => <span className="tabular">{formatPrice(v)}</span> },
        ]}
      />
      <Drawer open={!!open} onClose={() => setOpenId(null)} size={480} title={open ? `Booking ${open.reference}` : ""} destroyOnHidden>
        {open && (
          <div className="space-y-6">
            <Descriptions column={1} size="small" bordered items={[
              { key: "c", label: "Customer", children: open.customerName },
              { key: "b", label: "Bike", children: open.bike },
              { key: "br", label: "Branch", children: open.branchName },
              { key: "d", label: "Dates", children: `${formatDate(open.start)} to ${formatDate(open.end)}` },
              { key: "i", label: "Insurance", children: open.insurance },
              { key: "dp", label: "Deposit", children: <span>{formatPrice(open.deposit)} <StatusTag status={open.depositStatus} /></span> },
              { key: "l", label: "Licence", children: open.licenseVerified ? "Verified" : "Not yet verified" },
              { key: "t", label: "Total", children: formatPrice(open.total) },
            ]} />
            <div>
              <h3 className="eyebrow mb-3">Timeline</h3>
              <Timeline
                items={[
                  ...FLOW.slice(0, FLOW.indexOf(open.status) + 1 || 1).map((s) => ({ children: FLOW_LABEL[s], color: "green" })),
                  ...(open.status === "cancelled" ? [{ children: "Booking cancelled", color: "red" }] : []),
                ]}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="primary" disabled={open.status !== "pending_payment"} onClick={() => confirm(open)}>Confirm</Button>
              <Button disabled={open.licenseVerified} onClick={() => verify(open)}>Mark licence verified</Button>
              <Button danger disabled={!["pending_payment", "confirmed"].includes(open.status)} onClick={() => cancel(open)}>Cancel / refund</Button>
            </div>
          </div>
        )}
      </Drawer>
    </>
  );
}
