"use client";

import { useState, type FormEvent } from "react";
import { CalendarX2, Mail, Pencil, Phone, Plus, Search, Trash2, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, useToast } from "@/components/ui";
import { useResourceActions, useSchoolBundle } from "@/components/use-school-data";
import { DAYS, slotKey } from "@/lib/constants";
import type { Teacher } from "@/db/schema";

type FormState = {
  name: string;
  email: string;
  phone: string;
  subjects: string[];
  maxPeriodsPerWeek: number;
  unavailableSlots: string[];
};

const EMPTY: FormState = { name: "", email: "", phone: "", subjects: [], maxPeriodsPerWeek: 25, unavailableSlots: [] };

export default function TeachersPage() {
  const { data, loading, reload } = useSchoolBundle();
  const { save, remove, busy } = useResourceActions(reload);
  const { push } = useToast();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [confirmDelete, setConfirmDelete] = useState<Teacher | null>(null);

  const openCreate = () => { setEditing(null); setForm(EMPTY); setModalOpen(true); };
  const openEdit = (t: Teacher) => {
    setEditing(t);
    setForm({
      name: t.name,
      email: t.email ?? "",
      phone: t.phone ?? "",
      subjects: t.subjects ?? [],
      maxPeriodsPerWeek: t.maxPeriodsPerWeek,
      unavailableSlots: t.unavailableSlots ?? [],
    });
    setModalOpen(true);
  };

  const toggleSubject = (name: string) =>
    setForm((prev) => ({
      ...prev,
      subjects: prev.subjects.includes(name) ? prev.subjects.filter((s) => s !== name) : [...prev.subjects, name],
    }));

  const toggleSlot = (dayIndex: number, periodIndex: number) => {
    const key = slotKey(dayIndex, periodIndex);
    setForm((prev) => ({
      ...prev,
      unavailableSlots: prev.unavailableSlots.includes(key)
        ? prev.unavailableSlots.filter((k) => k !== key)
        : [...prev.unavailableSlots, key],
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.subjects.length === 0) {
      push("Select at least one subject specialty.", "error");
      return;
    }
    const ok = await save("teachers", form, editing?.id);
    if (ok) { setModalOpen(false); setEditing(null); }
  };

  const days = DAYS.slice(0, data?.school.daysPerWeek ?? 5);
  const periods = Array.from({ length: data?.school.periodsPerDay ?? 8 }, (_, i) => i + 1);
  const loadById = new Map((data?.analysis.stats.teacherLoads ?? []).map((l) => [l.teacherId, l.periods]));

  const teachers = (data?.teachers ?? []).filter(
    (t) => t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.subjects.some((s) => s.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div>
      <PageHeader
        eyebrow="Staffing"
        title="Teachers & specialists"
        subtitle="Define who teaches what, their weekly workload cap and periods when they are not available."
        actions={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add teacher</Button>}
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-500" />
          <Input className="pl-9" placeholder="Search by name or subject..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <p className="text-xs text-ink-500">{teachers.length} teacher{teachers.length !== 1 ? "s" : ""}</p>
      </div>

      {loading ? <div className="p-10 text-center text-sm text-ink-500">Loading teachers...</div> : teachers.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8" />}
          title="No teachers yet"
          description="Add teachers with their subject specialties so the scheduler can assign lessons without clashes."
          action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add first teacher</Button>}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {teachers.map((t) => {
            const load = loadById.get(t.id) ?? 0;
            const pct = Math.min(100, (load / Math.max(1, t.maxPeriodsPerWeek)) * 100);
            return (
              <Card key={t.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-forest-950">{t.name}</h3>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-ink-500">
                      {t.email ? <span className="inline-flex items-center gap-1 truncate"><Mail className="h-3 w-3" /> {t.email}</span> : null}
                      {t.phone ? <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" /> {t.phone}</span> : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(t)} aria-label="Edit teacher"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(t)} aria-label="Delete teacher" className="text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {t.subjects.map((s) => <Badge key={s} tone="forest">{s}</Badge>)}
                </div>
                <div className="mt-4 border-t border-cream-100 pt-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-ink-500">Weekly load: <strong className="text-ink-900">{load}/{t.maxPeriodsPerWeek}</strong></span>
                    <span className="inline-flex items-center gap-1 text-ink-500"><CalendarX2 className="h-3 w-3" /> {t.unavailableSlots?.length ?? 0} blocked</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-cream-100">
                    <div className={`h-full rounded-full ${pct > 90 ? "bg-gold-500" : "bg-forest-700"}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit teacher" : "Add teacher"}
        subtitle="Specialties guide the scheduler; availability blocks specific periods."
        width="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name"><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Mr. Tunde Adeyemi" /></Field>
            <Field label="Max periods / week"><Input type="number" min={1} max={60} required value={form.maxPeriodsPerWeek} onChange={(e) => setForm({ ...form, maxPeriodsPerWeek: Number(e.target.value) })} /></Field>
            <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="optional" /></Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="e.g. 0803 000 0000" /></Field>
          </div>

          <Field group label="Subject specialties" hint="Click to select the subjects this teacher can teach">
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-cream-200 bg-cream-50 p-3">
              {(data?.subjects ?? []).map((s) => {
                const selected = form.subjects.includes(s.name);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSubject(s.name)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      selected ? "border-forest-800 bg-forest-800 text-white" : "border-cream-200 bg-white text-ink-700 hover:border-forest-600"
                    }`}
                  >
                    {selected ? "✓ " : ""}{s.name}
                  </button>
                );
              })}
              {(data?.subjects ?? []).length === 0 ? <p className="text-xs text-ink-500">Add subjects first.</p> : null}
            </div>
          </Field>

          <Field group label="Unavailable periods" hint="Click a cell to block this teacher from being scheduled at that time (e.g. meetings, leave).">
            <div className="overflow-x-auto rounded-xl border border-cream-200">
              <table className="w-full min-w-[420px] text-left text-[11px]">
                <thead className="bg-forest-50 text-forest-900">
                  <tr>
                    <th className="px-2 py-2 font-semibold">Day</th>
                    {periods.map((p) => <th key={p} className="px-1 py-2 text-center font-semibold">P{p}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {days.map((d) => (
                    <tr key={d.index} className="border-t border-cream-100">
                      <td className="px-2 py-1.5 font-medium text-ink-700">{d.short}</td>
                      {periods.map((p) => {
                        const blocked = form.unavailableSlots.includes(slotKey(d.index, p));
                        return (
                          <td key={p} className="p-1 text-center">
                            <button
                              type="button"
                              onClick={() => toggleSlot(d.index, p)}
                              className={`h-7 w-full rounded border text-[10px] font-semibold transition-colors cursor-pointer ${
                                blocked ? "border-red-300 bg-red-100 text-red-700" : "border-cream-200 bg-white text-ink-500/40 hover:border-forest-600"
                              }`}
                            >
                              {blocked ? "✕" : "·"}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Field>

          <div className="flex justify-end gap-2 border-t border-cream-100 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{editing ? "Save changes" : "Add teacher"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} title="Delete teacher?" width="max-w-md">
        <p className="text-sm text-ink-700">
          Deleting <strong>{confirmDelete?.name}</strong> removes them from class allocations and unassigns their lessons in generated timetables.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button variant="danger" disabled={busy} onClick={async () => {
            if (!confirmDelete) return;
            const ok = await remove("teachers", confirmDelete.id, confirmDelete.name);
            if (ok) setConfirmDelete(null);
          }}>Delete teacher</Button>
        </div>
      </Modal>
    </div>
  );
}
