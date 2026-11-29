"use server";

import { revalidatePath } from "next/cache";
import { api } from "@/lib/api/client";
import { cents } from "@/lib/api/mappers";
import { run } from "./result";

interface ChecklistItem {
  label: string;
  result: "pass" | "attention" | "fail" | "pending";
  note?: string;
}

export interface CheckoutInput {
  bookingId: string;
  licenceNumber?: string;
  odometer: number;
  fuelPercent: number;
  checklist: ChecklistItem[];
  photos: string[];
  notes?: string;
}

export interface ReturnInput {
  bookingId: string;
  odometer: number;
  fuelPercent: number;
  checklist: ChecklistItem[];
  photos: string[];
  damageNotes?: string;
  /** Dollars. */
  damageCharge: number;
}

export interface Settlement {
  extraMiles: number;
  overageCharge: number;
  owed: number;
  charge: number;
  captured: number;
  depositStatus: string;
}

const assets = (urls: string[]) => urls.map((url) => ({ url }));

function refresh() {
  for (const p of ["/staff", "/staff/bookings", "/staff/handover", "/staff/inventory"]) revalidatePath(p);
}

export async function checkoutBooking(input: CheckoutInput) {
  return run(async () => {
    await api(`/org/bookings/${input.bookingId}/checkout`, {
      method: "POST",
      body: {
        licenseVerified: true,
        licenceNumber: input.licenceNumber || undefined,
        odometer: input.odometer,
        fuelPercent: input.fuelPercent,
        checklist: input.checklist,
        photos: assets(input.photos),
        notes: input.notes ?? "",
      },
    });
    refresh();
    return true as const;
  });
}

export async function returnBooking(input: ReturnInput) {
  return run(async () => {
    const res = await api<{ settlement: Settlement }>(`/org/bookings/${input.bookingId}/return`, {
      method: "POST",
      body: {
        odometer: input.odometer,
        fuelPercent: input.fuelPercent,
        checklist: input.checklist,
        photos: assets(input.photos),
        damageNotes: input.damageNotes ?? "",
        damageCharge: cents(input.damageCharge || 0),
      },
    });
    refresh();
    const s = res.settlement;
    return { ...s, overageCharge: s.overageCharge / 100, owed: s.owed / 100, charge: s.charge / 100, captured: s.captured / 100 } satisfies Settlement;
  });
}

export async function cancelBooking(bookingId: string, reason: string) {
  return run(async () => {
    await api(`/org/bookings/${bookingId}/cancel`, { method: "POST", body: { reason } });
    refresh();
    return true as const;
  });
}

export async function updateBookingNotes(bookingId: string, notes: string) {
  return run(async () => {
    await api(`/org/bookings/${bookingId}`, { method: "PATCH", body: { notes } });
    refresh();
    return true as const;
  });
}

export async function setUnitStatus(unitId: string, status: "available" | "maintenance") {
  return run(async () => {
    await api(`/org/inventory/${unitId}/status`, { method: "PATCH", body: { status } });
    refresh();
    return true as const;
  });
}

export async function adjustStock(input: { productId: string; branchId: string; delta: number; reason: string }) {
  return run(async () => {
    await api("/org/stock/adjust", { method: "POST", body: input });
    refresh();
    return true as const;
  });
}

export async function updateOrderStatus(orderId: string, status: "processing" | "shipped" | "ready_for_pickup" | "delivered", tracking?: { carrier: string; number: string }) {
  return run(async () => {
    await api(`/org/orders/${orderId}/status`, { method: "PATCH", body: { status, tracking } });
    for (const p of ["/staff", "/staff/orders"]) revalidatePath(p);
    return true as const;
  });
}
