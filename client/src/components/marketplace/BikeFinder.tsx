"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { Media } from "@/components/media/Media";
import { Button, ButtonLink } from "@/components/ui/Button";
import { cn, formatPrice, titleCase } from "@/lib/utils";
import type { MotorcycleCategory, MotorcycleModel } from "@/types";
import type { ModelOffer } from "./offers";

type Answers = {
  style?: string;
  experience?: string;
  mode?: "buy" | "rent";
  budget?: string;
  height?: string;
  passenger?: string;
};

interface Option { value: string; label: string; hint?: string }
interface Step { key: keyof Answers; title: string; options: (a: Answers) => Option[] }

const steps: Step[] = [
  {
    key: "style",
    title: "What kind of riding do you have in mind?",
    options: () => [
      { value: "touring", label: "Long-distance touring", hint: "Comfort, luggage, big miles" },
      { value: "adventure", label: "Adventure & mixed roads", hint: "Tarmac, gravel and detours" },
      { value: "sport", label: "Sport & canyon carving", hint: "Speed, grip, thrills" },
      { value: "cruiser", label: "Relaxed cruising", hint: "Low, loud and laid back" },
      { value: "city", label: "Commuting & city", hint: "Light, agile, easy" },
    ],
  },
  {
    key: "experience",
    title: "How much riding experience do you have?",
    options: () => [
      { value: "beginner", label: "Beginner", hint: "Under 2 years" },
      { value: "intermediate", label: "Intermediate", hint: "2 to 5 years" },
      { value: "expert", label: "Experienced", hint: "5+ years, comfortable with power" },
    ],
  },
  {
    key: "mode",
    title: "Are you looking to buy or rent?",
    options: () => [
      { value: "buy", label: "Buy", hint: "New, used or certified" },
      { value: "rent", label: "Rent", hint: "For a day, a week or a trip" },
    ],
  },
  {
    key: "budget",
    title: "What is your budget?",
    options: (a) =>
      a.mode === "rent"
        ? [
            { value: "low", label: "Up to $130 / day" },
            { value: "mid", label: "$130 to $190 / day" },
            { value: "high", label: "$190+ / day" },
            { value: "any", label: "Flexible" },
          ]
        : [
            { value: "low", label: "Up to $12,000" },
            { value: "mid", label: "$12,000 to $22,000" },
            { value: "high", label: "$22,000+" },
            { value: "any", label: "Flexible" },
          ],
  },
  {
    key: "height",
    title: "How tall are you?",
    options: () => [
      { value: "short", label: "Under 5'7\" (170 cm)", hint: "Prefer a lower seat" },
      { value: "mid", label: "5'7\" to 5'11\"", hint: "Most seats work" },
      { value: "tall", label: "Over 5'11\" (180 cm)", hint: "Taller seats are fine" },
    ],
  },
  {
    key: "passenger",
    title: "Will you ride with a passenger?",
    options: () => [
      { value: "often", label: "Yes, often" },
      { value: "sometimes", label: "Sometimes" },
      { value: "never", label: "Solo only" },
    ],
  },
];

const styleWeights: Record<string, Partial<Record<MotorcycleCategory, number>>> = {
  touring: { touring: 1, adventure: 0.75, cruiser: 0.5 },
  adventure: { adventure: 1, "dual-sport": 0.8, touring: 0.5, scrambler: 0.5 },
  sport: { sport: 1, naked: 0.75, electric: 0.3 },
  cruiser: { cruiser: 1, touring: 0.6, scrambler: 0.4 },
  city: { naked: 0.9, electric: 1, scrambler: 0.7, "dual-sport": 0.6 },
};

const budgetRange = (mode: "buy" | "rent", b: string): [number, number] => {
  const cuts = mode === "rent" ? [130, 190] : [12000, 22000];
  if (b === "low") return [0, cuts[0]];
  if (b === "mid") return [cuts[0], cuts[1]];
  if (b === "high") return [cuts[1], Infinity];
  return [0, Infinity];
};

