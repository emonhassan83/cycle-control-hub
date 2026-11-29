"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/** Keyword search that routes to `/parts?q=`. */
export function ShopSearch({ defaultValue = "", className }: { defaultValue?: string; className?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(defaultValue);

  return (
    <form
      role="search"
      aria-label="Search parts and gear"
      className={cn("flex w-full max-w-2xl gap-2", className)}
      onSubmit={(e) => {
        e.preventDefault();
        const q = value.trim();
        router.push(q ? `/parts?q=${encodeURIComponent(q)}` : "/parts");
      }}
    >
      <div className="relative flex-1">
        <label htmlFor="shop-search" className="sr-only">Search parts and gear</label>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          id="shop-search"
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Search brake pads, helmets, SKU…"
          className="field-light h-12 w-full pl-11"
        />
      </div>
      <button type="submit" className={buttonClass({ variant: "brass", size: "md", className: "h-12" })}>Search</button>
    </form>
  );
}
