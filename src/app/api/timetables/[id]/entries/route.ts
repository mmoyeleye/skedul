import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { timetables, timetableEntries } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth";

type Context = { params: Promise<{ id: string }> };

const nullableId = z.union([z.coerce.number().int().positive(), z.literal(""), z.null()]).transform((v) =>
  v === "" || v == null ? null : Number(v)
);

const entrySchema = z.object({
  classId: z.coerce.number().int().positive(),
  dayIndex: z.coerce.number().int().min(0).max(6),
  periodIndex: z.coerce.number().int().min(1).max(12),
  subjectId: nullableId.optional().default(null),
  teacherId: nullableId.optional().default(null),
  roomId: nullableId.optional().default(null),
  isLocked: z.boolean().optional().default(false),
  note: z.string().optional().default(""),
});

const patchSchema = z.object({
  id: z.coerce.number().int().positive(),
  classId: z.coerce.number().int().positive().optional(),
  subjectId: nullableId.optional(),
  teacherId: nullableId.optional(),
  roomId: nullableId.optional(),
  isLocked: z.boolean().optional(),
  note: z.string().optional(),
  dayIndex: z.coerce.number().int().min(0).max(6).optional(),
  periodIndex: z.coerce.number().int().min(1).max(12).optional(),
});

const swapSchema = z.object({
  swap: z.object({
    aId: z.coerce.number().int().positive(),
    bId: z.coerce.number().int().positive(),
  }),
});

async function verifyTimetable(schoolId: number, timetableId: number) {
  const [row] = await db
    .select({ id: timetables.id })
    .from(timetables)
    .where(and(eq(timetables.id, timetableId), eq(timetables.schoolId, schoolId)))
    .limit(1);
  return Boolean(row);
}

export async function POST(request: Request, context: Context) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const timetableId = Number((await context.params).id);
  if (!(await verifyTimetable(auth.ctx.school.id, timetableId))) {
    return Response.json({ error: "Timetable not found" }, { status: 404 });
  }
  const parsed = entrySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid lesson" }, { status: 400 });
  }
  const d = parsed.data;
  if (d.periodIndex > auth.ctx.school.periodsPerDay || d.dayIndex >= auth.ctx.school.daysPerWeek) {
    return Response.json({ error: "Slot is outside the school week." }, { status: 400 });
  }

  // Replace any existing lesson in this class+slot
  await db
    .delete(timetableEntries)
    .where(
      and(
        eq(timetableEntries.timetableId, timetableId),
        eq(timetableEntries.classId, d.classId),
        eq(timetableEntries.dayIndex, d.dayIndex),
        eq(timetableEntries.periodIndex, d.periodIndex)
      )
    );

  const [created] = await db
    .insert(timetableEntries)
    .values({ ...d, timetableId, schoolId: auth.ctx.school.id })
    .returning();
  return Response.json({ entry: created }, { status: 201 });
}

export async function PATCH(request: Request, context: Context) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const timetableId = Number((await context.params).id);
  if (!(await verifyTimetable(auth.ctx.school.id, timetableId))) {
    return Response.json({ error: "Timetable not found" }, { status: 404 });
  }
  const body = await request.json().catch(() => ({}));
  const swapParsed = swapSchema.safeParse(body);
  if (swapParsed.success) {
    const { aId, bId } = swapParsed.data.swap;
    if (aId === bId) return Response.json({ error: "Choose two different lessons." }, { status: 400 });
    const rows = await db
      .select()
      .from(timetableEntries)
      .where(and(eq(timetableEntries.timetableId, timetableId), eq(timetableEntries.id, aId)));
    const rowA = rows[0];
    const rowsB = await db
      .select()
      .from(timetableEntries)
      .where(and(eq(timetableEntries.timetableId, timetableId), eq(timetableEntries.id, bId)));
    const rowB = rowsB[0];
    if (!rowA || !rowB) return Response.json({ error: "Lesson not found." }, { status: 404 });
    if (rowA.classId !== rowB.classId) {
      return Response.json({ error: "Lessons can only be swapped within the same class." }, { status: 400 });
    }

    await db.transaction(async (tx) => {
      await tx
        .update(timetableEntries)
        .set({ dayIndex: rowB.dayIndex, periodIndex: rowB.periodIndex })
        .where(eq(timetableEntries.id, rowA.id));
      await tx
        .update(timetableEntries)
        .set({ dayIndex: rowA.dayIndex, periodIndex: rowA.periodIndex })
        .where(eq(timetableEntries.id, rowB.id));
    });
    return Response.json({ ok: true });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Invalid update" }, { status: 400 });
  const { id, classId, ...updates } = parsed.data;
  if (classId != null) {
    const [current] = await db
      .select({ classId: timetableEntries.classId })
      .from(timetableEntries)
      .where(and(eq(timetableEntries.id, id), eq(timetableEntries.timetableId, timetableId)));
    if (current && current.classId !== classId) {
      return Response.json({ error: "Lessons can only be moved within the same class." }, { status: 400 });
    }
  }
  const [updated] = await db
    .update(timetableEntries)
    .set(updates)
    .where(and(eq(timetableEntries.id, id), eq(timetableEntries.timetableId, timetableId)))
    .returning();
  if (!updated) return Response.json({ error: "Lesson not found" }, { status: 404 });
  return Response.json({ entry: updated });
}

export async function DELETE(request: Request, context: Context) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const timetableId = Number((await context.params).id);
  if (!(await verifyTimetable(auth.ctx.school.id, timetableId))) {
    return Response.json({ error: "Timetable not found" }, { status: 404 });
  }
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id)) return Response.json({ error: "Invalid lesson id" }, { status: 400 });
  const deleted = await db
    .delete(timetableEntries)
    .where(and(eq(timetableEntries.id, id), eq(timetableEntries.timetableId, timetableId)))
    .returning();
  if (deleted.length === 0) return Response.json({ error: "Lesson not found" }, { status: 404 });
  return Response.json({ ok: true });
}
