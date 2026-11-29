import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Media } from "@/components/media/Media";
import { cn } from "@/lib/utils";

export interface Crumb {
  label: string;
  href?: string;
}

/**
 * Dark intro band that starts every non-home public page. The site header
 * overlays it, so it reserves space for the header itself.
 */
export function PageIntro({
  eyebrow,
  title,
  description,
  crumbs,
  mediaKey,
  size = "md",
  children,
  className,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  crumbs?: Crumb[];
  mediaKey?: string;
  size?: "sm" | "md" | "lg";
  children?: React.ReactNode;
  className?: string;
}) {
  const pad = { sm: "pb-10 pt-28 lg:pt-36", md: "pb-14 pt-32 lg:pb-20 lg:pt-44", lg: "pb-20 pt-36 lg:pb-28 lg:pt-52" }[size];
  return (
    <section className={cn("grain relative overflow-hidden bg-asphalt text-white", pad, className)}>
      {mediaKey && (
        <>
          <Media mediaKey={mediaKey} className="opacity-60" />
          <div className="absolute inset-0 bg-gradient-to-r from-asphalt via-asphalt/80 to-asphalt/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-asphalt/90 to-transparent" />
        </>
      )}
      <div className="container-page relative">
        {crumbs && crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs text-white/60">
              <li>
                <Link href="/" className="hover:text-white">Home</Link>
              </li>
              {crumbs.map((c) => (
                <li key={c.label} className="flex items-center gap-1.5">
                  <ChevronRight className="h-3 w-3" aria-hidden="true" />
                  {c.href ? (
                    <Link href={c.href} className="hover:text-white">{c.label}</Link>
                  ) : (
                    <span aria-current="page" className="text-white/90">{c.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        {eyebrow && <p className="eyebrow mb-4 text-brass">{eyebrow}</p>}
        <h1 className="display max-w-4xl text-5xl sm:text-6xl lg:text-7xl">{title}</h1>
        {description && <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">{description}</p>}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  );
}
