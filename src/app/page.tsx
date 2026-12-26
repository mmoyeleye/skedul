import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  Download,
  FileSpreadsheet,
  GraduationCap,
  Layers3,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { getAuthContext } from "@/lib/auth";
import { DemoButton } from "@/components/demo-button";
import { Badge } from "@/components/ui";

export const dynamic = "force-dynamic";

const PREVIEW = [
  { period: "08:00", mon: "Mathematics", tue: "English Lang.", wed: "Basic Science", thu: "Mathematics", fri: "ICT Lab", color: "bg-emerald-100 text-emerald-900" },
  { period: "08:40", mon: "English Lang.", tue: "Mathematics", wed: "Mathematics", thu: "Social Studies", fri: "French", color: "bg-sky-100 text-sky-900" },
  { period: "09:20", mon: "Basic Science", tue: "Civic Education", wed: "English Lang.", thu: "Basic Science", fri: "Mathematics", color: "bg-amber-100 text-amber-900" },
  { period: "10:00", mon: "FRENCH", tue: "Basic Tech", wed: "CRS / RME", thu: "English Lang.", fri: "PHE · Field", color: "bg-violet-100 text-violet-900" },
  { period: "RECESS", mon: "20 min break", tue: "20 min break", wed: "20 min break", thu: "20 min break", fri: "20 min break", color: "bg-cream-100 text-ink-500" },
  { period: "11:00", mon: "Agricultural Sci.", tue: "Computer Lab", wed: "Home Economics", thu: "Fine Art", fri: "Mathematics", color: "bg-teal-100 text-teal-900" },
];

const FEATURES = [
  {
    icon: <Sparkles className="h-5 w-5" />,
    title: "Constraint-aware smart engine",
    text: "Balances teacher specialties, weekly load caps, unavailable slots, double periods, shared labs and fixed lessons in seconds.",
  },
  {
    icon: <CalendarCheck2 className="h-5 w-5" />,
    title: "Built for Nigerian school life",
    text: "Assembly & devotion, recess after the 4th period, JSS/SS and Primary curricula, CRS/IRS, mother tongue and practical labs.",
  },
  {
    icon: <FileSpreadsheet className="h-5 w-5" />,
    title: "Detailed Excel spreadsheet output",
    text: "Download a multi-sheet .xlsx master grid, individual class sheets, teacher schedules and workload diagnostics — plus CSV.",
  },
  {
    icon: <ShieldCheck className="h-5 w-5" />,
    title: "Live conflict checking",
    text: "Instantly flags double-bookings, blocked slots, over-cap teachers and manual edits before you print or publish.",
  },
];

