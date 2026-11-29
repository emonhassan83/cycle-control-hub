import Image from "next/image";
import {
  Backpack,
  BatteryCharging,
  CircleDot,
  Disc3,
  Droplet,
  Footprints,
  Hand,
  HardHat,
  Headphones,
  Lightbulb,
  Link2,
  type LucideIcon,
  MoveVertical,
  Shield,
  Shirt,
  Wind,
  Filter,
} from "lucide-react";
import { resolveMedia, type ProductArtKind } from "@/lib/media";
import { cn } from "@/lib/utils";
import { BikeArt } from "./BikeArt";
import { SceneArt } from "./SceneArt";

const productIcons: Record<ProductArtKind, LucideIcon> = {
  brake: Disc3,
  oil: Droplet,
  filter: Filter,
  exhaust: Wind,
  tire: CircleDot,
  chain: Link2,
  battery: BatteryCharging,
  light: Lightbulb,
  shock: MoveVertical,
  helmet: HardHat,
  jacket: Shirt,
  gloves: Hand,
  boots: Footprints,
  luggage: Backpack,
  protection: Shield,
  comms: Headphones,
};

interface MediaProps {
  mediaKey: string;
  className?: string;
  /** Background behind bike/product art. */
  tone?: "light" | "dark";
  /** Pass for above-the-fold photos. */
  priority?: boolean;
  sizes?: string;
  alt?: string;
}

/**
 * Renders the photo registered for a media key, or generated artwork when no
 * photo exists yet. Always fills its (relatively positioned) parent.
 */
export function Media({ mediaKey, className, tone = "light", priority, sizes = "100vw", alt }: MediaProps) {
  const entry = resolveMedia(mediaKey);
  const label = alt ?? entry.alt;

  if (entry.src) {
    return (
      <Image src={entry.src} alt={label} fill priority={priority} sizes={sizes} className={cn("object-cover", className)} />
    );
  }

  if (entry.kind === "scene") {
    return (
      <div className={cn("absolute inset-0", className)} role="img" aria-label={label}>
        <SceneArt variant={entry.variant} className="h-full w-full" />
      </div>
    );
  }

  const bg =
    tone === "dark"
      ? "bg-[radial-gradient(ellipse_at_50%_35%,#2a2e35_0%,#16181c_70%)]"
      : "bg-[radial-gradient(ellipse_at_50%_35%,#ffffff_0%,#ece6da_75%)]";

  if (entry.kind === "bike") {
    return (
      <div className={cn("absolute inset-0 flex items-center justify-center", bg, className)} role="img" aria-label={label}>
        <BikeArt category={entry.category} paint={entry.paint} className="h-[82%] w-[88%]" />
      </div>
    );
  }

  const Icon = productIcons[entry.art] ?? Disc3;
  return (
    <div className={cn("absolute inset-0 flex items-center justify-center", bg, className)} role="img" aria-label={label}>
      <Icon className={cn("h-1/3 w-1/3", tone === "dark" ? "text-brass" : "text-ink/70")} strokeWidth={1.1} />
    </div>
  );
}
