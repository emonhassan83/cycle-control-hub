"use client";

import { App, Button, Form, Input, InputNumber, Radio, Result, Select, Upload } from "antd";
import { Upload as UploadIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { Option } from "./kit";

interface Values {
  source: "unit" | "model";
  unit?: string;
  model?: string;
  condition: string;
  price: number;
  msrp?: number;
  mileage: number;
  features?: string[];
}

export function ListingForm({ units, models }: { units: Option[]; models: Option[] }) {
  const { message } = App.useApp();
  const [form] = Form.useForm<Values>();
  const [done, setDone] = useState<"published" | "draft" | null>(null);
  const source = Form.useWatch("source", form);

  const submit = async (mode: "published" | "draft") => {
    try {
      if (mode === "published") await form.validateFields();
      else await form.validateFields(["price"]);
    } catch {
      return;
    }
    setDone(mode);
    message.success(mode === "published" ? "Listing published to the marketplace." : "Draft saved.");
  };

  if (done) {
    return (
      <Result
        status="success"
        title={done === "published" ? "Listing published" : "Draft saved"}
        subTitle={done === "published" ? "Your bike is now visible on the marketplace (mock in Phase 1)." : "Finish and publish it any time from Sales listings."}
        extra={[
          <Link key="l" href="/business/listings"><Button type="primary">Back to listings</Button></Link>,
          <Button key="n" onClick={() => { form.resetFields(); setDone(null); }}>Create another</Button>,
        ]}
      />
    );
  }

  return (
    <Form form={form} layout="vertical" initialValues={{ source: "unit", condition: "used", mileage: 0 }} requiredMark="optional">
      <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
        <Form.Item name="source" label="List from" className="sm:col-span-2">
          <Radio.Group options={[{ value: "unit", label: "A unit in my fleet" }, { value: "model", label: "A model (not in fleet)" }]} />
        </Form.Item>
        {source === "model" ? (
          <Form.Item name="model" label="Model" className="sm:col-span-2" rules={[{ required: true, message: "Select a model" }]}>
            <Select showSearch optionFilterProp="label" options={models} placeholder="Choose a model" />
          </Form.Item>
        ) : (
          <Form.Item name="unit" label="Unit" className="sm:col-span-2" rules={[{ required: true, message: "Select a unit" }]}>
            <Select showSearch optionFilterProp="label" options={units} placeholder="Choose a unit" />
          </Form.Item>
        )}
        <Form.Item name="condition" label="Condition" rules={[{ required: true }]}>
          <Select options={[{ value: "new", label: "New" }, { value: "used", label: "Used" }, { value: "certified", label: "Certified pre-owned" }]} />
        </Form.Item>
        <Form.Item name="mileage" label="Mileage" rules={[{ required: true, message: "Enter mileage" }]}>
          <InputNumber min={0} className="w-full" suffix="mi" />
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
        <Form.Item label="Photos" className="sm:col-span-2" extra="Up to 8 images. Files are not uploaded in Phase 1.">
          <Upload listType="picture" multiple maxCount={8} accept="image/*" beforeUpload={() => false}>
            <Button icon={<UploadIcon className="h-4 w-4" />}>Add photos</Button>
          </Upload>
        </Form.Item>
      </div>
      <div className="flex flex-wrap gap-3 border-t border-line pt-4">
        <Button type="primary" onClick={() => submit("published")}>Publish listing</Button>
        <Button onClick={() => submit("draft")}>Save draft</Button>
        <Link href="/business/listings"><Button type="text">Cancel</Button></Link>
      </div>
    </Form>
  );
}
