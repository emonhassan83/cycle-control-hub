"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { App, Input, InputNumber, Segmented, Select } from "antd";
import { Plus, Trash2 } from "lucide-react";
import { Panel, StatusTag } from "@/components/portal/ui";
import { Button } from "@/components/ui/Button";
import { addJobNote, addJobPart, addJobPhoto, removeJobPart, saveChecklist, setJobStatus, setLabour } from "@/lib/actions/mechanic";
import { formatDate, formatPrice, titleCase } from "@/lib/utils";

type Result = "pass" | "attention" | "fail" | "pending";

export interface JobDetail {
  id: string;
  number: string;
  vehicle: string;
  mileage: number;
  customerName: string;
  complaint: string;
  services: string[];
  status: string;
  priority: string;
  scheduledFor: string;
  partsUsed: { productId: string; name: string; quantity: number; unitPrice: number }[];
  laborHours: number;
  laborRate: number;
  notes: { author: string; at: string; text: string }[];
  checklist: { label: string; result: Result; note?: string }[];
  photos: string[];
}

export interface PartOption {
  id: string;
  name: string;
  sku: string;
  available: number;
}

/** Status moves the API allows a mechanic to make (scheduling and cancelling are for the business). */
const NEXT: Record<string, string[]> = {
  scheduled: ["inspecting"],
  inspecting: ["in_progress", "awaiting_parts"],
  awaiting_parts: ["in_progress"],
  in_progress: ["quality_check", "awaiting_parts"],
  quality_check: ["ready", "in_progress"],
  ready: ["completed"],
};

