"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { api } from "@/lib/api/client";
import { run } from "./result";

interface CartLineIn { productId: string; quantity: number }
interface CartOut { lines: { productId: string; name: string; unitPrice: number; quantity: number; lineTotal: number; available: number; stock: string }[]; subtotal: number; itemCount: number }

async function sync(lines: CartLineIn[]) {
  await api("/me/cart", { method: "DELETE" });
  for (const l of lines) await api("/me/cart/items", { method: "PUT", body: { productId: l.productId, quantity: l.quantity } });
  return api<CartOut>("/me/cart");
}

/** Mirrors the browser cart into the server cart and returns the priced result. */
export async function syncCart(lines: CartLineIn[]) {
  return run(() => sync(lines));
}

export async function previewCoupon(code: string) {
  return run(() => api<{ code: string; discount: number; subtotal: number; subtotalAfterDiscount: number }>("/me/cart/coupon", { method: "POST", body: { code } }));
}

export interface PlaceOrderInput {
  lines: CartLineIn[];
  fulfilment: "ship" | "pickup";
  address?: { line1: string; city: string; state: string; postalCode: string };
  couponCode?: string;
}

export async function placeOrder(input: PlaceOrderInput) {
  const res = await run(async () => {
    await sync(input.lines);
    return api<{ orderIds: string[]; paymentId: string; checkoutUrl: string | null }>("/me/checkout", {
      method: "POST",
      body: {
        fulfilment: input.fulfilment,
        ...(input.fulfilment === "ship" ? { shippingAddress: { ...input.address, country: "US" } } : {}),
        ...(input.couponCode ? { couponCode: input.couponCode } : {}),
      },
    });
  });
  if (!res.ok) return res;
  revalidatePath("/account/orders");
  redirect(res.data.checkoutUrl ?? `/checkout/pay/${res.data.paymentId}`);
}

/** Test-mode payment outcome; then go to the purpose's success page. */
export async function simulatePayment(paymentId: string, outcome: "succeeded" | "expired", purpose: string) {
  const res = await run(() => api(`/payments/${paymentId}/simulate`, { method: "POST", body: { outcome } }));
  if (!res.ok) return res;
  revalidatePath("/account", "layout");
  if (outcome === "expired") redirect(purpose === "order" ? "/cart" : purpose === "booking" ? "/account/rentals" : "/account/service");
  redirect(purpose === "order" ? `/checkout/success?payment=${paymentId}` : purpose === "booking" ? `/rentals/book/success?payment=${paymentId}` : `/account/service?payment=${paymentId}`);
}
