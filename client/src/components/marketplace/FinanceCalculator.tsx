"use client";

import { useId, useState } from "react";
import { formatPrice } from "@/lib/utils";

const terms = [24, 36, 48, 60, 72, 84];

export function monthlyPayment(principal: number, aprPct: number, months: number) {
  if (principal <= 0) return 0;
  const r = aprPct / 100 / 12;
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
}

export function FinanceCalculator({ price }: { price: number }) {
  const uid = useId();
  const [down, setDown] = useState(Math.round((price * 0.1) / 100) * 100);
  const [apr, setApr] = useState(7.9);
  const [term, setTerm] = useState(60);

  const safeDown = Math.min(Math.max(down, 0), price);
  const financed = price - safeDown;
  const payment = monthlyPayment(financed, Math.max(apr, 0), term);
  const total = payment * term;

  const field = "h-11 w-full rounded-sm border border-line bg-white px-3 text-sm tabular focus:border-ink";
  const label = "eyebrow mb-2 block text-muted";

  return (
    <section aria-labelledby={`${uid}-h`} className="rounded-md border border-line bg-white p-6">
      <h2 id={`${uid}-h`} className="text-lg font-bold">Finance estimate</h2>
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={`${uid}-down`} className={label}>Down payment ($)</label>
          <input id={`${uid}-down`} type="number" min={0} max={price} step={100} inputMode="numeric" className={field} value={Number.isNaN(down) ? "" : down} onChange={(e) => setDown(e.target.valueAsNumber)} />
        </div>
        <div>
          <label htmlFor={`${uid}-apr`} className={label}>APR (%)</label>
          <input id={`${uid}-apr`} type="number" min={0} max={30} step={0.1} inputMode="decimal" className={field} value={Number.isNaN(apr) ? "" : apr} onChange={(e) => setApr(e.target.valueAsNumber)} />
        </div>
        <div>
          <label htmlFor={`${uid}-term`} className={label}>Term</label>
          <select id={`${uid}-term`} className={field} value={term} onChange={(e) => setTerm(Number(e.target.value))}>
            {terms.map((t) => <option key={t} value={t}>{t} months</option>)}
          </select>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4 rounded-sm bg-bone p-4" aria-live="polite">
        <div>
          <p className="text-xs uppercase tracking-[0.1em] text-muted">Estimated monthly payment</p>
          <p className="tabular text-3xl font-bold">{formatPrice(Math.round(payment))}<span className="text-sm font-medium text-muted"> / mo</span></p>
        </div>
        <dl className="text-right text-xs text-muted">
          <div><dt className="inline">Financed: </dt><dd className="tabular inline font-semibold text-ink">{formatPrice(financed)}</dd></div>
          <div><dt className="inline">Total of payments: </dt><dd className="tabular inline font-semibold text-ink">{formatPrice(Math.round(total))}</dd></div>
        </dl>
      </div>
      <p className="mt-3 text-xs text-muted">Estimate only. Actual rate, term and approval depend on the lender and your credit. Taxes and fees not included.</p>
    </section>
  );
}
