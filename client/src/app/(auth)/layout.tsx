import { Logo } from "@/components/layout/Logo";
import { Media } from "@/components/media/Media";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[1fr_1.1fr]">
      <aside className="grain relative hidden overflow-hidden bg-asphalt text-white lg:block">
        <Media mediaKey="scene-desert" className="opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-t from-asphalt via-asphalt/40 to-asphalt/60" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Logo tone="light" />
          <div>
            <p className="eyebrow text-brass">One account</p>
            <p className="display mt-3 max-w-md text-6xl">Rentals, bikes, parts and service.</p>
            <p className="mt-4 max-w-sm text-white/70">Track rentals and orders, save your bikes to My Garage and get maintenance reminders.</p>
          </div>
        </div>
      </aside>
      <main className="flex min-w-0 flex-col bg-paper">
        <div className="flex h-16 items-center px-6 lg:hidden">
          <Logo />
        </div>
        <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </main>
    </div>
  );
}
