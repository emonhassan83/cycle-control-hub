"use client";

import Link from "next/link";
import { Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Panel } from "@/components/portal/ui";
import { formatDate } from "@/lib/utils";

export interface RequestRow {
  id: string;
  number: string;
  vehicle: string;
  scheduledFor: string;
  allocated: string;
  lastNote: string;
}

/** Jobs waiting on parts. Placing requests with a parts desk is not available yet. */
export function PartsRequests({ rows }: { rows: RequestRow[] }) {
  const columns: ColumnsType<RequestRow> = [
    { title: "Job", dataIndex: "number", render: (v: string, r) => <Link href={`/mechanic/jobs/${r.id}`} className="font-semibold hover:text-brass-strong">{v}</Link> },
    { title: "Vehicle", dataIndex: "vehicle" },
    { title: "Scheduled", dataIndex: "scheduledFor", render: (v: string) => formatDate(v) },
    { title: "Parts allocated", dataIndex: "allocated", render: (v: string) => v || "None yet" },
    { title: "Latest note", dataIndex: "lastNote", render: (v: string) => v || "—" },
  ];
  return (
    <Panel title="Awaiting parts" description="Add the missing parts from stock on the job page. A separate parts-request workflow is not available yet." bodyClassName="p-2 sm:p-4">
      <Table<RequestRow> rowKey="id" columns={columns} dataSource={rows} pagination={{ pageSize: 10, hideOnSinglePage: true }} scroll={{ x: 640 }} locale={{ emptyText: "No jobs are waiting on parts." }} />
    </Panel>
  );
}
