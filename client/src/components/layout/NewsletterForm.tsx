"use client";

import { useState } from "react";

/** Phase 1: client-only confirmation. Phase 3 posts to the notifications API. */
export function NewsletterForm() {
  const [done, setDone] = useState(false);
  if (done) return <p className="text-sm text-brass">You&apos;re on the list. See you on the road.</p>;
  return (
    <form
      className="flex max-w-md gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setDone(true);
      }}
    >
      <label htmlFor="newsletter-email" className="sr-only">
        Email address
      </label>
      <input
        id="newsletter-email"
        type="email"
        required
        placeholder="you@example.com"
        className="h-11 min-w-0 flex-1 rounded-sm border border-white/15 bg-white/5 px-4 text-sm text-white placeholder:text-white/40 focus:border-brass focus:outline-none"
      />
      <button type="submit" className="h-11 rounded-sm bg-brass px-5 text-xs font-bold uppercase tracking-[0.1em] text-ink hover:bg-brass-strong">
        Subscribe
      </button>
    </form>
  );
}