export default async function LandingPage() {
  const ctx = await getAuthContext();
  if (ctx) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-cream-50">
      {/* Top ribbon */}
      <div className="flex h-1.5">
        <div className="flex-1 bg-forest-800" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-forest-800" />
      </div>

      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-forest-900 text-gold-500">
            <CalendarCheck2 className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display text-xl font-semibold text-forest-950">Skedul</span>
            <span className="ml-2 hidden text-[11px] font-medium uppercase tracking-[0.14em] text-ink-500 sm:inline">
              Timetable Studio
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-ink-700 hover:bg-cream-100">
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-forest-900 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800"
          >
            Create school
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-school-pattern relative overflow-hidden text-white">
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(#ffffff 0.6px, transparent 0.6px)", backgroundSize: "22px 22px" }} />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-[1.05fr_1fr] lg:py-24">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-100">
              <GraduationCap className="h-3.5 w-3.5 text-gold-500" />
              For Primary & Secondary Schools in Nigeria
            </div>
            <h1 className="font-display mt-6 text-[clamp(2.4rem,5vw,4rem)] font-semibold leading-[1.06]">
              A smarter school timetable, <span className="text-gold-500">in minutes</span> — not weekends.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-forest-100/85">
              Plug in your classes, teachers, subjects, facilities and school rules. Skedul solves the timetable puzzle around
              every constraint and hands you a print-ready Excel spreadsheet for the entire term.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <DemoButton variant="gold" />
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
              >
                Set up your school <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-xs text-forest-100/75">
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-gold-500" /> No double-bookings</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-gold-500" /> Teacher load balance</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-gold-500" /> Editable & exportable</span>
            </div>
          </div>

          {/* Timetable preview card */}
          <div className="rounded-2xl border border-white/15 bg-white p-4 shadow-2xl sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest-700">Greenfield College · JSS 1A</p>
                <p className="font-display text-lg font-semibold text-forest-950">First Term Master Timetable</p>
              </div>
              <Badge tone="forest"><CheckCircle2 className="h-3 w-3" /> Conflict-free</Badge>
            </div>
            <div className="overflow-x-auto rounded-xl border border-cream-200">
              <table className="w-full min-w-[480px] text-left text-[11px]">
                <thead className="bg-forest-50 text-forest-900">
                  <tr>
                    <th className="px-2 py-2 font-semibold">Time</th>
                    {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => (
                      <th key={d} className="px-2 py-2 font-semibold">{d}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PREVIEW.map((row, i) => (
                    <tr key={i} className="border-t border-cream-100">
                      <td className="px-2 py-1.5 font-semibold tabular-nums text-ink-500">{row.period}</td>
                      {[row.mon, row.tue, row.wed, row.thu, row.fri].map((cell, j) => (
                        <td key={j} className="p-1">
                          <div className={`rounded-md px-1.5 py-1.5 font-medium ${row.color}`}>{cell}</div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-ink-500">
              <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" /> 8 periods · 40 mins · Recess after P4</span>
              <span className="inline-flex items-center gap-1 font-semibold text-forest-800"><Download className="h-3.5 w-3.5" /> .xlsx / .csv</span>
            </div>
          </div>
        </div>
      </section>

      {/* Feature grid */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-700">Everything a school needs</p>
          <h2 className="font-display mt-2 text-3xl font-semibold text-forest-950 sm:text-4xl">
            From messy requirements to a clean term plan
          </h2>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl border border-cream-200 bg-white p-5 shadow-sm">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-forest-100 text-forest-800">{f.icon}</div>
              <h3 className="font-display mt-4 text-base font-semibold text-forest-950">{f.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-ink-500">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Workflow */}
      <section className="border-y border-cream-200 bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-14 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-700">How it works</p>
            <h2 className="font-display mt-2 text-3xl font-semibold text-forest-950">Four steps to a finished timetable</h2>
            <div className="mt-6 space-y-4">
              {[
                { n: "01", icon: <Layers3 className="h-4 w-4" />, title: "Plug in your school data", text: "Set terms, periods, break time, classes, arms, subjects and room capacities." },
                { n: "02", icon: <UsersRound className="h-4 w-4" />, title: "Assign teachers & constraints", text: "Match subject specialists, weekly period quotas, max loads, unavailable slots and assembly." },
                { n: "03", icon: <Sparkles className="h-4 w-4" />, title: "Generate smartly", text: "Our solver searches for a balanced, conflict-free schedule and reports any gaps honestly." },
                { n: "04", icon: <BookOpenCheck className="h-4 w-4" />, title: "Fine-tune & export", text: "Lock, swap or edit any cell with live conflict checks, then download your Excel spreadsheet." },
              ].map((step) => (
                <div key={step.n} className="flex gap-3.5">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-forest-100 text-forest-800">{step.icon}</div>
                  <div>
                    <p className="text-sm font-semibold text-forest-950"><span className="mr-1.5 text-gold-600">{step.n}</span>{step.title}</p>
                    <p className="mt-0.5 text-xs text-ink-500">{step.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl bg-school-pattern p-7 text-white">
            <LockKeyhole className="h-7 w-7 text-gold-500" />
            <h3 className="font-display mt-4 text-2xl font-semibold">Your school&apos;s data, kept to itself.</h3>
            <p className="mt-2 text-sm leading-relaxed text-forest-100/80">
              Each school signs into its own private workspace. Staff, class allocations, constraints and generated timetables
              are stored securely in PostgreSQL and only visible to that school&apos;s account.
            </p>
            <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/15 pt-5 text-center">
              <div><p className="font-display text-2xl font-semibold text-gold-500">5–6</p><p className="text-[11px] text-forest-100/70">Days / week</p></div>
              <div><p className="font-display text-2xl font-semibold text-gold-500">4–12</p><p className="text-[11px] text-forest-100/70">Periods / day</p></div>
              <div><p className="font-display text-2xl font-semibold text-gold-500">.xlsx</p><p className="text-[11px] text-forest-100/70">Excel export</p></div>
            </div>
            <div className="mt-6">
              <DemoButton variant="gold" label="Try the sample school now" />
            </div>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-6 py-8 text-xs text-ink-500 sm:flex-row">
        <p>© {new Date().getFullYear()} Skedul · Smart school timetable scheduling for Nigerian schools.</p>
        <div className="flex items-center gap-4">
          <Link href="/login" className="hover:text-forest-800">Sign in</Link>
          <Link href="/register" className="hover:text-forest-800">Create account</Link>
        </div>
      </footer>
    </div>
  );
}