interface Result { model: MotorcycleModel; score: number; reasons: string[]; offer: ModelOffer }

function rank(models: MotorcycleModel[], offers: Record<string, ModelOffer>, a: Answers): Result[] {
  const mode = a.mode ?? "buy";
  const out: Result[] = [];
  for (const m of models) {
    const offer = offers[m.id] ?? {};
    const price = mode === "rent" ? offer.rentFrom : offer.buyFrom;
    if (price === undefined) continue;
    const reasons: string[] = [];
    let score = 0;

    // style (40)
    const sw = styleWeights[a.style ?? ""]?.[m.category] ?? 0;
    score += sw * 40;
    if (sw >= 0.75) reasons.push(`A ${m.category.replace("-", " ")} bike, a strong fit for ${a.style === "city" ? "city riding" : a.style + " riding"}`);
    else if (sw > 0) reasons.push(`Can handle ${a.style} riding, though it is not its sweet spot`);

    // experience (20)
    const heavy = m.specs.powerHp > 120 || m.specs.wetWeightKg > 260;
    const mild = m.specs.powerHp <= 100 && m.specs.wetWeightKg <= 240;
    if (a.experience === "beginner") {
      score += mild ? 20 : heavy ? 0 : 10;
      if (mild) reasons.push(`Approachable: ${m.specs.powerHp} hp and ${m.specs.wetWeightKg} kg`);
      else if (heavy) reasons.push("Powerful and heavy for a newer rider");
    } else if (a.experience === "intermediate") {
      score += m.specs.powerHp > 160 ? 10 : 18;
    } else {
      score += m.specs.powerHp >= 100 ? 20 : 12;
      if (m.specs.powerHp >= 140) reasons.push(`${m.specs.powerHp} hp for experienced hands`);
    }

    // budget (15)
    const [lo, hi] = budgetRange(mode, a.budget ?? "any");
    if (price >= lo && price <= hi) {
      score += 15;
      if (a.budget !== "any") reasons.push(`Within budget from ${formatPrice(price)}${mode === "rent" ? "/day" : ""}`);
    } else {
      const gap = price < lo ? lo - price : price - hi;
      score += Math.max(0, 15 - (gap / (mode === "rent" ? 60 : 8000)) * 15);
    }

    // seat height (15)
    const target = a.height === "short" ? 800 : a.height === "mid" ? 835 : 880;
    const over = m.specs.seatHeightMm - target;
    if (a.height === "tall") score += 15;
    else score += over <= 0 ? 15 : Math.max(0, 15 - over / 2);
    if (a.height === "short" && over <= 10) reasons.push(`Low ${m.specs.seatHeightMm} mm seat, easier to flat-foot`);
    if (a.height === "short" && over > 40) reasons.push(`Tall ${m.specs.seatHeightMm} mm seat may be a stretch`);

    // passenger (10)
    const paxCat = m.category === "touring" || m.category === "cruiser" || m.category === "adventure";
    if (a.passenger === "never") score += 10;
    else {
      score += paxCat ? 10 : 3;
      if (paxCat) reasons.push("Roomy and stable with a passenger on board");
    }

    if (reasons.length === 0) reasons.push("A balanced all-rounder for your answers");
    out.push({ model: m, score: Math.round(Math.max(0, Math.min(100, score))), reasons: reasons.slice(0, 3), offer });
  }
  return out.sort((x, y) => y.score - x.score).slice(0, 5);
}

