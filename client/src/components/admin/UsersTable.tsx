"use client";

import { useMemo, useState } from "react";
import { App, Button, Form, Input, Modal, Select, Table, type TableColumnsType } from "antd";
import { Plus } from "lucide-react";
import { StatusTag } from "@/components/portal/ui";
import { roleLabels } from "@/config/portals";
import { formatDate } from "@/lib/utils";
import type { PlatformUser, Role } from "@/types";
import { emptyText, FilterBar, SearchBox, statusOptions, TableCard } from "./shared";

type Row = PlatformUser & { orgName?: string };

const roleOptions = (Object.keys(roleLabels) as Role[]).map((r) => ({ value: r, label: roleLabels[r] }));

export function UsersTable({ initial }: { initial: Row[] }) {
  const { message, modal } = App.useApp();
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [role, setRole] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<{ email: string; role: Role }>();

  const setUserStatus = (id: string, next: PlatformUser["status"]) =>
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status: next } : r)));

  const block = (u: Row) =>
    modal.confirm({
      title: `Block ${u.name}?`,
      content: "They are signed out and cannot sign in until unblocked.",
      okText: "Block",
      okButtonProps: { danger: true },
      onOk: () => {
        setUserStatus(u.id, "blocked");
        message.warning(`${u.name} blocked`);
      },
    });

  const invite = async () => {
    const v = await form.validateFields();
    setRows((rs) => [
      { id: `u_new_${rs.length}`, name: v.email.split("@")[0], email: v.email, role: v.role, status: "invited", lastActiveAt: "2026-11-28", joinedAt: "2026-11-28" },
      ...rs,
    ]);
    message.success(`Invitation sent to ${v.email}`);
    setOpen(false);
    form.resetFields();
  };

  const data = useMemo(
    () =>
      rows.filter(
        (r) =>
          (!role || r.role === role) &&
          (!status || r.status === status) &&
          (!q || `${r.name} ${r.email} ${r.orgName ?? ""}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [rows, q, role, status],
  );

  const columns: TableColumnsType<Row> = [
    { title: "Name", dataIndex: "name", sorter: (a, b) => a.name.localeCompare(b.name), render: (v) => <span className="font-semibold">{v}</span> },
    { title: "Email", dataIndex: "email" },
    { title: "Role", dataIndex: "role", render: (v: Role) => <StatusTag status="brass" label={roleLabels[v]} /> },
    { title: "Organization", dataIndex: "orgName", render: (v?: string) => v ?? "-" },
    { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
    { title: "Last active", dataIndex: "lastActiveAt", sorter: (a, b) => a.lastActiveAt.localeCompare(b.lastActiveAt), render: (v: string) => formatDate(v) },
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      width: 110,
      render: (_, u) =>
        u.role === "super_admin" ? (
          <span className="text-xs text-muted">Protected</span>
        ) : u.status === "blocked" ? (
          <Button size="small" onClick={() => { setUserStatus(u.id, "active"); message.success(`${u.name} unblocked`); }}>Unblock</Button>
        ) : (
          <Button size="small" danger onClick={() => block(u)}>Block</Button>
        ),
    },
  ];

  return (
    <>
      <TableCard>
        <FilterBar>
          <SearchBox value={q} onChange={setQ} placeholder="Search name, email or business" />
          <Select allowClear placeholder="Role" value={role} onChange={setRole} options={roleOptions} className="w-44" />
          <Select allowClear placeholder="Status" value={status} onChange={setStatus} options={statusOptions(["active", "invited", "blocked"])} className="w-36" />
          <Button type="primary" icon={<Plus className="h-4 w-4" />} className="sm:ml-auto" onClick={() => setOpen(true)}>
            Invite user
          </Button>
        </FilterBar>
        <Table rowKey="id" columns={columns} dataSource={data} scroll={{ x: 900 }} pagination={{ pageSize: 10, hideOnSinglePage: true }} locale={emptyText("No users match these filters.")} />
      </TableCard>

      <Modal title="Invite user" open={open} onOk={invite} onCancel={() => setOpen(false)} okText="Send invite" destroyOnHidden>
        <Form form={form} layout="vertical" initialValues={{ role: "staff" }} className="pt-2">
          <Form.Item name="email" label="Email" rules={[{ required: true, type: "email", message: "Enter a valid email" }]}>
            <Input placeholder="name@company.com" />
          </Form.Item>
          <Form.Item name="role" label="Role" rules={[{ required: true }]}>
            <Select options={roleOptions} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
