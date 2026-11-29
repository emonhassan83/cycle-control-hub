"use client";

import { App, Form, Input, Popconfirm, Select, Switch, Upload } from "antd";
import { Upload as UploadIcon } from "lucide-react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";

export interface ProfileValues {
  name: string;
  email: string;
  phone: string;
  licenceNumber: string;
  licenceState: string;
  licenceExpiry: string;
}

const states = ["CA", "CO", "NV", "NC", "TX", "UT", "WA", "AZ", "NM"];

const prefs = [
  { key: "booking", label: "Booking confirmations and pickup reminders", on: true },
  { key: "orders", label: "Order and shipping updates", on: true },
  { key: "service", label: "Service reminders for my garage", on: true },
  { key: "deals", label: "Deals and price-drop alerts", on: false },
  { key: "news", label: "Newsletter", on: false },
];

export function ProfileForms({ initial, licenceVerified }: { initial: ProfileValues; licenceVerified: boolean }) {
  const { message } = App.useApp();
  const [details] = Form.useForm();
  const [licence] = Form.useForm();
  const [password] = Form.useForm();

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Panel title="Personal details">
        <Form form={details} layout="vertical" initialValues={initial} onFinish={() => message.success("Details saved.")}>
          <Form.Item name="name" label="Full name" rules={[{ required: true, message: "Enter your name" }]}><Input size="large" autoComplete="name" /></Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, message: "Enter your email" }, { type: "email", message: "Enter a valid email" }]}><Input size="large" autoComplete="email" /></Form.Item>
          <Form.Item name="phone" label="Phone" rules={[{ required: true, message: "Enter a phone number" }, { pattern: /^[+\d][\d\s()-]{6,}$/, message: "Enter a valid phone number" }]}><Input size="large" autoComplete="tel" /></Form.Item>
          <Button type="submit" variant="brass">Save details</Button>
        </Form>
      </Panel>

      <Panel title="Licence details" action={<StatusTag status={licenceVerified ? "approved" : "pending"} label={licenceVerified ? "Verified" : "Not verified"} />}>
        <Form form={licence} layout="vertical" initialValues={initial} onFinish={() => message.success("Licence details saved. Verification re-runs at pickup.")}>
          <Form.Item name="licenceNumber" label="Licence number" rules={[{ required: true, message: "Enter your licence number" }]}><Input size="large" /></Form.Item>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Form.Item name="licenceState" label="State" rules={[{ required: true, message: "Choose a state" }]}>
              <Select size="large" options={states.map((s) => ({ value: s, label: s }))} />
            </Form.Item>
            <Form.Item
              name="licenceExpiry"
              label="Expiry date"
              rules={[
                { required: true, message: "Enter the expiry date" },
                { validator: (_, v: string) => (!v || v >= "2026-11-28" ? Promise.resolve() : Promise.reject(new Error("Licence has expired"))) },
              ]}
            >
              <Input size="large" type="date" />
            </Form.Item>
          </div>
          <Form.Item label="Licence photo">
            <Upload accept="image/*,.pdf" maxCount={1} beforeUpload={() => false}>
              <Button variant="outline" size="sm"><UploadIcon className="h-3.5 w-3.5" aria-hidden="true" /> Upload photo</Button>
            </Upload>
          </Form.Item>
          <Button type="submit" variant="brass">Save licence</Button>
        </Form>
      </Panel>

      <Panel title="Password">
        <Form
          form={password}
          layout="vertical"
          onFinish={() => {
            message.success("Password updated (demo).");
            password.resetFields();
          }}
        >
          <Form.Item name="current" label="Current password" rules={[{ required: true, message: "Enter your current password" }]}><Input.Password size="large" autoComplete="current-password" /></Form.Item>
          <Form.Item
            name="next"
            label="New password"
            extra="At least 10 characters with a number and a letter."
            rules={[{ required: true, message: "Enter a new password" }, { min: 10, message: "Use at least 10 characters" }, { pattern: /^(?=.*[A-Za-z])(?=.*\d).+$/, message: "Include a letter and a number" }]}
          >
            <Input.Password size="large" autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            name="confirm"
            label="Confirm new password"
            dependencies={["next"]}
            rules={[{ required: true, message: "Confirm the new password" }, ({ getFieldValue }) => ({ validator: (_, v) => (!v || getFieldValue("next") === v ? Promise.resolve() : Promise.reject(new Error("Passwords do not match"))) })]}
          >
            <Input.Password size="large" autoComplete="new-password" />
          </Form.Item>
          <Button type="submit" variant="brass">Change password</Button>
        </Form>
      </Panel>

      <div className="space-y-6">
        <Panel title="Notification preferences">
          <ul className="space-y-3">
            {prefs.map((p) => (
              <li key={p.key} className="flex items-center justify-between gap-4 text-sm">
                <span>{p.label}</span>
                <Switch defaultChecked={p.on} aria-label={p.label} />
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Sessions" description="Sign out everywhere except this device.">
          <Popconfirm title="Sign out of other sessions?" okText="Sign out" onConfirm={() => message.success("Other sessions signed out (stub).")}>
            <Button variant="outline">Sign out of other sessions</Button>
          </Popconfirm>
        </Panel>
      </div>
    </div>
  );
}
