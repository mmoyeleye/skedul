import { and, asc, eq } from "drizzle-orm";
import * as XLSX from "xlsx";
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
import { buildWorkbook, workbookToCsvBuffer } from "@/lib/export-timetable";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: Context) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const school = auth.ctx.school;
  const timetableId = Number((await context.params).id);
  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "csv" ? "csv" : "xlsx";
  const viewParam = url.searchParams.get("view");
  const view: "master" | "class" | "teacher" =
    viewParam === "class" || viewParam === "teacher" ? viewParam : "master";
  const classId = Number(url.searchParams.get("classId")) || undefined;
  const teacherId = Number(url.searchParams.get("teacherId")) || undefined;

  const [timetable] = await db
    .select()
    .from(timetables)
    .where(and(eq(timetables.id, timetableId), eq(timetables.schoolId, school.id)))
    .limit(1);
  if (!timetable) return Response.json({ error: "Timetable not found" }, { status: 404 });

  const [entries, allClasses, allTeachers, allRooms, allSubjects, allConstraints] = await Promise.all([
    db
      .select()
      .from(timetableEntries)
      .where(eq(timetableEntries.timetableId, timetableId))
      .orderBy(asc(timetableEntries.dayIndex), asc(timetableEntries.periodIndex)),
    db.select().from(classes).where(eq(classes.schoolId, school.id)).orderBy(asc(classes.name)),
    db.select().from(teachers).where(eq(teachers.schoolId, school.id)).orderBy(asc(teachers.name)),
    db.select().from(rooms).where(eq(rooms.schoolId, school.id)).orderBy(asc(rooms.name)),
    db.select().from(subjects).where(eq(subjects.schoolId, school.id)).orderBy(asc(subjects.name)),
    db.select().from(constraints).where(eq(constraints.schoolId, school.id)),
  ]);

  const wb = buildWorkbook({
    school,
    timetable,
    entries,
    classes: allClasses,
    teachers: allTeachers,
    rooms: allRooms,
    subjects: allSubjects,
    constraints: allConstraints,
    view,
    classId,
    teacherId,
  });

  const slug = school.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
  if (format === "csv") {
    const buffer = workbookToCsvBuffer(wb, 0);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}-${view}-timetable.csv"`,
      },
    });
  }

  const xlsxBuffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new Response(new Uint8Array(xlsxBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${slug}-${view}-timetable.xlsx"`,
    },
  });
}
