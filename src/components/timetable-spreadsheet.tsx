"use client";

import { Fragment, useCallback, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Clock3,
  Download,
  FileSpreadsheet,
  Grid3X3,
  Info,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";
import { Badge, Button, Card, Field, Input, Modal, Select, useToast } from "@/components/ui";
import { apiRequest } from "@/lib/client-api";
import { DAYS, periodTime } from "@/lib/constants";
import type { TimetableAnalysis } from "@/lib/analyze";
import type {
  ClassRoom,
  Constraint,
  Room,
  School,
  Subject,
  Teacher,
  Timetable,
  TimetableEntry,
} from "@/db/schema";

type DetailData = {
  timetable: Timetable;
  entries: TimetableEntry[];
  teachers: Teacher[];
  rooms: Room[];
  subjects: Subject[];
  classes: ClassRoom[];
  constraints: Constraint[];
};

type EditorState = {
  classId: number;
  dayIndex: number;
  periodIndex: number;
  entry: TimetableEntry | null;
};

export function TimetableSpreadsheet({
  initial,
  school,
  analysis: initialAnalysis,
}: {
  initial: DetailData;
  school: School;
  analysis: TimetableAnalysis;
}) {
  const { push } = useToast();
  const [timetable, setTimetable] = useState(initial.timetable);
  const [entries, setEntries] = useState(initial.entries);
  const [analysis, setAnalysis] = useState(initialAnalysis);
  const [view, setView] = useState<"class" | "master" | "teacher" | "diagnostics">("class");
  const [selectedClassId, setSelectedClassId] = useState(initial.classes[0]?.id ?? 0);
  const [selectedTeacherId, setSelectedTeacherId] = useState(initial.teachers[0]?.id ?? 0);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [form, setForm] = useState({ subjectId: "", teacherId: "", roomId: "", isLocked: false, note: "" });
  const [swapSourceId, setSwapSourceId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [reloading, setReloading] = useState(false);

  const days = DAYS.slice(0, school.daysPerWeek);
  const periods = Array.from({ length: school.periodsPerDay }, (_, i) => i + 1);
  const subjectById = useMemo(() => new Map(initial.subjects.map((s) => [s.id, s])), [initial.subjects]);
  const teacherById = useMemo(() => new Map(initial.teachers.map((t) => [t.id, t])), [initial.teachers]);
  const roomById = useMemo(() => new Map(initial.rooms.map((r) => [r.id, r])), [initial.rooms]);
  const classById = useMemo(() => new Map(initial.classes.map((c) => [c.id, c])), [initial.classes]);

  const entryAt = useCallback(
    (classId: number, dayIndex: number, periodIndex: number) =>
      entries.find((e) => e.classId === classId && e.dayIndex === dayIndex && e.periodIndex === periodIndex),
    [entries]
  );

  const reload = useCallback(async () => {
    setReloading(true);
    try {
      const res = await apiRequest<DetailData & { analysis: TimetableAnalysis }>(
        `/api/timetables/${initial.timetable.id}`
      );
      setTimetable(res.timetable);
      setEntries(res.entries);
      setAnalysis(res.analysis);
    } catch (e) {
      push(e instanceof Error ? e.message : "Unable to refresh timetable", "error");
    } finally {
      setReloading(false);
    }
  }, [initial.timetable.id, push]);

  const openEditor = (classId: number, dayIndex: number, periodIndex: number) => {
    if (swapSourceId != null) {
      void handleSwapTarget(classId, dayIndex, periodIndex);
      return;
    }
    const existing = entryAt(classId, dayIndex, periodIndex) ?? null;
    setEditor({ classId, dayIndex, periodIndex, entry: existing });
    setForm({
      subjectId: existing?.subjectId ? String(existing.subjectId) : "",
      teacherId: existing?.teacherId ? String(existing.teacherId) : "",
      roomId: existing?.roomId ? String(existing.roomId) : "",
      isLocked: existing?.isLocked ?? false,
      note: existing?.note ?? "",
    });
  };

  const handleSwapTarget = async (classId: number, dayIndex: number, periodIndex: number) => {
    const source = entries.find((e) => e.id === swapSourceId);
    if (!source) { setSwapSourceId(null); return; }
    const target = entryAt(classId, dayIndex, periodIndex);
    setSaving(true);
    try {
      if (target && target.id !== source.id) {
        await apiRequest(`/api/timetables/${initial.timetable.id}/entries`, {
          method: "PATCH",
          body: JSON.stringify({ swap: { aId: source.id, bId: target.id } }),
        });
        push("Lessons swapped.");
      } else if (!target && (source.dayIndex !== dayIndex || source.periodIndex !== periodIndex || source.classId !== classId)) {
        await apiRequest(`/api/timetables/${initial.timetable.id}/entries`, {
          method: "PATCH",
          body: JSON.stringify({ id: source.id, classId, dayIndex, periodIndex }),
        });
        push("Lesson moved to new slot.");
      }
      setSwapSourceId(null);
      await reload();
    } catch (e) {
      push(e instanceof Error ? e.message : "Unable to swap lessons", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editor) return;
    setSaving(true);
    try {
      if (!form.subjectId) {
        if (editor.entry) {
          await apiRequest(`/api/timetables/${initial.timetable.id}/entries?id=${editor.entry.id}`, { method: "DELETE" });
          push("Lesson removed from slot.");
        }
      } else {
        await apiRequest(`/api/timetables/${initial.timetable.id}/entries`, {
          method: "POST",
          body: JSON.stringify({
            classId: editor.classId,
            dayIndex: editor.dayIndex,
            periodIndex: editor.periodIndex,
            subjectId: Number(form.subjectId),
            teacherId: form.teacherId ? Number(form.teacherId) : null,
            roomId: form.roomId ? Number(form.roomId) : null,
            isLocked: form.isLocked,
            note: form.note,
          }),
        });
        push(form.isLocked ? "Lesson saved and locked." : "Lesson saved.");
      }
      setEditor(null);
      await reload();
    } catch (err) {
      push(err instanceof Error ? err.message : "Unable to save lesson", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editor?.entry) return;
    setSaving(true);
    try {
      await apiRequest(`/api/timetables/${initial.timetable.id}/entries?id=${editor.entry.id}`, { method: "DELETE" });
      setEditor(null);
      push("Lesson deleted.");
      await reload();
    } catch (err) {
      push(err instanceof Error ? err.message : "Unable to delete lesson", "error");
    } finally {
      setSaving(false);
    }
  };

  const errors = analysis.conflicts.filter((c) => c.severity === "error");
  const warnings = analysis.conflicts.filter((c) => c.severity === "warning");
  const selectedSubject = initial.subjects.find((s) => String(s.id) === form.subjectId);
  const specialistTeachers = selectedSubject
    ? initial.teachers.filter((t) => t.subjects.some((s) => s.toLowerCase() === selectedSubject.name.toLowerCase()))
    : [];

  const renderCell = (classId: number, dayIndex: number, periodIndex: number, compact = false) => {
    const entry = entryAt(classId, dayIndex, periodIndex);
    const subject = entry?.subjectId ? subjectById.get(entry.subjectId) : null;
    const teacher = entry?.teacherId ? teacherById.get(entry.teacherId) : null;
    const room = entry?.roomId ? roomById.get(entry.roomId) : null;
    const isSwapSource = swapSourceId != null && entry?.id === swapSourceId;

    return (
      <button
        type="button"
        onClick={() => openEditor(classId, dayIndex, periodIndex)}
        className={`group relative w-full rounded-lg border text-left transition-all cursor-pointer ${
          isSwapSource
            ? "border-gold-500 bg-gold-100 ring-2 ring-gold-500/40"
            : entry
            ? "border-transparent hover:border-forest-600 hover:shadow-sm"
            : "border-dashed border-cream-200 bg-cream-50/60 hover:border-forest-600 hover:bg-forest-50"
        } ${compact ? "min-h-[50px] p-1.5" : "min-h-[66px] p-2"}`}
        style={entry && subject ? { backgroundColor: `${subject.color}14`, borderLeft: `3px solid ${subject.color}` } : undefined}
        title={entry ? `${subject?.name ?? "Lesson"}${teacher ? ` · ${teacher.name}` : ""}${room ? ` · ${room.name}` : ""}` : "Add lesson"}
      >
        {entry && subject ? (
          <>
            <div className="flex items-start justify-between gap-1">
              <p className={`font-semibold leading-tight text-ink-900 ${compact ? "text-[10px]" : "text-xs"}`}>{subject.name}</p>
              {entry.isLocked ? <Lock className="h-3 w-3 shrink-0 text-gold-600" /> : null}
            </div>
            {!compact ? (
              <>
                <p className="mt-1 truncate text-[10px] text-ink-700">{teacher?.name ?? <span className="text-gold-600">No teacher</span>}</p>
                <p className="truncate text-[10px] text-ink-500">{room?.name ?? "No room"}{entry.note ? ` · ${entry.note}` : ""}</p>
              </>
            ) : teacher ? (
              <p className="mt-0.5 truncate text-[9px] text-ink-500">{teacher.name}</p>
            ) : null}
          </>
        ) : (
          <span className="flex h-full min-h-[42px] items-center justify-center gap-1 text-[10px] font-medium text-ink-500/50 group-hover:text-forest-800">
            <Plus className="h-3 w-3" /> {swapSourceId != null ? "Move here" : "Add"}
          </span>
        )}
      </button>
    );
  };

  const renderBreakBar = () => (
    <div className="flex items-center justify-center gap-2 border-y border-gold-100 bg-gold-100/60 px-3 py-1.5 text-[11px] font-semibold text-gold-600">
      <span>☕ BREAK / RECESS</span>
      <span className="font-normal">{school.breakMinutes} minutes</span>
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div>
          <Link href="/timetables" className="inline-flex items-center gap-1 text-xs font-medium text-ink-500 hover:text-forest-800">
            <ArrowLeft className="h-3.5 w-3.5" /> All timetables
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-semibold text-forest-950 sm:text-3xl">{timetable.name}</h1>
            <Badge tone={errors.length === 0 ? "forest" : "red"}>
              {errors.length === 0 ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
              {errors.length === 0 ? "Conflict-free" : `${errors.length} conflict${errors.length !== 1 ? "s" : ""}`}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-ink-500">
            {timetable.term} · {timetable.session} · {analysis.stats.totalLessons} lessons · Click any cell to add, edit, lock or swap
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => void reload()} disabled={reloading}>
            <RefreshCw className={`h-3.5 w-3.5 ${reloading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <a href={`/api/timetables/${timetable.id}/export?format=xlsx&view=master`}>
            <Button size="sm"><FileSpreadsheet className="h-3.5 w-3.5" /> Excel Workbook</Button>
          </a>
          <a href={`/api/timetables/${timetable.id}/export?format=csv&view=master`}>
            <Button variant="secondary" size="sm"><Download className="h-3.5 w-3.5" /> CSV</Button>
          </a>
        </div>
      </div>

      {/* Swap banner */}
      {swapSourceId != null ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-100 bg-gold-100 px-4 py-3 text-xs text-forest-950">
          <span className="inline-flex items-center gap-2 font-semibold">
            <ArrowLeftRight className="h-4 w-4 text-gold-600" />
            Select another lesson cell to swap with, or an empty cell to move this lesson.
          </span>
          <Button variant="secondary" size="sm" onClick={() => setSwapSourceId(null)}>Cancel swap</Button>
        </div>
      ) : null}

      {/* View tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cream-200 pb-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "class", label: "Class Grid", icon: <Grid3X3 className="h-3.5 w-3.5" /> },
            { key: "master", label: "Master Spreadsheet", icon: <FileSpreadsheet className="h-3.5 w-3.5" /> },
            { key: "teacher", label: "Teacher View", icon: <Users className="h-3.5 w-3.5" /> },
            { key: "diagnostics", label: `Diagnostics${errors.length + warnings.length > 0 ? ` (${errors.length + warnings.length})` : ""}`, icon: <AlertTriangle className="h-3.5 w-3.5" /> },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setView(tab.key as typeof view)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                view === tab.key ? "bg-forest-900 text-white" : "bg-white text-ink-700 border border-cream-200 hover:bg-forest-50"
              }`}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>
        {view === "class" && selectedClassId ? (
          <a href={`/api/timetables/${timetable.id}/export?format=xlsx&view=class&classId=${selectedClassId}`}>
            <Button variant="ghost" size="sm"><Download className="h-3.5 w-3.5" /> Export this class</Button>
          </a>
        ) : null}
        {view === "teacher" && selectedTeacherId ? (
          <a href={`/api/timetables/${timetable.id}/export?format=xlsx&view=teacher&teacherId=${selectedTeacherId}`}>
            <Button variant="ghost" size="sm"><Download className="h-3.5 w-3.5" /> Export teacher schedule</Button>
          </a>
        ) : null}
      </div>

      {/* CLASS GRID */}
      {view === "class" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {initial.classes.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedClassId(c.id)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedClassId === c.id ? "border-forest-900 bg-forest-900 text-white" : "border-cream-200 bg-white text-ink-700 hover:border-forest-600"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cream-100 bg-forest-50/60 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-forest-950">{classById.get(selectedClassId)?.name ?? "Select a class"}</p>
                <p className="text-[11px] text-ink-500">
                  Class teacher: {teacherById.get(classById.get(selectedClassId)?.classTeacherId ?? -1)?.name ?? "Not assigned"} · Home room: {roomById.get(classById.get(selectedClassId)?.roomId ?? -1)?.name ?? "Floating"}
                </p>
              </div>
              <Badge tone="slate">{school.daysPerWeek} days × {school.periodsPerDay} periods</Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="spreadsheet-grid w-full min-w-[720px] text-left">
                <thead>
                  <tr className="bg-forest-50 text-forest-900">
                    <th className="sticky left-0 z-10 w-36 bg-forest-50 px-3 py-2.5 text-xs font-semibold">Period / Time</th>
                    {days.map((d) => <th key={d.index} className="px-2 py-2.5 text-xs font-semibold">{d.name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {periods.map((p) => (
                    <Fragment key={p}>
                      <tr>
                        <td className="sticky left-0 z-10 bg-white px-3 py-2 text-xs">
                          <p className="font-semibold text-forest-950">Period {p}</p>
                          <p className="tabular-nums text-[10px] text-ink-500">{periodTime(school, p)}</p>
                        </td>
                        {days.map((d) => <td key={d.index} className="p-1.5">{renderCell(selectedClassId, d.index, p)}</td>)}
                      </tr>
                      {p === school.breakAfterPeriod ? (
                        <tr>
                          <td className="sticky left-0 z-10 bg-gold-100/60 px-3 py-1.5 text-[11px] font-semibold text-gold-600">BREAK</td>
                          <td colSpan={days.length} className="p-0">{renderBreakBar()}</td>
                        </tr>
                      ) : null}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}

      {/* MASTER SPREADSHEET */}
      {view === "master" ? (
        <Card className="overflow-hidden">
          <div className="border-b border-cream-100 px-5 py-3.5">
            <p className="text-sm font-semibold text-forest-950">Whole-school master grid</p>
            <p className="text-[11px] text-ink-500">Rows are classes; columns are every day and period. Scroll horizontally. Click any cell to edit.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="spreadsheet-grid w-full min-w-max text-left">
              <thead>
                <tr className="bg-forest-50 text-forest-900">
                  <th className="sticky left-0 z-20 min-w-[150px] bg-forest-50 px-3 py-2 text-xs font-semibold">Class / Arm</th>
                  {days.flatMap((d) =>
                    periods.flatMap((p) => {
                      const cells = [
                        <th key={`${d.index}-${p}`} className="min-w-[145px] px-2 py-2 text-[11px] font-semibold">
                          <span>{d.short}</span> <span className="font-normal text-ink-500">P{p}</span>
                        </th>,
                      ];
                      if (p === school.breakAfterPeriod) {
                        cells.push(
                          <th key={`${d.index}-break`} className="min-w-[40px] bg-gold-100/70 px-1 py-2 text-center text-[10px] font-semibold text-gold-600">☕</th>
                        );
                      }
                      return cells;
                    })
                  )}
                </tr>
                <tr className="bg-cream-50 text-[10px] text-ink-500">
                  <th className="sticky left-0 z-20 bg-cream-50 px-3 py-1 font-normal">Weekly grid</th>
                  {days.flatMap((d) =>
                    periods.flatMap((p) => {
                      const cells = [<th key={`t-${d.index}-${p}`} className="px-2 py-1 font-normal tabular-nums">{periodTime(school, p)}</th>];
                      if (p === school.breakAfterPeriod) cells.push(<th key={`tb-${d.index}`} className="bg-gold-100/70 px-1 py-1" />);
                      return cells;
                    })
                  )}
                </tr>
              </thead>
              <tbody>
                {initial.classes.map((c) => (
                  <tr key={c.id}>
                    <td className="sticky left-0 z-10 bg-white px-3 py-2">
                      <p className="text-xs font-semibold text-forest-950">{c.name}</p>
                      <p className="text-[10px] text-ink-500">{c.studentCount} students</p>
                    </td>
                    {days.flatMap((d) =>
                      periods.flatMap((p) => {
                        const cells = [
                          <td key={`${c.id}-${d.index}-${p}`} className="p-1">{renderCell(c.id, d.index, p, true)}</td>,
                        ];
                        if (p === school.breakAfterPeriod) {
                          cells.push(
                            <td key={`${c.id}-${d.index}-break`} className="bg-gold-100/50 text-center text-[10px] font-semibold text-gold-600">☕</td>
                          );
                        }
                        return cells;
                      })
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {/* TEACHER VIEW */}
      {view === "teacher" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {initial.teachers.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTeacherId(t.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${selectedTeacherId === t.id ? "border-forest-900 bg-forest-900 text-white" : "border-cream-200 bg-white text-ink-700 hover:border-forest-600"}`}
                >
                  {t.name}
                </button>
              ))}
            </div>
            <Badge tone="forest">
              {analysis.stats.teacherLoads.find((l) => l.teacherId === selectedTeacherId)?.periods ?? 0} /{" "}
              {teacherById.get(selectedTeacherId)?.maxPeriodsPerWeek ?? 25} periods
            </Badge>
          </div>
          <Card className="overflow-hidden">
            <div className="border-b border-cream-100 bg-forest-50/60 px-4 py-3">
              <p className="text-sm font-semibold text-forest-950">{teacherById.get(selectedTeacherId)?.name ?? "Select a teacher"}</p>
              <p className="text-[11px] text-ink-500">Specialties: {(teacherById.get(selectedTeacherId)?.subjects ?? []).join(", ") || "None listed"}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="spreadsheet-grid w-full min-w-[720px] text-left text-xs">
                <thead>
                  <tr className="bg-forest-50 text-forest-900">
                    <th className="sticky left-0 z-10 w-36 bg-forest-50 px-3 py-2.5 text-xs font-semibold">Period / Time</th>
                    {days.map((d) => <th key={d.index} className="px-2 py-2.5 text-xs font-semibold">{d.name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {periods.map((p) => (
                    <Fragment key={p}>
                      <tr>
                        <td className="sticky left-0 z-10 bg-white px-3 py-2">
                          <p className="font-semibold text-forest-950">Period {p}</p>
                          <p className="tabular-nums text-[10px] text-ink-500">{periodTime(school, p)}</p>
                        </td>
                        {days.map((d) => {
                          const assigned = entries.filter((e) => e.dayIndex === d.index && e.periodIndex === p && e.teacherId === selectedTeacherId);
                          return (
                            <td key={d.index} className="p-1.5 align-top">
                              {assigned.length === 0 ? (
                                <div className="min-h-[52px] rounded-lg border border-dashed border-cream-200 bg-cream-50/60 p-2 text-[10px] text-ink-500/50">Free</div>
                              ) : (
                                <div className="space-y-1">
                                  {assigned.map((e) => {
                                    const s = e.subjectId ? subjectById.get(e.subjectId) : null;
                                    return (
                                      <div key={e.id} className="rounded-lg p-2" style={{ backgroundColor: `${s?.color ?? "#16794F"}14`, borderLeft: `3px solid ${s?.color ?? "#16794F"}` }}>
                                        <p className="text-xs font-semibold text-ink-900">{classById.get(e.classId)?.name}</p>
                                        <p className="text-[10px] text-ink-500">{s?.name} · {e.roomId ? roomById.get(e.roomId)?.name : "No room"}</p>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                      {p === school.breakAfterPeriod ? (
                        <tr>
                          <td className="sticky left-0 z-10 bg-gold-100/60 px-3 py-1.5 text-[11px] font-semibold text-gold-600">BREAK</td>
                          <td colSpan={days.length} className="p-0">{renderBreakBar()}</td>
                        </tr>
                      ) : null}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}

      {/* DIAGNOSTICS */}
      {view === "diagnostics" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-forest-950">Live conflict check</h2>
              <Badge tone={errors.length === 0 ? "forest" : "red"}>{errors.length} errors · {warnings.length} warnings</Badge>
            </div>
            {analysis.conflicts.length === 0 ? (
              <div className="mt-5 flex items-center gap-3 rounded-xl border border-forest-100 bg-forest-50 p-4 text-sm text-forest-900">
                <CheckCircle2 className="h-5 w-5 text-forest-700" />
                No conflicts or warnings detected. This timetable is ready to publish.
              </div>
            ) : (
              <ul className="mt-4 space-y-2">
                {analysis.conflicts.map((c, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      onClick={() => {
                        if (c.classId) { setSelectedClassId(c.classId); setView("class"); }
                      }}
                      className={`flex w-full items-start gap-2.5 rounded-lg border p-3 text-left text-xs cursor-pointer ${
                        c.severity === "error" ? "border-red-100 bg-red-50/60 text-red-800" : "border-gold-100 bg-gold-100/40 text-ink-800"
                      }`}
                    >
                      {c.severity === "error" ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" /> : <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />}
                      <span>{c.message}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {timetable.diagnostics ? (
              <div className="mt-5 border-t border-cream-100 pt-4 text-[11px] text-ink-500">
                <p>Generation run: {timetable.diagnostics.placed}/{timetable.diagnostics.total} lessons placed in {timetable.diagnostics.durationMs}ms.</p>
                {timetable.diagnostics.unplaced.length > 0 ? <p className="mt-1 text-red-700">{timetable.diagnostics.unplaced.length} lesson(s) were unplaced during generation.</p> : null}
              </div>
            ) : null}
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-lg font-semibold text-forest-950">Teacher weekly load</h2>
            <div className="mt-4 space-y-3">
              {analysis.stats.teacherLoads.map((l) => {
                const t = teacherById.get(l.teacherId);
                const cap = t?.maxPeriodsPerWeek ?? 25;
                const pct = Math.min(100, (l.periods / Math.max(1, cap)) * 100);
                return (
                  <div key={l.teacherId}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="truncate font-medium text-ink-900">{l.name}</span>
                      <span className={`tabular-nums ${l.periods > cap ? "font-semibold text-red-700" : "text-ink-500"}`}>{l.periods} / {cap}</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full rounded-full bg-cream-100">
                      <div className={`h-full rounded-full ${l.periods > cap ? "bg-red-500" : pct > 90 ? "bg-gold-500" : "bg-forest-700"}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-5 lg:col-span-2">
            <h2 className="font-display text-lg font-semibold text-forest-950">Subject distribution</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {analysis.stats.subjectDistribution.slice(0, 16).map((s) => {
                const max = analysis.stats.subjectDistribution[0]?.periods || 1;
                return (
                  <div key={s.name} className="flex items-center gap-3">
                    <span className="w-40 shrink-0 truncate text-xs font-medium text-ink-900">{s.name}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-cream-100">
                      <div className="h-full rounded-full" style={{ width: `${(s.periods / max) * 100}%`, backgroundColor: s.color }} />
                    </div>
                    <span className="w-8 text-right text-xs tabular-nums text-ink-500">{s.periods}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      ) : null}

      {/* Lesson editor modal */}
      <Modal
        open={Boolean(editor)}
        onClose={() => setEditor(null)}
        title={editor?.entry ? "Edit lesson" : "Add lesson"}
        subtitle={editor ? `${classById.get(editor.classId)?.name ?? "Class"} · ${DAYS[editor.dayIndex]?.name} · Period ${editor.periodIndex} (${periodTime(school, editor.periodIndex)})` : ""}
      >
        {editor ? (
          <form onSubmit={handleSave} className="space-y-4">
            <Field label="Subject" hint="Select 'Free period' to remove this lesson">
              <Select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value, teacherId: "" })}>
                <option value="">— Free period (no lesson) —</option>
                {initial.subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Teacher" hint={specialistTeachers.length > 0 ? `Suggested: ${specialistTeachers.length} specialist(s)` : "Optional"}>
                <Select value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
                  <option value="">No teacher assigned</option>
                  {specialistTeachers.length > 0 ? (
                    <optgroup label="Subject specialists">
                      {specialistTeachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </optgroup>
                  ) : null}
                  <optgroup label="All teachers">
                    {initial.teachers.filter((t) => !specialistTeachers.some((s) => s.id === t.id)).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </optgroup>
                </Select>
              </Field>
              <Field label="Room / facility">
                <Select value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })}>
                  <option value="">No room assigned</option>
                  {initial.rooms.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.type})</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Note">
              <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. Double period (1/2), Practical, Assignment" />
            </Field>
            <label className="flex items-center gap-2 rounded-lg border border-cream-200 bg-cream-50 px-3 py-2.5 text-xs font-medium text-ink-700">
              <input type="checkbox" checked={form.isLocked} onChange={(e) => setForm({ ...form, isLocked: e.target.checked })} className="h-4 w-4 accent-forest-800" />
              <Lock className="h-3.5 w-3.5 text-gold-600" /> Lock this lesson (preserve when regenerating)
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-cream-100 pt-4">
              <div className="flex gap-2">
                {editor.entry ? (
                  <>
                    <Button type="button" variant="danger" size="sm" onClick={handleDelete} disabled={saving}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                    <Button type="button" variant="secondary" size="sm" onClick={() => { setSwapSourceId(editor.entry!.id); setEditor(null); }} disabled={saving}>
                      <ArrowLeftRight className="h-3.5 w-3.5" /> Swap / Move
                    </Button>
                  </>
                ) : null}
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="secondary" onClick={() => setEditor(null)}>Cancel</Button>
                <Button type="submit" disabled={saving}><Save className="h-3.5 w-3.5" /> Save lesson</Button>
              </div>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
