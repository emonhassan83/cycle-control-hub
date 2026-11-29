"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { App, Form, Input } from "antd";
import { Panel } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
import { saveCompany } from "@/lib/actions/account";

export interface CompanyValues {
  name: string;
  taxId: string;
  line1: string;
  city: string;
  state: string;
  postalCode: string;
}

export function CompanyForm({ initial }: { initial: CompanyValues }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [form] = Form.useForm<CompanyValues>();
  const [pending, start] = useTransition();

  return (
    <Panel title="Company details" description="Used on invoices when you rent or buy for your business.">
      <Form
        form={form}
        layout="vertical"
        initialValues={initial}
        requiredMark="optional"
        className="max-w-2xl"
        onFinish={(v) =>
          start(async () => {
            const r = await saveCompany({ name: v.name, taxId: v.taxId || undefined, billingAddress: { line1: v.line1, city: v.city, state: v.state, postalCode: v.postalCode, country: "US" } });
            if (!r.ok) {
              message.error(r.error);
              return;
            }
            message.success("Company profile saved.");
            router.refresh();
          })
        }
      >
        <Form.Item name="name" label="Company name" rules={[{ required: true, message: "Enter the company name" }]}>
          <Input size="large" autoComplete="organization" />
        </Form.Item>
        <Form.Item name="taxId" label="Tax ID (EIN)" extra="Optional. Format: 12-3456789" rules={[{ pattern: /^(\d{2}-\d{7})?$/, message: "Use the format 12-3456789" }]}>
          <Input size="large" />
        </Form.Item>
        <Form.Item name="line1" label="Billing street address" rules={[{ required: true, message: "Enter the street address" }]}>
          <Input size="large" autoComplete="address-line1" />
        </Form.Item>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Form.Item name="city" label="City" rules={[{ required: true, message: "Enter the city" }]}>
            <Input size="large" />
          </Form.Item>
          <Form.Item name="state" label="State" rules={[{ required: true, message: "Enter the state" }]}>
            <Input size="large" maxLength={2} />
          </Form.Item>
          <Form.Item name="postalCode" label="ZIP" rules={[{ required: true, message: "Enter the ZIP" }]}>
            <Input size="large" />
          </Form.Item>
        </div>
        <Button type="submit" variant="brass" size="lg" disabled={pending}>
          Save company profile
        </Button>
      </Form>
    </Panel>
  );
}
