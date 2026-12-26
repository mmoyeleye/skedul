"use client";

import { useState, type FormEvent } from "react";
import { BookOpen, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Select, useToast } from "@/components/ui";
import { useResourceActions, useSchoolBundle } from "@/components/use-school-data";
import { SUBJECT_CATEGORIES, SUBJECT_COLORS } from "@/lib/constants";
import type { Subject } from "@/db/schema";

type FormState = {
  name: string;
  code: string;
  category: string;
  color: string;
  roomType: string;
};

const EMPTY: FormState = { name: "", code: "", category: "core", color: "#16794F", roomType: "any" };

export default function SubjectsPage() {
  const { data, loading, reload } = useSchoolBundle();
  const { save, remove, busy } = useResourceActions(reload);
  const { push } = useToast();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [confirmDelete, setConfirmDelete] = useState<Subject | null>(null);

  const openCreate = () => { setEditing(null); setForm(EMPTY); setModalOpen(true); };
  const openEdit = (s: Subject) => {
    setEditing(s);
    setForm({ name: s.name, code: s.code, category: s.category, color: s.color, roomType: s.roomType });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await save("subjects", form, editing?.id);
    if (ok) { setModalOpen(false); setEditing(null); }
  };

  const subjects = (data?.subjects ?? []).filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.code.toLowerCase().includes(search.toLowerCase())
  );
  const allocationCount = (id: number) =>
    data?.classSubjects.filter((cs) => cs.subjectId === id).length ?? 0;

  return (
    <div>
      <PageHeader
        eyebrow="Curriculum"
        title="Subject catalogue"
        subtitle="Manage the subjects offered by your school, their colour coding and required facility type."
        actions={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add subject</Button>}
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-500" />
          <Input className="pl-9" placeholder="Search subjects or codes..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <p className="text-xs text-ink-500">{subjects.length} subject{subjects.length !== 1 ? "s" : ""}</p>
      </div>

      {loading ? <div className="p-10 text-center text-sm text-ink-500">Loading subjects...</div> : subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-8 w-8" />}
          title="No subjects found"
          description="Add your school's subjects to start allocating weekly periods to classes."
          action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add first subject</Button>}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {subjects.map((s) => (
            <Card key={s.id} className="p-4 transition-shadow hover:shadow-md">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-xs font-bold text-white" style={{ backgroundColor: s.color }}>
                    {s.code.slice(0, 3)}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-forest-950">{s.name}</h3>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge tone="slate" className="capitalize">{s.category}</Badge>
                      <Badge tone="forest" className="capitalize">{s.roomType === "any" ? "Any room" : `${s.roomType} required`}</Badge>
                    </div>
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(s)} aria-label={`Edit ${s.name}`}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(s)} aria-label={`Delete ${s.name}`} className="text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </div>
              <p className="mt-3 border-t border-cream-100 pt-2.5 text-[11px] text-ink-500">
                Allocated to {allocationCount(s.id)} class{allocationCount(s.id) !== 1 ? "es" : ""} · Code {s.code}
              </p>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit subject" : "Add subject"}
        subtitle="Subjects can be allocated to any class with weekly period quotas."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
            <Field label="Subject name"><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Further Mathematics" /></Field>
            <Field label="Short code"><Input required maxLength={12} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="FMM" /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category">
              <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {SUBJECT_CATEGORIES.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}
              </Select>
            </Field>
            <Field label="Room / facility type" hint="Used to auto-assign labs & workshops">
              <Select value={form.roomType} onChange={(e) => setForm({ ...form, roomType: e.target.value })}>
                <option value="any">Any classroom</option>
                <option value="laboratory">Laboratory</option>
                <option value="workshop">Workshop</option>
                <option value="field">Sports field</option>
                <option value="hall">Hall</option>
              </Select>
            </Field>
          </div>
          <Field group label="Timetable colour">
            <div className="flex flex-wrap items-center gap-2">
              {SUBJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm({ ...form, color: c })}
                  className={`h-8 w-8 rounded-lg border-2 transition-transform hover:scale-110 cursor-pointer ${form.color === c ? "border-forest-950 scale-110" : "border-transparent"}`}
                  style={{ backgroundColor: c }}
                  aria-label={`Select colour ${c}`}
                />
              ))}
              <Input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="ml-1 h-8 w-12 cursor-pointer p-1" />
            </div>
          </Field>
          <div className="flex justify-end gap-2 border-t border-cream-100 pt-4">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>{editing ? "Save changes" : "Add subject"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} title="Delete subject?" width="max-w-md">
        <p className="text-sm text-ink-700">
          Deleting <strong>{confirmDelete?.name}</strong> will also remove its allocations from classes and timetable entries.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button variant="danger" disabled={busy} onClick={async () => {
            if (!confirmDelete) return;
            const ok = await remove("subjects", confirmDelete.id, confirmDelete.name);
            if (ok) setConfirmDelete(null);
          }}>Delete subject</Button>
        </div>
      </Modal>
    </div>
  );
}
