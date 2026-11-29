"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { App, Form, Input, Select } from "antd";
import { Panel, StatusTag } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
import { changePassword, saveLicence, updateProfile } from "@/lib/actions/account";

export interface ProfileValues {
  name: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  licenceNumber: string;
  licenceState: string;
  licenceExpiry: string;
}

const states = ["CA", "CO", "NV", "NC", "TX", "UT", "WA", "AZ", "NM", "FL", "NY"];

export function ProfileForms({ initial, licenceVerified }: { initial: ProfileValues; licenceVerified: boolean }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [password] = Form.useForm();
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Panel title="Personal details" description="Your date of birth is required to rent a motorcycle.">
        <Form
          layout="vertical"
          initialValues={initial}
          onFinish={(v) =>
            start(async () => {
              const hasAddr = v.line1?.trim();
              const r = await updateProfile({
                name: v.name,
                phone: v.phone,
                dateOfBirth: v.dateOfBirth || undefined,
                defaultAddress: hasAddr ? { line1: v.line1, city: v.city, state: v.state, postalCode: v.postalCode, country: "US" } : undefined,
              });
              if (!r.ok) {
                message.error(r.error);
                return;
              }
              message.success("Details saved.");
              router.refresh();
            })
          }
        >
          <Form.Item name="name" label="Full name" rules={[{ required: true, message: "Enter your name" }]}>
            <Input size="large" autoComplete="name" />
          </Form.Item>
          <Form.Item name="email" label="Email">
            <Input size="large" disabled />
          </Form.Item>
          <Form.Item name="phone" label="Phone" rules={[{ required: true, message: "Enter a phone number" }, { pattern: /^[+\d][\d\s()-]{6,}$/, message: "Enter a valid phone number" }]}>
            <Input size="large" autoComplete="tel" />
          </Form.Item>
          <Form.Item name="dateOfBirth" label="Date of birth">
            <Input size="large" type="date" max={today} />
          </Form.Item>
          <Form.Item name="line1" label="Default address">
            <Input size="large" autoComplete="address-line1" placeholder="Street address" />
          </Form.Item>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Form.Item name="city" label="City"><Input size="large" /></Form.Item>
            <Form.Item name="state" label="State"><Input size="large" maxLength={2} /></Form.Item>
            <Form.Item name="postalCode" label="ZIP"><Input size="large" /></Form.Item>
          </div>
          <Button type="submit" variant="brass" disabled={pending}>Save details</Button>
        </Form>
      </Panel>

      <Panel title="Licence details" action={<StatusTag status={licenceVerified ? "approved" : "pending"} label={licenceVerified ? "Verified" : "Not verified"} />}>
        <Form
          layout="vertical"
          initialValues={initial}
          onFinish={(v) =>
            start(async () => {
              const r = await saveLicence({ number: v.licenceNumber, state: v.licenceState, expiresAt: v.licenceExpiry });
              if (!r.ok) {
                message.error(r.error);
                return;
              }
              message.success("Licence details saved. Verification happens at pickup.");
              router.refresh();
            })
          }
        >
          <Form.Item name="licenceNumber" label="Licence number" rules={[{ required: true, message: "Enter your licence number" }]}>
            <Input size="large" />
          </Form.Item>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Form.Item name="licenceState" label="State" rules={[{ required: true, message: "Choose a state" }]}>
              <Select size="large" options={states.map((s) => ({ value: s, label: s }))} />
            </Form.Item>
            <Form.Item
              name="licenceExpiry"
              label="Expiry date"
              rules={[
                { required: true, message: "Enter the expiry date" },
                { validator: (_, v: string) => (!v || v >= today ? Promise.resolve() : Promise.reject(new Error("Licence has expired"))) },
              ]}
            >
              <Input size="large" type="date" />
            </Form.Item>
          </div>
          <Button type="submit" variant="brass" disabled={pending}>Save licence</Button>
        </Form>
      </Panel>

      <Panel title="Password" description="You will be signed out everywhere after changing it.">
        <Form
          form={password}
          layout="vertical"
          onFinish={(v) =>
            start(async () => {
              const r = await changePassword(v.current, v.next);
              if (r && !r.ok) message.error(r.error);
            })
          }
        >
          <Form.Item name="current" label="Current password" rules={[{ required: true, message: "Enter your current password" }]}>
            <Input.Password size="large" autoComplete="current-password" />
          </Form.Item>
          <Form.Item
            name="next"
            label="New password"
            extra="At least 8 characters with a number and a letter."
            rules={[{ required: true, message: "Enter a new password" }, { min: 8, message: "Use at least 8 characters" }, { pattern: /^(?=.*[A-Za-z])(?=.*\d).+$/, message: "Include a letter and a number" }]}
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
          <Button type="submit" variant="brass" disabled={pending}>Change password</Button>
        </Form>
      </Panel>

      <Panel title="Notification preferences">
        <p className="text-sm text-muted">Notification preferences are not available yet. You receive booking, order and service updates by email and in your notification bell.</p>
      </Panel>
    </div>
  );
}
