"use server";

import { revalidatePath } from "next/cache";
import { api } from "@/lib/api/client";
import { dollars } from "@/lib/api/mappers";
import { run } from "@/lib/actions/result";

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface QuoteInput {
  rateId: string;
  start: string;
  end: string;
  insurance: "basic" | "premium";
  addOnCodes: string[];
}

export interface QuoteView {
  days: number;
  lines: { label: string; detail?: string; amount: number }[];
  total: number;
  deposit: number;
  mileageLimit: number;
}

/** Live price breakdown for the rental calendar and booking flow. */
export async function quoteRental(input: QuoteInput) {
  return run<QuoteView>(async () => {
    const q = await api<any>("/rentals/quote", { method: "POST", auth: false, body: input });
    return {
      days: q.days,
      lines: (q.lines ?? []).map((l: any) => ({ label: l.label, detail: l.detail, amount: dollars(l.amount) })),
      total: dollars(q.total),
      deposit: dollars(q.deposit),
      mileageLimit: q.mileageLimit ?? 0,
    };
  });
}

/** Per-day free units for the availability calendar (`from` inclusive, max 92 days). */
export async function rentalAvailability(rateId: string, from: string, to: string) {
  return run<Record<string, number>>(async () => {
    const r = await api<{ days: { day: string; available: number }[] }>(`/rentals/offers/${rateId}/availability`, { auth: false, query: { from, to } });
    return Object.fromEntries(r.days.map((d) => [d.day, d.available]));
  });
}

export interface BookingInput extends QuoteInput {
  pickupTime: string;
}

/** Creates a pending booking; the client then follows `redirectTo` to pay. */
export async function createRentalBooking(input: BookingInput) {
  return run<{ redirectTo: string; reference: string }>(async () => {
    const r = await api<{ booking: { reference: string }; checkoutUrl: string | null; paymentId: string }>("/me/bookings", {
      method: "POST",
      body: { ...input, acceptAgreement: true },
    });
    revalidatePath("/account/rentals");
    return { reference: r.booking.reference, redirectTo: r.checkoutUrl ?? `/checkout/pay/${r.paymentId}` };
  });
}

export interface ReviewInput {
  targetType: "product" | "model" | "branch" | "experience";
  targetId: string;
  rating: number;
  title: string;
  body: string;
  path: string;
}

export async function submitReview({ path, ...body }: ReviewInput) {
  return run<undefined>(async () => {
    await api("/me/reviews", { method: "POST", body });
    revalidatePath(path);
    return undefined;
  });
}
