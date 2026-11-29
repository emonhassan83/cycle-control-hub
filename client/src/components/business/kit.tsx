"use client";

import { App, Table, type TableProps } from "antd";
import { useState } from "react";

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

/** Runs a Server Action with loading state and success/error feedback. Resolves true on success. */
export function useExec() {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  const exec = async <T,>(fn: () => Promise<{ ok: true; data: T } | { ok: false; error: string }>, success?: string): Promise<{ ok: true; data: T } | { ok: false }> => {
    setBusy(true);
    try {
      const r = await fn();
      if (!r.ok) {
        message.error(r.error);
        return { ok: false };
      }
      if (success) message.success(success);
      return r;
    } finally {
      setBusy(false);
    }
  };
  return { busy, exec };
}
