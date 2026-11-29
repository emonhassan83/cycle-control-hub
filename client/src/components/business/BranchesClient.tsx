"use client";

import { ClientModal } from "@/components/portal/ClientModal";
import { App, Button, Form, Input, InputNumber, Select } from "antd";
import { Bike, Clock, MapPin, Phone, Users } from "lucide-react";
import { useState } from "react";
import { createBranchAction, updateBranchAction } from "@/lib/actions/business";
import type { BranchView } from "@/lib/data/business";
import { useExec } from "./kit";

type FormValues = { name: string; city: string; state: string; address: string; phone?: string; hours?: string; minAge?: number; mileageLimitPerDay?: number; overagePerMile?: number; pickupTimes?: string[] };

export function BranchesClient({ branches }: { branches: BranchView[] }) {
  const { modal } = App.useApp();
  const { busy, exec } = useExec();
  const [editing, setEditing] = useState<BranchView | "new" | null>(null);
  const [form] = Form.useForm<FormValues>();

  const openEdit = (b: BranchView | "new") => {
    setEditing(b);
    form.resetFields();
    if (b !== "new") form.setFieldsValue({ name: b.name, city: b.city, state: b.state, address: b.address, phone: b.phone, hours: b.hours, minAge: b.minAge, mileageLimitPerDay: b.mileageLimitPerDay, overagePerMile: b.overagePerMile, pickupTimes: b.pickupTimes });
  };

  const submit = async () => {
    const v = await form.validateFields();
    const r = await exec(() => (editing === "new" ? createBranchAction(v) : updateBranchAction((editing as BranchView).id, v)), editing === "new" ? "Branch added." : "Branch updated.");
    if (r.ok) setEditing(null);
  };

  const toggleActive = (b: BranchView) =>
    modal.confirm({
      title: b.active ? `Deactivate ${b.name}?` : `Reactivate ${b.name}?`,
      content: b.active ? "The branch stops appearing to customers. Existing bookings are not cancelled." : "The branch becomes visible to customers again.",
      okText: b.active ? "Deactivate" : "Reactivate",
      okButtonProps: { danger: b.active },
      onOk: async () => {
        await exec(() => updateBranchAction(b.id, { ...b, active: !b.active }), b.active ? "Branch deactivated." : "Branch reactivated.");
      },
    });

  return (
    <>
      <div className="mb-4 flex justify-end"><Button type="primary" onClick={() => openEdit("new")}>Add branch</Button></div>
      {branches.length === 0 && <p className="text-sm text-muted">No branches yet.</p>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {branches.map((b) => (
          <article key={b.id} className="flex flex-col rounded-md border border-line bg-white p-5">
            <h2 className="text-[15px] font-bold">{b.name}{!b.active && <span className="ml-2 text-xs font-semibold text-muted">Inactive</span>}</h2>
            <p className="mt-1 text-xs text-muted">Min. rider age {b.minAge} · {b.mileageLimitPerDay} mi/day included</p>
            <ul className="mt-4 space-y-2 text-sm">
              <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brass-strong" aria-hidden="true" />{b.address}</li>
              <li className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-brass-strong" aria-hidden="true" />{b.phone || "No phone"}</li>
              <li className="flex gap-2"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-brass-strong" aria-hidden="true" />{b.hours || "Hours not set"}</li>
            </ul>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
              <div className="flex items-center gap-2"><Users className="h-4 w-4 text-muted" aria-hidden="true" /><span className="tabular font-bold">{b.staffCount}</span> staff</div>
              <div className="flex items-center gap-2"><Bike className="h-4 w-4 text-muted" aria-hidden="true" /><span className="tabular font-bold">{b.fleetCount}</span> units</div>
            </div>
            <div className="mt-4 flex gap-2">
              <Button onClick={() => openEdit(b)}>Edit branch</Button>
              <Button type="text" onClick={() => toggleActive(b)}>{b.active ? "Deactivate" : "Reactivate"}</Button>
            </div>
          </article>
        ))}
      </div>
      <ClientModal
        title={editing === "new" ? "Add branch" : editing ? `Edit ${editing.name}` : "Branch"}
        open={!!editing}
        okText={editing === "new" ? "Add branch" : "Save"}
        confirmLoading={busy}
        onCancel={() => setEditing(null)}
        onOk={submit}
        destroyOnHidden
        forceRender
      >
        <Form form={form} layout="vertical" initialValues={{ minAge: 21, mileageLimitPerDay: 250, overagePerMile: 0.35, pickupTimes: ["09:00", "12:00"] }}>
          <Form.Item name="name" label="Branch name" rules={[{ required: true, message: "Enter a name" }]}><Input /></Form.Item>
          <div className="grid grid-cols-2 gap-x-3">
            <Form.Item name="city" label="City" rules={[{ required: true, message: "Enter a city" }]}><Input /></Form.Item>
            <Form.Item name="state" label="State" rules={[{ required: true, message: "Enter a state" }]}><Input /></Form.Item>
          </div>
          <Form.Item name="address" label="Address" rules={[{ required: true, message: "Enter an address" }]}><Input /></Form.Item>
          <Form.Item name="phone" label="Phone" rules={[{ pattern: /^[\d\s()+-]{7,}$/, message: "Enter a valid phone number" }]}><Input /></Form.Item>
          <Form.Item name="hours" label="Opening hours"><Input placeholder="Mon-Sun · 8:00-18:00" /></Form.Item>
          <p className="eyebrow mb-2">Rental rules</p>
          <div className="grid grid-cols-3 gap-x-3">
            <Form.Item name="minAge" label="Min. age"><InputNumber min={18} max={30} className="w-full" /></Form.Item>
            <Form.Item name="mileageLimitPerDay" label="Miles / day"><InputNumber min={0} className="w-full" /></Form.Item>
            <Form.Item name="overagePerMile" label="Overage / mile"><InputNumber min={0} step={0.05} prefix="$" className="w-full" /></Form.Item>
          </div>
          <Form.Item name="pickupTimes" label="Pickup times" extra="Type a time (HH:MM) and press Enter."><Select mode="tags" open={false} tokenSeparators={[","]} /></Form.Item>
        </Form>
      </ClientModal>
    </>
  );
}
