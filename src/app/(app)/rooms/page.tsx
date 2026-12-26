"use client";

import { useState, type FormEvent } from "react";
import { DoorOpen, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Select, useToast } from "@/components/ui";
import { useResourceActions, useSchoolBundle } from "@/components/use-school-data";
import { DAYS, ROOM_TYPES, slotKey } from "@/lib/constants";
import type { Room } from "@/db/schema";

type FormState = {
  name: string;
  type: string;
  capacity: number;
  facilities: string[];
  unavailableSlots: string[];
};

const EMPTY: FormState = { name: "", type: "classroom", capacity: 40, facilities: [], unavailableSlots: [] };

export default function RoomsPage() {
  const { data, loading, reload } = useSchoolBundle();
  const { save, remove, busy } = useResourceActions(reload);
  const { push } = useToast();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Room | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [facilitiesInput, setFacilitiesInput] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<Room | null>(null);

  const openCreate = () => { setEditing(null); setForm(EMPTY); setFacilitiesInput(""); setModalOpen(true); };
  const openEdit = (r: Room) => {
    setEditing(r);
    setForm({ name: r.name, type: r.type, capacity: r.capacity, facilities: r.facilities ?? [], unavailableSlots: r.unavailableSlots ?? [] });
    setFacilitiesInput((r.facilities ?? []).join(", "));
    setModalOpen(true);
  };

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
    const ok = await save("rooms", {
      ...form,
      facilities: facilitiesInput.split(",").map((s) => s.trim()).filter(Boolean),
    }, editing?.id);
    if (ok) { setModalOpen(false); setEditing(null); }
  };

  const days = DAYS.slice(0, data?.school.daysPerWeek ?? 5);
  const periods = Array.from({ length: data?.school.periodsPerDay ?? 8 }, (_, i) => i + 1);
  const rooms = (data?.rooms ?? []).filter((r) => r.name.toLowerCase().includes(search.toLowerCase()) || r.type.includes(search.toLowerCase()));
  const assignedClasses = (roomId: number) => data?.classes.filter((c) => c.roomId === roomId).map((c) => c.name) ?? [];

  return (
    <div>
      <PageHeader
        eyebrow="Facilities"
        title="Rooms & facilities"
        subtitle="Classrooms, science labs, workshops and fields — the scheduler uses these to avoid facility clashes."
        actions={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add room</Button>}
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-500" />
          <Input className="pl-9" placeholder="Search rooms or types..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <p className="text-xs text-ink-500">{rooms.length} facilit{rooms.length === 1 ? "y" : "ies"}</p>
      </div>

      {loading ? <div className="p-10 text-center text-sm text-ink-500">Loading rooms...</div> : rooms.length === 0 ? (
        <EmptyState icon={<DoorOpen className="h-8 w-8" />} title="No rooms yet" description="Add classrooms and specialist labs so lessons get proper room assignments." action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add first room</Button>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rooms.map((r) => {
            const assigned = assignedClasses(r.id);
            return (
              <Card key={r.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-forest-950">{r.name}</h3>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge tone="forest" className="capitalize">{r.type}</Badge>
                      <Badge tone="slate">Capacity {r.capacity}</Badge>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(r)} aria-label="Edit room"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(r)} aria-label="Delete room" className="text-red-600 hover:bg-red-50"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
                {r.facilities && r.facilities.length > 0 ? (
                  <p className="mt-3 text-[11px] text-ink-500">Facilities: {r.facilities.join(" · ")}</p>
                ) : null}
                <div className="mt-3 border-t border-cream-100 pt-2.5 text-[11px] text-ink-500">
                  {assigned.length > 0 ? `Permanent home for: ${assigned.join(", ")}` : "Shared / floating facility"}
                  {r.unavailableSlots?.length ? ` · ${r.unavailableSlots.length} blocked slots` : ""}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? "Edit room" : "Add room"} subtitle="Mark slots unavailable for maintenance, clubs or events." width="max-w-3xl">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Room name" className="sm:col-span-2"><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Science Laboratory" /></Field>
            <Field label="Capacity"><Input type="number" min={1} max={1000} required value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Room type">
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                {ROOM_TYPES.map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}
              </Select>
            </Field>
            <Field label="Facilities" hint="Comma-separated, e.g. Projector, Computers">
              <Input value={facilitiesInput} onChange={(e) => setFacilitiesInput(e.target.value)} placeholder="Optional" />
            </Field>
          </div>
          <Field group label="Unavailable periods" hint="Click cells to block this facility during specific periods.">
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
            <Button type="submit" disabled={busy}>{editing ? "Save changes" : "Add room"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} title="Delete room?" width="max-w-md">
        <p className="text-sm text-ink-700">Deleting <strong>{confirmDelete?.name}</strong> unassigns it from classes, constraints and timetable entries.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button variant="danger" disabled={busy} onClick={async () => {
            if (!confirmDelete) return;
            const ok = await remove("rooms", confirmDelete.id, confirmDelete.name);
            if (ok) setConfirmDelete(null);
          }}>Delete room</Button>
        </div>
      </Modal>
    </div>
  );
}
