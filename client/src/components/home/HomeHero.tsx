"use client";

import { useRouter } from "next/navigation";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, useState, useSyncExternalStore } from "react";
import { ArrowDown, Bike, KeyRound, Search, Wrench } from "lucide-react";
import { VehicleSelector } from "@/components/commerce/VehicleSelector";
import { SceneArt } from "@/components/media/SceneArt";
import { buttonClass } from "@/components/ui/Button";
import { heroVideo } from "@/lib/media";
import { cn } from "@/lib/utils";
import type { Branch, Make } from "@/types";

type Tab = "rent" | "buy" | "parts";

const tabs: { id: Tab; label: string; icon: typeof KeyRound }[] = [
  { id: "rent", label: "Rent", icon: KeyRound },
  { id: "buy", label: "Buy", icon: Bike },
  { id: "parts", label: "Parts", icon: Wrench },
];

const noopSubscribe = () => () => {};

const isoDay = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

export function HomeHero({ branches, makes }: { branches: Branch[]; makes: Make[] }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const bgY = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "18%"]);
  const fade = useTransform(scrollYProgress, [0, 0.6], [1, reduce ? 1 : 0]);
  const [tab, setTab] = useState<Tab>("rent");

  return (
    <section ref={ref} className="grain relative flex min-h-[100svh] flex-col overflow-hidden bg-asphalt text-white">
      {/* background */}
      <motion.div className="absolute inset-0" style={{ y: bgY }}>
        {heroVideo ? (
          <video className="h-full w-full object-cover" autoPlay muted loop playsInline preload="metadata" poster={heroVideo.poster}>
            <source src={heroVideo.src} />
          </video>
        ) : (
          <div className="h-full w-full motion-safe:animate-kenburns">
            <SceneArt variant="mountains" className="h-full w-full" />
          </div>
        )}
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-b from-asphalt/70 via-asphalt/20 to-asphalt" />
      <div className="absolute inset-0 bg-gradient-to-r from-asphalt/80 via-transparent to-transparent" />

      <motion.div style={{ opacity: fade }} className="container-page relative flex flex-1 flex-col justify-end pb-10 pt-32 lg:justify-center lg:pb-16 lg:pt-40">
        <motion.p
          className="eyebrow text-brass"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          Rentals · Motorcycles · Parts · Service
        </motion.p>
        <h1 className="display mt-5 max-w-5xl text-[15vw] sm:text-7xl lg:text-[8.5rem]">
          {["The road is", "calling."].map((line, i) => (
            <span key={line} className="block overflow-hidden pb-1">
              <motion.span
                className={cn("block", i === 1 && "text-brass")}
                initial={{ y: "105%" }}
                animate={{ y: 0 }}
                transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.2 + i * 0.12 }}
              >
                {line}
              </motion.span>
            </span>
          ))}
        </h1>
        <motion.p
          className="mt-6 max-w-xl text-base text-white/80 sm:text-lg"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.6 }}
        >
          Premium bikes in five riding regions, a marketplace of new and certified motorcycles, and parts matched to the bike you ride.
        </motion.p>

        {/* search panel */}
        <motion.div
          className="mt-10 w-full max-w-4xl rounded-md border border-white/10 bg-asphalt/70 p-2 shadow-2xl backdrop-blur-md"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.7 }}
        >
          <div role="tablist" aria-label="What are you looking for?" className="flex gap-1 p-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                type="button"
                id={`hero-tab-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls={`hero-panel-${t.id}`}
                onClick={() => setTab(t.id)}
                className={cn(
                  "relative inline-flex h-10 items-center gap-2 rounded-sm px-4 text-xs font-bold uppercase tracking-[0.12em] transition-colors",
                  tab === t.id ? "text-ink" : "text-white/70 hover:text-white",
                )}
              >
                {tab === t.id && (
                  <motion.span layoutId="hero-tab" className="absolute inset-0 rounded-sm bg-brass" transition={{ type: "spring", bounce: 0.15, duration: 0.5 }} />
                )}
                <t.icon className="relative h-4 w-4" aria-hidden="true" />
                <span className="relative">{t.label}</span>
              </button>
            ))}
          </div>
          <div className="p-3" role="tabpanel" id={`hero-panel-${tab}`} aria-labelledby={`hero-tab-${tab}`}>
            {tab === "rent" && <RentSearch branches={branches} />}
            {tab === "buy" && <BuySearch />}
            {tab === "parts" && <VehicleSelector makes={makes} tone="dark" submitLabel="Find parts" />}
          </div>
        </motion.div>
      </motion.div>

      <div className="container-page relative hidden pb-8 lg:block">
        <a href="#featured" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-white/60 hover:text-white">
          <ArrowDown className="h-4 w-4 motion-safe:animate-bounce" aria-hidden="true" /> Explore
        </a>
      </div>
    </section>
  );
}

function RentSearch({ branches }: { branches: Branch[] }) {
  const router = useRouter();
  const [location, setLocation] = useState("");
  // Default dates only exist on the client, so server (UTC) and browser (local) renders match.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [startState, setStart] = useState<string | null>(null);
  const [endState, setEnd] = useState<string | null>(null);
  const start = startState ?? (mounted ? isoDay(7) : "");
  const end = endState ?? (mounted ? isoDay(10) : "");

  return (
    <form
      className="grid grid-cols-1 gap-2 sm:grid-cols-[1.3fr_1fr_1fr_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        const q = new URLSearchParams();
        if (location) q.set("location", location);
        if (start) q.set("start", start);
        if (end) q.set("end", end);
        router.push(`/rentals?${q.toString()}`);
      }}
    >
      <label className="sr-only" htmlFor="hero-location">Pickup location</label>
      <select id="hero-location" className="field-dark h-12" value={location} onChange={(e) => setLocation(e.target.value)}>
        <option value="">All locations</option>
        {branches.map((b) => (
          <option key={b.id} value={b.slug}>{b.city}, {b.state}</option>
        ))}
      </select>
      <label className="sr-only" htmlFor="hero-start">Pickup date</label>
      <input id="hero-start" type="date" className="field-dark h-12" value={start} min={start ? isoDay(1) : undefined} onChange={(e) => { setStart(e.target.value); if (e.target.value >= end) setEnd(e.target.value); }} />
      <label className="sr-only" htmlFor="hero-end">Return date</label>
      <input id="hero-end" type="date" className="field-dark h-12" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
      <button type="submit" className={buttonClass({ variant: "brass", className: "h-12" })}>
        <Search className="h-4 w-4" aria-hidden="true" /> Find a bike
      </button>
    </form>
  );
}

function BuySearch() {
  const router = useRouter();
  const [condition, setCondition] = useState("");
  const [category, setCategory] = useState("");
  const [max, setMax] = useState("");
  return (
    <form
      className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]"
      onSubmit={(e) => {
        e.preventDefault();
        const q = new URLSearchParams();
        if (condition) q.set("condition", condition);
        if (category) q.set("category", category);
        if (max) q.set("maxPrice", max);
        router.push(`/motorcycles${q.size ? `?${q.toString()}` : ""}`);
      }}
    >
      <label className="sr-only" htmlFor="hero-condition">Condition</label>
      <select id="hero-condition" className="field-dark h-12" value={condition} onChange={(e) => setCondition(e.target.value)}>
        <option value="">New &amp; used</option>
        <option value="new">New</option>
        <option value="used">Used &amp; certified</option>
      </select>
      <label className="sr-only" htmlFor="hero-category">Style</label>
      <select id="hero-category" className="field-dark h-12" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">Any style</option>
        {["adventure", "touring", "cruiser", "sport", "naked", "scrambler", "dual-sport", "electric"].map((c) => (
          <option key={c} value={c}>{c.replace("-", " ").replace(/\b\w/g, (s) => s.toUpperCase())}</option>
        ))}
      </select>
      <label className="sr-only" htmlFor="hero-max">Max price</label>
      <select id="hero-max" className="field-dark h-12" value={max} onChange={(e) => setMax(e.target.value)}>
        <option value="">Any price</option>
        <option value="10000">Under $10,000</option>
        <option value="15000">Under $15,000</option>
        <option value="20000">Under $20,000</option>
        <option value="30000">Under $30,000</option>
      </select>
      <button type="submit" className={buttonClass({ variant: "brass", className: "h-12" })}>
        <Search className="h-4 w-4" aria-hidden="true" /> Browse bikes
      </button>
    </form>
  );
}
