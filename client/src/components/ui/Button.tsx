import Link from "next/link";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

type Variant = "brass" | "ink" | "outline" | "outline-light" | "ghost" | "light";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold uppercase tracking-[0.08em] transition-[background-color,color,border-color,transform] duration-200 ease-out disabled:pointer-events-none disabled:opacity-50 active:translate-y-px";

const variants: Record<Variant, string> = {
  brass: "bg-brass text-ink hover:bg-brass-strong",
  ink: "bg-ink text-white hover:bg-graphite",
  outline: "border border-ink/80 text-ink hover:bg-ink hover:text-white",
  "outline-light": "border border-white/60 text-white hover:bg-white hover:text-ink",
  ghost: "text-ink hover:bg-ink/5",
  light: "bg-white text-ink hover:bg-bone",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-[11px] rounded-sm",
  md: "h-11 px-6 text-xs rounded-sm",
  lg: "h-14 px-8 text-[13px] rounded-sm",
};

export interface ButtonStyleProps {
  variant?: Variant;
  size?: Size;
  className?: string;
}

export const buttonClass = ({ variant = "brass", size = "md", className }: ButtonStyleProps = {}) =>
  cn(base, variants[variant], sizes[size], className);

export const Button = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & ButtonStyleProps>(
  ({ variant, size, className, type = "button", ...props }, ref) => (
    <button ref={ref} type={type} className={buttonClass({ variant, size, className })} {...props} />
  ),
);
Button.displayName = "Button";

export function ButtonLink({
  href,
  variant,
  size,
  className,
  children,
  ...props
}: React.ComponentProps<typeof Link> & ButtonStyleProps) {
  return (
    <Link href={href} className={buttonClass({ variant, size, className })} {...props}>
      {children}
    </Link>
  );
}
