import * as XLSX from "xlsx";
import type {
  ClassRoom,
  Constraint,
  Room,
  School,
  Subject,
  Teacher,
  Timetable,
  TimetableEntry,
} from "@/db/schema";
import { DAYS, periodTime } from "@/lib/constants";
import { analyzeTimetable } from "@/lib/analyze";

export type ExportParams = {
  school: School;
  timetable: Timetable;
  entries: TimetableEntry[];
  classes: ClassRoom[];
  teachers: Teacher[];
  rooms: Room[];
  subjects: Subject[];
  constraints: Constraint[];
  view: "master" | "class" | "teacher";
  classId?: number;
  teacherId?: number;
};

export function buildWorkbook(params: ExportParams): XLSX.WorkBook {
  const { school, timetable, entries, classes, teachers, rooms, subjects, constraints, view } = params;
  const days = DAYS.slice(0, school.daysPerWeek);
  const periods = Array.from({ length: school.periodsPerDay }, (_, i) => i + 1);
  const classById = new Map(classes.map((c) => [c.id, c]));
  const teacherById = new Map(teachers.map((t) => [t.id, t]));
  const roomById = new Map(rooms.map((r) => [r.id, r]));
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const wb = XLSX.utils.book_new();

  // Excel rejects duplicate tab names, names over 31 characters and some symbols
  const tabName = (name: string) => {
    const base = name.replace(/[\\/?*[\]:]/g, "-").slice(0, 31) || "Sheet";
    const taken = new Set(wb.SheetNames.map((n) => n.toLowerCase()).concat("master timetable", "summary"));
    let candidate = base;
    for (let n = 2; taken.has(candidate.toLowerCase()); n++) candidate = `${base.slice(0, 27)} (${n})`;
    return candidate;
  };
  const withWidths = (sheet: XLSX.WorkSheet, widths: number[]) => {
    sheet["!cols"] = widths.map((wch) => ({ wch }));
    return sheet;
  };
  const dayColumns = [22, ...days.map(() => 48)];

  const describe = (entry?: TimetableEntry, verbose = false) => {
    if (!entry) return "";
    const subject = entry.subjectId ? subjectById.get(entry.subjectId)?.name ?? "—" : "Free";
    const teacher = entry.teacherId ? teacherById.get(entry.teacherId)?.name : "";
    const room = entry.roomId ? roomById.get(entry.roomId)?.name : "";
    if (!verbose) return [subject, teacher ? `(${teacher})` : "", room ? `@ ${room}` : ""].filter(Boolean).join(" ");
    return [subject, teacher, room].filter(Boolean).join(" | ");
  };

  const entryAt = (classId: number, dayIndex: number, periodIndex: number) =>
    entries.find(
      (e) => e.classId === classId && e.dayIndex === dayIndex && e.periodIndex === periodIndex
    );

  const makeClassSheet = (cls: ClassRoom) => {
    const rows: string[][] = [];
    rows.push([`${school.name} — ${cls.name} Weekly Lesson Timetable`]);
    rows.push([`${timetable.name} | ${timetable.term}, ${timetable.session} | Class Teacher: ${teacherById.get(cls.classTeacherId ?? -1)?.name ?? "Not assigned"}`]);
    rows.push([]);
    rows.push(["Period / Time", ...days.map((d) => d.name)]);
    for (const p of periods) {
      rows.push([
        `Period ${p} (${periodTime(school, p)})`,
        ...days.map((d) => describe(entryAt(cls.id, d.index, p), true)),
      ]);
      if (p === school.breakAfterPeriod) {
        rows.push([`BREAK (${school.breakMinutes} mins)`, ...days.map(() => "BREAK / RECESS")]);
      }
    }
    return withWidths(XLSX.utils.aoa_to_sheet(rows), dayColumns);
  };

  if (view === "class" && params.classId) {
    const cls = classById.get(params.classId) ?? classes[0];
    if (cls) XLSX.utils.book_append_sheet(wb, makeClassSheet(cls), tabName(cls.name));
  } else if (view === "teacher" && params.teacherId) {
    const teacher = teacherById.get(params.teacherId) ?? teachers[0];
    if (teacher) {
      const rows: string[][] = [];
      rows.push([`${school.name} — ${teacher.name} Teaching Schedule`]);
      rows.push([`${timetable.name} | ${timetable.term}, ${timetable.session}`]);
      rows.push([]);
      rows.push(["Period / Time", ...days.map((d) => d.name)]);
      for (const p of periods) {
        const cells = days.map((d) =>
          entries
            .filter((e) => e.dayIndex === d.index && e.periodIndex === p && e.teacherId === teacher.id)
            .map((e) => `${classById.get(e.classId)?.name ?? ""}: ${describe(e, true)}`)
            .join(" ; ")
        );
        rows.push([`Period ${p} (${periodTime(school, p)})`, ...cells]);
        if (p === school.breakAfterPeriod) rows.push([`BREAK (${school.breakMinutes} mins)`, ...days.map(() => "BREAK")]);
      }
      XLSX.utils.book_append_sheet(wb, withWidths(XLSX.utils.aoa_to_sheet(rows), dayColumns), "Teacher Schedule");
    }
  } else {
    // Master grid: rows are classes, columns are day × period
    const header1 = ["Class / Arm", ...days.flatMap((d) => periods.map(() => d.name))];
    const header2 = ["Period →", ...days.flatMap((d) => periods.map((p) => `P${p} · ${periodTime(school, p)}`))];
    const masterRows: string[][] = [header1, header2];
    for (const cls of classes) {
      masterRows.push([
        cls.name,
        ...days.flatMap((d) => periods.map((p) => describe(entryAt(cls.id, d.index, p)))),
      ]);
    }
    const master = XLSX.utils.aoa_to_sheet(masterRows);
    master["!cols"] = [{ wch: 18 }, ...header1.slice(1).map(() => ({ wch: 26 }))];
    XLSX.utils.book_append_sheet(wb, master, "Master Timetable");

    for (const cls of classes) {
      XLSX.utils.book_append_sheet(wb, makeClassSheet(cls), tabName(cls.name));
    }

    const analysis = analyzeTimetable({
      entries,
      classes,
      teachers,
      rooms,
      subjects,
      constraints,
      periodsPerDay: school.periodsPerDay,
    });
    const summaryRows: (string | number)[][] = [
      ["SCHOOL TIMETABLE SUMMARY"],
      ["School", school.name],
      ["Category", school.category],
      ["Term / Session", `${timetable.term} / ${timetable.session}`],
      ["Timetable", timetable.name],
      ["Generated", new Date(timetable.generatedAt).toLocaleString("en-NG")],
      ["", ""],
      ["Total lessons", analysis.stats.totalLessons],
      ["Classes", analysis.stats.classCount],
      ["Teachers", analysis.stats.teacherCount],
      ["Rooms / Facilities", analysis.stats.roomCount],
      ["Unassigned teachers", analysis.stats.unassignedTeacher],
      ["Unassigned rooms", analysis.stats.unassignedRoom],
      ["Conflicts", analysis.conflicts.filter((c) => c.severity === "error").length],
      ["Warnings", analysis.conflicts.filter((c) => c.severity === "warning").length],
      ["", ""],
      ["TEACHER WEEKLY LOAD", "Periods"],
      ...analysis.stats.teacherLoads.map((t) => [t.name, t.periods]),
      ["", ""],
      ["SUBJECT DISTRIBUTION", "Periods"],
      ...analysis.stats.subjectDistribution.map((s) => [s.name, s.periods]),
    ];
    if (analysis.conflicts.length > 0) {
      summaryRows.push(["", ""], ["DIAGNOSTICS", "DETAIL"]);
      for (const c of analysis.conflicts) summaryRows.push([c.severity.toUpperCase(), c.message]);
    }
    XLSX.utils.book_append_sheet(wb, withWidths(XLSX.utils.aoa_to_sheet(summaryRows), [34, 70]), "Summary");
  }

  return wb;
}

export function workbookToCsvBuffer(wb: XLSX.WorkBook, sheetIndex = 0): Buffer {
  const sheetName = wb.SheetNames[sheetIndex] ?? wb.SheetNames[0];
  const csv = XLSX.utils.sheet_to_csv(wb.Sheets[sheetName], { FS: ",", blankrows: false });
  return Buffer.from("\uFEFF" + csv, "utf8");
}
