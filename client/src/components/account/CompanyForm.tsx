"use client";

import { useState } from "react";
import { Alert, App, Form, Input, Switch } from "antd";
import { Panel } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";

export interface CompanyValues {
  companyName: string;
  taxId: string;
  billingAddress: string;
  billingEmail: string;
  requirePO: boolean;
  poReference: string;
  invoiceToCompany: boolean;
}

export function CompanyForm({ initial }: { initial: CompanyValues }) {
  const { message } = App.useApp();
  const [form] = Form.useForm<CompanyValues>();
  const [saved, setSaved] = useState<CompanyValues>(initial);
  const requirePO = Form.useWatch("requirePO", form) ?? initial.requirePO;

  return (
    <Panel title="Company details" description="Used on invoices when you rent or buy for your business.">
      <Form
        form={form}
        layout="vertical"
        initialValues={initial}
        requiredMark="optional"
        className="max-w-2xl"
        onFinish={(v) => {
          setSaved(v);
          message.success("Company profile saved.");
        }}
      >
        <Form.Item name="companyName" label="Company name" rules={[{ required: true, message: "Enter the company name" }]}>
          <Input size="large" autoComplete="organization" />
        </Form.Item>
        <Form.Item name="taxId" label="Tax ID (EIN)" extra="Format: 12-3456789" rules={[{ required: true, message: "Enter the tax ID" }, { pattern: /^\d{2}-\d{7}$/, message: "Use the format 12-3456789" }]}>
          <Input size="large" />
        </Form.Item>
        <Form.Item name="billingAddress" label="Billing address" rules={[{ required: true, message: "Enter the billing address" }, { min: 10, message: "Enter the full address" }]}>
          <Input.TextArea rows={3} autoComplete="street-address" />
        </Form.Item>
        <Form.Item name="billingEmail" label="Billing email" rules={[{ required: true, message: "Enter a billing email" }, { type: "email", message: "Enter a valid email" }]}>
          <Input size="large" type="email" autoComplete="email" />
        </Form.Item>
        <Form.Item name="requirePO" label="Require a PO reference on invoices" valuePropName="checked">
          <Switch />
        </Form.Item>
        {requirePO && (
          <Form.Item name="poReference" label="Default PO reference" rules={[{ required: true, message: "Enter the PO reference" }]}>
            <Input size="large" />
          </Form.Item>
        )}
        <Form.Item name="invoiceToCompany" label="Send invoices to the company" valuePropName="checked">
          <Switch />
        </Form.Item>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="brass" size="lg">Save company profile</Button>
          <Button variant="ghost" size="lg" onClick={() => form.setFieldsValue(saved)}>Reset</Button>
        </div>
      </Form>
      <Alert className="mt-6 max-w-2xl" type="info" showIcon title="Phase 1 demo: details are kept in this session only." />
    </Panel>
  );
}
