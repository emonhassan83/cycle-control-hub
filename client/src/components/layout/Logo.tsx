import Link from "next/link";
import { cn } from "@/lib/utils";

/** CycleHub wordmark: a stylised wheel-and-road mark plus condensed type. */
export function Logo({ tone = "dark", className, href = "/" }: { tone?: "dark" | "light"; className?: string; href?: string }) {
  const text = tone === "light" ? "text-white" : "text-ink";
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5", className)} aria-label="CycleHub home">
      <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true">
        <circle cx="16" cy="16" r="13" fill="none" stroke="#c9a24a" strokeWidth="3" />
        <circle cx="16" cy="16" r="4" fill="#c9a24a" />
        <path d="M16 3v6M16 23v6M3 16h6M23 16h6" stroke="#c9a24a" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className={cn("display text-[26px] leading-none tracking-tight", text)}>
        Cycle<span className="text-brass">Hub</span>
      </span>
    </Link>
  );
}