export function JobWorkspace({ job, parts }: { job: JobDetail; parts: PartOption[] }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [checklist, setChecklist] = useState(job.checklist);
  const [hours, setHours] = useState<number | null>(job.laborHours);
  const [noteText, setNoteText] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [partId, setPartId] = useState<string>();
  const [qty, setQty] = useState<number | null>(1);

  const editable = job.status !== "completed" && job.status !== "cancelled";
  const partsTotal = job.partsUsed.reduce((s, p) => s + p.quantity * p.unitPrice, 0);
  const labourTotal = job.laborHours * job.laborRate;
  const pending = checklist.filter((c) => c.result === "pending").length;
  const checklistDirty = JSON.stringify(checklist) !== JSON.stringify(job.checklist);

  /** Runs an action, shows the API error or a success toast, then reloads the server data. */
  const act = async (fn: () => Promise<{ ok: true; data: unknown } | { ok: false; error: string }>, success: string) => {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (!res.ok) {
      message.error(res.error);
      return false;
    }
    message.success(success);
    router.refresh();
    return true;
  };

  const move = (to: string) => {
    if (to === "quality_check" && pending > 0) return message.warning(`Complete the inspection first (${pending} item${pending === 1 ? "" : "s"} pending).`);
    return act(() => setJobStatus(job.id, to), `Job moved to ${titleCase(to)}`);
  };

  const addPart = async () => {
    if (!partId || !qty || qty < 1) return message.warning("Choose a part and quantity.");
    if (await act(() => addJobPart(job.id, partId, qty), "Part added")) {
      setPartId(undefined);
      setQty(1);
    }
  };

  const addNote = async () => {
    if (!noteText.trim()) return;
    if (await act(() => addJobNote(job.id, noteText.trim()), "Note added")) setNoteText("");
  };

  const addPhoto = async () => {
    const u = photoUrl.trim();
    if (!/^https?:\/\//i.test(u)) return message.warning("Enter a full photo URL starting with http:// or https://");
    if (await act(() => addJobPhoto(job.id, u), "Photo added")) setPhotoUrl("");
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
            <div className="sm:col-span-2"><dt className="text-xs text-muted">Complaint</dt><dd>{job.complaint || "—"}</dd></div>
          </dl>
        </Panel>

        <Panel title="Inspection checklist" description={pending ? `${pending} pending` : "All items recorded"}>
          {checklist.length === 0 ? (
            <p className="text-sm text-muted">No checklist on this job.</p>
          ) : (
            <ul className="space-y-3">
              {checklist.map((c, i) => (
                <li key={c.label} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-sm font-medium">{c.label}</span>
                  <Segmented
                    size="large"
                    disabled={!editable}
                    value={c.result === "pending" ? undefined : c.result}
                    onChange={(v) => setChecklist((l) => l.map((x, j) => (j === i ? { ...x, result: v as Result } : x)))}
                    options={[{ value: "pass", label: "Pass" }, { value: "attention", label: "Attention" }, { value: "fail", label: "Fail" }]}
                    className="w-full sm:w-auto"
                  />
                </li>
              ))}
            </ul>
          )}
          {editable && checklist.length > 0 && (
            <Button variant="ink" size="md" className="mt-4" disabled={busy || !checklistDirty} onClick={() => act(() => saveChecklist(job.id, checklist), "Checklist saved")}>
              Save checklist
            </Button>
          )}
        </Panel>

        <Panel title="Parts used">
          {job.partsUsed.length > 0 ? (
            <ul className="mb-4 divide-y divide-line">
              {job.partsUsed.map((p, i) => (
                <li key={`${p.productId}-${i}`} className="flex items-center gap-3 py-2.5 text-sm">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="text-xs text-muted">{p.quantity} × {formatPrice(p.unitPrice, { cents: true })}</span>
                  </span>
                  <span className="tabular font-semibold">{formatPrice(p.quantity * p.unitPrice, { cents: true })}</span>
                  {editable && (
                    <button type="button" disabled={busy} aria-label={`Remove ${p.name}`} className="flex h-10 w-10 items-center justify-center rounded-sm text-muted hover:bg-signal-soft hover:text-signal" onClick={() => act(() => removeJobPart(job.id, i), "Part removed")}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-sm text-muted">No parts used yet.</p>
          )}
          {editable && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_90px_auto]">
              <Select
                size="large"
                showSearch
                placeholder="Add part from stock"
                value={partId}
                onChange={setPartId}
                optionFilterProp="label"
                options={parts.map((p) => ({ value: p.id, label: `${p.name} (${p.sku}) · ${p.available} available`, disabled: p.available < 1 }))}
                aria-label="Part"
              />
              <InputNumber size="large" className="!w-full" min={1} precision={0} value={qty} onChange={setQty} aria-label="Quantity" />
              <Button variant="ink" size="md" className="h-10" disabled={busy} onClick={addPart}><Plus className="h-4 w-4" aria-hidden="true" /> Add</Button>
            </div>
          )}
        </Panel>

        <Panel title="Photos" description={job.photos.length > 0 ? `${job.photos.length} on file` : undefined}>
          {job.photos.length > 0 && (
            <ul className="mb-4 divide-y divide-line rounded-md border border-line">
              {job.photos.map((u, i) => (
                <li key={`${u}-${i}`} className="px-3 py-2 text-sm">
                  <a href={u} target="_blank" rel="noreferrer" className="block truncate hover:text-brass-strong">{u}</a>
                </li>
              ))}
            </ul>
          )}
          {editable ? (
            <div className="flex gap-2">
              <Input size="large" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} onPressEnter={addPhoto} placeholder="Photo URL (https://…)" aria-label="Photo URL" />
              <Button variant="outline" size="md" className="h-10" disabled={busy} onClick={addPhoto}>Add photo</Button>
            </div>
          ) : (
            job.photos.length === 0 && <p className="text-sm text-muted">No photos.</p>
          )}
        </Panel>

        <Panel title="Notes">
          <ul className="mb-4 space-y-3">
            {job.notes.length === 0 && <li className="text-sm text-muted">No notes yet.</li>}
            {job.notes.map((n, i) => (
              <li key={i} className="rounded-md bg-bone p-3 text-sm">
                <p>{n.text}</p>
                <p className="mt-1 text-xs text-muted">{n.author}{n.author && n.at ? " · " : ""}{n.at ? formatDate(n.at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""}</p>
              </li>
            ))}
          </ul>
          <Input.TextArea rows={3} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add a note for the team" aria-label="Note" />
          <Button variant="outline" size="md" className="mt-2" disabled={busy || !noteText.trim()} onClick={addNote}>Add note</Button>
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel title="Status">
          <div className="mb-3"><StatusTag status={job.status} /></div>
          {NEXT[job.status] ? (
            <div className="grid gap-2">
              {NEXT[job.status].map((to, i) => (
                <Button key={to} variant={i === 0 ? "brass" : "outline"} size="lg" className="w-full" disabled={busy} onClick={() => move(to)}>
                  {to === "quality_check" ? "Send to quality check" : `Move to ${titleCase(to)}`}
                </Button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">{editable ? "The workshop manager schedules this job." : "This job is closed."}</p>
          )}
        </Panel>

        <Panel title="Labour">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-muted">Hours<InputNumber size="large" disabled={!editable} className="!mt-1 !w-full" min={0} step={0.25} value={hours} onChange={setHours} /></label>
            <div className="text-xs text-muted">Rate / hr<p className="mt-1 flex h-10 items-center text-sm font-medium text-ink">{formatPrice(job.laborRate, { cents: true })}</p></div>
          </div>
          {editable && (
            <Button variant="outline" size="md" className="mt-3" disabled={busy || hours === null || hours === job.laborHours} onClick={() => act(() => setLabour(job.id, hours ?? 0), "Labour saved")}>
              Save hours
            </Button>
          )}
        </Panel>

        <Panel title="Cost summary">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Parts</dt><dd className="tabular">{formatPrice(partsTotal, { cents: true })}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Labour ({job.laborHours} h)</dt><dd className="tabular">{formatPrice(labourTotal, { cents: true })}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Total</dt><dd className="tabular">{formatPrice(partsTotal + labourTotal, { cents: true })}</dd></div>
          </dl>
        </Panel>
      </div>
    </div>
  );
}