export function BikeFinder({ models, offers }: { models: MotorcycleModel[]; offers: Record<string, ModelOffer> }) {
  const [answers, setAnswers] = useState<Answers>({});
  const [index, setIndex] = useState(0);
  const done = index >= steps.length;
  const results = useMemo(() => (done ? rank(models, offers, answers) : []), [done, models, offers, answers]);

  const choose = (key: keyof Answers, value: string) => {
    setAnswers((a) => ({ ...a, [key]: value }));
    setIndex((i) => i + 1);
  };

  if (!done) {
    const step = steps[index];
    const options = step.options(answers);
    return (
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-[0.1em] text-muted">
          <span>Step {index + 1} of {steps.length}</span>
          {index > 0 && (
            <button type="button" onClick={() => setIndex((i) => i - 1)} className="inline-flex items-center gap-1 hover:text-ink">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back
            </button>
          )}
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={index}>
          <div className="h-full bg-brass transition-[width] duration-300" style={{ width: `${(index / steps.length) * 100}%` }} />
        </div>
        <fieldset className="mt-8">
          <legend className="display text-3xl sm:text-4xl">{step.title}</legend>
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {options.map((o) => {
              const selected = answers[step.key] === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => choose(step.key, o.value)}
                  aria-pressed={selected}
                  className={cn("rounded-md border bg-white p-5 text-left transition-colors hover:border-ink", selected ? "border-ink" : "border-line")}
                >
                  <span className="block font-bold">{o.label}</span>
                  {o.hint && <span className="mt-1 block text-sm text-muted">{o.hint}</span>}
                </button>
              );
            })}
          </div>
        </fieldset>
        <p className="mt-10 text-xs text-muted">This finder is rule-based: it scores every model against your answers with simple, transparent rules. No AI involved.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brass-strong">Your matches</p>
          <h2 className="display mt-2 text-4xl sm:text-5xl">
            {results.length > 0 ? `Top ${results.length} for you` : "No matches"}
          </h2>
        </div>
        <Button variant="outline" onClick={() => { setAnswers({}); setIndex(0); }}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> Start over
        </Button>
      </div>

      {results.length === 0 ? (
        <p className="mt-8 text-muted">Nothing is available to {answers.mode} right now. Try the other option.</p>
      ) : (
        <ol className="mt-8 space-y-5">
          {results.map((r, i) => (
            <li key={r.model.id} className="grid grid-cols-1 overflow-hidden rounded-md border border-line bg-white sm:grid-cols-[16rem_1fr]">
              <div className="relative aspect-[4/3] bg-bone sm:aspect-auto sm:min-h-44">
                <Media mediaKey={r.model.media} sizes="256px" />
                <span className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">{i + 1}</span>
              </div>
              <div className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="eyebrow text-muted">{r.model.year} · {r.model.make} · {titleCase(r.model.category)}</p>
                    <h3 className="text-xl font-bold">{r.model.model}</h3>
                  </div>
                  <p className="tabular rounded-sm bg-brass-soft px-2.5 py-1 text-sm font-bold text-[#6b5216]" aria-label={`${r.score} percent match`}>{r.score}% match</p>
                </div>
                <p className="mt-3 text-xs font-semibold uppercase tracking-[0.1em] text-muted">Why it matches</p>
                <ul className="mt-1.5 space-y-1 text-sm">
                  {r.reasons.map((x) => (
                    <li key={x} className="flex items-start gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brass" aria-hidden="true" /> {x}</li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap gap-3">
                  {r.offer.rentFrom !== undefined && (
                    <ButtonLink href={`/rentals/${r.model.slug}`} size="sm" variant={answers.mode === "rent" ? "brass" : "outline"}>Rent from {formatPrice(r.offer.rentFrom)}/day</ButtonLink>
                  )}
                  {r.offer.listingSlug && r.offer.buyFrom !== undefined && (
                    <ButtonLink href={`/motorcycles/${r.offer.listingSlug}`} size="sm" variant={answers.mode === "buy" ? "brass" : "outline"}>Buy from {formatPrice(r.offer.buyFrom)}</ButtonLink>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-8 text-xs text-muted">
        Rule-based matching: style (40), experience (20), budget (15), seat height (15) and passenger needs (10) add up to the score. No AI involved.{" "}
        <Link href="/compare" className="underline underline-offset-4 hover:text-ink">Compare bikes side by side</Link>.
      </p>
    </div>
  );
}
