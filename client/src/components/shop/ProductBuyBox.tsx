"use client";

import { useState } from "react";
import { RotateCcw, Truck } from "lucide-react";
import { AddToCartButton, WishlistButton } from "@/components/commerce/actions";
import { cn } from "@/lib/utils";
import { selectWishlist } from "@/store";
import { useAppSelector } from "@/store/hooks";
import type { Brand, Product } from "@/types";
import { QuantityStepper } from "./QuantityStepper";

export function ProductBuyBox({ product, brand }: { product: Product; brand?: Brand }) {
  const [qty, setQty] = useState(1);
  const saved = useAppSelector(selectWishlist).includes(product.id);
  const out = product.stock === "out_of_stock";
  return (
    <div>
      <div className="flex flex-wrap items-stretch gap-3">
        <QuantityStepper value={qty} onChange={setQty} />
        <AddToCartButton
          size="lg"
          className="min-w-0 flex-1"
          disabled={out}
          label={product.stock === "backorder" ? "Backorder" : "Add to cart"}
          line={{
            id: `product:${product.id}`,
            kind: "product",
            refId: product.id,
            title: product.name,
            subtitle: brand?.name,
            unitPrice: product.price,
            quantity: qty,
            media: product.media,
          }}
        />
        <WishlistButton id={product.id} className={cn("h-14 w-14 rounded-sm border border-line bg-white shadow-none", saved && "border-signal/40")} />
      </div>
      <ul className="mt-6 grid gap-3 border-t border-line pt-6 text-sm">
        <li className="flex items-start gap-3">
          <Truck className="mt-0.5 h-4 w-4 shrink-0 text-brass-strong" aria-hidden="true" />
          <span><strong>Free shipping</strong> on orders over $99. Most orders ship within 1 business day.</span>
        </li>
        <li className="flex items-start gap-3">
          <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-brass-strong" aria-hidden="true" />
          <span><strong>30-day returns</strong> on unused items in original packaging.</span>
        </li>
      </ul>
    </div>
  );
}
