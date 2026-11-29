"use client";


import { ClientModal } from "@/components/portal/ClientModal";
import { App, Button, Form, Input } from "antd";
import { Bike, Clock, MapPin, Phone, Users } from "lucide-react";
import { useState } from "react";

export interface BranchCard {
  id: string;
  name: string;
  address: string;
  phone: string;
  hours: string;
  manager: string;
  staffCount: number;
  fleetCount: number;
}

export function BranchesClient({ branches }: { branches: BranchCard[] }) {
  const { message } = App.useApp();
  const [data, setData] = useState(branches);
  const [editing, setEditing] = useState<BranchCard | null>(null);
  const [form] = Form.useForm<Pick<BranchCard, "name" | "address" | "phone" | "hours">>();

  return (
    <>
      {data.length === 0 && <p className="text-sm text-muted">No branches yet.</p>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.map((b) => (
          <article key={b.id} className="flex flex-col rounded-md border border-line bg-white p-5">
            <h2 className="text-[15px] font-bold">{b.name}</h2>
            <p className="mt-1 text-xs text-muted">Manager: {b.manager}</p>
            <ul className="mt-4 space-y-2 text-sm">
              <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brass-strong" aria-hidden="true" />{b.address}</li>
              <li className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-brass-strong" aria-hidden="true" />{b.phone}</li>
              <li className="flex gap-2"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-brass-strong" aria-hidden="true" />{b.hours}</li>
            </ul>
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
              <div className="flex items-center gap-2"><Users className="h-4 w-4 text-muted" aria-hidden="true" /><span className="tabular font-bold">{b.staffCount}</span> staff</div>
              <div className="flex items-center gap-2"><Bike className="h-4 w-4 text-muted" aria-hidden="true" /><span className="tabular font-bold">{b.fleetCount}</span> units</div>
            </div>
            <Button className="mt-4 self-start" onClick={() => { setEditing(b); form.setFieldsValue({ name: b.name, address: b.address, phone: b.phone, hours: b.hours }); }}>Edit branch</Button>
          </article>
        ))}
      </div>
      <ClientModal
        title={editing ? `Edit ${editing.name}` : "Edit branch"}
        open={!!editing}
        okText="Save"
        onCancel={() => setEditing(null)}
        destroyOnHidden
        forceRender
        onOk={async () => {
          const v = await form.validateFields();
          if (!editing) return;
          setData((d) => d.map((b) => (b.id === editing.id ? { ...b, ...v } : b)));
          message.success("Branch details updated.");
          setEditing(null);
        }}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="Branch name" rules={[{ required: true, message: "Enter a name" }]}><Input /></Form.Item>
          <Form.Item name="address" label="Address" rules={[{ required: true, message: "Enter an address" }]}><Input /></Form.Item>
          <Form.Item name="phone" label="Phone" rules={[{ required: true, message: "Enter a phone number" }, { pattern: /^[\d\s()+-]{7,}$/, message: "Enter a valid phone number" }]}><Input /></Form.Item>
          <Form.Item name="hours" label="Opening hours" rules={[{ required: true, message: "Enter opening hours" }]}><Input /></Form.Item>
        </Form>
      </ClientModal>
    </>
  );
}
