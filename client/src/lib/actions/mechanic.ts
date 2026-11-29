"use server";

import { revalidatePath } from "next/cache";
import { api } from "@/lib/api/client";
import { run } from "./result";

type Result = "pass" | "attention" | "fail" | "pending";

async function call(id: string, path: string, method: "POST" | "PUT" | "PATCH" | "DELETE", body?: unknown) {
  return run(async () => {
    await api(`/org/work-orders/${id}${path}`, { method, body });
    for (const p of ["/mechanic", "/mechanic/schedule", "/mechanic/parts", "/mechanic/history", `/mechanic/jobs/${id}`]) revalidatePath(p);
    return true as const;
  });
}

export async function setJobStatus(id: string, status: string) {
  return call(id, "/status", "PATCH", { status });
}
export async function addJobNote(id: string, text: string) {
  return call(id, "/notes", "POST", { text });
}
export async function saveChecklist(id: string, items: { label: string; result: Result; note?: string }[]) {
  return call(id, "/checklist", "PUT", { items });
}
export async function setLabour(id: string, laborHours: number) {
  return call(id, "/labor", "PATCH", { laborHours });
}
export async function addJobPhoto(id: string, url: string) {
  return call(id, "/photos", "POST", { url });
}
export async function addJobPart(id: string, productId: string, quantity: number) {
  return call(id, "/parts", "POST", { productId, quantity });
}
export async function removeJobPart(id: string, index: number) {
  return call(id, `/parts/${index}`, "DELETE");
}
