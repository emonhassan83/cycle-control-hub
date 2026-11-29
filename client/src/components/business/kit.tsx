"use client";

import { Table, type TableProps } from "antd";

/** Ant Design table with the portal defaults: horizontal scroll inside its panel, hidden single-page pager, empty state. */
export function DataTable<T extends object>({
  emptyText = "Nothing to show yet.",
  pageSize = 8,
  ...props
}: TableProps<T> & { emptyText?: string; pageSize?: number }) {
  return (
    <Table<T>
      size="middle"
      scroll={{ x: "max-content" }}
      pagination={{ pageSize, hideOnSinglePage: true, showSizeChanger: false }}
      locale={{ emptyText }}
      {...props}
    />
  );
}

export interface Option {
  value: string;
  label: string;
}

export const toOptions = (map: Record<string, string>): Option[] =>
  Object.entries(map).map(([value, label]) => ({ value, label }));

export const compactUsd = (v: number) => (Math.abs(v) >= 1000 ? `$${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : `$${v}`);
