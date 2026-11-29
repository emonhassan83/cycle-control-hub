"use client";

import { App, Button, Form, Input, InputNumber, Switch } from "antd";
import { Lock } from "lucide-react";
import { Panel, StatusTag } from "@/components/portal/ui";

const flags = [
  { name: "rentals", label: "Rentals", hint: "Allow businesses to list rental fleets." },
  { name: "marketplace", label: "Motorcycle marketplace", hint: "Sales listings for new and used bikes." },
  { name: "partsStore", label: "Parts & gear store", hint: "Fitment-matched parts storefront." },
  { name: "maintenance", label: "Maintenance booking", hint: "Customer service requests and work orders." },
  { name: "reviews", label: "Customer reviews", hint: "Show reviews after moderation." },
  { name: "memberships", label: "Customer memberships", hint: "Rider+ and Road Club plans." },
];

export function SettingsForm() {
  const { message } = App.useApp();
  const [form] = Form.useForm();

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{
        platformName: "CycleHub",
        supportEmail: "support@cyclehub.example",
        defaultCommission: 10,
        taxRate: 7.5,
        minAge: 21,
        mileagePerDay: 250,
        overagePerMile: 0.35,
        rentals: true,
        marketplace: true,
        partsStore: true,
        maintenance: true,
        reviews: true,
        memberships: false,
      }}
      onFinish={() => message.success("Settings saved")}
      className="grid grid-cols-1 gap-6 lg:grid-cols-2"
    >
      <Panel title="General">
        <Form.Item name="platformName" label="Platform name" rules={[{ required: true }]}>
          <Input />
        </Form.Item>
        <Form.Item name="supportEmail" label="Support email" rules={[{ required: true, type: "email", message: "Enter a valid email" }]}>
          <Input />
        </Form.Item>
        <div className="grid grid-cols-2 gap-3">
          <Form.Item name="defaultCommission" label="Default commission (%)" rules={[{ required: true }]}>
            <InputNumber min={0} max={30} step={0.5} className="w-full" />
          </Form.Item>
          <Form.Item name="taxRate" label="Sales tax rate (%)" rules={[{ required: true }]}>
            <InputNumber min={0} max={25} step={0.1} className="w-full" />
          </Form.Item>
        </div>
      </Panel>

      <Panel title="Rental policy defaults" description="Businesses can tighten these but not loosen them.">
        <div className="grid grid-cols-1 gap-x-3 sm:grid-cols-3">
          <Form.Item name="minAge" label="Minimum age" rules={[{ required: true }]}>
            <InputNumber min={16} max={30} className="w-full" />
          </Form.Item>
          <Form.Item name="mileagePerDay" label="Miles per day" rules={[{ required: true }]}>
            <InputNumber min={0} step={10} className="w-full" />
          </Form.Item>
          <Form.Item name="overagePerMile" label="Overage ($/mi)" rules={[{ required: true }]}>
            <InputNumber min={0} step={0.05} prefix="$" className="w-full" />
          </Form.Item>
        </div>
        <div className="mt-2 rounded-md border border-line bg-bone p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-semibold"><Lock className="h-4 w-4" aria-hidden="true" /> Stripe mode</p>
            <StatusTag status="held" label="Test mode" />
          </div>
          <p className="mt-2 text-xs text-muted">Read-only. API keys and webhook secrets live in server environment variables and are never shown here.</p>
        </div>
      </Panel>

      <Panel title="Feature flags" className="lg:col-span-2">
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {flags.map((f) => (
            <li key={f.name} className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold">{f.label}</p>
                <p className="text-xs text-muted">{f.hint}</p>
              </div>
              <Form.Item name={f.name} valuePropName="checked" className="!mb-0">
                <Switch aria-label={f.label} />
              </Form.Item>
            </li>
          ))}
        </ul>
      </Panel>

      <div className="flex gap-2 lg:col-span-2">
        <Button type="primary" htmlType="submit">Save settings</Button>
        <Button onClick={() => form.resetFields()}>Reset</Button>
      </div>
    </Form>
  );
}
