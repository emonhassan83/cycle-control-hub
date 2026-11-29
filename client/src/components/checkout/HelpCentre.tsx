"use client";

import { useId, useState } from "react";
import { Search } from "lucide-react";
import { FaqList, type Faq } from "./FaqList";

export interface FaqGroup {
  id: string;
  title: string;
  items: Faq[];
}

export function HelpCentre({ groups }: { groups: FaqGroup[] }) {
  const [query, setQuery] = useState("");
  const id = useId();
  const q = query.trim().toLowerCase();
  const filtered = groups
    .map((g) => ({ ...g, items: q ? g.items.filter((f) => `${f.q} ${f.a}`.toLowerCase().includes(q)) : g.items }))
    .filter((g) => g.items.length > 0);
  const count = filtered.reduce((n, g) => n + g.items.length, 0);

  return (
    <div>
      <div className="relative mx-auto max-w-2xl">
        <label htmlFor={id} className="sr-only">Search help articles</label>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          id={id}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search: deposit, shipping, cancellation…"
          className="field-light h-14 w-full !pl-12 text-base"
        />
      </div>
      <p className="mt-3 text-center text-sm text-muted" role="status" aria-live="polite">
        {q ? `${count} result${count === 1 ? "" : "s"} for “${query.trim()}”` : "Browse by topic below"}
      </p>

      {!q && (
        <nav aria-label="Help topics" className="mt-6 flex flex-wrap justify-center gap-2">
          {groups.map((g) => (
            <a key={g.id} href={`#${g.id}`} className="rounded-full border border-line bg-white px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.08em] hover:border-ink">
              {g.title}
            </a>
          ))}
        </nav>
      )}

      <div className="mx-auto mt-12 max-w-3xl space-y-12">
        {filtered.length === 0 && (
          <p className="rounded-md border border-dashed border-line p-10 text-center text-muted">
            No answers match your search. Try a different word, or contact us below.
          </p>
        )}
        {filtered.map((g) => (
          <section key={g.id} id={g.id} className="scroll-mt-28" aria-labelledby={`${g.id}-h`}>
            <h2 id={`${g.id}-h`} className="display mb-4 text-3xl">{g.title}</h2>
            <FaqList items={g.items} />
          </section>
        ))}
      </div>
    </div>
  );
}
