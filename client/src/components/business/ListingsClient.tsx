"use client";

import { App, Button, Select } from "antd";
import { useState } from "react";
import { StatusTag } from "@/components/portal/ui";
import { listingTransitionAction } from "@/lib/actions/business";
import type { ListingRow } from "@/lib/data/business";
import { formatPrice, titleCase } from "@/lib/utils";
import { DataTable, useExec } from "./kit";

export function ListingsClient({ rows }: { rows: ListingRow[] }) {
  const { modal } = App.useApp();
  const { busy, exec } = useExec();
  const [status, setStatus] = useState<string>();
  const visible = rows.filter((r) => !status || r.status === status);

  const go = (r: ListingRow, to: "publish" | "unpublish" | "mark-sold", msg: string) => exec(() => listingTransitionAction(r.id, to), msg);

  return (
    <>
      <div className="mb-4">
        <Select
          allowClear
          placeholder="All statuses"
          className="w-full sm:w-52"
          value={status}
          onChange={setStatus}
          options={["active", "reserved", "sold", "draft"].map((s) => ({ value: s, label: titleCase(s) }))}
        />
      </div>
      <DataTable<ListingRow>
        rowKey="id"
        dataSource={visible}
        emptyText={rows.length ? "No listings with this status." : "No listings yet. Create one from a unit in your fleet."}
        columns={[
          { title: "Bike", dataIndex: "title", render: (v: string, r) => <div><b>{v}</b><div className="text-xs text-muted">VIN …{r.vinLast6} · {r.branchName}</div></div> },
          { title: "Condition", dataIndex: "condition", render: (v: string) => titleCase(v) },
          { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v} /> },
          { title: "Price", dataIndex: "price", align: "right", render: (v: number, r) => <div className="tabular">{formatPrice(v)}{r.msrp && <div className="text-xs text-muted line-through">{formatPrice(r.msrp)}</div>}</div> },
          { title: "Days listed", dataIndex: "daysListed", align: "right", render: (v: number) => <span className="tabular">{v}</span> },
          {
            title: "",
            render: (_, r) => (
              <div className="flex gap-1">
                {r.status === "draft" && <Button size="small" disabled={busy} onClick={() => go(r, "publish", `${r.title} published.`)}>Publish</Button>}
                {r.status === "active" && <Button size="small" disabled={busy} onClick={() => go(r, "unpublish", `${r.title} moved back to draft.`)}>Unpublish</Button>}
                {(r.status === "active" || r.status === "reserved") && (
                  <Button
                    size="small"
                    disabled={busy}
                    onClick={() =>
                      modal.confirm({
                        title: `Mark ${r.title} as sold?`,
                        content: "The listing is removed from the marketplace and the unit leaves your rentable fleet.",
                        okText: "Mark sold",
                        onOk: async () => {
                          await go(r, "mark-sold", `${r.title} marked sold.`);
                        },
                      })
                    }
                  >
                    Sold
                  </Button>
                )}
              </div>
            ),
          },
        ]}
      />
    </>
  );
}
