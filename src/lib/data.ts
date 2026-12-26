import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  classes,
  classSubjects,
  constraints,
  rooms,
  schools,
  subjects,
  teachers,
  timetables,
  timetableEntries,
} from "@/db/schema";

export async function getSchoolBundle(schoolId: number) {
  const [school, teacherList, roomList, subjectList, classList, allocationList, constraintList, timetableList] =
    await Promise.all([
      db.select().from(schools).where(eq(schools.id, schoolId)).limit(1),
      db.select().from(teachers).where(eq(teachers.schoolId, schoolId)).orderBy(asc(teachers.name)),
      db.select().from(rooms).where(eq(rooms.schoolId, schoolId)).orderBy(asc(rooms.name)),
      db.select().from(subjects).where(eq(subjects.schoolId, schoolId)).orderBy(asc(subjects.name)),
      db.select().from(classes).where(eq(classes.schoolId, schoolId)).orderBy(asc(classes.name)),
      db.select().from(classSubjects).where(eq(classSubjects.schoolId, schoolId)).orderBy(asc(classSubjects.id)),
      db.select().from(constraints).where(eq(constraints.schoolId, schoolId)).orderBy(asc(constraints.id)),
      db
        .select()
        .from(timetables)
        .where(eq(timetables.schoolId, schoolId))
        .orderBy(desc(timetables.generatedAt)),
    ]);

  const entries =
    timetableList.length > 0
      ? await db
          .select()
          .from(timetableEntries)
          .where(eq(timetableEntries.timetableId, timetableList[0].id))
          .orderBy(asc(timetableEntries.dayIndex), asc(timetableEntries.periodIndex))
      : [];

  return {
    school: school[0],
    teachers: teacherList,
    rooms: roomList,
    subjects: subjectList,
    classes: classList,
    classSubjects: allocationList,
    constraints: constraintList,
    timetables: timetableList,
    latestEntries: entries,
  };
}

export async function getTimetableDetail(schoolId: number, timetableId: number) {
  const [timetable] = await db
    .select()
    .from(timetables)
    .where(eq(timetables.id, timetableId))
    .limit(1);
  if (!timetable || timetable.schoolId !== schoolId) return null;
  const [entries, teacherList, roomList, subjectList, classList, constraintList] = await Promise.all([
    db
      .select()
      .from(timetableEntries)
      .where(eq(timetableEntries.timetableId, timetableId))
      .orderBy(asc(timetableEntries.dayIndex), asc(timetableEntries.periodIndex)),
    db.select().from(teachers).where(eq(teachers.schoolId, schoolId)).orderBy(asc(teachers.name)),
    db.select().from(rooms).where(eq(rooms.schoolId, schoolId)).orderBy(asc(rooms.name)),
    db.select().from(subjects).where(eq(subjects.schoolId, schoolId)).orderBy(asc(subjects.name)),
    db.select().from(classes).where(eq(classes.schoolId, schoolId)).orderBy(asc(classes.name)),
    db.select().from(constraints).where(eq(constraints.schoolId, schoolId)),
  ]);
  return {
    timetable,
    entries,
    teachers: teacherList,
    rooms: roomList,
    subjects: subjectList,
    classes: classList,
    constraints: constraintList,
  };
}
