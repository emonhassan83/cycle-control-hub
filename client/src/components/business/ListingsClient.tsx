"use client";

import { App, Button, Select } from "antd";
import { useState } from "react";
import { StatusTag } from "@/components/portal/ui";
import { formatNumber, formatPrice, titleCase } from "@/lib/utils";
import { DataTable } from "./kit";

export interface ListingRow {
  id: string;
  title: string;
  vinLast6: string;
  branchName: string;
  condition: string;
  status: string;
  price: number;
  msrp?: number;
  daysListed: number;
  views: number;
}

export function ListingsClient({ rows }: { rows: ListingRow[] }) {
  const { message, modal } = App.useApp();
  const [data, setData] = useState(rows);
  const [status, setStatus] = useState<string>();
  const visible = data.filter((r) => !status || r.status === status);

  const setStatusOf = (id: string, s: string, msg: string) => {
    setData((d) => d.map((r) => (r.id === id ? { ...r, status: s } : r)));
    message.success(msg);
  };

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
        emptyText="No listings with this status."
        columns={[
          { title: "Bike", dataIndex: "title", render: (v: string, r) => <div><b>{v}</b><div className="text-xs text-muted">VIN …{r.vinLast6} · {r.branchName}</div></div> },
          { title: "Condition", dataIndex: "condition", render: (v: string) => titleCase(v) },
          { title: "Status", dataIndex: "status", render: (v: string) => <StatusTag status={v === "active" ? "active" : v} /> },
          { title: "Price", dataIndex: "price", align: "right", render: (v: number, r) => <div className="tabular">{formatPrice(v)}{r.msrp && <div className="text-xs text-muted line-through">{formatPrice(r.msrp)}</div>}</div> },
          { title: "Days listed", dataIndex: "daysListed", align: "right", render: (v: number) => <span className="tabular">{v}</span> },
          { title: "Views", dataIndex: "views", align: "right", render: (v: number) => <span className="tabular">{formatNumber(v)}</span> },
          {
            title: "",
            render: (_, r) => (
              <div className="flex gap-1">
                {r.status === "draft" && <Button size="small" onClick={() => setStatusOf(r.id, "active", `${r.title} published.`)}>Publish</Button>}
                {r.status === "active" && <Button size="small" onClick={() => setStatusOf(r.id, "reserved", `${r.title} marked reserved.`)}>Reserve</Button>}
                {(r.status === "active" || r.status === "reserved") && (
                  <Button
                    size="small"
                    onClick={() =>
                      modal.confirm({
                        title: `Mark ${r.title} as sold?`,
                        content: "The listing is removed from the marketplace and the unit leaves your rentable fleet.",
                        okText: "Mark sold",
                        onOk: () => setStatusOf(r.id, "sold", `${r.title} marked sold.`),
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
