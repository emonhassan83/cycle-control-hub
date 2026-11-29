"use client";

import { Alert, Button, Form, Input } from "antd";
import Link from "next/link";
import { Panel, StatusTag } from "@/components/portal/ui";
import { updateOrgAction } from "@/lib/actions/business";
import type { OrgProfile } from "@/lib/data/business";
import { useExec } from "./kit";

export function SettingsClient({ initial }: { initial: OrgProfile }) {
  const { busy, exec } = useExec();
  const [profile] = Form.useForm();

  const save = async () => {
    const v = await profile.validateFields();
    const a = v.address ?? {};
    const hasAddress = a.line1 || a.city || a.state || a.postalCode;
    await exec(
      () =>
        updateOrgAction({
          name: v.name,
          email: v.email,
          phone: v.phone || undefined,
          website: v.website || undefined,
          description: v.description || undefined,
          address: hasAddress ? { line1: a.line1, line2: a.line2 || undefined, city: a.city, state: a.state, postalCode: a.postalCode } : undefined,
        }),
      "Business profile saved.",
    );
  };

  return (
    <div className="max-w-3xl space-y-6">
      <Panel title="Business profile" action={<StatusTag status={initial.status} />}>
        <Form form={profile} layout="vertical" initialValues={initial} requiredMark="optional">
          <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            <Form.Item name="name" label="Business name" rules={[{ required: true, message: "Enter your business name" }]}><Input /></Form.Item>
            <Form.Item name="email" label="Contact email" rules={[{ required: true, message: "Enter an email" }, { type: "email", message: "Enter a valid email" }]}><Input /></Form.Item>
            <Form.Item name="phone" label="Contact phone"><Input /></Form.Item>
            <Form.Item name="website" label="Website" rules={[{ type: "url", message: "Enter a full URL, e.g. https://example.com" }]}><Input /></Form.Item>
            <Form.Item name="description" label="About" className="sm:col-span-2"><Input.TextArea rows={3} maxLength={600} showCount /></Form.Item>
            <Form.Item name={["address", "line1"]} label="Registered address" className="sm:col-span-2"><Input /></Form.Item>
            <Form.Item name={["address", "city"]} label="City"><Input /></Form.Item>
            <Form.Item name={["address", "state"]} label="State"><Input /></Form.Item>
            <Form.Item name={["address", "postalCode"]} label="Postal code"><Input /></Form.Item>
          </div>
          <Button type="primary" loading={busy} onClick={save}>Save profile</Button>
        </Form>
      </Panel>

      <Panel title="Rental policy" description="Minimum rider age, included mileage and overage fees are set per branch.">
        <Link href="/business/branches" className="text-sm font-semibold text-brass-strong">Edit branch rental rules</Link>
      </Panel>

      <Panel title="Logo & notification preferences">
        <p className="text-sm text-muted">Logo upload and notification preferences are not available yet.</p>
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
