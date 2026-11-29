"use client";

import { useState } from "react";
import { App, Input, InputNumber, Segmented, Select, Upload, type UploadFile } from "antd";
import { Plus, Trash2 } from "lucide-react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
import { formatDate, formatPrice, titleCase } from "@/lib/utils";

type Result = "pass" | "attention" | "fail" | "pending";

export interface JobDetail {
  number: string;
  vehicle: string;
  mileage: number;
  customerName: string;
  complaint: string;
  services: string[];
  status: string;
  priority: string;
  scheduledFor: string;
  partsUsed: { productId: string; name: string; quantity: number; unitCost: number }[];
  laborHours: number;
  laborRate: number;
  notes: { author: string; at: string; text: string }[];
  checklist: { label: string; result: Result }[];
  photos: number;
}

export interface PartOption {
  id: string;
  name: string;
  sku: string;
  price: number;
}

const statuses = ["scheduled", "inspecting", "awaiting_parts", "in_progress", "quality_check", "ready"];

export function JobWorkspace({ job, products, author }: { job: JobDetail; products: PartOption[]; author: string }) {
  const { message } = App.useApp();
  const [status, setStatus] = useState(job.status);
  const [checklist, setChecklist] = useState(job.checklist);
  const [parts, setParts] = useState(job.partsUsed);
  const [hours, setHours] = useState<number | null>(job.laborHours);
  const [rate, setRate] = useState<number | null>(job.laborRate);
  const [notes, setNotes] = useState(job.notes);
  const [noteText, setNoteText] = useState("");
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [partId, setPartId] = useState<string>();
  const [qty, setQty] = useState<number | null>(1);
  const [cost, setCost] = useState<number | null>(null);

  const partsTotal = parts.reduce((s, p) => s + p.quantity * p.unitCost, 0);
  const labourTotal = (hours ?? 0) * (rate ?? 0);
  const pending = checklist.filter((c) => c.result === "pending").length;

  const addPart = () => {
    const prod = products.find((p) => p.id === partId);
    if (!prod || !qty || qty < 1) return message.warning("Choose a part and quantity.");
    setParts((p) => [...p, { productId: prod.id, name: prod.name, quantity: qty, unitCost: cost ?? prod.price }]);
    setPartId(undefined);
    setQty(1);
    setCost(null);
  };

  const addNote = () => {
    if (!noteText.trim()) return;
    setNotes((n) => [...n, { author, at: "just now", text: noteText.trim() }]);
    setNoteText("");
  };

  const markQc = () => {
    if (pending > 0) return message.warning(`Complete the inspection first (${pending} item${pending === 1 ? "" : "s"} pending).`);
    setStatus("quality_check");
    message.success("Job sent to quality check.");
  };


  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <Panel title="Job summary">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-muted">Vehicle</dt><dd className="font-medium">{job.vehicle}</dd></div>
            <div><dt className="text-xs text-muted">Mileage</dt><dd className="font-medium">{job.mileage.toLocaleString()} mi</dd></div>
            <div><dt className="text-xs text-muted">Customer</dt><dd className="font-medium">{job.customerName}</dd></div>
            <div><dt className="text-xs text-muted">Scheduled</dt><dd className="font-medium">{formatDate(job.scheduledFor)} · {titleCase(job.priority)} priority</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs text-muted">Services</dt><dd className="font-medium">{job.services.join(", ") || "None"}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs text-muted">Complaint</dt><dd>{job.complaint}</dd></div>
          </dl>
        </Panel>

        <Panel title="Inspection checklist" description={pending ? `${pending} pending` : "All items recorded"}>
          <ul className="space-y-3">
            {checklist.map((c, i) => (
              <li key={c.label} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm font-medium">{c.label}</span>
                <Segmented
                  size="large"
                  value={c.result === "pending" ? undefined : c.result}
                  onChange={(v) => setChecklist((l) => l.map((x, j) => (j === i ? { ...x, result: v as Result } : x)))}
                  options={[{ value: "pass", label: "Pass" }, { value: "attention", label: "Attention" }, { value: "fail", label: "Fail" }]}
                  className="w-full sm:w-auto"
                />
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Parts used">
          {parts.length > 0 ? (
            <ul className="mb-4 divide-y divide-line">
              {parts.map((p, i) => (
                <li key={`${p.productId}-${i}`} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="text-xs text-muted">{p.quantity} × {formatPrice(p.unitCost, { cents: true })}</span>
                  </span>
                  <span className="tabular font-semibold">{formatPrice(p.quantity * p.unitCost, { cents: true })}</span>
                  <button type="button" aria-label={`Remove ${p.name}`} className="flex h-10 w-10 items-center justify-center rounded-sm text-muted hover:bg-signal-soft hover:text-signal" onClick={() => setParts((l) => l.filter((_, j) => j !== i))}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-sm text-muted">No parts used yet.</p>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_90px_120px_auto]">
            <Select
              size="large"
              showSearch
              placeholder="Add part"
              value={partId}
              onChange={(v) => {
                setPartId(v);
                setCost(products.find((p) => p.id === v)?.price ?? null);
              }}
              optionFilterProp="label"
              options={products.map((p) => ({ value: p.id, label: `${p.name} (${p.sku})` }))}
              aria-label="Part"
            />
            <InputNumber size="large" className="!w-full" min={1} precision={0} value={qty} onChange={setQty} aria-label="Quantity" />
            <InputNumber size="large" className="!w-full" min={0} prefix="$" value={cost} onChange={setCost} placeholder="Unit cost" aria-label="Unit cost" />
            <Button variant="ink" size="md" className="h-10" onClick={addPart}><Plus className="h-4 w-4" aria-hidden="true" /> Add</Button>
          </div>
        </Panel>

        <Panel title="Photos" description={job.photos > 0 ? `${job.photos} already on file` : undefined}>
          <Upload listType="picture-card" multiple accept="image/*" fileList={files} beforeUpload={() => false} onChange={({ fileList }) => setFiles(fileList)}>
            <span className="text-sm">+ Add photo</span>
          </Upload>
        </Panel>

        <Panel title="Notes">
          <ul className="mb-4 space-y-3">
            {notes.length === 0 && <li className="text-sm text-muted">No notes yet.</li>}
            {notes.map((n, i) => (
              <li key={i} className="rounded-md bg-bone p-3 text-sm">
                <p>{n.text}</p>
                <p className="mt-1 text-xs text-muted">{n.author} · {n.at === "just now" ? "just now" : formatDate(n.at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
              </li>
            ))}
          </ul>
          <Input.TextArea rows={3} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add a note for the team" aria-label="Note" />
          <Button variant="outline" size="md" className="mt-2" onClick={addNote}>Add note</Button>
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel title="Status">
          <div className="mb-3"><StatusTag status={status} /></div>
          <Select size="large" className="w-full" value={status} onChange={setStatus} options={statuses.map((s) => ({ value: s, label: titleCase(s) }))} aria-label="Job status" />
          <Button variant="brass" size="lg" className="mt-4 w-full" disabled={status === "quality_check" || status === "ready"} onClick={markQc}>
            Mark ready for QC
          </Button>
        </Panel>

        <Panel title="Labour">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-muted">Hours<InputNumber size="large" className="!mt-1 !w-full" min={0} step={0.25} value={hours} onChange={setHours} /></label>
            <label className="text-xs text-muted">Rate / hr<InputNumber size="large" className="!mt-1 !w-full" min={0} prefix="$" value={rate} onChange={setRate} /></label>
          </div>
        </Panel>

        <Panel title="Cost summary">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Parts</dt><dd className="tabular">{formatPrice(partsTotal, { cents: true })}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Labour ({hours ?? 0} h)</dt><dd className="tabular">{formatPrice(labourTotal, { cents: true })}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Total</dt><dd className="tabular">{formatPrice(partsTotal + labourTotal, { cents: true })}</dd></div>
          </dl>
        </Panel>
      </div>
    </div>
  );
}
