import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  classes,
  constraints,
  rooms,
  subjects,
  teachers,
  timetables,
  timetableEntries,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth";
import { analyzeTimetable } from "@/lib/analyze";

type Context = { params: Promise<{ id: string }> };

async function loadTimetable(schoolId: number, timetableId: number) {
  const [timetable] = await db
    .select()
    .from(timetables)
    .where(and(eq(timetables.id, timetableId), eq(timetables.schoolId, schoolId)))
    .limit(1);
  if (!timetable) return null;
  const [entries, allClasses, allTeachers, allRooms, allSubjects, allConstraints] = await Promise.all([
    db
      .select()
      .from(timetableEntries)
      .where(eq(timetableEntries.timetableId, timetableId))
      .orderBy(asc(timetableEntries.dayIndex), asc(timetableEntries.periodIndex)),
    db.select().from(classes).where(eq(classes.schoolId, schoolId)).orderBy(asc(classes.name)),
    db.select().from(teachers).where(eq(teachers.schoolId, schoolId)).orderBy(asc(teachers.name)),
    db.select().from(rooms).where(eq(rooms.schoolId, schoolId)).orderBy(asc(rooms.name)),
    db.select().from(subjects).where(eq(subjects.schoolId, schoolId)).orderBy(asc(subjects.name)),
    db.select().from(constraints).where(eq(constraints.schoolId, schoolId)),
  ]);
  return { timetable, entries, classes: allClasses, teachers: allTeachers, rooms: allRooms, subjects: allSubjects, constraints: allConstraints };
}

export async function GET(_request: Request, context: Context) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const id = Number((await context.params).id);
  if (!Number.isInteger(id)) return Response.json({ error: "Invalid id" }, { status: 400 });
  const data = await loadTimetable(auth.ctx.school.id, id);
  if (!data) return Response.json({ error: "Timetable not found" }, { status: 404 });
  const analysis = analyzeTimetable({
    ...data,
    periodsPerDay: auth.ctx.school.periodsPerDay,
  });
  return Response.json({ ...data, analysis });
}

const patchSchema = z.object({ name: z.string().min(2).optional() });

export async function PATCH(request: Request, context: Context) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const id = Number((await context.params).id);
  const parsed = patchSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success || !parsed.data.name) {
    return Response.json({ error: "Provide a valid timetable name." }, { status: 400 });
  }
  const [updated] = await db
    .update(timetables)
    .set({ name: parsed.data.name })
    .where(and(eq(timetables.id, id), eq(timetables.schoolId, auth.ctx.school.id)))
    .returning();
  if (!updated) return Response.json({ error: "Timetable not found" }, { status: 404 });
  return Response.json({ timetable: updated });
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const id = Number((await context.params).id);
  const deleted = await db
    .delete(timetables)
    .where(and(eq(timetables.id, id), eq(timetables.schoolId, auth.ctx.school.id)))
    .returning();
  if (deleted.length === 0) return Response.json({ error: "Timetable not found" }, { status: 404 });
  return Response.json({ ok: true });
}
