import { z } from "zod";

const nullableInt = z.union([z.number().int().nullable(), z.literal("")]).transform((v) =>
  v === "" || v == null ? null : Number(v)
);

const intOrString = z.union([z.number().int(), z.string()]).transform((v) => Number(v));

export const resourceSchemas = {
  teachers: z.object({
    name: z.string().min(2),
    email: z.string().optional().default(""),
    phone: z.string().optional().default(""),
    subjects: z.array(z.string()).optional().default([]),
    maxPeriodsPerWeek: intOrString.pipe(z.number().int().min(1).max(60)).default(25),
    unavailableSlots: z.array(z.string()).optional().default([]),
  }),
  rooms: z.object({
    name: z.string().min(2),
    type: z.string().min(2),
    capacity: intOrString.pipe(z.number().int().min(1).max(1000)).default(40),
    facilities: z.array(z.string()).optional().default([]),
    unavailableSlots: z.array(z.string()).optional().default([]),
  }),
  subjects: z.object({
    name: z.string().min(2),
    code: z.string().min(1).max(12),
    category: z.string().min(2),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#16794F"),
    roomType: z.string().min(2),
  }),
  classes: z.object({
    name: z.string().min(2),
    level: z.string().min(1),
    arm: z.string().optional().default("A"),
    studentCount: intOrString.pipe(z.number().int().min(1).max(500)).default(35),
    roomId: nullableInt.optional().default(null),
    classTeacherId: nullableInt.optional().default(null),
  }),
  "class-subjects": z.object({
    classId: intOrString.pipe(z.number().int().positive()),
    subjectId: intOrString.pipe(z.number().int().positive()),
    teacherId: nullableInt.optional().default(null),
    weeklyPeriods: intOrString.pipe(z.number().int().min(1).max(20)).default(3),
    blockSize: intOrString.pipe(z.number().int().min(1).max(2)).default(1),
    preferredRoomId: nullableInt.optional().default(null),
  }),
  constraints: z.object({
    type: z.string().min(3),
    label: z.string().optional().default(""),
    teacherId: nullableInt.optional().default(null),
    classId: nullableInt.optional().default(null),
    subjectId: nullableInt.optional().default(null),
    roomId: nullableInt.optional().default(null),
    dayIndex: nullableInt.optional().default(null),
    periodIndex: nullableInt.optional().default(null),
    maxPeriods: nullableInt.optional().default(null),
    active: z.boolean().optional().default(true),
  }),
} as const;

export type ResourceEntity = keyof typeof resourceSchemas;

export const RESOURCE_ENTITIES = Object.keys(resourceSchemas) as ResourceEntity[];

export function isResourceEntity(value: string): value is ResourceEntity {
  return RESOURCE_ENTITIES.includes(value as ResourceEntity);
}
