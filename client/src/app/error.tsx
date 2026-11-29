"use client";

import { useEffect } from "react";

export default function GlobalRouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
      <p className="eyebrow text-brass-strong">Something went wrong</p>
      <h1 className="display mt-3 text-5xl">We hit a pothole.</h1>
      <p className="mt-3 max-w-md text-sm text-muted">
        The page failed to load. Try again, and if it keeps happening contact support{error.digest ? ` with reference ${error.digest}` : ""}.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 h-11 rounded-sm bg-ink px-6 text-xs font-bold uppercase tracking-[0.1em] text-white hover:bg-graphite"
      >
        Try again
      </button>
    </main>
  );
}
