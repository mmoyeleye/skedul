"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CalendarClock, CheckCircle2, Loader2, Save, Settings2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Badge, Button, Card, Field, Input, Select, useToast } from "@/components/ui";
import { apiRequest } from "@/lib/client-api";
import { useSchoolBundle } from "@/components/use-school-data";
import { DAYS, periodTime } from "@/lib/constants";
import type { School } from "@/db/schema";

export default function SchoolPage() {
  const { data, loading, reload } = useSchoolBundle();
  const { push } = useToast();
  const [form, setForm] = useState<Omit<School, "id" | "ownerId" | "createdAt" | "updatedAt"> | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data?.school) {
      const { id: _id, ownerId: _owner, createdAt: _c, updatedAt: _u, ...rest } = data.school;
      void _id; void _owner; void _c; void _u;
      setForm(rest);
    }
  }, [data?.school]);

  const set = (key: keyof NonNullable<typeof form>, value: string | number) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      await apiRequest("/api/school", { method: "PATCH", body: JSON.stringify(form) });
      push("School profile updated. Regenerate a timetable to apply structural changes.");
      await reload();
    } catch (err) {
      push(err instanceof Error ? err.message : "Unable to save settings", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !form) {
    return <div className="flex min-h-[300px] items-center justify-center text-ink-500"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }

  const periods = Array.from({ length: form.periodsPerDay }, (_, i) => i + 1);

  return (
    <div>
      <PageHeader
        eyebrow="Configuration"
        title="School profile & period structure"
        subtitle="These settings define the weekly grid used by the smart scheduler and all spreadsheet exports."
      />
      <form onSubmit={handleSubmit} className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card className="p-6">
          <div className="mb-5 flex items-center gap-2.5 border-b border-cream-100 pb-4">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-forest-100 text-forest-800"><Settings2 className="h-4 w-4" /></div>
            <div>
              <h2 className="font-display text-lg font-semibold text-forest-950">School identity</h2>
              <p className="text-xs text-ink-500">Appears on timetable headers and exported spreadsheets.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="School name" className="sm:col-span-2">
              <Input required value={form.name} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label="School level">
              <Select value={form.category} onChange={(e) => set("category", e.target.value)}>
                <option value="primary">Primary</option>
                <option value="secondary">Secondary</option>
                <option value="combined">Primary & Secondary</option>
              </Select>
            </Field>
            <Field label="Address / Location">
              <Input value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} placeholder="City, State" />
            </Field>
            <Field label="Current term">
              <Select value={form.term} onChange={(e) => set("term", e.target.value)}>
                <option value="First Term">First Term</option>
                <option value="Second Term">Second Term</option>
                <option value="Third Term">Third Term</option>
              </Select>
            </Field>
            <Field label="Academic session">
              <Input required value={form.session} onChange={(e) => set("session", e.target.value)} placeholder="2026/2027" />
            </Field>
          </div>

          <div className="mb-4 mt-7 flex items-center gap-2.5 border-b border-cream-100 pb-4">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-gold-100 text-gold-600"><CalendarClock className="h-4 w-4" /></div>
            <div>
              <h2 className="font-display text-lg font-semibold text-forest-950">Daily timetable grid</h2>
              <p className="text-xs text-ink-500">Controls period count, recess placement and displayed start times.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="School days / week" hint="Monday onward (5 or 6 days)">
              <Select value={form.daysPerWeek} onChange={(e) => set("daysPerWeek", Number(e.target.value))}>
                <option value={5}>5 days (Mon–Fri)</option>
                <option value={6}>6 days (Mon–Sat)</option>
              </Select>
            </Field>
            <Field label="Periods / day">
              <Input type="number" min={4} max={12} required value={form.periodsPerDay} onChange={(e) => set("periodsPerDay", Number(e.target.value))} />
            </Field>
            <Field label="Period duration (mins)">
              <Input type="number" min={20} max={90} required value={form.periodMinutes} onChange={(e) => set("periodMinutes", Number(e.target.value))} />
            </Field>
            <Field label="First period starts">
              <Input type="time" required value={form.startTime} onChange={(e) => set("startTime", e.target.value)} />
            </Field>
            <Field label="Break after period" hint="0 disables break">
              <Input type="number" min={0} max={form.periodsPerDay} required value={form.breakAfterPeriod} onChange={(e) => set("breakAfterPeriod", Number(e.target.value))} />
            </Field>
            <Field label="Break duration (mins)">
              <Input type="number" min={0} max={60} required value={form.breakMinutes} onChange={(e) => set("breakMinutes", Number(e.target.value))} />
            </Field>
          </div>
          <div className="mt-6 flex items-center justify-end gap-3 border-t border-cream-100 pt-5">
            <Button type="submit" size="lg" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save school settings
            </Button>
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-forest-950">Bell schedule preview</h3>
              <Badge tone="gold">{form.periodsPerDay} periods</Badge>
            </div>
            <p className="mt-1 text-xs text-ink-500">Automatically calculated from your start time and break settings.</p>
            <div className="mt-4 space-y-1.5">
              {periods.map((p) => (
                <div key={p}>
                  <div className="flex items-center justify-between rounded-lg border border-cream-100 bg-cream-50 px-3 py-2 text-xs">
                    <span className="font-semibold text-forest-950">Period {p}</span>
                    <span className="tabular-nums text-ink-700">
                      {periodTime(form, p)} – {periodTime(form, p + 1)}
                    </span>
                  </div>
                  {p === form.breakAfterPeriod ? (
                    <div className="my-1.5 rounded-lg border border-gold-100 bg-gold-100/60 px-3 py-1.5 text-center text-[11px] font-semibold text-gold-600">
                      ☕ Recess / Break · {form.breakMinutes} minutes
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-display text-base font-semibold text-forest-950">Active school week</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {DAYS.slice(0, form.daysPerWeek).map((d) => (
                <span key={d.index} className="inline-flex items-center gap-1 rounded-lg bg-forest-100 px-3 py-1.5 text-xs font-semibold text-forest-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {d.name}
                </span>
              ))}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-ink-500">
              Changing the number of days or periods affects capacity. Existing timetables stay untouched until you generate a new one.
            </p>
          </Card>
        </div>
      </form>
    </div>
  );
}
