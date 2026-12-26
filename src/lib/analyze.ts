import type { ClassRoom, Constraint, Room, Subject, Teacher, TimetableEntry } from "@/db/schema";
import { DAYS, slotKey } from "@/lib/constants";

export type ConflictItem = {
  severity: "error" | "warning";
  message: string;
  dayIndex?: number;
  periodIndex?: number;
  classId?: number;
  entryId?: number;
};

export type TimetableAnalysis = {
  conflicts: ConflictItem[];
  stats: {
    totalLessons: number;
    classCount: number;
    teacherCount: number;
    roomCount: number;
    unassignedTeacher: number;
    unassignedRoom: number;
    teacherLoads: { teacherId: number; name: string; periods: number }[];
    subjectDistribution: { name: string; color: string; periods: number }[];
  };
};

export function analyzeTimetable(params: {
  entries: TimetableEntry[];
  classes: ClassRoom[];
  teachers: Teacher[];
  rooms: Room[];
  subjects: Subject[];
  constraints: Constraint[];
  periodsPerDay: number;
}): TimetableAnalysis {
  const { entries, classes, teachers, rooms, subjects, constraints, periodsPerDay } = params;
  const conflicts: ConflictItem[] = [];
  const classById = new Map(classes.map((c) => [c.id, c]));
  const teacherById = new Map(teachers.map((t) => [t.id, t]));
  const roomById = new Map(rooms.map((r) => [r.id, r]));
  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  const active = constraints.filter((c) => c.active);
  const schoolEvents = new Set(
    active
      .filter((c) => c.type === "school_event" && c.dayIndex != null && c.periodIndex != null)
      .map((c) => slotKey(c.dayIndex!, c.periodIndex!))
  );
  const teacherBlocked = new Set(
    active
      .filter((c) => c.type === "teacher_unavailable" && c.dayIndex != null && c.periodIndex != null)
      .map((c) => `${c.teacherId}@${slotKey(c.dayIndex!, c.periodIndex!)}`)
  );
  const roomBlocked = new Set(
    active
      .filter((c) => c.type === "room_reservation" && c.dayIndex != null && c.periodIndex != null)
      .map((c) => `${c.roomId}@${slotKey(c.dayIndex!, c.periodIndex!)}`)
  );
  const classBlocked = new Set(
    active
      .filter((c) => c.type === "class_unavailable" && c.dayIndex != null && c.periodIndex != null)
      .map((c) => `${c.classId}@${slotKey(c.dayIndex!, c.periodIndex!)}`)
  );

  for (const t of teachers) {
    for (const key of t.unavailableSlots ?? []) teacherBlocked.add(`${t.id}@${key}`);
  }
  for (const r of rooms) {
    for (const key of r.unavailableSlots ?? []) roomBlocked.add(`${r.id}@${key}`);
  }

  const slotMap = new Map<string, TimetableEntry>();
  const teacherSlots = new Map<string, TimetableEntry>();
  const roomSlots = new Map<string, TimetableEntry>();
  const teacherLoads = new Map<number, number>();
  const subjectCounts = new Map<number, number>();
  const classSubjectDay = new Map<string, number>();

  const dayLabel = (d: number) => DAYS[d]?.name ?? `Day ${d + 1}`;

  for (const e of entries) {
    const key = slotKey(e.dayIndex, e.periodIndex);
    const classKey = `${e.classId}@${key}`;
    if (slotMap.has(classKey)) {
      conflicts.push({
        severity: "error",
        message: `${classById.get(e.classId)?.name ?? "A class"} has two lessons on ${dayLabel(e.dayIndex)} Period ${e.periodIndex}.`,
        dayIndex: e.dayIndex,
        periodIndex: e.periodIndex,
        classId: e.classId,
      });
    }
    slotMap.set(classKey, e);

    if (schoolEvents.has(key)) {
      conflicts.push({
        severity: "error",
        message: `Lesson scheduled during whole-school event on ${dayLabel(e.dayIndex)} Period ${e.periodIndex}.`,
        dayIndex: e.dayIndex,
        periodIndex: e.periodIndex,
        classId: e.classId,
        entryId: e.id,
      });
    }
    if (classBlocked.has(classKey)) {
      conflicts.push({
        severity: "error",
        message: `${classById.get(e.classId)?.name ?? "A class"} is marked unavailable on ${dayLabel(e.dayIndex)} Period ${e.periodIndex}.`,
        dayIndex: e.dayIndex,
        periodIndex: e.periodIndex,
        classId: e.classId,
        entryId: e.id,
      });
    }
    if (e.teacherId != null) {
      const tk = `${e.teacherId}@${key}`;
      if (teacherSlots.has(tk)) {
        conflicts.push({
          severity: "error",
          message: `${teacherById.get(e.teacherId)?.name ?? "A teacher"} is double-booked on ${dayLabel(e.dayIndex)} Period ${e.periodIndex}.`,
          dayIndex: e.dayIndex,
          periodIndex: e.periodIndex,
          classId: e.classId,
          entryId: e.id,
        });
      }
      teacherSlots.set(tk, e);
      teacherLoads.set(e.teacherId, (teacherLoads.get(e.teacherId) ?? 0) + 1);
      if (teacherBlocked.has(tk)) {
        conflicts.push({
          severity: "error",
          message: `${teacherById.get(e.teacherId)?.name ?? "A teacher"} is unavailable on ${dayLabel(e.dayIndex)} Period ${e.periodIndex}.`,
          dayIndex: e.dayIndex,
          periodIndex: e.periodIndex,
          classId: e.classId,
          entryId: e.id,
        });
      }
      const maxWeek = teacherById.get(e.teacherId)?.maxPeriodsPerWeek ?? 999;
      if ((teacherLoads.get(e.teacherId) ?? 0) > maxWeek) {
        conflicts.push({
          severity: "warning",
          message: `${teacherById.get(e.teacherId)?.name ?? "A teacher"} exceeds their weekly cap of ${maxWeek} periods.`,
          entryId: e.id,
        });
      }
    }
    if (e.roomId != null) {
      const rk = `${e.roomId}@${key}`;
      if (roomSlots.has(rk)) {
        conflicts.push({
          severity: "error",
          message: `${roomById.get(e.roomId)?.name ?? "A room"} is double-booked on ${dayLabel(e.dayIndex)} Period ${e.periodIndex}.`,
          dayIndex: e.dayIndex,
          periodIndex: e.periodIndex,
          classId: e.classId,
          entryId: e.id,
        });
      }
      roomSlots.set(rk, e);
      if (roomBlocked.has(rk)) {
        conflicts.push({
          severity: "warning",
          message: `${roomById.get(e.roomId)?.name ?? "A room"} is reserved on ${dayLabel(e.dayIndex)} Period ${e.periodIndex}.`,
          dayIndex: e.dayIndex,
          periodIndex: e.periodIndex,
          classId: e.classId,
          entryId: e.id,
        });
      }
    }
    if (e.subjectId != null) {
      subjectCounts.set(e.subjectId, (subjectCounts.get(e.subjectId) ?? 0) + 1);
      const csdKey = `${e.classId}-${e.subjectId}-${e.dayIndex}`;
      const count = (classSubjectDay.get(csdKey) ?? 0) + 1;
      classSubjectDay.set(csdKey, count);
      const cap = active.find(
        (c) =>
          c.type === "max_daily_subject" &&
          c.classId === e.classId &&
          c.subjectId === e.subjectId &&
          c.maxPeriods
      )?.maxPeriods;
      if (cap && count > cap) {
        conflicts.push({
          severity: "warning",
          message: `${classById.get(e.classId)?.name ?? "A class"} has ${count} ${subjectById.get(e.subjectId)?.name ?? ""} periods on ${dayLabel(e.dayIndex)} (cap ${cap}).`,
          dayIndex: e.dayIndex,
          periodIndex: e.periodIndex,
          classId: e.classId,
          entryId: e.id,
        });
      }
    }
    if (e.dayIndex < 0 || e.periodIndex < 1 || e.periodIndex > periodsPerDay) {
      conflicts.push({
        severity: "error",
        message: `Lesson outside configured school day/period range.`,
        entryId: e.id,
      });
    }
  }

  const unassignedTeacher = entries.filter((e) => e.teacherId == null).length;
  const unassignedRoom = entries.filter((e) => e.roomId == null).length;
  if (unassignedTeacher > 0) {
    conflicts.push({
      severity: "warning",
      message: `${unassignedTeacher} lesson(s) have no teacher assigned.`,
    });
  }

  return {
    conflicts,
    stats: {
      totalLessons: entries.length,
      classCount: classes.length,
      teacherCount: teachers.length,
      roomCount: rooms.length,
      unassignedTeacher,
      unassignedRoom,
      teacherLoads: teachers
        .map((t) => ({ teacherId: t.id, name: t.name, periods: teacherLoads.get(t.id) ?? 0 }))
        .sort((a, b) => b.periods - a.periods),
      subjectDistribution: subjects
        .map((s) => ({ name: s.name, color: s.color, periods: subjectCounts.get(s.id) ?? 0 }))
        .filter((s) => s.periods > 0)
        .sort((a, b) => b.periods - a.periods),
    },
  };
}
