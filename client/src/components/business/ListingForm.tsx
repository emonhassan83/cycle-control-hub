"use client";

import { Button, Form, Input, InputNumber, Result, Select } from "antd";
import Link from "next/link";
import { useState } from "react";
import { createListingAction } from "@/lib/actions/business";
import { useExec, type Option } from "./kit";

interface Values {
  unit: string;
  price: number;
  msrp?: number;
  features?: string[];
  notes?: string;
}

export function ListingForm({ units }: { units: Option[] }) {
  const { busy, exec } = useExec();
  const [form] = Form.useForm<Values>();
  const [done, setDone] = useState<"published" | "draft" | null>(null);

  const submit = async (publish: boolean) => {
    let v: Values;
    try {
      v = await form.validateFields();
    } catch {
      return;
    }
    const r = await exec(() => createListingAction({ unitId: v.unit, price: v.price, msrp: v.msrp, features: v.features, description: v.notes }, publish));
    if (r.ok) setDone(r.data.published ? "published" : "draft");
  };

  if (done) {
    return (
      <Result
        status="success"
        title={done === "published" ? "Listing published" : "Draft saved"}
        subTitle={done === "published" ? "Your bike is now visible on the marketplace." : "Finish and publish it any time from Sales listings."}
        extra={[
          <Link key="l" href="/business/listings"><Button type="primary">Back to listings</Button></Link>,
          <Button key="n" onClick={() => { form.resetFields(); setDone(null); }}>Create another</Button>,
        ]}
      />
    );
  }

  return (
    <Form form={form} layout="vertical" requiredMark="optional">
      <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
        <Form.Item
          name="unit"
          label="Unit"
          className="sm:col-span-2"
          rules={[{ required: true, message: "Select a unit" }]}
          extra={units.length === 0 ? "No eligible units. Add a unit with purpose Sale or Rental and sale in Fleet." : "Condition, mileage and colour are taken from the unit."}
        >
          <Select showSearch optionFilterProp="label" options={units} placeholder="Choose a unit" />
        </Form.Item>
        <Form.Item name="price" label="Asking price" rules={[{ required: true, message: "Enter a price" }, { type: "number", min: 500, message: "Minimum $500" }]}>
          <InputNumber min={0} className="w-full" prefix="$" />
        </Form.Item>
        <Form.Item
          name="msrp"
          label="MSRP"
          dependencies={["price"]}
          rules={[{ validator: (_, v) => (v && v < form.getFieldValue("price") * 0.5 ? Promise.reject(new Error("MSRP looks too low for this price")) : Promise.resolve()) }]}
        >
          <InputNumber min={0} className="w-full" prefix="$" />
        </Form.Item>
        <Form.Item name="features" label="Features" className="sm:col-span-2" extra="Type a feature and press Enter.">
          <Select mode="tags" tokenSeparators={[","]} placeholder="e.g. Heated grips, new tires" open={false} />
        </Form.Item>
        <Form.Item name="notes" label="Description" className="sm:col-span-2"><Input.TextArea rows={3} maxLength={600} showCount /></Form.Item>
        <p className="text-xs text-muted sm:col-span-2">Photo upload is not available yet; listings use the model artwork.</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-3 border-t border-line pt-4">
        <Button type="primary" loading={busy} onClick={() => submit(true)}>Publish listing</Button>
        <Button loading={busy} onClick={() => submit(false)}>Save draft</Button>
        <Link href="/business/listings"><Button type="text">Cancel</Button></Link>
      </div>
    </Form>
  );
}
