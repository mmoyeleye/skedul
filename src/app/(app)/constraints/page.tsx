"use client";

import { useState, type FormEvent } from "react";
import { Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Select } from "@/components/ui";
import { useResourceActions, useSchoolBundle } from "@/components/use-school-data";
import { CONSTRAINT_LABELS, DAYS, formatSlot } from "@/lib/constants";
import type { Constraint } from "@/db/schema";

type FormState = {
  type: string;
  label: string;
  teacherId: number | "";
  classId: number | "";
  subjectId: number | "";
  roomId: number | "";
  dayIndex: number | "";
  periodIndex: number | "";
  maxPeriods: number | "";
  active: boolean;
};

const EMPTY: FormState = {
  type: "school_event", label: "", teacherId: "", classId: "", subjectId: "", roomId: "", dayIndex: "", periodIndex: "", maxPeriods: "", active: true,
};

export default function ConstraintsPage() {
  const { data, loading, reload } = useSchoolBundle();
  const { save, remove, busy } = useResourceActions(reload);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Constraint | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [confirmDelete, setConfirmDelete] = useState<Constraint | null>(null);
  const [filter, setFilter] = useState("all");

  const openCreate = () => { setEditing(null); setForm(EMPTY); setModalOpen(true); };
  const openEdit = (c: Constraint) => {
    setEditing(c);
    setForm({
      type: c.type,
      label: c.label ?? "",
      teacherId: c.teacherId ?? "",
      classId: c.classId ?? "",
      subjectId: c.subjectId ?? "",
      roomId: c.roomId ?? "",
      dayIndex: c.dayIndex ?? "",
      periodIndex: c.periodIndex ?? "",
      maxPeriods: c.maxPeriods ?? "",
      active: c.active,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      type: form.type,
      label: form.label,
      teacherId: form.teacherId === "" ? null : Number(form.teacherId),
      classId: form.classId === "" ? null : Number(form.classId),
      subjectId: form.subjectId === "" ? null : Number(form.subjectId),
      roomId: form.roomId === "" ? null : Number(form.roomId),
      dayIndex: form.dayIndex === "" ? null : Number(form.dayIndex),
      periodIndex: form.periodIndex === "" ? null : Number(form.periodIndex),
      maxPeriods: form.maxPeriods === "" ? null : Number(form.maxPeriods),
      active: form.active,
    };
    const ok = await save("constraints", payload, editing?.id);
    if (ok) { setModalOpen(false); setEditing(null); }
  };

  const days = DAYS.slice(0, data?.school.daysPerWeek ?? 5);
  const periods = Array.from({ length: data?.school.periodsPerDay ?? 8 }, (_, i) => i + 1);
  const teacherById = new Map((data?.teachers ?? []).map((t) => [t.id, t.name]));
  const classById = new Map((data?.classes ?? []).map((c) => [c.id, c.name]));
  const subjectById = new Map((data?.subjects ?? []).map((s) => [s.id, s.name]));
  const roomById = new Map((data?.rooms ?? []).map((r) => [r.id, r.name]));

  const constraints = (data?.constraints ?? []).filter((c) => filter === "all" || c.type === filter);
  const needsSlot = ["school_event", "teacher_unavailable", "class_unavailable", "room_reservation", "fixed_lesson"].includes(form.type);
  const needsMax = ["max_daily_subject", "max_daily_teacher"].includes(form.type);

  const describe = (c: Constraint) => {
    switch (c.type) {
      case "school_event": return `All classes · ${formatSlot(c.dayIndex, c.periodIndex)}`;
      case "teacher_unavailable": return `${teacherById.get(c.teacherId ?? -1) ?? "Teacher"} · ${formatSlot(c.dayIndex, c.periodIndex)}`;
      case "class_unavailable": return `${classById.get(c.classId ?? -1) ?? "Class"} · ${formatSlot(c.dayIndex, c.periodIndex)}`;
      case "room_reservation": return `${roomById.get(c.roomId ?? -1) ?? "Room"} · ${formatSlot(c.dayIndex, c.periodIndex)}`;
      case "fixed_lesson": return `${classById.get(c.classId ?? -1) ?? "Class"} → ${subjectById.get(c.subjectId ?? -1) ?? "Subject"} · ${formatSlot(c.dayIndex, c.periodIndex)}`;
      case "max_daily_subject": return `${classById.get(c.classId ?? -1) ?? "Class"} · ${subjectById.get(c.subjectId ?? -1) ?? "Subject"} ≤ ${c.maxPeriods}/day`;
      case "max_daily_teacher": return `${teacherById.get(c.teacherId ?? -1) ?? "Teacher"} ≤ ${c.maxPeriods}/day`;
      default: return "Custom rule";
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Scheduling Logic"
        title="Rules & constraints"
        subtitle="Tell the smart solver about assemblies, unavailable staff, reserved labs, fixed lessons and daily limits."
        actions={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add constraint</Button>}
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setFilter("all")} className={`rounded-full border px-3 py-1.5 text-xs font-semibold cursor-pointer ${filter === "all" ? "border-forest-800 bg-forest-800 text-white" : "border-cream-200 bg-white text-ink-700 hover:border-forest-600"}`}>
          All ({data?.constraints.length ?? 0})
        </button>
        {Object.entries(CONSTRAINT_LABELS).map(([key, meta]) => (
          <button key={key} type="button" onClick={() => setFilter(key)} className={`rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer ${filter === key ? "border-forest-800 bg-forest-800 text-white" : "border-cream-200 bg-white text-ink-700 hover:border-forest-600"}`}>
            {meta.label}
          </button>
        ))}
      </div>

      {loading ? <div className="p-10 text-center text-sm text-ink-500">Loading constraints...</div> : constraints.length === 0 ? (
        <EmptyState icon={<ShieldCheck className="h-8 w-8" />} title="No constraints here" description="Add school events, teacher unavailability or fixed lessons to make the timetable realistic." action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add constraint</Button>} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {constraints.map((c) => {
            const meta = CONSTRAINT_LABELS[c.type] ?? { label: c.type, description: "" };
            return (
              <Card key={c.id} className={`p-4 ${!c.active ? "opacity-60" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={c.active ? "forest" : "slate"}>{meta.label}</Badge>
                      {!c.active ? <Badge tone="gold">Paused</Badge> : null}
                    </div>
                    <p className="mt-2 text-sm font-semibold text-forest-950">{c.label || meta.label}</p>
                    <p className="mt-0.5 text-xs text-ink-500">{describe(c)}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="sm" onClick={() => save("constraints", { active: !c.active }, c.id)} title={c.active ? "Pause rule" : "Activate rule"}>
                      {c.active ? "Pause" : "Activate"}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => openEdit(c)} aria-label="Edit constraint"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => setConfirmDelete(c)} aria-label="Delete constraint"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit constraint" : "Add constraint"} subtitle="Rules are enforced the next time you generate a timetable." width="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Constraint type">
            <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {Object.entries(CONSTRAINT_LABELS).map(([key, meta]) => <option key={key} value={key}>{meta.label}</option>)}
            </Select>
          </Field>
          <p className="rounded-lg bg-forest-50 px-3 py-2 text-[11px] text-ink-700">
            {CONSTRAINT_LABELS[form.type]?.description}
          </p>
          <Field label="Label / reason" hint="Optional note shown to staff">
            <Input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="e.g. Morning Assembly & Devotion" />
          </Field>

          {(form.type === "teacher_unavailable" || form.type === "max_daily_teacher") ? (
            <Field label="Teacher">
              <Select required value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value ? Number(e.target.value) : "" })}>
                <option value="">Select teacher...</option>
                {(data?.teachers ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </Select>
            </Field>
          ) : null}
          {(form.type === "class_unavailable" || form.type === "fixed_lesson" || form.type === "max_daily_subject") ? (
            <Field label="Class">
              <Select required value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value ? Number(e.target.value) : "" })}>
                <option value="">Select class...</option>
                {(data?.classes ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
          ) : null}
          {(form.type === "fixed_lesson" || form.type === "max_daily_subject") ? (
            <Field label="Subject">
              <Select required value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value ? Number(e.target.value) : "" })}>
                <option value="">Select subject...</option>
                {(data?.subjects ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
          ) : null}
          {form.type === "room_reservation" ? (
            <Field label="Room / facility">
              <Select required value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value ? Number(e.target.value) : "" })}>
                <option value="">Select room...</option>
                {(data?.rooms ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
            </Field>
          ) : null}

          {needsSlot ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Day">
                <Select required value={form.dayIndex} onChange={(e) => setForm({ ...form, dayIndex: e.target.value === "" ? "" : Number(e.target.value) })}>
                  <option value="">Select day...</option>
                  {days.map((d) => <option key={d.index} value={d.index}>{d.name}</option>)}
                </Select>
              </Field>
              <Field label="Period">
                <Select required value={form.periodIndex} onChange={(e) => setForm({ ...form, periodIndex: e.target.value === "" ? "" : Number(e.target.value) })}>
                  <option value="">Select period...</option>
                  {periods.map((p) => <option key={p} value={p}>Period {p}</option>)}
                </Select>
              </Field>
            </div>
          ) : null}
          {needsMax ? (
            <Field label="Maximum periods per day">
              <Input type="number" min={1} max={12} required value={form.maxPeriods} onChange={(e) => setForm({ ...form, maxPeriods: e.target.value === "" ? "" : Number(e.target.value) })} />
            </Field>
          ) : null}
          <label className="flex items-center gap-2 text-xs font-medium text-ink-700">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4 accent-forest-800" />
            Active (enforced during generation)
          </label>
          <div className="flex justify-end gap-2 border-t border-cream-100 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{editing ? "Save changes" : "Add constraint"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} title="Delete constraint?" width="max-w-md">
        <p className="text-sm text-ink-700">Remove <strong>{confirmDelete?.label || CONSTRAINT_LABELS[confirmDelete?.type ?? ""]?.label}</strong> from your scheduling rules?</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button variant="danger" disabled={busy} onClick={async () => {
            if (!confirmDelete) return;
            const ok = await remove("constraints", confirmDelete.id, "Constraint");
            if (ok) setConfirmDelete(null);
          }}>Delete</Button>
        </div>
      </Modal>
    </div>
  );
}
