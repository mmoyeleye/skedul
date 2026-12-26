import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  users,
  schools,
  teachers,
  rooms,
  subjects,
  classes,
  classSubjects,
  constraints,
  timetables,
  timetableEntries,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth";
import { generateTimetable } from "@/lib/scheduler";
import { PRIMARY_SUBJECTS, SECONDARY_SUBJECTS, slotKey } from "@/lib/constants";

export const DEMO_EMAIL = "admin@greenfield.edu.ng";
export const DEMO_PASSWORD = "demo1234";

export async function ensureDemoSchool(): Promise<number> {
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, DEMO_EMAIL))
    .limit(1);
  if (existing.length > 0) return existing[0].id;

  const [user] = await db
    .insert(users)
    .values({
      email: DEMO_EMAIL,
      passwordHash: hashPassword(DEMO_PASSWORD),
      fullName: "Mrs. Folake Adebayo",
    })
    .returning({ id: users.id });

  const [school] = await db
    .insert(schools)
    .values({
      ownerId: user.id,
      name: "Greenfield College, Ibadan",
      category: "secondary",
      address: "Bodija Estate, Ibadan, Oyo State",
      term: "First Term",
      session: "2026/2027",
      daysPerWeek: 5,
      periodsPerDay: 8,
      periodMinutes: 40,
      breakAfterPeriod: 4,
      breakMinutes: 20,
      startTime: "08:00",
    })
    .returning({ id: schools.id });

  await populateSchoolSample(school.id, "secondary", true);
  return user.id;
}

export async function createStarterData(
  schoolId: number,
  category: string,
  fullSample: boolean
): Promise<void> {
  if (fullSample) {
    await populateSchoolSample(schoolId, category, true);
    return;
  }

  const subjectRows = await db
    .insert(subjects)
    .values(
      (category === "primary" ? PRIMARY_SUBJECTS : SECONDARY_SUBJECTS)
        .slice(0, 12)
        .map((s) => ({ ...s, schoolId }))
    )
    .returning();

  await db.insert(rooms).values([
    { schoolId, name: "Room 1A", type: "classroom", capacity: 40 },
    { schoolId, name: "Room 1B", type: "classroom", capacity: 40 },
    { schoolId, name: "Science Lab", type: "laboratory", capacity: 45 },
  ]);

  await db.insert(teachers).values([
    {
      schoolId,
      name: "Mr. Samuel Okafor",
      email: "s.okafor@school.edu.ng",
      subjects: ["Mathematics", "Basic Science"],
      maxPeriodsPerWeek: 25,
    },
    {
      schoolId,
      name: "Ms. Chidinma Eze",
      email: "c.eze@school.edu.ng",
      subjects: ["English Language", "Literature-in-English", "Civic Education"],
      maxPeriodsPerWeek: 25,
    },
  ]);

  const [cls] = await db
    .insert(classes)
    .values({ schoolId, name: category === "primary" ? "Primary 1A" : "JSS 1A", level: category === "primary" ? "Primary 1" : "JSS 1", arm: "A", studentCount: 35 })
    .returning();

  await db.insert(classSubjects).values(
    subjectRows.slice(0, 8).map((s, i) => ({
      schoolId,
      classId: cls.id,
      subjectId: s.id,
      weeklyPeriods: i < 2 ? 5 : 3,
      blockSize: 1,
    }))
  );
}

