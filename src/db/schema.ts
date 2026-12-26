import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  fullName: text("full_name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const schools = pgTable("schools", {
  id: serial("id").primaryKey(),
  ownerId: integer("owner_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: text("category").notNull().default("secondary"),
  address: text("address").default(""),
  term: text("term").notNull().default("First Term"),
  session: text("session").notNull().default("2026/2027"),
  daysPerWeek: integer("days_per_week").notNull().default(5),
  periodsPerDay: integer("periods_per_day").notNull().default(8),
  periodMinutes: integer("period_minutes").notNull().default(40),
  breakAfterPeriod: integer("break_after_period").notNull().default(4),
  breakMinutes: integer("break_minutes").notNull().default(20),
  startTime: text("start_time").notNull().default("08:00"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const teachers = pgTable("teachers", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id")
    .notNull()
    .references(() => schools.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  email: text("email").default(""),
  phone: text("phone").default(""),
  subjects: text("subjects").array().notNull().default([]),
  maxPeriodsPerWeek: integer("max_periods_per_week").notNull().default(25),
  unavailableSlots: text("unavailable_slots").array().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const rooms = pgTable("rooms", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id")
    .notNull()
    .references(() => schools.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: text("type").notNull().default("classroom"),
  capacity: integer("capacity").notNull().default(40),
  facilities: text("facilities").array().notNull().default([]),
  unavailableSlots: text("unavailable_slots").array().notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id")
    .notNull()
    .references(() => schools.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  code: text("code").notNull(),
  category: text("category").notNull().default("core"),
  color: text("color").notNull().default("#16794F"),
  roomType: text("room_type").notNull().default("any"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const classes = pgTable("classes", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id")
    .notNull()
    .references(() => schools.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  level: text("level").notNull(),
  arm: text("arm").default("A"),
  studentCount: integer("student_count").notNull().default(35),
  roomId: integer("room_id").references(() => rooms.id, {
    onDelete: "set null",
  }),
  classTeacherId: integer("class_teacher_id").references(() => teachers.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const classSubjects = pgTable(
  "class_subjects",
  {
    id: serial("id").primaryKey(),
    schoolId: integer("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    classId: integer("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    teacherId: integer("teacher_id").references(() => teachers.id, {
      onDelete: "set null",
    }),
    weeklyPeriods: integer("weekly_periods").notNull().default(3),
    blockSize: integer("block_size").notNull().default(1),
    preferredRoomId: integer("preferred_room_id").references(() => rooms.id, {
      onDelete: "set null",
    }),
  },
  (table) => [
    uniqueIndex("class_subject_unique").on(table.classId, table.subjectId),
  ]
);

export const constraints = pgTable("constraints", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id")
    .notNull()
    .references(() => schools.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  label: text("label").default(""),
  teacherId: integer("teacher_id").references(() => teachers.id, {
    onDelete: "cascade",
  }),
  classId: integer("class_id").references(() => classes.id, {
    onDelete: "cascade",
  }),
  subjectId: integer("subject_id").references(() => subjects.id, {
    onDelete: "cascade",
  }),
  roomId: integer("room_id").references(() => rooms.id, {
    onDelete: "cascade",
  }),
  dayIndex: integer("day_index"),
  periodIndex: integer("period_index"),
  maxPeriods: integer("max_periods"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type TimetableDiagnostics = {
  placed: number;
  total: number;
  unplaced: { classId: number; subjectId: number; reason: string }[];
  hardConflicts: string[];
  softWarnings: string[];
  attempts: number;
  durationMs: number;
  optimized: boolean;
};

export const timetables = pgTable("timetables", {
  id: serial("id").primaryKey(),
  schoolId: integer("school_id")
    .notNull()
    .references(() => schools.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  term: text("term").notNull(),
  session: text("session").notNull(),
  status: text("status").notNull().default("ready"),
  diagnostics: jsonb("diagnostics").$type<TimetableDiagnostics>(),
  generatedAt: timestamp("generated_at").defaultNow().notNull(),
});

export const timetableEntries = pgTable("timetable_entries", {
  id: serial("id").primaryKey(),
  timetableId: integer("timetable_id")
    .notNull()
    .references(() => timetables.id, { onDelete: "cascade" }),
  schoolId: integer("school_id")
    .notNull()
    .references(() => schools.id, { onDelete: "cascade" }),
  classId: integer("class_id")
    .notNull()
    .references(() => classes.id, { onDelete: "cascade" }),
  dayIndex: integer("day_index").notNull(),
  periodIndex: integer("period_index").notNull(),
  subjectId: integer("subject_id").references(() => subjects.id, {
    onDelete: "set null",
  }),
  teacherId: integer("teacher_id").references(() => teachers.id, {
    onDelete: "set null",
  }),
  roomId: integer("room_id").references(() => rooms.id, {
    onDelete: "set null",
  }),
  isLocked: boolean("is_locked").notNull().default(false),
  note: text("note").default(""),
  kind: text("kind").notNull().default("lesson"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type School = typeof schools.$inferSelect;
export type Teacher = typeof teachers.$inferSelect;
export type Room = typeof rooms.$inferSelect;
export type Subject = typeof subjects.$inferSelect;
export type ClassRoom = typeof classes.$inferSelect;
export type ClassSubject = typeof classSubjects.$inferSelect;
export type Constraint = typeof constraints.$inferSelect;
export type Timetable = typeof timetables.$inferSelect;
export type TimetableEntry = typeof timetableEntries.$inferSelect;
