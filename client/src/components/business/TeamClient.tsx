"use client";

import { ClientModal } from "@/components/portal/ClientModal";
import { App, Button, Form, Input, Select } from "antd";
import { useState } from "react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { inviteMemberAction, updateMemberAction } from "@/lib/actions/business";
import type { MemberRow } from "@/lib/data/business";
import { formatDate, titleCase } from "@/lib/utils";
import { DataTable, useExec, type Option } from "./kit";

const ROLES = [{ value: "staff", label: "Staff" }, { value: "mechanic", label: "Mechanic" }];

export function TeamClient({ members, branches }: { members: MemberRow[]; branches: Option[] }) {
  const { modal } = App.useApp();
  const { busy, exec } = useExec();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MemberRow | null>(null);
  const [form] = Form.useForm<{ name: string; email: string; role: "staff" | "mechanic"; branchIds: string[] }>();
  const [editForm] = Form.useForm<{ role: "staff" | "mechanic"; branchIds: string[] }>();

  const deactivate = (m: MemberRow) =>
    modal.confirm({
      title: `Deactivate ${m.name}?`,
      content: "They lose access to your organisation immediately. You can reactivate them later.",
      okText: "Deactivate",
      okButtonProps: { danger: true },
      onOk: async () => {
        const r = await exec(() => updateMemberAction(m.id, { status: "disabled" }), `${m.name} deactivated.`);
        if (!r.ok) throw new Error("failed");
      },
    });

  return (
    <div className="space-y-6">
      <Panel title="Staff & mechanics" action={<Button type="primary" size="small" onClick={() => setOpen(true)}>Invite member</Button>} bodyClassName="p-0">
        <DataTable<MemberRow>
          rowKey="id"
          dataSource={members}
          emptyText="No team members yet."
          columns={[
            { title: "Name", dataIndex: "name", render: (v: string, r) => <div><b>{v}</b><div className="text-xs text-muted">{r.email}</div></div> },
            { title: "Role", dataIndex: "role", render: (v: string) => titleCase(v) },
            { title: "Branches", dataIndex: "branchNames", render: (v: string[]) => (v.length ? v.join(", ") : "None") },
            { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} label={v === "blocked" ? "Deactivated" : undefined} /> },
            { title: "Last active", dataIndex: "lastActiveAt", render: (v: string) => (v ? formatDate(v) : "Never") },
            {
              title: "",
              render: (_, r) =>
                r.role === "owner" ? (
                  <span className="text-xs text-muted">Owner</span>
                ) : (
                  <div className="flex gap-1">
                    <Button size="small" disabled={busy} onClick={() => { setEditing(r); editForm.setFieldsValue({ role: r.role as "staff" | "mechanic", branchIds: r.branchIds }); }}>Edit</Button>
                    {r.status === "blocked" ? (
                      <Button size="small" disabled={busy} onClick={() => exec(() => updateMemberAction(r.id, { status: "active" }), `${r.name} reactivated.`)}>Reactivate</Button>
                    ) : (
                      <Button size="small" danger disabled={busy} onClick={() => deactivate(r)}>Deactivate</Button>
                    )}
                  </div>
                ),
            },
          ]}
        />
      </Panel>

      <Panel title="Permissions" description="Roles are fixed for now.">
        <ul className="space-y-1.5 text-sm text-muted">
          <li><b className="text-ink">Staff</b>: bookings, handover and returns, order fulfilment and stock at their branches.</li>
          <li><b className="text-ink">Mechanic</b>: assigned work orders, checklists and parts used.</li>
          <li><b className="text-ink">Owner</b>: everything above plus fleet, rates, finance, team and subscription.</li>
        </ul>
        <p className="mt-3 text-xs text-muted">A detailed permission matrix and custom roles are not available yet.</p>
      </Panel>

      <ClientModal
        title="Invite team member"
        open={open}
        okText="Send invite"
        confirmLoading={busy}
        onCancel={() => setOpen(false)}
        destroyOnHidden
        forceRender
        onOk={async () => {
          const v = await form.validateFields();
          const r = await exec(() => inviteMemberAction(v), `Invitation sent to ${v.email}.`);
          if (r.ok) {
            form.resetFields();
            setOpen(false);
          }
        }}
      >
        <Form form={form} layout="vertical" initialValues={{ role: "staff" }}>
          <Form.Item name="name" label="Full name" rules={[{ required: true, message: "Enter a name" }]}><Input /></Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, message: "Enter an email" }, { type: "email", message: "Enter a valid email" }]}><Input /></Form.Item>
          <Form.Item name="role" label="Role"><Select options={ROLES} /></Form.Item>
          <Form.Item name="branchIds" label="Branches" rules={[{ required: true, type: "array", min: 1, message: "Assign at least one branch" }]}><Select mode="multiple" options={branches} /></Form.Item>
        </Form>
      </ClientModal>

      <ClientModal
        title={editing ? `Edit ${editing.name}` : "Edit member"}
        open={!!editing}
        okText="Save"
        confirmLoading={busy}
        onCancel={() => setEditing(null)}
        destroyOnHidden
        forceRender
        onOk={async () => {
          const v = await editForm.validateFields();
          if (!editing) return;
          const r = await exec(() => updateMemberAction(editing.id, v), "Member updated.");
          if (r.ok) setEditing(null);
        }}
      >
        <Form form={editForm} layout="vertical">
          <Form.Item name="role" label="Role"><Select options={ROLES} /></Form.Item>
          <Form.Item name="branchIds" label="Branches" rules={[{ required: true, type: "array", min: 1, message: "Assign at least one branch" }]}><Select mode="multiple" options={branches} /></Form.Item>
        </Form>
      </ClientModal>
    </div>
  );
}
