"use client";

import Link from "next/link";
import { useState } from "react";
import { App, Button, Empty } from "antd";
import { StatusTag } from "@/components/portal/ui";
import { setOrganizationStatus } from "@/lib/actions/admin";
import type { AdminOrg } from "@/lib/data/admin-types";
import { formatDate } from "@/lib/utils";

export function PendingApprovals({ orgs }: { orgs: AdminOrg[] }) {
  const { message, modal } = App.useApp();
  const [busy, setBusy] = useState<string>();

  const act = async (o: AdminOrg, status: "approved" | "rejected") => {
    setBusy(o.id);
    const r = await setOrganizationStatus(o.id, status);
    setBusy(undefined);
    if (r.ok) message.success(`${o.name} ${status}`);
    else message.error(r.error);
  };
  const reject = (o: AdminOrg) =>
    modal.confirm({
      title: `Reject ${o.name}?`,
      content: "The applicant is notified by email.",
      okText: "Reject",
      okButtonProps: { danger: true },
      onOk: () => act(o, "rejected"),
    });

  if (orgs.length === 0) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No applications waiting for review." />;

  return (
    <ul className="divide-y divide-line">
      {orgs.map((o) => (
        <li key={o.id} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <Link href={`/admin/businesses/${o.id}`} className="font-semibold hover:text-brass-strong">{o.name}</Link>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
              {o.ownerName} · applied {formatDate(o.createdAt)} · <StatusTag status={o.planCode} />
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="small" type="primary" loading={busy === o.id} onClick={() => act(o, "approved")}>Approve</Button>
            <Button size="small" danger disabled={busy === o.id} onClick={() => reject(o)}>Reject</Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
