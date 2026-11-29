import type { CartLine } from "@/types";

export const TAX_RATE = 0.0825;
export const SHIPPING_FLAT = 12.5;
export const FREE_SHIPPING_AT = 99;
export const PROMO_CODE = "RIDE10";
export const PROMO_RATE = 0.1;

export interface Totals {
  subtotal: number;
  productSubtotal: number;
  discount: number;
  shipping: number;
  tax: number;
  total: number;
  hasProducts: boolean;
  toFreeShipping: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Cart maths shared by the cart, checkout and order summary. Phase 3: computed server-side. */
export function computeTotals(lines: CartLine[], opts: { promo?: boolean; pickup?: boolean } = {}): Totals {
  const sum = (f: (l: CartLine) => boolean) => lines.filter(f).reduce((n, l) => n + l.unitPrice * l.quantity, 0);
  const subtotal = sum(() => true);
  const productSubtotal = sum((l) => l.kind === "product");
  const hasProducts = lines.some((l) => l.kind === "product");
  const discount = opts.promo ? round(productSubtotal * PROMO_RATE) : 0;
  const free = productSubtotal >= FREE_SHIPPING_AT;
  const shipping = !hasProducts || free || opts.pickup ? 0 : SHIPPING_FLAT;
  // Rental deposits are authorisation holds and not taxed.
  const taxable = sum((l) => l.kind !== "rental") - discount;
  const tax = round(Math.max(0, taxable) * TAX_RATE);
  return {
    subtotal,
    productSubtotal,
    discount,
    shipping,
    tax,
    total: round(subtotal - discount + shipping + tax),
    hasProducts,
    toFreeShipping: Math.max(0, FREE_SHIPPING_AT - productSubtotal),
  };
}
