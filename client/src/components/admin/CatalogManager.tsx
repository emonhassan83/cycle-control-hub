"use client";

import { useState } from "react";
import { App, Button, Form, Input, InputNumber, Select, Switch, Table, Tabs, type TableColumnsType } from "antd";
import { Plus } from "lucide-react";
import { ClientModal } from "@/components/portal/ClientModal";
import { StatusTag } from "@/components/portal/ui";
import { deleteCatalogItem, saveCatalogItem, type CatalogKind } from "@/lib/actions/admin";
import type { CatalogBrand, CatalogCategory, CatalogMake, CatalogModel } from "@/lib/data/admin-types";
import { titleCase } from "@/lib/utils";
import { emptyText, TableCard } from "./shared";

type Row = { id: string } & Record<string, string | number | boolean>;

interface Field {
  name: string;
  label: string;
  type?: "text" | "number" | "select" | "switch";
  options?: { value: string; label: string }[];
  required?: boolean;
}

const opts = (values: string[]) => values.map((v) => ({ value: v, label: titleCase(v) }));

function EntityTab({
  kind,
  noun,
  rows,
  fields,
  columns,
  defaults,
}: {
  kind: CatalogKind;
  noun: string;
  rows: Row[];
  fields: Field[];
  columns: TableColumnsType<Row>;
  defaults?: Record<string, unknown>;
}) {
  const { message, modal } = App.useApp();
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<Record<string, unknown>>();

  const openModal = (row: Row | "new") => {
    setEditing(row);
    form.resetFields();
    form.setFieldsValue(row === "new" ? (defaults ?? {}) : row);
  };

  const save = async () => {
    const v = await form.validateFields();
    setSaving(true);
    const r = await saveCatalogItem(kind, editing === "new" || !editing ? null : editing.id, v);
    setSaving(false);
    if (!r.ok) return message.error(r.error);
    message.success(`${titleCase(noun)} ${editing === "new" ? "added" : "updated"}`);
    setEditing(null);
  };

  const remove = (row: Row) =>
    modal.confirm({
      title: `Delete this ${noun}?`,
      content: "This cannot be undone. Items that are still in use cannot be deleted.",
      okText: "Delete",
      okButtonProps: { danger: true },
      onOk: async () => {
        const r = await deleteCatalogItem(kind, row.id);
        if (r.ok) message.success(`${titleCase(noun)} deleted`);
        else message.error(r.error);
      },
    });

  const allColumns: TableColumnsType<Row> = [
    ...columns,
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      width: 130,
      render: (_, r) => (
        <div className="flex gap-1">
          <Button size="small" onClick={() => openModal(r)}>Edit</Button>
          <Button size="small" danger onClick={() => remove(r)}>Delete</Button>
        </div>
      ),
    },
  ];

  return (
    <TableCard>
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <p className="text-sm text-muted">{rows.length} {noun}s</p>
        <Button type="primary" icon={<Plus className="h-4 w-4" />} onClick={() => openModal("new")}>Add {noun}</Button>
      </div>
      <Table rowKey="id" columns={allColumns} dataSource={rows} scroll={{ x: 720 }} pagination={{ pageSize: 10, hideOnSinglePage: true }} locale={emptyText(`No ${noun}s yet. Add the first one.`)} />
      <ClientModal
        title={editing === "new" ? `Add ${noun}` : `Edit ${noun}`}
        open={editing !== null}
        onOk={save}
        okButtonProps={{ loading: saving }}
        onCancel={() => setEditing(null)}
        okText="Save"
        destroyOnHidden
        forceRender
      >
        <Form form={form} layout="vertical" className="pt-2">
          {fields.map((f) => (
            <Form.Item
              key={f.name}
              name={f.name}
              label={f.label}
              valuePropName={f.type === "switch" ? "checked" : undefined}
              rules={f.required === false || f.type === "switch" ? [] : [{ required: true, message: `${f.label} is required` }]}
            >
              {f.type === "number" ? <InputNumber className="w-full" /> : f.type === "select" ? <Select showSearch optionFilterProp="label" options={f.options} /> : f.type === "switch" ? <Switch /> : <Input />}
            </Form.Item>
          ))}
        </Form>
      </ClientModal>
    </TableCard>
  );
}

