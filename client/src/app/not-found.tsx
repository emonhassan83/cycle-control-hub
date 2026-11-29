import Link from "next/link";
import { Logo } from "@/components/layout/Logo";
import { Media } from "@/components/media/Media";

export default function NotFound() {
  return (
    <main className="grain relative flex min-h-screen flex-col overflow-hidden bg-asphalt text-white">
      <Media mediaKey="scene-desert" className="opacity-50" />
      <div className="absolute inset-0 bg-gradient-to-t from-asphalt via-asphalt/60 to-asphalt/30" />
      <div className="container-page relative py-8">
        <Logo tone="light" />
      </div>
      <div className="container-page relative flex flex-1 flex-col justify-center pb-24">
        <p className="eyebrow text-brass">Error 404</p>
        <h1 className="display mt-4 max-w-3xl text-6xl sm:text-8xl">Wrong turn.</h1>
        <p className="mt-5 max-w-md text-white/75">The page you&apos;re looking for has moved or never existed. Let&apos;s get you back on the road.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/" className="inline-flex h-11 items-center rounded-sm bg-brass px-6 text-xs font-bold uppercase tracking-[0.1em] text-ink hover:bg-brass-strong">
            Back home
          </Link>
          <Link href="/rentals" className="inline-flex h-11 items-center rounded-sm border border-white/60 px-6 text-xs font-bold uppercase tracking-[0.1em] hover:bg-white hover:text-ink">
            Browse rentals
          </Link>
        </div>
      </div>
    </main>
  );
}
