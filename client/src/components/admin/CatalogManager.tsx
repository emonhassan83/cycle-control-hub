"use client";


import { ClientModal } from "@/components/portal/ClientModal";
import { useState } from "react";
import { App, Button, Form, Input, InputNumber, Select, Table, Tabs, type TableColumnsType } from "antd";
import { Plus } from "lucide-react";
import { titleCase } from "@/lib/utils";
import type { Brand, Category, Make, MotorcycleModel } from "@/types";
import { emptyText, TableCard } from "./shared";

type Row = { id: string } & Record<string, string | number>;

interface Field {
  name: string;
  label: string;
  type?: "text" | "number" | "select";
  options?: string[];
  required?: boolean;
}

function EntityTab({
  noun,
  initial,
  fields,
  columns,
}: {
  noun: string;
  initial: Row[];
  fields: Field[];
  columns: TableColumnsType<Row>;
}) {
  const { message, modal } = App.useApp();
  const [rows, setRows] = useState(initial);
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [form] = Form.useForm<Record<string, string | number>>();

  const openModal = (row: Row | "new") => {
    setEditing(row);
    form.resetFields();
    if (row !== "new") form.setFieldsValue(row);
  };

  const save = async () => {
    const v = await form.validateFields();
    if (editing === "new") {
      setRows((rs) => [{ ...v, id: `new_${Date.now()}` } as Row, ...rs]);
      message.success(`${titleCase(noun)} added`);
    } else if (editing) {
      setRows((rs) => rs.map((r) => (r.id === editing.id ? ({ ...r, ...v } as Row) : r)));
      message.success(`${titleCase(noun)} updated`);
    }
    setEditing(null);
  };

  const remove = (row: Row) =>
    modal.confirm({
      title: `Delete this ${noun}?`,
      content: "Listings that reference it keep working, but it can no longer be selected.",
      okText: "Delete",
      okButtonProps: { danger: true },
      onOk: () => {
        setRows((rs) => rs.filter((r) => r.id !== row.id));
        message.info(`${titleCase(noun)} deleted`);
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
      <Table rowKey="id" columns={allColumns} dataSource={rows} scroll={{ x: 720 }} pagination={{ pageSize: 8, hideOnSinglePage: true }} locale={emptyText(`No ${noun}s yet. Add the first one.`)} />
      <ClientModal
        title={editing === "new" ? `Add ${noun}` : `Edit ${noun}`}
        open={editing !== null}
        onOk={save}
        onCancel={() => setEditing(null)}
        okText="Save"
        destroyOnHidden
        forceRender
      >
        <Form form={form} layout="vertical" className="pt-2">
          {fields.map((f) => (
            <Form.Item key={f.name} name={f.name} label={f.label} rules={f.required === false ? [] : [{ required: true, message: `${f.label} is required` }]}>
              {f.type === "number" ? (
                <InputNumber className="w-full" />
              ) : f.type === "select" ? (
                <Select options={f.options?.map((o) => ({ value: o, label: titleCase(o) }))} />
              ) : (
                <Input />
              )}
            </Form.Item>
          ))}
        </Form>
      </ClientModal>
    </TableCard>
  );
}

export function CatalogManager({
  makes,
  motorcycles,
  categories,
  brands,
}: {
  makes: Make[];
  motorcycles: MotorcycleModel[];
  categories: Category[];
  brands: Brand[];
}) {
  const makeRows: Row[] = makes.map((m) => ({ id: m.slug, name: m.name, models: m.models.map((x) => x.name).join(", ") }));
  const bikeRows: Row[] = motorcycles.map((m) => ({ id: m.id, make: m.make, model: m.model, year: m.year, category: m.category }));
  const catRows: Row[] = categories.map((c) => ({ id: c.id, name: c.name, group: c.group }));
  const brandRows: Row[] = brands.map((b) => ({ id: b.id, name: b.name, tagline: b.tagline }));

  return (
    <Tabs
      items={[
        {
          key: "makes",
          label: "Makes & models",
          children: (
            <EntityTab
              noun="make"
              initial={makeRows}
              fields={[
                { name: "name", label: "Make" },
                { name: "models", label: "Models (comma separated)", required: false },
              ]}
              columns={[
                { title: "Make", dataIndex: "name", sorter: (a, b) => String(a.name).localeCompare(String(b.name)), render: (v) => <span className="font-semibold">{v}</span> },
                { title: "Models", dataIndex: "models" },
              ]}
            />
          ),
        },
        {
          key: "motorcycles",
          label: "Motorcycle models",
          children: (
            <EntityTab
              noun="motorcycle model"
              initial={bikeRows}
              fields={[
                { name: "make", label: "Make" },
                { name: "model", label: "Model" },
                { name: "year", label: "Year", type: "number" },
                { name: "category", label: "Category", type: "select", options: ["adventure", "touring", "cruiser", "sport", "naked", "scrambler", "dual-sport", "electric"] },
              ]}
              columns={[
                { title: "Make", dataIndex: "make", sorter: (a, b) => String(a.make).localeCompare(String(b.make)) },
                { title: "Model", dataIndex: "model", render: (v) => <span className="font-semibold">{v}</span> },
                { title: "Year", dataIndex: "year", sorter: (a, b) => Number(a.year) - Number(b.year) },
                { title: "Category", dataIndex: "category", render: (v: string) => titleCase(v) },
              ]}
            />
          ),
        },
        {
          key: "categories",
          label: "Categories",
          children: (
            <EntityTab
              noun="category"
              initial={catRows}
              fields={[
                { name: "name", label: "Name" },
                { name: "group", label: "Group", type: "select", options: ["parts", "gear", "accessories"] },
              ]}
              columns={[
                { title: "Name", dataIndex: "name", render: (v) => <span className="font-semibold">{v}</span> },
                { title: "Group", dataIndex: "group", render: (v: string) => titleCase(v) },
              ]}
            />
          ),
        },
        {
          key: "brands",
          label: "Brands",
          children: (
            <EntityTab
              noun="brand"
              initial={brandRows}
              fields={[
                { name: "name", label: "Name" },
                { name: "tagline", label: "Tagline", required: false },
              ]}
              columns={[
                { title: "Name", dataIndex: "name", render: (v) => <span className="font-semibold">{v}</span> },
                { title: "Tagline", dataIndex: "tagline" },
              ]}
            />
          ),
        },
      ]}
    />
  );
}
