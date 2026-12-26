"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarRange, Download, FileSpreadsheet, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, useToast } from "@/components/ui";
import { apiRequest } from "@/lib/client-api";
import { useSchoolBundle } from "@/components/use-school-data";
import type { Timetable } from "@/db/schema";

export default function TimetablesPage() {
  const router = useRouter();
  const { data, loading, reload } = useSchoolBundle();
  const { push } = useToast();
  const [renaming, setRenaming] = useState<Timetable | null>(null);
  const [name, setName] = useState("");
  const [deleting, setDeleting] = useState<Timetable | null>(null);
  const [busy, setBusy] = useState(false);

  const handleRename = async () => {
    if (!renaming || !name.trim()) return;
    setBusy(true);
    try {
      await apiRequest(`/api/timetables/${renaming.id}`, { method: "PATCH", body: JSON.stringify({ name: name.trim() }) });
      push("Timetable renamed.");
      setRenaming(null);
      await reload();
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Unable to rename", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await apiRequest(`/api/timetables/${deleting.id}`, { method: "DELETE" });
      push("Timetable deleted.");
      setDeleting(null);
      await reload();
      router.refresh();
    } catch (e) {
      push(e instanceof Error ? e.message : "Unable to delete", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Generated Plans"
        title="Timetables & spreadsheets"
        subtitle="Open any version to edit cells, inspect conflicts and download a detailed Excel workbook or CSV."
        actions={<Link href="/generate"><Button><Sparkles className="h-4 w-4" /> Generate new timetable</Button></Link>}
      />

      {loading ? <div className="p-10 text-center text-sm text-ink-500">Loading timetables...</div> : !data || data.timetables.length === 0 ? (
        <EmptyState
          icon={<CalendarRange className="h-8 w-8" />}
          title="No timetables generated yet"
          description="Once your classes, teachers and subject allocations are ready, run the smart solver to create your first timetable."
          action={<Link href="/generate"><Button><Plus className="h-4 w-4" /> Generate timetable</Button></Link>}
        />
      ) : (
        <div className="space-y-3">
          {data.timetables.map((t, idx) => {
            const d = t.diagnostics;
            return (
              <Card key={t.id} className="p-5">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg font-semibold text-forest-950">{t.name}</h3>
                      <Badge tone={t.status === "ready" ? "forest" : "gold"}>{t.status === "ready" ? "Conflict-free" : "Needs review"}</Badge>
                      {idx === 0 ? <Badge tone="blue">Latest</Badge> : null}
                    </div>
                    <p className="mt-1 text-xs text-ink-500">
                      {t.term} · {t.session} · Generated {new Date(t.generatedAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-ink-700">
                      <span><strong className="tabular-nums text-forest-950">{d?.placed ?? 0}/{d?.total ?? 0}</strong> lessons placed</span>
                      <span>Solved in <strong className="tabular-nums">{d?.durationMs ?? 0}ms</strong></span>
                      <span><strong>{d?.unplaced.length ?? 0}</strong> unplaced</span>
                      <span><strong>{d?.softWarnings.length ?? 0}</strong> notes</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/timetables/${t.id}`}><Button size="sm"><CalendarRange className="h-3.5 w-3.5" /> Open spreadsheet</Button></Link>
                    <a href={`/api/timetables/${t.id}/export?format=xlsx&view=master`}>
                      <Button variant="secondary" size="sm"><FileSpreadsheet className="h-3.5 w-3.5" /> Excel</Button>
                    </a>
                    <a href={`/api/timetables/${t.id}/export?format=csv&view=master`}>
                      <Button variant="secondary" size="sm"><Download className="h-3.5 w-3.5" /> CSV</Button>
                    </a>
                    <Button variant="ghost" size="sm" onClick={() => { setRenaming(t); setName(t.name); }} aria-label="Rename"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => setDeleting(t)} aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={Boolean(renaming)} onClose={() => setRenaming(null)} title="Rename timetable" width="max-w-md">
        <form onSubmit={(e) => { e.preventDefault(); void handleRename(); }} className="space-y-4">
          <Field label="Timetable name"><Input required value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRenaming(null)}>Cancel</Button>
            <Button type="submit" disabled={busy}>Save name</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete timetable?" width="max-w-md">
        <p className="text-sm text-ink-700">Delete <strong>{deleting?.name}</strong> and all of its lesson entries? This cannot be undone.</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleting(null)}>Cancel</Button>
          <Button variant="danger" disabled={busy} onClick={handleDelete}>Delete timetable</Button>
        </div>
      </Modal>
    </div>
  );
}
