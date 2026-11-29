"use client";

import Link from "next/link";
import { useState } from "react";
import { App, Button, Empty } from "antd";
import { StatusTag } from "@/components/portal/ui";
import { formatDate } from "@/lib/utils";
import type { Organization } from "@/types";

export function PendingApprovals({ initial }: { initial: Organization[] }) {
  const { message, modal } = App.useApp();
  const [rows, setRows] = useState(initial);

  const approve = (o: Organization) => {
    setRows((r) => r.filter((x) => x.id !== o.id));
    message.success(`${o.name} approved`);
  };
  const reject = (o: Organization) =>
    modal.confirm({
      title: `Reject ${o.name}?`,
      content: "The applicant is notified and can resubmit after fixing their application.",
      okText: "Reject",
      okButtonProps: { danger: true },
      onOk: () => {
        setRows((r) => r.filter((x) => x.id !== o.id));
        message.info(`${o.name} rejected`);
      },
    });

  if (rows.length === 0) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No applications waiting for review." />;

  return (
    <ul className="divide-y divide-line">
      {rows.map((o) => (
        <li key={o.id} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <Link href={`/admin/businesses/${o.id}`} className="font-semibold hover:text-brass-strong">
              {o.name}
            </Link>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
              {o.ownerName} · applied {formatDate(o.joinedAt)} · <StatusTag status={o.plan} />
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="small" type="primary" onClick={() => approve(o)}>
              Approve
            </Button>
            <Button size="small" danger onClick={() => reject(o)}>
              Reject
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
