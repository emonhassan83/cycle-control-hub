import "server-only";
import { api, apiAll, apiOrNull } from "@/lib/api/client";
import { day, dollars, refId, refObj } from "@/lib/api/mappers";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Raw = Record<string, any>;

export type CheckResult = "pass" | "attention" | "fail" | "pending";

export interface MechanicJob {
  id: string;
  number: string;
  vehicle: string;
  mileage: number;
  customerName: string;
  branchName: string;
  complaint: string;
  services: string[];
  status: string;
  priority: "low" | "normal" | "high";
  scheduledFor: string;
  completedAt: string;
  mechanicName: string;
  partsUsed: { productId: string; name: string; quantity: number; unitPrice: number }[];
  laborHours: number;
  laborRate: number;
  notes: { author: string; at: string; text: string }[];
  checklist: { label: string; result: CheckResult; note?: string }[];
  photos: string[];
  total: number;
}

function toJob(w: Raw, serviceNames: Record<string, string> = {}): MechanicJob {
  const customer = refObj<Raw>(w.customerId);
  const parts = (w.partsUsed ?? []).map((p: Raw) => ({ productId: refId(p.productId), name: p.name, quantity: p.quantity, unitPrice: dollars(p.unitPrice ?? p.unitCost) }));
  const laborHours = w.laborHours ?? 0;
  const laborRate = dollars(w.laborRate);
  return {
    id: refId(w),
    number: w.number,
    vehicle: w.vehicle ?? "",
    mileage: w.mileage ?? 0,
    customerName: customer?.name ?? (w.unitId ? "Fleet unit" : ""),
    branchName: refObj<Raw>(w.branchId)?.name ?? "",
    complaint: w.complaint ?? "",
    services: (w.serviceIds ?? []).map((s: Raw) => (typeof s === "object" ? s.name : (serviceNames[String(s)] ?? "Service"))),
    status: w.status,
    priority: w.priority ?? "normal",
    scheduledFor: day(w.scheduledFor ?? w.createdAt),
    completedAt: day(w.completedAt),
    mechanicName: refObj<Raw>(w.mechanicId)?.name ?? "Unassigned",
    partsUsed: parts,
    laborHours,
    laborRate,
    notes: (w.notes ?? []).map((n: Raw) => ({ author: n.authorName ?? n.author ?? "", at: n.at ?? n.createdAt ?? "", text: n.text })),
    checklist: w.checklist ?? [],
    photos: (w.photos ?? []).map((p: Raw) => (typeof p === "string" ? p : p.url)),
    total: parts.reduce((s: number, p: { quantity: number; unitPrice: number }) => s + p.quantity * p.unitPrice, 0) + laborHours * laborRate,
  };
}

/** Service id → name (the list endpoint returns bare ids). Public catalog, cached. */
async function serviceNameMap(): Promise<Record<string, string>> {
  try {
    const rows = await api<Raw[]>("/services", { auth: false, revalidate: 60 });
    return Object.fromEntries(rows.map((r) => [refId(r), String(r.name ?? "")]));
  } catch {
    return {};
  }
}

export const todayIso = () => new Date().toISOString().slice(0, 10);

/** The signed-in mechanic's jobs (the API only returns jobs assigned to them). */
export async function getMyJobs(): Promise<MechanicJob[]> {
  const [rows, names] = await Promise.all([apiAll<Raw>("/org/work-orders", { query: { sort: "scheduledFor" } }), serviceNameMap()]);
  return rows.map((w) => toJob(w, names));
}

/** One job, or null when it does not exist or is not assigned to the caller (API answers 404). */
export async function getJob(id: string): Promise<MechanicJob | null> {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  const raw = await apiOrNull<Raw>(`/org/work-orders/${id}`);
  return raw ? toJob(raw) : null;
}

export interface PartOption {
  id: string;
  name: string;
  sku: string;
  available: number;
}

/** Parts the mechanic can add to a job: stock lines at their branch(es), merged per product. */
export async function getPartOptions(): Promise<PartOption[]> {
  const rows = await apiAll<Raw>("/org/stock");
  const map = new Map<string, PartOption>();
  for (const s of rows) {
    const p = refObj<Raw>(s.productId);
    if (!p) continue;
    const id = refId(p);
    const available = Math.max(0, (s.onHand ?? 0) - (s.reserved ?? 0));
    const cur = map.get(id);
    if (cur) cur.available += available;
    else map.set(id, { id, name: p.name, sku: p.sku, available });
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}
