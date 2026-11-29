"use client";

import { useMemo, useState } from "react";
import { App, Button, Select, Table, type TableColumnsType } from "antd";
import { StatusTag } from "@/components/portal/ui";
import { setReviewStatus } from "@/lib/actions/admin";
import type { AdminReview, ReviewStatus } from "@/lib/data/admin-types";
import { formatDate, titleCase } from "@/lib/utils";
import { emptyText, FilterBar, SearchBox, TableCard } from "./shared";

const tag: Record<ReviewStatus, { status: string; label: string }> = {
  published: { status: "approved", label: "Published" },
  hidden: { status: "cancelled", label: "Hidden" },
  flagged: { status: "failed", label: "Flagged" },
};

export function ReviewsModeration({ rows }: { rows: AdminReview[] }) {
  const { message } = App.useApp();
  const [status, setStatus] = useState<string>();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string>();

  const act = async (id: string, next: ReviewStatus) => {
    setBusy(id);
    const r = await setReviewStatus(id, next);
    setBusy(undefined);
    if (r.ok) message.success(`Review ${tag[next].label.toLowerCase()}`);
    else message.error(r.error);
  };

  const data = useMemo(
    () => rows.filter((r) => (!status || r.status === status) && (!q || `${r.author} ${r.title} ${r.body}`.toLowerCase().includes(q.toLowerCase()))),
    [rows, status, q],
  );

  const columns: TableColumnsType<AdminReview> = [
    {
      title: "Review",
      render: (_, r) => (
        <div className="min-w-0 max-w-md">
          <p className="font-semibold">{r.title || "(no title)"}</p>
          <p className="line-clamp-2 text-xs text-muted">{r.body}</p>
          <p className="mt-1 text-xs text-muted">{r.author} · {formatDate(r.createdAt)}</p>
        </div>
      ),
    },
    { title: "Target", dataIndex: "targetType", render: (v: string) => titleCase(v) },
    {
      title: "Rating",
      sorter: (a, b) => a.rating - b.rating,
      render: (_, r) => <span className="text-brass-strong" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}<span className="text-line">{"★".repeat(5 - r.rating)}</span></span>,
    },
    { title: "Verified", render: (_, r) => (r.verified ? <StatusTag status="approved" label="Verified" /> : <StatusTag status="neutral" label="Unverified" />) },
    { title: "Status", dataIndex: "status", render: (v: ReviewStatus) => <StatusTag {...tag[v]} /> },
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      width: 240,
      render: (_, r) => (
        <div className="flex gap-1">
          <Button size="small" type="primary" disabled={r.status === "published" || busy === r.id} onClick={() => act(r.id, "published")}>Publish</Button>
          <Button size="small" disabled={r.status === "hidden" || busy === r.id} onClick={() => act(r.id, "hidden")}>Hide</Button>
          <Button size="small" danger disabled={r.status === "flagged" || busy === r.id} onClick={() => act(r.id, "flagged")}>Flag</Button>
        </div>
      ),
    },
  ];

  return (
    <TableCard>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="Search reviews" />
        <Select allowClear placeholder="All statuses" value={status} onChange={setStatus} className="w-40" options={(Object.keys(tag) as ReviewStatus[]).map((k) => ({ value: k, label: tag[k].label }))} />
      </FilterBar>
      <Table rowKey="id" columns={columns} dataSource={data} scroll={{ x: 960 }} pagination={{ pageSize: 8, hideOnSinglePage: true }} locale={emptyText("No reviews match this filter.")} />
    </TableCard>
  );
}
