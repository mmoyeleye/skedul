import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  teachers,
  rooms,
  subjects,
  classes,
  classSubjects,
  constraints,
} from "@/db/schema";
import type { ResourceEntity } from "@/lib/resource-validation";

const TABLES = {
  teachers,
  rooms,
  subjects,
  classes,
  "class-subjects": classSubjects,
  constraints,
} as const;

export async function listResources(entity: ResourceEntity, schoolId: number) {
  switch (entity) {
    case "teachers":
      return db.select().from(teachers).where(eq(teachers.schoolId, schoolId)).orderBy(asc(teachers.name));
    case "rooms":
      return db.select().from(rooms).where(eq(rooms.schoolId, schoolId)).orderBy(asc(rooms.name));
    case "subjects":
      return db.select().from(subjects).where(eq(subjects.schoolId, schoolId)).orderBy(asc(subjects.name));
    case "classes":
      return db.select().from(classes).where(eq(classes.schoolId, schoolId)).orderBy(asc(classes.name));
    case "class-subjects":
      return db.select().from(classSubjects).where(eq(classSubjects.schoolId, schoolId)).orderBy(asc(classSubjects.id));
    case "constraints":
      return db.select().from(constraints).where(eq(constraints.schoolId, schoolId)).orderBy(asc(constraints.id));
  }
}

export async function createResource(
  entity: ResourceEntity,
  schoolId: number,
  values: Record<string, unknown>
) {
  switch (entity) {
    case "teachers":
      return db.insert(teachers).values({ ...values, schoolId } as typeof teachers.$inferInsert).returning();
    case "rooms":
      return db.insert(rooms).values({ ...values, schoolId } as typeof rooms.$inferInsert).returning();
    case "subjects":
      return db.insert(subjects).values({ ...values, schoolId } as typeof subjects.$inferInsert).returning();
    case "classes":
      return db.insert(classes).values({ ...values, schoolId } as typeof classes.$inferInsert).returning();
    case "class-subjects":
      return db.insert(classSubjects).values({ ...values, schoolId } as typeof classSubjects.$inferInsert).returning();
    case "constraints":
      return db.insert(constraints).values({ ...values, schoolId } as typeof constraints.$inferInsert).returning();
  }
}

export async function updateResource(
  entity: ResourceEntity,
  schoolId: number,
  id: number,
  values: Record<string, unknown>
) {
  const table = TABLES[entity];
  return db.update(table).set(values).where(and(eq(table.schoolId, schoolId), eq(table.id, id))).returning();
}

export async function deleteResource(entity: ResourceEntity, schoolId: number, id: number) {
  const table = TABLES[entity];
  return db.delete(table).where(and(eq(table.schoolId, schoolId), eq(table.id, id))).returning();
}
