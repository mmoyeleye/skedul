"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Download,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge, Button, Card, Field, Input, Select, useToast } from "@/components/ui";
import { apiRequest } from "@/lib/client-api";
import { useSchoolBundle } from "@/components/use-school-data";
import type { TimetableDiagnostics } from "@/db/schema";

export default function GeneratePage() {
  const router = useRouter();
  const { data, loading, reload } = useSchoolBundle();
  const { push } = useToast();
  const [name, setName] = useState("");
  const [keepLocked, setKeepLocked] = useState(true);
  const [sourceId, setSourceId] = useState<number | "">("");
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<{ id: number; diagnostics: TimetableDiagnostics } | null>(null);
  const [error, setError] = useState("");

  const classById = new Map((data?.classes ?? []).map((c) => [c.id, c.name]));
  const subjectById = new Map((data?.subjects ?? []).map((s) => [s.id, s.name]));
  const lockedCount = (data?.latestEntries ?? []).filter((e) => e.isLocked).length;
  const totalQuota = (data?.classSubjects ?? []).reduce((sum, cs) => sum + cs.weeklyPeriods, 0);
  const capacity = (data?.school.daysPerWeek ?? 5) * (data?.school.periodsPerDay ?? 8);
  const classCount = data?.classes.length ?? 0;
  const totalCapacity = capacity * classCount;

  const handleGenerate = async () => {
    setGenerating(true);
    setError("");
    setResult(null);
    try {
      const res = await apiRequest<{ timetable: { id: number }; diagnostics: TimetableDiagnostics }>("/api/timetables", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim() || undefined,
          keepLocked,
          sourceTimetableId: sourceId === "" ? undefined : Number(sourceId),
        }),
      });
      setResult({ id: res.timetable.id, diagnostics: res.diagnostics });
      push(
        res.diagnostics.optimized
          ? "Smart timetable generated with zero conflicts!"
          : `Timetable generated with ${res.diagnostics.unplaced.length} unplaced lesson(s).`
      );
      await reload();
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to generate timetable");
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return <div className="flex min-h-[300px] items-center justify-center text-ink-500"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }

  return (
    <div>
      <PageHeader
        eyebrow="Smart Scheduler"
        title="Generate a smart timetable"
        subtitle="Our constraint solver balances teacher specialties, workloads, room availability and school rules to build your weekly plan."
      />

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="p-6">
          <div className="flex items-center gap-3 border-b border-cream-100 pb-4">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-forest-100 text-forest-800"><Sparkles className="h-5 w-5" /></div>
            <div>
              <h2 className="font-display text-lg font-semibold text-forest-950">Generation options</h2>
              <p className="text-xs text-ink-500">Runs a multi-pass search with conflict repair and selects the best balanced result.</p>
            </div>
          </div>

          <div className="mt-5 space-y-5">
            <Field label="Timetable name" hint="Leave blank to auto-name it, e.g. First Term Timetable v2">
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. First Term 2026/2027 — Final" />
            </Field>

            {(data?.timetables.length ?? 0) > 0 ? (
              <div className="rounded-xl border border-cream-200 bg-cream-50 p-4">
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={keepLocked}
                    onChange={(e) => setKeepLocked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-forest-800"
                  />
                  <span>
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest-950"><Lock className="h-3.5 w-3.5 text-forest-700" /> Preserve locked lessons</span>
                    <span className="mt-0.5 block text-xs text-ink-500">
                      Keep lessons you marked as locked in the source timetable exactly where they are.
                    </span>
                  </span>
                </label>
                {keepLocked ? (
                  <div className="mt-3 pl-7">
                    <Select value={sourceId} onChange={(e) => setSourceId(e.target.value ? Number(e.target.value) : "")}>
                      {data?.timetables.map((t) => (
                        <option key={t.id} value={t.id}>{t.name} ({new Date(t.generatedAt).toLocaleDateString("en-NG")})</option>
                      ))}
                    </Select>
                    <p className="mt-1.5 text-[11px] text-ink-500">
                      {lockedCount > 0 ? `${lockedCount} locked lesson(s) will be preserved.` : "No lessons are currently locked in the latest timetable."}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}

            {error ? (
              <p className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
            ) : null}

            <Button size="lg" className="w-full sm:w-auto" onClick={handleGenerate} disabled={generating}>
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {generating ? "Solving constraints..." : "Generate Timetable"}
            </Button>
          </div>

          {result ? (
            <div className="mt-6 rounded-xl border border-forest-100 bg-forest-50/60 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {result.diagnostics.optimized ? (
                    <CheckCircle2 className="h-5 w-5 text-forest-700" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-gold-600" />
                  )}
                  <h3 className="font-display text-lg font-semibold text-forest-950">
                    {result.diagnostics.optimized ? "Timetable ready — no conflicts!" : "Draft generated with gaps"}
                  </h3>
                </div>
                <Badge tone={result.diagnostics.optimized ? "forest" : "gold"}>
                  <Clock3 className="h-3 w-3" /> {result.diagnostics.durationMs}ms
                </Badge>
              </div>
              <p className="mt-1.5 text-xs text-ink-700">
                {result.diagnostics.placed} of {result.diagnostics.total} required lessons placed across {classCount} classes.
              </p>
              {result.diagnostics.unplaced.length > 0 ? (
                <div className="mt-3 rounded-lg border border-gold-100 bg-white p-3">
                  <p className="text-xs font-semibold text-forest-950">Unplaced lessons ({result.diagnostics.unplaced.length})</p>
                  <ul className="mt-1.5 max-h-36 space-y-1 overflow-y-auto text-[11px] text-ink-700">
                    {result.diagnostics.unplaced.slice(0, 20).map((u, i) => (
                      <li key={i}>
                        {classById.get(u.classId) ?? `Class #${u.classId}`} · {subjectById.get(u.subjectId) ?? `Subject #${u.subjectId}`} — {u.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {result.diagnostics.softWarnings.length > 0 ? (
                <ul className="mt-3 space-y-1 text-[11px] text-ink-500">
                  {result.diagnostics.softWarnings.map((w, i) => <li key={i}>• {w}</li>)}
                </ul>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/timetables/${result.id}`}>
                  <Button size="sm"><ArrowRight className="h-3.5 w-3.5" /> Open spreadsheet</Button>
                </Link>
                <a href={`/api/timetables/${result.id}/export?format=xlsx&view=master`}>
                  <Button variant="secondary" size="sm"><Download className="h-3.5 w-3.5" /> Download Excel</Button>
                </a>
              </div>
            </div>
          ) : null}
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <h3 className="font-display text-base font-semibold text-forest-950">Input readiness</h3>
            <div className="mt-4 space-y-3 text-xs">
              {[
                { label: "Classes / arms", value: `${classCount}`, ok: classCount > 0 },
                { label: "Subject allocations", value: `${data?.classSubjects.length ?? 0}`, ok: (data?.classSubjects.length ?? 0) > 0 },
                { label: "Teachers", value: `${data?.teachers.length ?? 0}`, ok: (data?.teachers.length ?? 0) > 0 },
                { label: "Rooms & facilities", value: `${data?.rooms.length ?? 0}`, ok: (data?.rooms.length ?? 0) > 0 },
                { label: "Active constraints", value: `${data?.constraints.filter((c) => c.active).length ?? 0}`, ok: true },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between border-b border-cream-100 pb-2 last:border-0">
                  <span className="inline-flex items-center gap-2 text-ink-700">
                    {row.ok ? <CheckCircle2 className="h-4 w-4 text-forest-600" /> : <AlertTriangle className="h-4 w-4 text-gold-600" />}
                    {row.label}
                  </span>
                  <span className="font-semibold tabular-nums text-forest-950">{row.value}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl bg-cream-50 p-3 text-[11px] text-ink-700">
              Required lessons: <strong>{totalQuota}</strong> · Weekly class slots: <strong>{totalCapacity}</strong>
              {totalQuota > totalCapacity ? (
                <p className="mt-1 font-semibold text-red-700">Your allocations exceed available slots. Reduce weekly periods or add days/periods.</p>
              ) : null}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-forest-700" /><h3 className="font-display text-base font-semibold text-forest-950">What the solver respects</h3></div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-700">
              <li>• No class, teacher or facility is booked twice in the same period.</li>
              <li>• Whole-school events, assembly, teacher absence and room reservations are protected.</li>
              <li>• Teacher weekly & daily caps, max periods per subject per day and fixed lessons are enforced.</li>
              <li>• Core subjects favour earlier periods; lessons spread evenly across the week.</li>
              <li>• Double periods stay consecutive; labs and workshops match subject requirements.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
