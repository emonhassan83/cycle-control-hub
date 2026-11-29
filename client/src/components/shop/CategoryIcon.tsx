import {
  ArrowDownUp,
  BatteryCharging,
  Briefcase,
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
  Package,
  Shield,
  Shirt,
  Wind,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  disc: Disc3,
  droplet: Droplet,
  wind: Wind,
  "circle-dot": CircleDot,
  link: Link2,
  "battery-charging": BatteryCharging,
  lightbulb: Lightbulb,
  "arrow-down-up": ArrowDownUp,
  "hard-hat": HardHat,
  shirt: Shirt,
  hand: Hand,
  footprints: Footprints,
  briefcase: Briefcase,
  shield: Shield,
  headphones: Headphones,
};

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = icons[name] ?? Package;
  return <Icon className={className} aria-hidden="true" />;
}