async function populateSchoolSample(
  schoolId: number,
  category: string,
  generateInitial: boolean
) {
  const secondaryClassrooms = [
    { name: "JSS 1A Classroom", type: "classroom", capacity: 42 },
    { name: "JSS 1B Classroom", type: "classroom", capacity: 42 },
    { name: "JSS 2A Classroom", type: "classroom", capacity: 45 },
    { name: "JSS 2B Classroom", type: "classroom", capacity: 45 },
    { name: "JSS 3A Classroom", type: "classroom", capacity: 45 },
    { name: "SS 1 Science Room", type: "classroom", capacity: 48 },
    { name: "SS 2 Arts Room", type: "classroom", capacity: 48 },
  ];
  const primaryClassrooms = [1, 2, 3, 4, 5, 6].map((n) => ({ name: `Primary ${n}A Classroom`, type: "classroom", capacity: 40 }));
  const roomDefs = [
    ...(category === "primary" ? primaryClassrooms : secondaryClassrooms),
    { name: "Science Laboratory", type: "laboratory", capacity: 50, facilities: ["Microscopes", "Apparatus"] },
    { name: "ICT Laboratory", type: "laboratory", capacity: 40, facilities: ["Computers", "Projector"] },
    { name: "Home Economics Lab", type: "workshop", capacity: 35, facilities: ["Kitchen", "Sewing machines"] },
    { name: "Basic Technology Workshop", type: "workshop", capacity: 35, facilities: ["Tools", "Woodwork"] },
    { name: "Sports Field", type: "field", capacity: 200 },
    { name: "School Hall", type: "hall", capacity: 300 },
  ];

  const insertedRooms = await db
    .insert(rooms)
    .values(roomDefs.map((r) => ({ ...r, schoolId })))
    .returning();
  const roomByName = new Map(insertedRooms.map((r) => [r.name, r]));

  const subjectDefs = category === "primary" ? PRIMARY_SUBJECTS : SECONDARY_SUBJECTS;
  const insertedSubjects = await db
    .insert(subjects)
    .values(subjectDefs.map((s) => ({ ...s, schoolId })))
    .returning();
  const subjectByName = new Map(insertedSubjects.map((s) => [s.name, s]));

  const teacherDefs = [
    { name: "Mr. Tunde Adeyemi", subjects: ["Mathematics", "Further Mathematics"], maxPeriodsPerWeek: 28, phone: "0803 412 8890" },
    { name: "Mrs. Ngozi Okafor", subjects: ["English Language", "Literature-in-English"], maxPeriodsPerWeek: 28, phone: "0805 221 7741" },
    { name: "Mr. Bisi Olawale", subjects: ["Physics", "Basic Science"], maxPeriodsPerWeek: 26, phone: "0802 776 3310" },
    { name: "Mrs. Amina Bello", subjects: ["Chemistry", "Basic Science"], maxPeriodsPerWeek: 26, phone: "0813 550 9921" },
    { name: "Mr. Chukwuemeka Nwosu", subjects: ["Biology", "Agricultural Science"], maxPeriodsPerWeek: 26, phone: "0806 918 0042" },
    { name: "Mr. Segun Adebayo", subjects: ["Government", "History", "Civic Education"], maxPeriodsPerWeek: 26, phone: "0807 334 1188" },
    { name: "Mrs. Funmilayo Ajayi", subjects: ["Economics", "Commerce", "Accounting"], maxPeriodsPerWeek: 26, phone: "0809 660 1245" },
    { name: "Rev. Isaac Musa", subjects: ["Christian Religious Studies", "Religious & Moral Education"], maxPeriodsPerWeek: 22, phone: "0804 882 7701" },
    { name: "Mr. Musa Abdullahi", subjects: ["Islamic Religious Studies", "Religious & Moral Education", "Yoruba"], maxPeriodsPerWeek: 22, phone: "0812 445 0918" },
    { name: "Mrs. Grace Etim", subjects: ["Computer Studies", "Information Technology"], maxPeriodsPerWeek: 24, phone: "0803 771 2256" },
    { name: "Mr. Emeka Umeh", subjects: ["Basic Technology", "Technical Drawing"], maxPeriodsPerWeek: 24, phone: "0808 319 6402" },
    { name: "Mrs. Bukola Fatokun", subjects: ["Home Economics", "Fine Art", "Fine Art & Craft"], maxPeriodsPerWeek: 24, phone: "0805 908 4411" },
    { name: "Mr. Babatunde Lawal", subjects: ["French", "Igbo", "Mother Tongue", "Reading & Dictionary"], maxPeriodsPerWeek: 24, phone: "0810 224 6678" },
    { name: "Coach Stella Danjuma", subjects: ["Physical & Health Education", "Music"], maxPeriodsPerWeek: 24, phone: "0802 663 8817" },
    { name: "Mrs. Yetunde Balogun", subjects: ["Geography", "Social Studies"], maxPeriodsPerWeek: 24, phone: "0806 552 9103" },
    { name: "Mrs. Kemi Ogunleye", subjects: ["Mathematics"], maxPeriodsPerWeek: 26, phone: "0807 445 1209" },
    { name: "Mr. Chinedu Obi", subjects: ["English Language", "Literature-in-English"], maxPeriodsPerWeek: 26, phone: "0804 119 7783" },
  ];

  const insertedTeachers = await db
    .insert(teachers)
    .values(
      teacherDefs.map((t, i) => ({
        schoolId,
        name: t.name,
        email: `${t.name.toLowerCase().replace(/[^a-z0-9]+/g, ".")}@greenfield.edu.ng`,
        phone: t.phone,
        subjects: t.subjects,
        maxPeriodsPerWeek: t.maxPeriodsPerWeek,
        unavailableSlots: i === 2 ? [slotKey(1, 7), slotKey(1, 8)] : i === 9 ? [slotKey(4, 7), slotKey(4, 8)] : [],
      }))
    )
    .returning();
  const teacherByName = new Map(insertedTeachers.map((t) => [t.name, t]));

  const secondaryClassDefs = [
    { name: "JSS 1A", level: "JSS 1", arm: "A", studentCount: 40, room: "JSS 1A Classroom", classTeacher: "Mr. Segun Adebayo" },
    { name: "JSS 1B", level: "JSS 1", arm: "B", studentCount: 38, room: "JSS 1B Classroom", classTeacher: "Mrs. Funmilayo Ajayi" },
    { name: "JSS 2A", level: "JSS 2", arm: "A", studentCount: 42, room: "JSS 2A Classroom", classTeacher: "Mrs. Ngozi Okafor" },
    { name: "JSS 2B", level: "JSS 2", arm: "B", studentCount: 41, room: "JSS 2B Classroom", classTeacher: "Mr. Emeka Umeh" },
    { name: "JSS 3A", level: "JSS 3", arm: "A", studentCount: 44, room: "JSS 3A Classroom", classTeacher: "Mrs. Yetunde Balogun" },
    { name: "SS 1 Science", level: "SS 1", arm: "Science", studentCount: 36, room: "SS 1 Science Room", classTeacher: "Mr. Bisi Olawale" },
    { name: "SS 2 Arts", level: "SS 2", arm: "Arts", studentCount: 39, room: "SS 2 Arts Room", classTeacher: "Mr. Tunde Adeyemi" },
  ];

  const primaryClassDefs = [
    { name: "Primary 1A", level: "Primary 1", arm: "A", studentCount: 30, room: "Primary 1A Classroom", classTeacher: "Mr. Segun Adebayo" },
    { name: "Primary 2A", level: "Primary 2", arm: "A", studentCount: 32, room: "Primary 2A Classroom", classTeacher: "Mrs. Funmilayo Ajayi" },
    { name: "Primary 3A", level: "Primary 3", arm: "A", studentCount: 34, room: "Primary 3A Classroom", classTeacher: "Mrs. Ngozi Okafor" },
    { name: "Primary 4A", level: "Primary 4", arm: "A", studentCount: 35, room: "Primary 4A Classroom", classTeacher: "Mr. Emeka Umeh" },
    { name: "Primary 5A", level: "Primary 5", arm: "A", studentCount: 36, room: "Primary 5A Classroom", classTeacher: "Mrs. Yetunde Balogun" },
    { name: "Primary 6A", level: "Primary 6", arm: "A", studentCount: 38, room: "Primary 6A Classroom", classTeacher: "Mr. Tunde Adeyemi" },
  ];

  const classDefs = category === "primary" ? primaryClassDefs : secondaryClassDefs;

  const insertedClasses = await db
    .insert(classes)
    .values(
      classDefs.map((c) => ({
        schoolId,
        name: c.name,
        level: c.level,
        arm: c.arm,
        studentCount: c.studentCount,
        roomId: roomByName.get(c.room)?.id ?? null,
        classTeacherId: teacherByName.get(c.classTeacher)?.id ?? null,
      }))
    )
    .returning();
  const classByName = new Map(insertedClasses.map((c) => [c.name, c]));

  const jssCurriculum: Record<string, number> = {
    "Mathematics": 5,
    "English Language": 5,
    "Basic Science": 4,
    "Social Studies": 3,
    "Civic Education": 2,
    "Christian Religious Studies": 3,
    "Basic Technology": 2,
    "Agricultural Science": 2,
    "Home Economics": 2,
    "Fine Art": 2,
    "Music": 1,
    "Physical & Health Education": 2,
    "French": 2,
    "Computer Studies": 2,
  };

  const ss1Curriculum: Record<string, number> = {
    "Mathematics": 6,
    "English Language": 5,
    "Physics": 4,
    "Chemistry": 4,
    "Biology": 4,
    "Further Mathematics": 3,
    "Economics": 3,
    "Government": 2,
    "Christian Religious Studies": 2,
    "Computer Studies": 2,
    "Physical & Health Education": 1,
    "French": 1,
  };

  const ss2Curriculum: Record<string, number> = {
    "Mathematics": 5,
    "English Language": 5,
    "Literature-in-English": 4,
    "Government": 4,
    "Economics": 4,
    "History": 3,
    "Geography": 3,
    "Christian Religious Studies": 2,
    "Civic Education": 2,
    "Commerce": 3,
    "Physical & Health Education": 1,
    "French": 1,
  };

  // Distribute teachers teaching the same subject across classes to avoid overload
  const teacherAssignmentCursor = new Map<string, number>();
  const findTeacherForSubject = (subjectName: string): number | null => {
    const matches = insertedTeachers.filter((t) =>
      t.subjects.some((s) => s.toLowerCase() === subjectName.toLowerCase())
    );
    if (matches.length === 0) return null;
    const cursor = teacherAssignmentCursor.get(subjectName) ?? 0;
    teacherAssignmentCursor.set(subjectName, cursor + 1);
    return matches[cursor % matches.length].id;
  };

  const primaryCurriculum: Record<string, number> = {
    "Mathematics": 5,
    "English Language": 5,
    "Basic Science": 4,
    "Basic Technology": 2,
    "Social Studies": 3,
    "Civic Education": 2,
    "Religious & Moral Education": 2,
    "Agricultural Science": 2,
    "Home Economics": 2,
    "Fine Art & Craft": 2,
    "Music": 1,
    "Physical & Health Education": 2,
    "Information Technology": 2,
    "French": 1,
    "Reading & Dictionary": 2,
  };

  const allocations: (typeof classSubjects.$inferInsert)[] = [];
  for (const cls of insertedClasses) {
    const curriculum = category === "primary"
      ? primaryCurriculum
      : cls.name.startsWith("SS 1")
      ? ss1Curriculum
      : cls.name.startsWith("SS 2")
      ? ss2Curriculum
      : jssCurriculum;
    for (const [subjectName, periods] of Object.entries(curriculum)) {
      const subject = subjectByName.get(subjectName);
      if (!subject) continue;
      allocations.push({
        schoolId,
        classId: cls.id,
        subjectId: subject.id,
        teacherId: findTeacherForSubject(subjectName),
        weeklyPeriods: periods,
        blockSize: 0,
        preferredRoomId: null,
      });
    }
  }
  await db.insert(classSubjects).values(allocations);

  await db.insert(constraints).values([
    {
      schoolId,
      type: "school_event",
      label: "Morning Assembly & Devotion",
      dayIndex: 0,
      periodIndex: 1,
    },
    {
      schoolId,
      type: "room_reservation",
      label: "ICT Club / System Maintenance",
      roomId: roomByName.get("ICT Laboratory")?.id ?? null,
      dayIndex: 4,
      periodIndex: 7,
    },
    {
      schoolId,
      type: "room_reservation",
      label: "ICT Club / System Maintenance",
      roomId: roomByName.get("ICT Laboratory")?.id ?? null,
      dayIndex: 4,
      periodIndex: 8,
    },
    {
      schoolId,
      type: "teacher_unavailable",
      label: category === "primary" ? "Science Panel Meeting" : "Physics Department Meeting",
      teacherId: teacherByName.get("Mr. Bisi Olawale")?.id ?? null,
      dayIndex: 2,
      periodIndex: 6,
    },
    {
      schoolId,
      type: "max_daily_subject",
      label: "At most 2 Mathematics periods per day",
      classId: classByName.get(category === "primary" ? "Primary 6A" : "SS 1 Science")?.id ?? null,
      subjectId: subjectByName.get("Mathematics")?.id ?? null,
      maxPeriods: 2,
    },
  ]);

  if (generateInitial) {
    const [schoolRow] = await db.select().from(schools).where(eq(schools.id, schoolId)).limit(1);
    const [allClasses, allSubjects, allTeachers, allRooms, allCS, allConstraints] = await Promise.all([
      db.select().from(classes).where(eq(classes.schoolId, schoolId)),
      db.select().from(subjects).where(eq(subjects.schoolId, schoolId)),
      db.select().from(teachers).where(eq(teachers.schoolId, schoolId)),
      db.select().from(rooms).where(eq(rooms.schoolId, schoolId)),
      db.select().from(classSubjects).where(eq(classSubjects.schoolId, schoolId)),
      db.select().from(constraints).where(eq(constraints.schoolId, schoolId)),
    ]);

    const result = generateTimetable({
      school: schoolRow,
      classes: allClasses,
      subjects: allSubjects,
      teachers: allTeachers,
      rooms: allRooms,
      classSubjects: allCS,
      constraints: allConstraints,
      options: { maxAttempts: 70, timeBudgetMs: 3500 },
    });

    const [tt] = await db
      .insert(timetables)
      .values({
        schoolId,
        name: "First Term Master Timetable",
        term: schoolRow.term,
        session: schoolRow.session,
        status: result.diagnostics.optimized ? "ready" : "partial",
        diagnostics: result.diagnostics,
      })
      .returning();

    if (result.lessons.length > 0) {
      await db.insert(timetableEntries).values(
        result.lessons.map((l) => ({
          timetableId: tt.id,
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
  }
}
