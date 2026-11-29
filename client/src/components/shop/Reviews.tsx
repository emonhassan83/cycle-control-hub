"use client";

import { useState } from "react";
import { Modal } from "antd";
import { BadgeCheck, Star } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { submitReview } from "@/lib/actions/storefront";
import { Rating } from "@/components/ui/primitives";
import { cn, formatDate } from "@/lib/utils";
import type { Review } from "@/types";

export function ReviewSummary({ rating, count, distribution }: { rating: number; count: number; distribution: Record<string, number> }) {
  const total = count || 1;
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-[auto_1fr] sm:items-center">
      <div className="text-center sm:text-left">
        <p className="display tabular text-6xl">{rating.toFixed(1)}</p>
        <Rating value={rating} className="mt-1" />
        <p className="mt-1 text-sm text-muted">{count} review{count === 1 ? "" : "s"}</p>
      </div>
      <ul className="grid gap-2" aria-label="Rating breakdown">
        {[5, 4, 3, 2, 1].map((s) => {
          const n = distribution[String(s)] ?? 0;
          const pct = Math.round((n / total) * 100);
          return (
            <li key={s} className="flex items-center gap-3 text-sm">
              <span className="tabular flex w-8 items-center gap-0.5 font-semibold">{s}<Star className="h-3 w-3 fill-brass text-brass" aria-hidden="true" /></span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-line" role="presentation">
                <span className="block h-full rounded-full bg-brass" style={{ width: `${pct}%` }} />
              </span>
              <span className="tabular w-9 text-right text-muted">{pct}%</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ReviewList({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) return <p className="text-sm text-muted">No written reviews yet. Be the first to share how it rides.</p>;
  return (
    <ul className="divide-y divide-line">
      {reviews.map((r) => (
        <li key={r.id} className="py-6 first:pt-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Rating value={r.rating} />
            <h3 className="font-semibold">{r.title}</h3>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink/80">{r.body}</p>
          <p className="mt-3 flex flex-wrap items-center gap-x-3 text-xs text-muted">
            <span className="font-semibold text-ink">{r.author}</span>
            <span>{formatDate(r.date)}</span>
            {r.verified && (
              <span className="inline-flex items-center gap-1 text-trail"><BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified purchase</span>
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function WriteReviewButton({
  productName,
  targetType = "product",
  targetId,
  signedIn,
  path,
}: {
  productName: string;
  targetType?: "product" | "model";
  targetId: string;
  signedIn: boolean;
  /** Page to refresh after submitting. */
  path: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [rating, setRating] = useState(0);

  const close = () => {
    setOpen(false);
    setDone(false);
    setRating(0);
  };

  if (!signedIn) return <ButtonLink href={`/login?next=${encodeURIComponent(path)}`} variant="outline">Sign in to review</ButtonLink>;

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>Write a review</Button>
      <Modal open={open} onCancel={close} footer={null} title={done ? "Thanks for your review" : `Review ${productName}`} destroyOnHidden>
        {done ? (
          <div className="py-4">
            <p className="text-sm text-muted">Your review was submitted. It may appear after a quick moderation check.</p>
            <Button className="mt-6" onClick={close}>Close</Button>
          </div>
        ) : (
          <form
            className="grid gap-4 pt-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (rating === 0) return;
              const f = new FormData(e.currentTarget);
              setBusy(true);
              setError("");
              const r = await submitReview({ targetType, targetId, rating, title: String(f.get("title")), body: String(f.get("body")), path });
              setBusy(false);
              if (r.ok) setDone(true);
              else setError(r.error);
            }}
          >
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Your rating</legend>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <button key={i} type="button" aria-label={`${i} star${i > 1 ? "s" : ""}`} aria-pressed={rating === i} onClick={() => setRating(i)} className="p-1">
                    <Star className={cn("h-7 w-7", i <= rating ? "fill-brass text-brass" : "text-ink/25")} />
                  </button>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="rv-title" className="mb-1 block text-sm font-semibold">Headline</label>
              <input id="rv-title" name="title" required className="field-light h-11 w-full" placeholder="Sum it up in a few words" />
            </div>
            <div>
              <label htmlFor="rv-body" className="mb-1 block text-sm font-semibold">Your review</label>
              <textarea id="rv-body" name="body" required rows={4} className="field-light w-full py-2" placeholder="How did it fit, feel and perform?" />
            </div>
            {error && <p role="alert" className="text-sm font-medium text-signal">{error}</p>}
            <Button type="submit" disabled={rating === 0 || busy}>{busy ? "Submitting…" : "Submit review"}</Button>
          </form>
        )}
      </Modal>
    </>
  );
}
