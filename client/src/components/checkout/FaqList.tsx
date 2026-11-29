import { Plus } from "lucide-react";

export interface Faq {
  q: string;
  a: string;
}

/** Accessible, JS-free accordion built on details/summary. */
export function FaqList({ items }: { items: Faq[] }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map((f) => (
        <details key={f.q} className="group py-1">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left text-base font-semibold text-ink [&::-webkit-details-marker]:hidden">
            {f.q}
            <Plus className="h-4 w-4 shrink-0 text-brass-strong transition-transform group-open:rotate-45" aria-hidden="true" />
          </summary>
          <p className="max-w-3xl pb-5 text-sm leading-relaxed text-muted">{f.a}</p>
        </details>
      ))}
    </div>
  );
}
