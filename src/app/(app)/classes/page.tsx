"use client";

import { useState, type FormEvent } from "react";
import { BookMarked, GraduationCap, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Select, useToast } from "@/components/ui";
import { useResourceActions, useSchoolBundle } from "@/components/use-school-data";
import type { ClassRoom, ClassSubject } from "@/db/schema";

type ClassForm = {
  name: string;
  level: string;
  arm: string;
  studentCount: number;
  roomId: number | "";
  classTeacherId: number | "";
};

type AllocationForm = {
  classId: number;
  subjectId: number | "";
  teacherId: number | "";
  weeklyPeriods: number;
  blockSize: number;
  preferredRoomId: number | "";
};

const EMPTY_CLASS: ClassForm = { name: "", level: "", arm: "A", studentCount: 35, roomId: "", classTeacherId: "" };
const LEVEL_SUGGESTIONS = ["Primary 1", "Primary 2", "Primary 3", "Primary 4", "Primary 5", "Primary 6", "JSS 1", "JSS 2", "JSS 3", "SS 1", "SS 2", "SS 3"];

export default function ClassesPage() {
  const { data, loading, reload } = useSchoolBundle();
  const { save, remove, busy } = useResourceActions(reload);
  const { push } = useToast();
  const [search, setSearch] = useState("");
  const [classModal, setClassModal] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [classForm, setClassForm] = useState<ClassForm>(EMPTY_CLASS);
  const [confirmDeleteClass, setConfirmDeleteClass] = useState<ClassRoom | null>(null);

  const [allocClass, setAllocClass] = useState<ClassRoom | null>(null);
  const [editingAlloc, setEditingAlloc] = useState<ClassSubject | null>(null);
  const [allocForm, setAllocForm] = useState<AllocationForm>({ classId: 0, subjectId: "", teacherId: "", weeklyPeriods: 3, blockSize: 1, preferredRoomId: "" });

  const openCreateClass = () => { setEditingClass(null); setClassForm(EMPTY_CLASS); setClassModal(true); };
  const openEditClass = (c: ClassRoom) => {
    setEditingClass(c);
    setClassForm({ name: c.name, level: c.level, arm: c.arm ?? "", studentCount: c.studentCount, roomId: c.roomId ?? "", classTeacherId: c.classTeacherId ?? "" });
    setClassModal(true);
  };

  const handleClassSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await save("classes", {
      ...classForm,
      roomId: classForm.roomId === "" ? null : Number(classForm.roomId),
      classTeacherId: classForm.classTeacherId === "" ? null : Number(classForm.classTeacherId),
    }, editingClass?.id);
    if (ok) { setClassModal(false); setEditingClass(null); }
  };

  const openAllocations = (c: ClassRoom) => {
    setAllocClass(c);
    setEditingAlloc(null);
    setAllocForm({ classId: c.id, subjectId: "", teacherId: "", weeklyPeriods: 3, blockSize: 1, preferredRoomId: "" });
  };

  const handleAllocSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!allocClass || allocForm.subjectId === "") {
      push("Choose a subject.", "error");
      return;
    }
    const ok = await save("class-subjects", {
      classId: allocClass.id,
      subjectId: Number(allocForm.subjectId),
      teacherId: allocForm.teacherId === "" ? null : Number(allocForm.teacherId),
      weeklyPeriods: allocForm.weeklyPeriods,
      blockSize: allocForm.blockSize,
      preferredRoomId: allocForm.preferredRoomId === "" ? null : Number(allocForm.preferredRoomId),
    }, editingAlloc?.id);
    if (ok) {
      setEditingAlloc(null);
      setAllocForm({ classId: allocClass.id, subjectId: "", teacherId: "", weeklyPeriods: 3, blockSize: 1, preferredRoomId: "" });
    }
  };

  const startEditAlloc = (a: ClassSubject) => {
    setEditingAlloc(a);
    setAllocForm({
      classId: a.classId,
      subjectId: a.subjectId,
      teacherId: a.teacherId ?? "",
      weeklyPeriods: a.weeklyPeriods,
      blockSize: a.blockSize || 1,
      preferredRoomId: a.preferredRoomId ?? "",
    });
  };

  const classes = (data?.classes ?? []).filter((c) => c.name.toLowerCase().includes(search.toLowerCase()));
  const subjectById = new Map((data?.subjects ?? []).map((s) => [s.id, s]));
  const teacherById = new Map((data?.teachers ?? []).map((t) => [t.id, t]));
  const roomById = new Map((data?.rooms ?? []).map((r) => [r.id, r]));
  const capacity = (data?.school.daysPerWeek ?? 5) * (data?.school.periodsPerDay ?? 8);

  const allocsForClass = allocClass
    ? (data?.classSubjects ?? []).filter((a) => a.classId === allocClass.id)
    : [];
  const allocatedPeriods = (classId: number) =>
    (data?.classSubjects ?? []).filter((a) => a.classId === classId).reduce((sum, a) => sum + a.weeklyPeriods, 0);

  const selectedSubject = (data?.subjects ?? []).find((s) => s.id === allocForm.subjectId);
  const suggestedTeachers = selectedSubject
    ? (data?.teachers ?? []).filter((t) => t.subjects.some((s) => s.toLowerCase() === selectedSubject.name.toLowerCase()))
    : (data?.teachers ?? []);

  return (
    <div>
      <PageHeader
        eyebrow="Classes & Curriculum"
        title="Classes & subject allocations"
        subtitle="Create classes/arms, assign class teachers and home rooms, then set each class's weekly subject quotas."
        actions={<Button onClick={openCreateClass}><Plus className="h-4 w-4" /> Add class</Button>}
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-500" />
          <Input className="pl-9" placeholder="Search classes..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <p className="text-xs text-ink-500">{classes.length} class{classes.length !== 1 ? "es" : ""} · {capacity} weekly slots available</p>
      </div>

      {loading ? <div className="p-10 text-center text-sm text-ink-500">Loading classes...</div> : classes.length === 0 ? (
        <EmptyState icon={<GraduationCap className="h-8 w-8" />} title="No classes yet" description="Add your classes and arms (e.g. JSS 1A, SS 2 Science, Primary 4B) to begin planning." action={<Button onClick={openCreateClass}><Plus className="h-4 w-4" /> Add first class</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {classes.map((c) => {
            const periods = allocatedPeriods(c.id);
            const pct = Math.min(100, (periods / capacity) * 100);
            const over = periods > capacity;
            return (
              <Card key={c.id} className="flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-lg font-semibold text-forest-950">{c.name}</h3>
                      <Badge tone="slate">{c.level}</Badge>
                    </div>
                    <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-500"><Users className="h-3.5 w-3.5" /> {c.studentCount} students</p>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openEditClass(c)} aria-label="Edit class"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteClass(c)} aria-label="Delete class" className="text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
                <div className="mt-3 space-y-1 text-[11px] text-ink-500">
                  <p>Class teacher: <span className="font-medium text-ink-900">{c.classTeacherId ? teacherById.get(c.classTeacherId)?.name : "Not assigned"}</span></p>
                  <p>Home room: <span className="font-medium text-ink-900">{c.roomId ? roomById.get(c.roomId)?.name : "Floating"}</span></p>
                </div>
                <div className="mt-4">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={over ? "font-semibold text-red-700" : "text-ink-500"}>
                      {periods} / {capacity} periods allocated {over ? "· Over capacity" : ""}
                    </span>
                    <span className="text-ink-500">{(data?.classSubjects ?? []).filter((a) => a.classId === c.id).length} subjects</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-cream-100">
                    <div className={`h-full rounded-full ${over ? "bg-red-500" : pct > 92 ? "bg-gold-500" : "bg-forest-700"}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="mt-4 border-t border-cream-100 pt-3">
                  <Button variant="secondary" size="sm" className="w-full" onClick={() => openAllocations(c)}>
                    <BookMarked className="h-3.5 w-3.5" /> Manage subject allocations
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Class modal */}
      <Modal open={classModal} onClose={() => setClassModal(false)} title={editingClass ? "Edit class" : "Add class"} subtitle="Set the arm, size, home room and class teacher.">
        <form onSubmit={handleClassSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <Field label="Level" hint="Choose or type a custom level">
              <Input required list="level-options" value={classForm.level} onChange={(e) => setClassForm({ ...classForm, level: e.target.value, name: classForm.name || "" })} placeholder="e.g. JSS 1" />
              <datalist id="level-options">{LEVEL_SUGGESTIONS.map((l) => <option key={l} value={l} />)}</datalist>
            </Field>
            <Field label="Arm">
              <Input required value={classForm.arm} onChange={(e) => setClassForm({ ...classForm, arm: e.target.value })} placeholder="A" />
            </Field>
          </div>
          <Field label="Display name" hint="Used throughout the timetable and spreadsheet">
            <Input required value={classForm.name} onChange={(e) => setClassForm({ ...classForm, name: e.target.value })} placeholder="e.g. JSS 1A or SS 2 Science" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Student count"><Input type="number" min={1} max={500} required value={classForm.studentCount} onChange={(e) => setClassForm({ ...classForm, studentCount: Number(e.target.value) })} /></Field>
            <Field label="Home room">
              <Select value={classForm.roomId} onChange={(e) => setClassForm({ ...classForm, roomId: e.target.value ? Number(e.target.value) : "" })}>
                <option value="">No fixed room</option>
                {(data?.rooms ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
            </Field>
            <Field label="Class teacher">
              <Select value={classForm.classTeacherId} onChange={(e) => setClassForm({ ...classForm, classTeacherId: e.target.value ? Number(e.target.value) : "" })}>
                <option value="">Not assigned</option>
                {(data?.teachers ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </Select>
            </Field>
          </div>
          <div className="flex justify-end gap-2 border-t border-cream-100 pt-4">
            <Button type="button" variant="secondary" onClick={() => setClassModal(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{editingClass ? "Save changes" : "Add class"}</Button>
          </div>
        </form>
      </Modal>

      {/* Allocations modal */}
      <Modal
        open={Boolean(allocClass)}
        onClose={() => setAllocClass(null)}
        title={allocClass ? `${allocClass.name} · Subject allocations` : "Subject allocations"}
        subtitle="Set weekly periods per subject, assigned teacher, optional double periods and preferred room."
        width="max-w-4xl"
      >
        {allocClass ? (
          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-forest-950">Current allocations ({allocsForClass.length})</h3>
                <span className="text-xs text-ink-500">
                  {allocsForClass.reduce((s, a) => s + a.weeklyPeriods, 0)} / {capacity} weekly periods
                </span>
              </div>
              {allocsForClass.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-cream-200 p-5 text-center text-xs text-ink-500">
                  No subjects allocated yet. Add the first subject below.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto rounded-xl border border-cream-200">
                  <table className="w-full min-w-[620px] text-left text-xs">
                    <thead className="bg-forest-50 text-forest-900">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Subject</th>
                        <th className="px-3 py-2 font-semibold">Periods/wk</th>
                        <th className="px-3 py-2 font-semibold">Teacher</th>
                        <th className="px-3 py-2 font-semibold">Pattern</th>
                        <th className="px-3 py-2 font-semibold">Room</th>
                        <th className="px-3 py-2 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allocsForClass.map((a) => {
                        const s = subjectById.get(a.subjectId);
                        return (
                          <tr key={a.id} className={editingAlloc?.id === a.id ? "bg-gold-100/40" : "border-t border-cream-100"}>
                            <td className="px-3 py-2">
                              <span className="inline-flex items-center gap-2 font-medium text-ink-900">
                                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s?.color ?? "#16794F" }} />
                                {s?.name ?? "Deleted subject"}
                              </span>
                            </td>
                            <td className="px-3 py-2 tabular-nums font-semibold">{a.weeklyPeriods}</td>
                            <td className="px-3 py-2 text-ink-700">{a.teacherId ? teacherById.get(a.teacherId)?.name : <span className="text-gold-600">Auto-assign</span>}</td>
                            <td className="px-3 py-2 text-ink-700">{a.blockSize >= 2 ? "Double periods" : "Single periods"}</td>
                            <td className="px-3 py-2 text-ink-700">{a.preferredRoomId ? roomById.get(a.preferredRoomId)?.name : "Auto"}</td>
                            <td className="px-3 py-2 text-right">
                              <div className="inline-flex gap-1">
                                <Button variant="ghost" size="sm" onClick={() => startEditAlloc(a)} aria-label="Edit allocation"><Pencil className="h-3.5 w-3.5" /></Button>
                                <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => remove("class-subjects", a.id, "Subject allocation")} aria-label="Delete allocation"><Trash2 className="h-3.5 w-3.5" /></Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <form onSubmit={handleAllocSubmit} className="rounded-xl border border-forest-100 bg-forest-50/50 p-4">
              <h3 className="text-sm font-semibold text-forest-950">{editingAlloc ? "Edit allocation" : "Add subject allocation"}</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Subject">
                  <Select value={allocForm.subjectId} onChange={(e) => setAllocForm({ ...allocForm, subjectId: e.target.value ? Number(e.target.value) : "", teacherId: "" })} disabled={Boolean(editingAlloc)}>
                    <option value="">Select subject...</option>
                    {(data?.subjects ?? [])
                      .filter((s) => !allocsForClass.some((a) => a.subjectId === s.id) || editingAlloc?.subjectId === s.id)
                      .map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </Select>
                </Field>
                <Field label="Weekly periods">
                  <Input type="number" min={1} max={15} required value={allocForm.weeklyPeriods} onChange={(e) => setAllocForm({ ...allocForm, weeklyPeriods: Number(e.target.value) })} />
                </Field>
                <Field label="Period pattern">
                  <Select value={allocForm.blockSize} onChange={(e) => setAllocForm({ ...allocForm, blockSize: Number(e.target.value) })}>
                    <option value={1}>Single periods</option>
                    <option value={2}>Double periods (consecutive)</option>
                  </Select>
                </Field>
                <Field label="Assigned teacher" hint={selectedSubject ? `${suggestedTeachers.length} specialist(s) available` : "Optional — auto-assign by specialty"}>
                  <Select value={allocForm.teacherId} onChange={(e) => setAllocForm({ ...allocForm, teacherId: e.target.value ? Number(e.target.value) : "" })}>
                    <option value="">Auto-assign by specialty</option>
                    {suggestedTeachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    {suggestedTeachers.length === 0 ? (data?.teachers ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>) : null}
                  </Select>
                </Field>
                <Field label="Preferred room">
                  <Select value={allocForm.preferredRoomId} onChange={(e) => setAllocForm({ ...allocForm, preferredRoomId: e.target.value ? Number(e.target.value) : "" })}>
                    <option value="">Auto-assign room</option>
                    {(data?.rooms ?? []).map((r) => <option key={r.id} value={r.id}>{r.name} ({r.type})</option>)}
                  </Select>
                </Field>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                {editingAlloc ? <Button type="button" variant="ghost" size="sm" onClick={() => { setEditingAlloc(null); setAllocForm({ classId: allocClass.id, subjectId: "", teacherId: "", weeklyPeriods: 3, blockSize: 1, preferredRoomId: "" }); }}>Cancel edit</Button> : null}
                <Button type="submit" size="sm" disabled={busy}>{editingAlloc ? "Save allocation" : "Add allocation"}</Button>
              </div>
            </form>
          </div>
        ) : null}
      </Modal>

      <Modal open={Boolean(confirmDeleteClass)} onClose={() => setConfirmDeleteClass(null)} title="Delete class?" width="max-w-md">
        <p className="text-sm text-ink-700">Deleting <strong>{confirmDeleteClass?.name}</strong> also removes its subject allocations and timetable lessons.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDeleteClass(null)}>Cancel</Button>
          <Button variant="danger" disabled={busy} onClick={async () => {
            if (!confirmDeleteClass) return;
            const ok = await remove("classes", confirmDeleteClass.id, confirmDeleteClass.name);
            if (ok) setConfirmDeleteClass(null);
          }}>Delete class</Button>
        </div>
      </Modal>
    </div>
  );
}