const bold = (v: string) => <span className="font-semibold">{v}</span>;
const activeTag = (v: boolean) => <StatusTag status={v ? "active" : "retired"} label={v ? "Active" : "Inactive"} />;

export function CatalogManager({
  makes,
  models,
  categories,
  brands,
}: {
  makes: CatalogMake[];
  models: CatalogModel[];
  categories: CatalogCategory[];
  brands: CatalogBrand[];
}) {
  return (
    <Tabs
      items={[
        {
          key: "makes",
          label: "Makes",
          children: (
            <EntityTab
              kind="makes"
              noun="make"
              rows={makes.map((m) => ({ ...m }))}
              defaults={{ active: true }}
              fields={[
                { name: "name", label: "Make" },
                { name: "country", label: "Country", required: false },
                { name: "active", label: "Active", type: "switch" },
              ]}
              columns={[
                { title: "Make", dataIndex: "name", sorter: (a, b) => String(a.name).localeCompare(String(b.name)), render: bold },
                { title: "Country", dataIndex: "country", render: (v: string) => v || "-" },
                { title: "Status", dataIndex: "active", render: activeTag },
              ]}
            />
          ),
        },
        {
          key: "models",
          label: "Motorcycle models",
          children: (
            <EntityTab
              kind="models"
              noun="motorcycle model"
              rows={models.map((m) => ({ ...m }))}
              defaults={{ active: true, year: new Date().getFullYear() }}
              fields={[
                { name: "makeId", label: "Make", type: "select", options: makes.map((m) => ({ value: m.id, label: m.name })) },
                { name: "model", label: "Model" },
                { name: "year", label: "Year", type: "number" },
                { name: "category", label: "Category", type: "select", options: opts(["adventure", "touring", "cruiser", "sport", "naked", "scrambler", "dual-sport", "electric"]) },
                { name: "active", label: "Active", type: "switch" },
              ]}
              columns={[
                { title: "Make", dataIndex: "make", sorter: (a, b) => String(a.make).localeCompare(String(b.make)) },
                { title: "Model", dataIndex: "model", render: bold },
                { title: "Year", dataIndex: "year", sorter: (a, b) => Number(a.year) - Number(b.year) },
                { title: "Category", dataIndex: "category", render: (v: string) => titleCase(v) },
                { title: "Status", dataIndex: "active", render: activeTag },
              ]}
            />
          ),
        },
        {
          key: "categories",
          label: "Categories",
          children: (
            <EntityTab
              kind="categories"
              noun="category"
              rows={categories.map((c) => ({ ...c }))}
              defaults={{ sort: 0 }}
              fields={[
                { name: "name", label: "Name" },
                { name: "group", label: "Group", type: "select", options: opts(["parts", "gear", "accessories"]) },
                { name: "icon", label: "Icon", required: false },
                { name: "sort", label: "Sort order", type: "number", required: false },
              ]}
              columns={[
                { title: "Name", dataIndex: "name", render: bold },
                { title: "Group", dataIndex: "group", render: (v: string) => titleCase(v) },
                { title: "Sort", dataIndex: "sort", sorter: (a, b) => Number(a.sort) - Number(b.sort) },
              ]}
            />
          ),
        },
        {
          key: "brands",
          label: "Brands",
          children: (
            <EntityTab
              kind="brands"
              noun="brand"
              rows={brands.map((b) => ({ ...b }))}
              fields={[
                { name: "name", label: "Name" },
                { name: "tagline", label: "Tagline", required: false },
              ]}
              columns={[
                { title: "Name", dataIndex: "name", render: bold },
                { title: "Tagline", dataIndex: "tagline", render: (v: string) => v || "-" },
              ]}
            />
          ),
        },
      ]}
    />
  );
}
