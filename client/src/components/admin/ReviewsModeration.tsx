"use client";

import { useMemo, useState } from "react";
import { App, Button, Select, Table, type TableColumnsType } from "antd";
import { StatusTag } from "@/components/portal/ui";
import type { ModerationStatus, ReviewQueueItem } from "@/lib/mock/admin";
import { formatDate } from "@/lib/utils";
import type { Review } from "@/types";
import { emptyText, FilterBar, SearchBox, TableCard } from "./shared";

export type QueueRow = ReviewQueueItem & { review: Review };

const tag: Record<ModerationStatus, { status: string; label: string }> = {
  pending: { status: "pending", label: "Pending" },
  approved: { status: "approved", label: "Approved" },
  hidden: { status: "cancelled", label: "Hidden" },
  flagged: { status: "failed", label: "Flagged" },
};

export function ReviewsModeration({ initial }: { initial: QueueRow[] }) {
  const { message } = App.useApp();
  const [rows, setRows] = useState(initial);
  const [status, setStatus] = useState<string>("pending");
  const [q, setQ] = useState("");

  const act = (id: string, next: ModerationStatus) => {
    setRows((rs) => rs.map((r) => (r.reviewId === id ? { ...r, status: next, flags: next === "approved" ? 0 : r.flags } : r)));
    message.success(`Review ${next === "approved" ? "approved" : next === "hidden" ? "hidden" : "flagged"}`);
  };

  const data = useMemo(
    () =>
      rows.filter(
        (r) =>
          (!status || r.status === status) &&
          (!q || `${r.review.author} ${r.review.title} ${r.review.body} ${r.targetName}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [rows, status, q],
  );

  const columns: TableColumnsType<QueueRow> = [
    {
      title: "Review",
      render: (_, r) => (
        <div className="min-w-0 max-w-md">
          <p className="font-semibold">{r.review.title}</p>
          <p className="line-clamp-2 text-xs text-muted">{r.review.body}</p>
          <p className="mt-1 text-xs text-muted">
            {r.review.author} · {formatDate(r.review.date)}
          </p>
        </div>
      ),
    },
    { title: "Target", render: (_, r) => (<div><p>{r.targetName}</p><p className="text-xs text-muted">{r.targetType}</p></div>) },
    {
      title: "Rating",
      sorter: (a, b) => a.review.rating - b.review.rating,
      render: (_, r) => <span className="text-brass-strong" aria-label={`${r.review.rating} out of 5`}>{"★".repeat(r.review.rating)}<span className="text-line">{"★".repeat(5 - r.review.rating)}</span></span>,
    },
    { title: "Verified", render: (_, r) => (r.review.verified ? <StatusTag status="approved" label="Verified" /> : <StatusTag status="neutral" label="Unverified" />) },
    { title: "Flags", dataIndex: "flags", align: "right", sorter: (a, b) => a.flags - b.flags },
    { title: "Status", dataIndex: "status", render: (v: ModerationStatus) => <StatusTag {...tag[v]} /> },
    {
      title: "Actions",
      key: "actions",
      fixed: "right",
      width: 230,
      render: (_, r) => (
        <div className="flex gap-1">
          <Button size="small" type="primary" disabled={r.status === "approved"} onClick={() => act(r.reviewId, "approved")}>Approve</Button>
          <Button size="small" disabled={r.status === "hidden"} onClick={() => act(r.reviewId, "hidden")}>Hide</Button>
          <Button size="small" danger disabled={r.status === "flagged"} onClick={() => act(r.reviewId, "flagged")}>Flag</Button>
        </div>
      ),
    },
  ];

  return (
    <TableCard>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="Search reviews" />
        <Select
          allowClear
          placeholder="All statuses"
          value={status}
          onChange={setStatus}
          className="w-40"
          options={(Object.keys(tag) as ModerationStatus[]).map((k) => ({ value: k, label: tag[k].label }))}
        />
      </FilterBar>
      <Table rowKey="reviewId" columns={columns} dataSource={data} scroll={{ x: 980 }} pagination={{ pageSize: 8, hideOnSinglePage: true }} locale={emptyText("Nothing in this queue. New and flagged reviews appear here.")} />
    </TableCard>
  );
}
