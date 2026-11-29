"use client";

import { Alert, App, Button, Form, Input, InputNumber, Switch, Upload } from "antd";
import { Upload as UploadIcon } from "lucide-react";
import { Panel } from "@/components/portal/ui";

export interface SettingsValues {
  name: string;
  contactEmail: string;
  contactPhone: string;
  taxId: string;
  address: string;
  minAge: number;
  cancellationWindowHours: number;
  lateReturnFeePerHour: number;
  notifications: Record<string, boolean>;
}

const NOTIFICATIONS: [string, string][] = [
  ["newBooking", "New booking or cancellation"],
  ["newOrder", "New parts order"],
  ["lowStock", "Low-stock alerts"],
  ["workOrder", "Work order status changes"],
  ["payout", "Payout sent"],
  ["weeklyDigest", "Weekly performance digest"],
];

export function SettingsClient({ initial }: { initial: SettingsValues }) {
  const { message } = App.useApp();
  const [profile] = Form.useForm();
  const [policy] = Form.useForm();
  const [notify] = Form.useForm();

  const save = async (form: ReturnType<typeof Form.useForm>[0], label: string) => {
    try {
      await form.validateFields();
      message.success(`${label} saved.`);
    } catch {
      /* validation messages are shown inline */
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <Panel title="Business profile">
        <Form form={profile} layout="vertical" initialValues={initial} requiredMark="optional">
          <Form.Item label="Logo" extra="PNG or SVG, at least 256 px square. Not uploaded in Phase 1.">
            <Upload listType="picture-card" maxCount={1} accept="image/*" beforeUpload={() => false}>
              <div className="flex flex-col items-center gap-1 text-xs"><UploadIcon className="h-4 w-4" />Logo</div>
            </Upload>
          </Form.Item>
          <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            <Form.Item name="name" label="Business name" rules={[{ required: true, message: "Enter your business name" }]}><Input /></Form.Item>
            <Form.Item name="taxId" label="Tax ID (EIN)" rules={[{ required: true, message: "Enter your tax ID" }, { pattern: /^\d{2}-\d{7}$/, message: "Format: 12-3456789" }]}><Input /></Form.Item>
            <Form.Item name="contactEmail" label="Contact email" rules={[{ required: true, message: "Enter an email" }, { type: "email", message: "Enter a valid email" }]}><Input /></Form.Item>
            <Form.Item name="contactPhone" label="Contact phone" rules={[{ required: true, message: "Enter a phone number" }]}><Input /></Form.Item>
            <Form.Item name="address" label="Registered address" className="sm:col-span-2" rules={[{ required: true, message: "Enter an address" }]}><Input /></Form.Item>
          </div>
          <Button type="primary" onClick={() => save(profile, "Business profile")}>Save profile</Button>
        </Form>
      </Panel>

      <Panel title="Rental policy overrides" description="Applies to all branches unless a branch sets its own.">
        <Form form={policy} layout="vertical" initialValues={initial}>
          <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-3">
            <Form.Item name="minAge" label="Minimum rider age" rules={[{ required: true, message: "Required" }, { type: "number", min: 18, max: 30, message: "18 to 30" }]}><InputNumber className="w-full" /></Form.Item>
            <Form.Item name="cancellationWindowHours" label="Free cancellation (hours before)" rules={[{ required: true, message: "Required" }]}><InputNumber min={0} className="w-full" /></Form.Item>
            <Form.Item name="lateReturnFeePerHour" label="Late return fee / hour" rules={[{ required: true, message: "Required" }]}><InputNumber min={0} prefix="$" className="w-full" /></Form.Item>
          </div>
          <Button type="primary" onClick={() => save(policy, "Rental policy")}>Save policy</Button>
        </Form>
      </Panel>

      <Panel title="Notification preferences">
        <Form form={notify} layout="vertical" initialValues={{ notifications: initial.notifications }}>
          <ul className="divide-y divide-line">
            {NOTIFICATIONS.map(([key, label]) => (
              <li key={key} className="flex items-center justify-between py-3 text-sm">
                <span id={`n-${key}`}>{label}</span>
                <Form.Item noStyle name={["notifications", key]} valuePropName="checked"><Switch aria-labelledby={`n-${key}`} /></Form.Item>
              </li>
            ))}
          </ul>
          <Button className="mt-4" type="primary" onClick={() => save(notify, "Notification preferences")}>Save preferences</Button>
        </Form>
      </Panel>

      <Panel title="Danger zone" className="border-signal/40">
        <Alert
          type="warning"
          showIcon
          title="Closing or transferring your account"
          description="Deleting the organisation, transferring ownership and closing the Stripe Connect account are not available in self-service. Contact CycleHub support and we will verify your identity first. Open bookings, payouts and deposits must be settled before an account can be closed."
        />
      </Panel>
    </div>
  );
}
