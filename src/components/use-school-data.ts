"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, deleteResource, mutateResource } from "@/lib/client-api";
import { useToast } from "@/components/ui";
import type {
  ClassRoom,
  ClassSubject,
  Constraint,
  Room,
  School,
  Subject,
  Teacher,
  Timetable,
  TimetableEntry,
} from "@/db/schema";
import type { TimetableAnalysis } from "@/lib/analyze";

export type BundleData = {
  school: School;
  teachers: Teacher[];
  rooms: Room[];
  subjects: Subject[];
  classes: ClassRoom[];
  classSubjects: ClassSubject[];
  constraints: Constraint[];
  timetables: Timetable[];
  latestEntries: TimetableEntry[];
  analysis: TimetableAnalysis;
};

export function useSchoolBundle() {
  const [data, setData] = useState<BundleData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      const res = await apiRequest<BundleData>("/api/bundle");
      setData(res);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load school data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}

export function useResourceActions(reload: () => Promise<void>) {
  const router = useRouter();
  const { push } = useToast();
  const [busy, setBusy] = useState(false);

  const save = async (entity: string, values: Record<string, unknown>, id?: number) => {
    setBusy(true);
    try {
      await mutateResource(entity, id, values);
      push(id ? "Changes saved successfully." : "Item added successfully.");
      await reload();
      router.refresh();
      return true;
    } catch (e) {
      push(e instanceof Error ? e.message : "Unable to save item.", "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const remove = async (entity: string, id: number, label = "Item") => {
    setBusy(true);
    try {
      await deleteResource(entity, id);
      push(`${label} deleted.`);
      await reload();
      router.refresh();
      return true;
    } catch (e) {
      push(e instanceof Error ? e.message : "Unable to delete item.", "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  return { save, remove, busy };
}
