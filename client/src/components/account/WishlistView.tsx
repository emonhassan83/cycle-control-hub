"use client";

import Link from "next/link";
import { useState } from "react";
import { App, Switch } from "antd";
import { Heart, ShoppingBag, Trash2 } from "lucide-react";
import { Media } from "@/components/media/Media";
import { EmptyState } from "@/components/ui/primitives";
import { Button, buttonClass } from "@/components/ui/Button";
import { selectWishlist, addLine, toggleWishlist } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { formatPrice } from "@/lib/utils";

export interface WishItem {
  id: string;
  kind: "product" | "motorcycle";
  name: string;
  subtitle?: string;
  price: number;
  compareAt?: number;
  media: string;
  href: string;
}

export function WishlistView({ catalog }: { catalog: WishItem[] }) {
  const { message } = App.useApp();
  const dispatch = useAppDispatch();
  const ids = useAppSelector(selectWishlist);
  const [alerts, setAlerts] = useState<Record<string, boolean>>({});

  const items = ids.map((id) => catalog.find((c) => c.id === id)).filter((x): x is WishItem => !!x);

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Heart className="h-8 w-8" aria-hidden="true" />}
        title="Your wishlist is empty"
        description="Tap the heart on any part, gear or bike to save it here."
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
            {it.subtitle && <p className="text-xs text-muted">{it.subtitle}</p>}
            <p className="mt-2 text-sm">
              <span className="tabular font-bold">{formatPrice(it.price)}</span>
              {it.compareAt && <span className="ml-2 text-xs text-muted line-through">{formatPrice(it.compareAt)}</span>}
            </p>
            <label className="mt-3 flex items-center justify-between gap-2 text-xs text-muted">
              Price-drop alert
              <Switch size="small" checked={!!alerts[it.id]} onChange={(v) => setAlerts((a) => ({ ...a, [it.id]: v }))} aria-label={`Price drop alert for ${it.name}`} />
            </label>
            <div className="mt-4 flex gap-2">
              <Button
                variant="brass"
                size="sm"
                className="flex-1"
                onClick={() => {
                  dispatch(addLine({ id: `${it.kind}:${it.id}`, kind: it.kind, refId: it.id, title: it.name, subtitle: it.subtitle, unitPrice: it.price, quantity: 1, media: it.media }));
                  dispatch(toggleWishlist(it.id));
                  message.success("Moved to cart.");
                }}
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" /> Move to cart
              </Button>
              <Button variant="outline" size="sm" aria-label={`Remove ${it.name}`} onClick={() => dispatch(toggleWishlist(it.id))}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
