"use client";


import { ClientModal } from "@/components/portal/ClientModal";
import { App, Button, Form, Input, Select } from "antd";
import { Check, Minus } from "lucide-react";
import { useState } from "react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { formatDate, titleCase } from "@/lib/utils";
import { DataTable, type Option } from "./kit";

export interface MemberRow {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  branchNames: string[];
  lastActiveAt: string;
}
export interface PermissionRow {
  permission: string;
  business_owner: boolean;
  staff: boolean;
  mechanic: boolean;
}

export function TeamClient({ members, branches, permissions }: { members: MemberRow[]; branches: Option[]; permissions: PermissionRow[] }) {
  const { message, modal } = App.useApp();
  const [data, setData] = useState(members);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<{ name: string; email: string; role: string; branches: string[] }>();

  const deactivate = (m: MemberRow) =>
    modal.confirm({
      title: `Deactivate ${m.name}?`,
      content: "They lose access immediately. You can reactivate them later.",
      okText: "Deactivate",
      okButtonProps: { danger: true },
      onOk: () => {
        setData((d) => d.map((x) => (x.id === m.id ? { ...x, status: "blocked" } : x)));
        message.success(`${m.name} deactivated.`);
      },
    });

  const Tick = ({ on }: { on: boolean }) => (on ? <Check className="mx-auto h-4 w-4 text-trail" aria-label="Allowed" /> : <Minus className="mx-auto h-4 w-4 text-muted" aria-label="Not allowed" />);

  return (
    <div className="space-y-6">
      <Panel title="Staff & mechanics" action={<Button type="primary" size="small" onClick={() => setOpen(true)}>Invite member</Button>} bodyClassName="p-0">
        <DataTable<MemberRow>
          rowKey="id"
          dataSource={data}
          emptyText="No team members yet."
          columns={[
            { title: "Name", dataIndex: "name", render: (v: string, r) => <div><b>{v}</b><div className="text-xs text-muted">{r.email}</div></div> },
            { title: "Role", dataIndex: "role", render: (v: string) => titleCase(v) },
            { title: "Branches", dataIndex: "branchNames", render: (v: string[]) => (v.length ? v.join(", ") : "None") },
            { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
            { title: "Last active", dataIndex: "lastActiveAt", render: (v: string) => formatDate(v) },
            { title: "", render: (_, r) => r.role === "business_owner" ? <span className="text-xs text-muted">Owner</span> : <Button size="small" danger disabled={r.status === "blocked"} onClick={() => deactivate(r)}>Deactivate</Button> },
          ]}
        />
      </Panel>

      <Panel title="Permissions matrix" description="What each role can do. Read-only preview; custom roles arrive in a later phase." bodyClassName="p-0">
        <DataTable<PermissionRow>
          rowKey="permission"
          dataSource={permissions}
          pagination={false}
          columns={[
            { title: "Permission", dataIndex: "permission" },
            { title: "Owner", dataIndex: "business_owner", align: "center", render: (v: boolean) => <Tick on={v} /> },
            { title: "Staff", dataIndex: "staff", align: "center", render: (v: boolean) => <Tick on={v} /> },
            { title: "Mechanic", dataIndex: "mechanic", align: "center", render: (v: boolean) => <Tick on={v} /> },
          ]}
        />
      </Panel>

      <ClientModal
        title="Invite team member"
        open={open}
        okText="Send invite"
        onCancel={() => setOpen(false)}
        destroyOnHidden
        forceRender
        onOk={async () => {
          const v = await form.validateFields();
          setData((d) => [
            ...d,
            { id: `u_new_${d.length}`, name: v.name, email: v.email, role: v.role, status: "invited", branchNames: v.branches.map((b) => branches.find((x) => x.value === b)?.label ?? b), lastActiveAt: "2026-11-28" },
          ]);
          form.resetFields();
          setOpen(false);
          message.success(`Invitation sent to ${v.email}.`);
        }}
      >
        <Form form={form} layout="vertical" initialValues={{ role: "staff" }}>
          <Form.Item name="name" label="Full name" rules={[{ required: true, message: "Enter a name" }]}><Input /></Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, message: "Enter an email" }, { type: "email", message: "Enter a valid email" }]}><Input /></Form.Item>
          <Form.Item name="role" label="Role"><Select options={[{ value: "staff", label: "Staff" }, { value: "mechanic", label: "Mechanic" }]} /></Form.Item>
          <Form.Item name="branches" label="Branches" rules={[{ required: true, type: "array", min: 1, message: "Assign at least one branch" }]}><Select mode="multiple" options={branches} /></Form.Item>
        </Form>
      </ClientModal>
    </div>
  );
}
