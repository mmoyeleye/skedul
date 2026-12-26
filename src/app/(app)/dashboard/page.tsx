import { Fragment } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CalendarRange,
  CheckCircle2,
  Clock3,
  Download,
  GraduationCap,
  Layers3,
  Plus,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { requirePageAuth } from "@/lib/auth";
import { getSchoolBundle } from "@/lib/data";
import { analyzeTimetable } from "@/lib/analyze";
import { DAYS, periodTime } from "@/lib/constants";
import { Badge, Button, Card, StatCard } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { user, school } = await requirePageAuth();
  const bundle = await getSchoolBundle(school.id);
  const s = bundle.school ?? school;
  const { classes, teachers, subjects, rooms, classSubjects, constraints, timetables, latestEntries } = bundle;
  const analysis = analyzeTimetable({
    entries: latestEntries,
    classes,
    teachers,
    rooms,
    subjects,
    constraints,
    periodsPerDay: s!.periodsPerDay,
  });
  const errors = analysis.conflicts.filter((c) => c.severity === "error").length;
  const warnings = analysis.conflicts.filter((c) => c.severity === "warning").length;
  const latest = timetables[0];
  const days = DAYS.slice(0, s!.daysPerWeek);
  const periods = Array.from({ length: s!.periodsPerDay }, (_, i) => i + 1);
  const firstClass = classes[0];
  const subjectById = new Map(subjects.map((x) => [x.id, x]));
  const teacherById = new Map(teachers.map((x) => [x.id, x]));

  const checklist = [
    { label: "School profile & period structure", done: Boolean(s), href: "/school" },
    { label: `${classes.length} classes / arms created`, done: classes.length > 0, href: "/classes" },
    { label: `${classSubjects.length} subject allocations`, done: classSubjects.length > 0, href: "/classes" },
    { label: `${teachers.length} teachers with specialties`, done: teachers.length > 0, href: "/teachers" },
    { label: `${rooms.length} rooms & facilities`, done: rooms.length > 0, href: "/rooms" },
    { label: `${constraints.length} school rules & constraints`, done: constraints.length > 0, href: "/constraints" },
    { label: `${timetables.length} generated timetable(s)`, done: timetables.length > 0, href: "/timetables" },
  ];
  const completed = checklist.filter((c) => c.done).length;

  return (
    <div className="space-y-7">
      {/* Hero */}
      <div className="bg-school-pattern relative overflow-hidden rounded-2xl p-6 text-white sm:p-8">
        <div className="absolute inset-0 opacity-15" style={{ backgroundImage: "radial-gradient(#ffffff 0.7px, transparent 0.7px)", backgroundSize: "22px 22px" }} />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-100">
              <Sparkles className="h-3.5 w-3.5 text-gold-500" /> {s!.term} · {s!.session}
            </div>
            <h1 className="font-display mt-4 text-3xl font-semibold leading-tight sm:text-4xl">
              Good day, {user.fullName.split(" ")[0]}.
            </h1>
            <p className="mt-2 text-sm text-forest-100/85">
              Welcome to <span className="font-semibold text-white">{s!.name}</span>. Your scheduling workspace is
              {timetables.length > 0 ? " ready with a generated timetable." : " set up — generate your first timetable whenever you're ready."}
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <Link href="/generate">
                <Button variant="gold" size="lg"><Sparkles className="h-4 w-4" /> Generate Smart Timetable</Button>
              </Link>
              {latest ? (
                <>
                  <Link href={`/timetables/${latest.id}`}>
                    <Button variant="secondary" size="lg"><CalendarRange className="h-4 w-4" /> Open Spreadsheet</Button>
                  </Link>
                  <a href={`/api/timetables/${latest.id}/export?format=xlsx&view=master`}>
                    <Button variant="secondary" size="lg"><Download className="h-4 w-4" /> Export Excel</Button>
                  </a>
                </>
              ) : null}
            </div>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/10 px-5 py-4 backdrop-blur sm:min-w-[220px]">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest-100/70">Schedule health</p>
            {latest ? (
              <>
                <div className="mt-2 flex items-center gap-2">
                  {errors === 0 ? (
                    <CheckCircle2 className="h-5 w-5 text-gold-500" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-red-300" />
                  )}
                  <span className="font-display text-xl font-semibold">
                    {errors === 0 ? "Conflict-free" : `${errors} conflict${errors > 1 ? "s" : ""}`}
                  </span>
                </div>
                <p className="mt-1 text-xs text-forest-100/75">
                  {analysis.stats.totalLessons} lessons · {warnings} warning{warnings !== 1 ? "s" : ""}
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 font-display text-xl font-semibold">Not generated yet</p>
                <p className="mt-1 text-xs text-forest-100/75">Run the smart solver to build your first draft.</p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Classes / Arms" value={classes.length} hint={`${studentsTotal(classes)} total students`} icon={<GraduationCap className="h-5 w-5" />} />
        <StatCard label="Teaching Staff" value={teachers.length} hint={`${subjects.length} subjects in catalogue`} icon={<Users className="h-5 w-5" />} tone="blue" />
        <StatCard label="Lessons Scheduled" value={analysis.stats.totalLessons} hint={`${s!.daysPerWeek} days × ${s!.periodsPerDay} periods`} icon={<CalendarCheck2 className="h-5 w-5" />} tone="gold" />
        <StatCard
          label="Active Constraints"
          value={constraints.filter((c) => c.active).length}
          hint={`${errors} errors · ${warnings} warnings`}
          icon={<ShieldCheck className="h-5 w-5" />}
          tone={errors > 0 ? "red" : "forest"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        {/* Mini timetable preview */}
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cream-100 px-5 py-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest-700">Timetable snapshot</p>
              <h2 className="font-display text-lg font-semibold text-forest-950">
                {firstClass ? `${firstClass.name} Weekly Grid` : "No classes yet"}
              </h2>
            </div>
            {latest ? (
              <Link href={`/timetables/${latest.id}`} className="text-xs font-semibold text-forest-800 hover:underline">
                Full spreadsheet →
              </Link>
            ) : null}
          </div>
          {firstClass && latest ? (
            <div className="overflow-x-auto p-4">
              <table className="spreadsheet-grid w-full min-w-[560px] text-left text-[11px]">
                <thead>
                  <tr className="bg-forest-50 text-forest-900">
                    <th className="sticky left-0 z-10 bg-forest-50 px-2.5 py-2 font-semibold">Period</th>
                    {days.map((d) => (
                      <th key={d.index} className="px-2 py-2 font-semibold">{d.short}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {periods.map((p) => {
                    return (
                      <Fragment key={p}>
                      <tr>
                        <td className="sticky left-0 z-10 bg-white px-2.5 py-1.5 font-semibold tabular-nums text-ink-500">
                          {`P${p} · ${periodTime(s!, p)}`}
                        </td>
                        {days.map((d) => {
                          const entry = latestEntries.find(
                            (e) => e.classId === firstClass.id && e.dayIndex === d.index && e.periodIndex === p
                          );
                          const subj = entry?.subjectId ? subjectById.get(entry.subjectId) : null;
                          const teacher = entry?.teacherId ? teacherById.get(entry.teacherId) : null;
                          return (
                            <td key={d.index} className="p-1 align-top">
                              {entry && subj ? (
                                <div
                                  className="rounded px-2 py-1.5"
                                  style={{ backgroundColor: `${subj.color}18`, borderLeft: `3px solid ${subj.color}` }}
                                >
                                  <p className="font-semibold leading-tight text-ink-900">{subj.name}</p>
                                  <p className="mt-0.5 truncate text-[10px] text-ink-500">{teacher?.name ?? "No teacher"}</p>
                                </div>
                              ) : (
                                <div className="rounded border border-dashed border-cream-200 px-2 py-2.5 text-center text-[10px] text-ink-500/60">
                                  {latestEntries.length > 0 ? "Free" : "—"}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                      {p === s!.breakAfterPeriod ? (
                        <tr>
                          <td className="sticky left-0 z-10 bg-white px-2.5 py-1.5 font-semibold text-ink-500">BREAK</td>
                          <td colSpan={days.length} className="p-1">
                            <div className="rounded bg-cream-100 px-2 py-1.5 text-center text-[10px] font-medium text-ink-500">
                              {s!.breakMinutes}m recess
                            </div>
                          </td>
                        </tr>
                      ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center">
              <CalendarRange className="mx-auto h-8 w-8 text-forest-700/40" />
              <p className="mt-2 text-sm font-medium text-ink-700">No timetable to preview yet</p>
              <p className="mt-1 text-xs text-ink-500">Add classes and subject allocations, then generate a schedule.</p>
              <Link href="/generate" className="mt-4 inline-block"><Button size="sm"><Plus className="h-3.5 w-3.5" /> Generate now</Button></Link>
            </div>
          )}
        </Card>

        {/* Right column */}
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest-700">Setup progress</p>
                <h2 className="font-display text-lg font-semibold text-forest-950">Workspace readiness</h2>
              </div>
              <Badge tone={completed === checklist.length ? "forest" : "gold"}>{completed}/{checklist.length}</Badge>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-cream-100">
              <div className="h-full rounded-full bg-forest-700 transition-all" style={{ width: `${(completed / checklist.length) * 100}%` }} />
            </div>
            <ul className="mt-4 space-y-2">
              {checklist.map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-cream-100">
                    {item.done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-forest-600" />
                    ) : (
                      <span className="h-4 w-4 shrink-0 rounded-full border border-gold-500" />
                    )}
                    <span className={item.done ? "text-ink-700" : "font-medium text-ink-900"}>{item.label}</span>
                    <ArrowRight className="ml-auto h-3 w-3 text-ink-500/50" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-forest-950">Teacher workload</h2>
              <Clock3 className="h-4 w-4 text-forest-700" />
            </div>
            {analysis.stats.teacherLoads.filter((t) => t.periods > 0).length === 0 ? (
              <p className="mt-3 text-xs text-ink-500">Generate a timetable to see teaching loads.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {analysis.stats.teacherLoads.filter((t) => t.periods > 0).slice(0, 6).map((t) => {
                  const teacher = teacherById.get(t.teacherId);
                  const pct = Math.min(100, (t.periods / Math.max(1, teacher?.maxPeriodsPerWeek ?? 25)) * 100);
                  return (
                    <div key={t.teacherId}>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="truncate font-medium text-ink-900">{t.name}</span>
                        <span className="tabular-nums text-ink-500">{t.periods}/{teacher?.maxPeriodsPerWeek ?? 25}</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full rounded-full bg-cream-100">
                        <div className="h-full rounded-full bg-forest-700" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Latest versions */}
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest-700">Version history</p>
            <h2 className="font-display text-lg font-semibold text-forest-950">Generated timetables</h2>
          </div>
          <div className="flex gap-2">
            <Link href="/timetables"><Button variant="ghost" size="sm"><Layers3 className="h-3.5 w-3.5" /> All versions</Button></Link>
            <Link href="/generate"><Button size="sm"><Plus className="h-3.5 w-3.5" /> New</Button></Link>
          </div>
        </div>
        {timetables.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-cream-200 p-6 text-center text-xs text-ink-500">
            No timetables generated yet. Configure your data and run the smart scheduler.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {timetables.slice(0, 3).map((t) => (
              <Link
                key={t.id}
                href={`/timetables/${t.id}`}
                className="rounded-xl border border-cream-200 p-4 transition-colors hover:border-forest-600 hover:bg-forest-50/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-forest-950">{t.name}</p>
                  <Badge tone={t.status === "ready" ? "forest" : "gold"}>{t.status === "ready" ? "Ready" : "Partial"}</Badge>
                </div>
                <p className="mt-1 text-[11px] text-ink-500">{t.term} · {t.session}</p>
                <div className="mt-3 flex items-center justify-between text-[11px] text-ink-500">
                  <span>{t.diagnostics?.placed ?? 0} lessons placed</span>
                  <span>{new Date(t.generatedAt).toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cream-200 bg-white px-5 py-4 text-xs text-ink-500">
        <p className="inline-flex items-center gap-2"><BookOpen className="h-4 w-4 text-forest-700" /> Tip: lock any lesson in the spreadsheet and regenerate to preserve it exactly.</p>
        <Link href="/school" className="inline-flex items-center gap-1 font-semibold text-forest-800 hover:underline"><Settings2 className="h-3.5 w-3.5" /> School settings</Link>
      </div>
    </div>
  );
}

function studentsTotal(classes: { studentCount: number }[]) {
  return classes.reduce((sum, c) => sum + (c.studentCount ?? 0), 0).toLocaleString("en-NG");
}
