import type { ReactNode } from "react";
import Link from "next/link";
import { CalendarCheck2, CheckCircle2, GraduationCap, Sparkles } from "lucide-react";

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-cream-50">
      <div className="bg-school-pattern relative hidden w-[42%] flex-col justify-between overflow-hidden p-10 text-white lg:flex">
        <div className="absolute inset-0 opacity-15" style={{ backgroundImage: "radial-gradient(#ffffff 0.6px, transparent 0.6px)", backgroundSize: "24px 24px" }} />
        <Link href="/" className="relative flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gold-500 text-forest-950">
            <CalendarCheck2 className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-xl font-semibold">Skedul</div>
            <div className="text-[10px] uppercase tracking-[0.16em] text-forest-100/60">Timetable Studio</div>
          </div>
        </Link>
        <div className="relative max-w-md">
          <GraduationCap className="h-8 w-8 text-gold-500" />
          <h2 className="font-display mt-5 text-3xl font-semibold leading-tight">
            The calm way to build a school timetable.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-forest-100/80">
            Trusted workflow for Nigerian primary and secondary schools: teacher workloads, subject quotas,
            shared facilities, assembly and recess — solved together.
          </p>
          <ul className="mt-7 space-y-2.5 text-xs text-forest-100/85">
            <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-gold-500" /> Constraint-aware smart generation</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-gold-500" /> Live conflict detection & manual edits</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-gold-500" /> Multi-sheet Excel & CSV downloads</li>
          </ul>
        </div>
        <p className="relative text-[11px] text-forest-100/60">Built for First, Second & Third Term planning · 2026/2027</p>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Link href="/" className="inline-flex items-center gap-2 text-forest-900">
              <CalendarCheck2 className="h-6 w-6" />
              <span className="font-display text-xl font-semibold">Skedul</span>
            </Link>
          </div>
          <div className="rounded-2xl border border-cream-200 bg-white p-7 shadow-[0_12px_40px_rgba(15,61,46,0.07)] sm:p-8">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-forest-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-forest-800">
              <Sparkles className="h-3 w-3" /> School Workspace
            </div>
            <h1 className="font-display mt-4 text-2xl font-semibold text-forest-950">{title}</h1>
            <p className="mt-1 text-sm text-ink-500">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
          <div className="mt-5 text-center text-xs text-ink-500">{footer}</div>
        </div>
      </div>
    </div>
  );
}
