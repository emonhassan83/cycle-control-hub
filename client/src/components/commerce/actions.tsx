"use client";

import { App } from "antd";
import { Check, GitCompareArrows, Heart, ShoppingBag } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { addLine, COMPARE_LIMIT, selectCompareIds, selectWishlist, toggleCompare, toggleWishlist } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { CartLine } from "@/types";

export function AddToCartButton({
  line,
  className,
  disabled,
  label = "Add to cart",
  size = "sm",
}: {
  line: CartLine;
  className?: string;
  disabled?: boolean;
  label?: string;
  size?: "sm" | "md" | "lg";
}) {
  const dispatch = useAppDispatch();
  const { message } = App.useApp();
  return (
    <button
      type="button"
      disabled={disabled}
      className={buttonClass({ variant: "ink", size, className })}
      onClick={() => {
        dispatch(addLine(line));
        message.success(`${line.title} added to cart`);
      }}
    >
      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
      {disabled ? "Unavailable" : label}
    </button>
  );
}

export function WishlistButton({ id, className }: { id: string; className?: string }) {
  const dispatch = useAppDispatch();
  const saved = useAppSelector(selectWishlist).includes(id);
  return (
    <button
      type="button"
      onClick={() => dispatch(toggleWishlist(id))}
      aria-pressed={saved}
      aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
      className={cn("flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur transition-colors hover:bg-white", className)}
    >
      <Heart className={cn("h-4 w-4", saved ? "fill-signal text-signal" : "text-ink")} />
    </button>
  );
}

export function CompareToggle({ modelId, className }: { modelId: string; className?: string }) {
  const dispatch = useAppDispatch();
  const ids = useAppSelector(selectCompareIds);
  const { message } = App.useApp();
  const active = ids.includes(modelId);
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => {
        if (!active && ids.length >= COMPARE_LIMIT) {
          message.info(`You can compare up to ${COMPARE_LIMIT} bikes.`);
          return;
        }
        dispatch(toggleCompare(modelId));
      }}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors",
        active ? "border-ink bg-ink text-white" : "border-line text-muted hover:border-ink hover:text-ink",
        className,
      )}
    >
      {active ? <Check className="h-3.5 w-3.5" /> : <GitCompareArrows className="h-3.5 w-3.5" />}
      Compare
    </button>
  );
}
