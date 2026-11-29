"use client";

import { App, Button, DatePicker, Descriptions, Drawer, Input, Select, Timeline } from "antd";
import { useMemo, useState } from "react";
import { StatusTag } from "@/components/portal/ui";
import { cancelBookingAction } from "@/lib/actions/business";
import type { BookingRow } from "@/lib/data/business";
import { formatDate, formatPrice, titleCase } from "@/lib/utils";
import { DataTable, useExec, type Option } from "./kit";

const STATUSES = ["pending_payment", "confirmed", "checked_out", "returned", "completed", "cancelled"];
const FLOW = ["pending_payment", "confirmed", "checked_out", "returned", "completed"];
const FLOW_LABEL: Record<string, string> = {
  pending_payment: "Booking created, awaiting payment",
  confirmed: "Booking confirmed",
  checked_out: "Bike handed over",
  returned: "Bike returned",
  completed: "Closed out, deposit settled",
};

export function BookingsClient({ rows, branches }: { rows: BookingRow[]; branches: Option[] }) {
  const { modal } = App.useApp();
  const { busy, exec } = useExec();
  const [branch, setBranch] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [range, setRange] = useState<[string, string] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [q, setQ] = useState("");

  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          (!branch || r.branchId === branch) &&
          (!status || r.status === status) &&
          (!range || (r.start <= range[1] && r.end >= range[0])) &&
          (!q || `${r.reference} ${r.customerName}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [rows, branch, status, range, q],
  );
  const open = rows.find((r) => r.id === openId) ?? null;

  const cancel = (r: BookingRow) => {
    let reason = "";
    modal.confirm({
      title: `Cancel ${r.reference}?`,
      content: (
        <div className="space-y-3">
          <p>The customer is refunded according to the cancellation policy and the {formatPrice(r.deposit)} deposit hold is released.</p>
          <Input.TextArea rows={2} maxLength={200} placeholder="Reason (optional)" onChange={(e) => (reason = e.target.value)} />
        </div>
      ),
      okText: "Cancel booking",
      okButtonProps: { danger: true },
      cancelText: "Keep booking",
      onOk: async () => {
        const res = await exec(() => cancelBookingAction(r.id, reason), `${r.reference} cancelled.`);
        if (!res.ok) throw new Error("cancel failed");
      },
    });
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-3">
        <Input.Search allowClear placeholder="Search reference or customer" className="w-full sm:w-64" onSearch={setQ} onChange={(e) => !e.target.value && setQ("")} />
        <Select allowClear placeholder="All branches" className="w-full sm:w-52" options={branches} value={branch} onChange={setBranch} />
        <Select allowClear placeholder="All statuses" className="w-full sm:w-48" value={status} onChange={setStatus} options={STATUSES.map((s) => ({ value: s, label: titleCase(s) }))} />
        <DatePicker.RangePicker className="w-full sm:w-auto" onChange={(_, s) => setRange(s[0] && s[1] ? [s[0], s[1]] : null)} />
      </div>
      <DataTable<BookingRow>
        rowKey="id"
        dataSource={filtered}
        emptyText={rows.length ? "No bookings match these filters." : "No bookings yet."}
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
              { key: "i", label: "Insurance", children: titleCase(open.insurance) },
              { key: "dp", label: "Deposit", children: <span>{formatPrice(open.deposit)} <StatusTag status={open.depositStatus} /></span> },
              { key: "l", label: "Licence", children: open.licenseVerified ? "Verified" : "Not yet verified" },
              { key: "t", label: "Total", children: formatPrice(open.total) },
              ...(open.notes ? [{ key: "n", label: "Notes", children: open.notes }] : []),
            ]} />
            <div>
              <h3 className="eyebrow mb-3">Timeline</h3>
              <Timeline
                items={[
                  ...FLOW.slice(0, FLOW.indexOf(open.status) + 1 || 1).map((s) => ({ content: FLOW_LABEL[s], color: "green" })),
                  ...(open.status === "cancelled" ? [{ content: "Booking cancelled", color: "red" }] : []),
                ]}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button danger disabled={busy || !["pending_payment", "confirmed"].includes(open.status)} onClick={() => cancel(open)}>Cancel / refund</Button>
              <p className="w-full text-xs text-muted">Bookings are confirmed by the customer&apos;s payment. Handover, return and licence checks are done by branch staff.</p>
            </div>
          </div>
        )}
      </Drawer>
    </>
  );
}
