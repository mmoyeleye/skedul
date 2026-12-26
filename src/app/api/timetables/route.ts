import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  classes,
  classSubjects,
  constraints,
  rooms,
  subjects,
  teachers,
  timetables,
  timetableEntries,
} from "@/db/schema";
import { requireApiAuth } from "@/lib/auth";
import { generateTimetable } from "@/lib/scheduler";

const generateSchema = z.object({
  name: z.string().min(2).optional(),
  keepLocked: z.boolean().optional().default(false),
  sourceTimetableId: z.coerce.number().int().positive().optional(),
});

export async function GET() {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const schoolId = auth.ctx.school.id;

  const rows = await db
    .select({
      timetable: timetables,
      entryCount: sql<number>`count(${timetableEntries.id})::int`,
    })
    .from(timetables)
    .leftJoin(timetableEntries, eq(timetableEntries.timetableId, timetables.id))
    .where(eq(timetables.schoolId, schoolId))
    .groupBy(timetables.id)
    .orderBy(desc(timetables.generatedAt));

  return Response.json({ timetables: rows.map((r) => ({ ...r.timetable, entryCount: r.entryCount })) });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const school = auth.ctx.school;
  const schoolId = school.id;

  try {
    const body = await request.json().catch(() => ({}));
    const parsed = generateSchema.safeParse(body);
    if (!parsed.success) return Response.json({ error: "Invalid generation options." }, { status: 400 });

    const [allClasses, allSubjects, allTeachers, allRooms, allCS, allConstraints, existing] =
      await Promise.all([
        db.select().from(classes).where(eq(classes.schoolId, schoolId)),
        db.select().from(subjects).where(eq(subjects.schoolId, schoolId)),
        db.select().from(teachers).where(eq(teachers.schoolId, schoolId)),
        db.select().from(rooms).where(eq(rooms.schoolId, schoolId)),
        db.select().from(classSubjects).where(eq(classSubjects.schoolId, schoolId)),
        db.select().from(constraints).where(eq(constraints.schoolId, schoolId)),
        db.select().from(timetables).where(eq(timetables.schoolId, schoolId)).orderBy(desc(timetables.generatedAt)),
      ]);

    if (allClasses.length === 0) {
      return Response.json({ error: "Add at least one class before generating a timetable." }, { status: 400 });
    }
    if (allCS.length === 0) {
      return Response.json({ error: "Allocate subjects to your classes before generating." }, { status: 400 });
    }

    let lockedEntries: (typeof timetableEntries.$inferSelect)[] = [];
    if (parsed.data.keepLocked) {
      const sourceId = parsed.data.sourceTimetableId ?? existing[0]?.id;
      if (sourceId) {
        lockedEntries = await db
          .select()
          .from(timetableEntries)
          .where(
            and(
              eq(timetableEntries.schoolId, schoolId),
              eq(timetableEntries.timetableId, sourceId),
              eq(timetableEntries.isLocked, true)
            )
          );
      }
    }

    const result = generateTimetable({
      school,
      classes: allClasses,
      subjects: allSubjects,
      teachers: allTeachers,
      rooms: allRooms,
      classSubjects: allCS,
      constraints: allConstraints,
      lockedEntries,
      options: { maxAttempts: 110, timeBudgetMs: 5000 },
    });

    const name =
      parsed.data.name?.trim() ||
      `${school.term} Timetable v${existing.length + 1}`;

    const [created] = await db
      .insert(timetables)
      .values({
        schoolId,
        name,
        term: school.term,
        session: school.session,
        status: result.diagnostics.optimized ? "ready" : "partial",
        diagnostics: result.diagnostics,
      })
      .returning();

    if (result.lessons.length > 0) {
      await db.insert(timetableEntries).values(
        result.lessons.map((l) => ({
          timetableId: created.id,
          schoolId,
          classId: l.classId,
          dayIndex: l.dayIndex,
          periodIndex: l.periodIndex,
          subjectId: l.subjectId,
          teacherId: l.teacherId,
          roomId: l.roomId,
          isLocked: l.isLocked,
          note: l.note,
          kind: l.kind,
        }))
      );
    }

    return Response.json({ timetable: created, diagnostics: result.diagnostics }, { status: 201 });
  } catch (err) {
    console.error("generate timetable error", err);
    return Response.json({ error: "Unable to generate timetable right now." }, { status: 500 });
  }
}
