/**
 * Media registry. Every image in the UI is referenced by a MediaKey.
 *
 * Phase 1 has no licensed photography yet, so keys resolve to generated SVG
 * artwork (src/components/media/art). When owner/stock media is uploaded to
 * Cloudinary, add `src` (and `credit`) to the matching entry and every usage
 * switches to the photo automatically. Record credits in public/media/CREDITS.md.
 */
import type { MotorcycleCategory } from "@/types";

export type SceneVariant = "mountains" | "desert" | "coast" | "forest" | "keys" | "dusk" | "workshop";
export type ProductArtKind =
  | "brake" | "oil" | "filter" | "exhaust" | "tire" | "chain" | "battery" | "light" | "shock"
  | "helmet" | "jacket" | "gloves" | "boots" | "luggage" | "protection" | "comms";

export type MediaEntry =
  | { kind: "scene"; variant: SceneVariant; src?: string; alt: string; credit?: string }
  | { kind: "bike"; category: MotorcycleCategory; paint: string; src?: string; alt: string; credit?: string }
  | { kind: "product"; art: ProductArtKind; src?: string; alt: string; credit?: string };

const paints: Record<string, string> = {
  blue: "#2f5fa8",
  red: "#b3261e",
  graphite: "#3b4049",
  sand: "#cdbb93",
  black: "#17191d",
  pearl: "#e8e4da",
  green: "#5d9a2c",
  cyan: "#1f6f83",
  olive: "#6d6a4f",
  orange: "#e0661b",
};

const bikeCategories: Record<string, MotorcycleCategory> = {
  adventure: "adventure",
  touring: "touring",
  cruiser: "cruiser",
  sport: "sport",
  naked: "naked",
  scrambler: "scrambler",
  dualsport: "dual-sport",
  electric: "electric",
};

const sceneAlt: Record<SceneVariant, string> = {
  mountains: "Mountain pass at dusk",
  desert: "Desert highway under a low sun",
  coast: "Coastal highway above the ocean",
  forest: "Layered forested ridgelines",
  keys: "Bridge across turquoise water",
  dusk: "Open road at dusk",
  workshop: "Service workshop",
};

/**
 * Home hero background video. Set `src` to a Cloudinary MP4/WebM URL once the
 * owner supplies footage; until then the hero uses animated scene artwork.
 */
export const heroVideo: { src: string; poster?: string } | null = null;

export function resolveMedia(key: string): MediaEntry {
  const [type, a, b] = key.split("-");

  if (type === "scene") {
    const variant = (a as SceneVariant) in sceneAlt ? (a as SceneVariant) : "dusk";
    return { kind: "scene", variant, alt: sceneAlt[variant] };
  }

  if (type === "bike") {
    const category = bikeCategories[a] ?? "adventure";
    const paint = paints[b] ?? paints.graphite;
    return { kind: "bike", category, paint, alt: `${category} motorcycle` };
  }

  const art = (a as ProductArtKind) ?? "brake";
  return { kind: "product", art, alt: `${art} product` };
}
