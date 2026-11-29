"use client";

import { useState } from "react";
import { App, Checkbox, Input, Modal, Select } from "antd";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/Button";

const reasons = ["Wrong size or fit", "Does not fit my motorcycle", "Arrived damaged", "Changed my mind", "Other"];

export function OrderActions({ number, items, canReturn }: { number: string; items: { name: string }[]; canReturn: boolean }) {
  const { message } = App.useApp();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [reason, setReason] = useState<string>();
  const [details, setDetails] = useState("");
  const [requested, setRequested] = useState(false);

  const submit = () => {
    if (selected.length === 0 || !reason) return message.warning("Choose at least one item and a reason.");
    setRequested(true);
    setOpen(false);
    message.success("Return request sent. We will email a prepaid label.");
  };

  return (
    <>
      <Button variant="outline" size="md" onClick={() => message.info(`Invoice for ${number} will be downloadable once billing goes live (stub).`)}>
        <Download className="h-4 w-4" aria-hidden="true" /> Invoice
      </Button>
      {canReturn && (
        <Button variant="ink" size="md" disabled={requested} onClick={() => setOpen(true)}>
          {requested ? "Return requested" : "Request a return"}
        </Button>
      )}
      <Modal title={`Return items from ${number}`} open={open} onCancel={() => setOpen(false)} onOk={submit} okText="Submit request" destroyOnHidden>
        <div className="space-y-4 pt-2">
          <Checkbox.Group className="flex flex-col gap-2" value={selected} onChange={(v) => setSelected(v as string[])} options={items.map((i) => ({ value: i.name, label: i.name }))} />
          <Select className="w-full" placeholder="Reason" value={reason} onChange={setReason} options={reasons.map((r) => ({ value: r, label: r }))} aria-label="Reason" />
          <Input.TextArea rows={3} placeholder="Anything else we should know? (optional)" value={details} onChange={(e) => setDetails(e.target.value)} />
        </div>
      </Modal>
    </>
  );
}
