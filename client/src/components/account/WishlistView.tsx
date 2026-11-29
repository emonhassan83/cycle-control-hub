"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { App, InputNumber } from "antd";
import { Heart, ShoppingBag, Trash2 } from "lucide-react";
import { Media } from "@/components/media/Media";
import { EmptyState } from "@/components/ui/primitives";
import { Button, buttonClass } from "@/components/ui/Button";
import { removeWishlistItem, setWishlistAlert } from "@/lib/actions/account";
import { addLine } from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { formatPrice } from "@/lib/utils";

export interface WishItem {
  id: string;
  kind: "product" | "listing" | "model";
  refId: string;
  name: string;
  price: number | null;
  media: string;
  href: string;
  available: boolean;
  alertBelow: number | null;
}

export function WishlistView({ items }: { items: WishItem[] }) {
  const { message } = App.useApp();
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [, start] = useTransition();

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) message.error(r.error ?? "Something went wrong.");
      else {
        message.success(ok);
        router.refresh();
      }
    });

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Heart className="h-8 w-8" aria-hidden="true" />}
        title="Your wishlist is empty"
        description="Save parts, gear and bikes to track their price here."
        action={<Link href="/parts" className={buttonClass({ variant: "brass" })}>Browse parts</Link>}
      />
    );
  }

  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((it) => (
        <li key={it.id} className="flex flex-col overflow-hidden rounded-md border border-line bg-white">
          <Link href={it.href} className="relative block aspect-[4/3] overflow-hidden" aria-label={it.name}>
            <Media mediaKey={it.media} sizes="(min-width:1280px) 25vw, (min-width:640px) 45vw, 100vw" />
          </Link>
          <div className="flex flex-1 flex-col p-4">
            <Link href={it.href} className="text-sm font-semibold hover:text-brass-strong">{it.name}</Link>
            <p className="mt-2 text-sm">
              {it.price === null ? <span className="text-muted">Unavailable</span> : <span className="tabular font-bold">{it.kind === "model" ? "from " : ""}{formatPrice(it.price / 100)}</span>}
              {!it.available && it.price !== null && <span className="ml-2 text-xs text-muted">Not available</span>}
            </p>
            {it.kind !== "model" && (
              <label className="mt-3 flex items-center justify-between gap-2 text-xs text-muted">
                Alert me below ($)
                <InputNumber
                  size="small"
                  min={1}
                  className="!w-24"
                  defaultValue={it.alertBelow ? it.alertBelow / 100 : undefined}
                  placeholder="Off"
                  aria-label={`Price alert for ${it.name}`}
                  onBlur={(e) => {
                    const v = e.target.value ? Number(e.target.value) : null;
                    const cur = it.alertBelow ? it.alertBelow / 100 : null;
                    if (v !== cur) act(() => setWishlistAlert(it.id, v), v ? "Price alert set." : "Price alert cleared.");
                  }}
                />
              </label>
            )}
            <div className="mt-4 flex gap-2">
              {it.kind === "product" && it.price !== null && it.available && (
                <Button
                  variant="brass"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    dispatch(addLine({ id: `product:${it.refId}`, kind: "product", refId: it.refId, title: it.name, unitPrice: it.price! / 100, quantity: 1, media: it.media }));
                    act(() => removeWishlistItem(it.id), "Moved to cart.");
                  }}
                >
                  <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" /> Move to cart
                </Button>
              )}
              <Button variant="outline" size="sm" aria-label={`Remove ${it.name}`} onClick={() => act(() => removeWishlistItem(it.id), "Removed.")}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
