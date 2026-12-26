import type {
  ClassRoom,
  ClassSubject,
  Constraint,
  Room,
  School,
  Subject,
  Teacher,
  TimetableDiagnostics,
  TimetableEntry,
} from "@/db/schema";
import { slotKey } from "@/lib/constants";

export type ScheduleInput = {
  school: Pick<School, "id" | "daysPerWeek" | "periodsPerDay">;
  classes: ClassRoom[];
  subjects: Subject[];
  teachers: Teacher[];
  rooms: Room[];
  classSubjects: ClassSubject[];
  constraints: Constraint[];
  lockedEntries?: TimetableEntry[];
  options?: {
    maxAttempts?: number;
    timeBudgetMs?: number;
    maxSubjectPerDay?: number;
  };
};

export type GeneratedLesson = {
  classId: number;
  subjectId: number;
  teacherId: number | null;
  roomId: number | null;
  dayIndex: number;
  periodIndex: number;
  isLocked: boolean;
  note: string;
  kind: string;
};

export type ScheduleResult = {
  lessons: GeneratedLesson[];
  diagnostics: TimetableDiagnostics;
};

type Token = {
  id: string;
  classId: number;
  subjectId: number;
  teacherCandidates: number[];
  blockSize: number;
  fixedSlots: string[];
  maxPerDay: number;
  weeklyTarget: number;
  isCore: boolean;
};

type Placement = GeneratedLesson;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateTimetable(input: ScheduleInput): ScheduleResult {
  const started = Date.now();
  const days = Math.max(1, Math.min(7, input.school.daysPerWeek));
  const periods = Math.max(1, Math.min(12, input.school.periodsPerDay));
  const maxAttempts = input.options?.maxAttempts ?? 90;
  const timeBudgetMs = input.options?.timeBudgetMs ?? 4500;
  const defaultMaxSubjectPerDay = input.options?.maxSubjectPerDay ?? 2;

  const classById = new Map(input.classes.map((c) => [c.id, c]));
  const subjectById = new Map(input.subjects.map((s) => [s.id, s]));
  const teacherById = new Map(input.teachers.map((t) => [t.id, t]));
  const roomById = new Map(input.rooms.map((r) => [r.id, r]));

  const activeConstraints = input.constraints.filter((c) => c.active);

  // Blocked slots
  const schoolEvents = new Set<string>();
  const eventLabels = new Map<string, string>();
  const classBlocked = new Map<number, Set<string>>();
  const teacherBlocked = new Map<number, Set<string>>();
  const roomBlocked = new Map<number, Set<string>>();
  const fixedLessons = new Map<string, string[]>();
  const maxSubjectPerDay = new Map<string, number>();
  const maxTeacherPerDay = new Map<number, number>();

  const addBlock = (map: Map<number, Set<string>>, id: number | null, key: string) => {
    if (id == null) return;
    if (!map.has(id)) map.set(id, new Set());
    map.get(id)!.add(key);
  };

  for (const c of activeConstraints) {
    const key = c.dayIndex != null && c.periodIndex != null ? slotKey(c.dayIndex, c.periodIndex) : null;
    switch (c.type) {
      case "school_event":
        if (key) {
          schoolEvents.add(key);
          eventLabels.set(key, c.label || "School event");
        }
        break;
      case "class_unavailable":
        if (key) addBlock(classBlocked, c.classId, key);
        break;
      case "teacher_unavailable":
        if (key) addBlock(teacherBlocked, c.teacherId, key);
        break;
      case "room_reservation":
        if (key) addBlock(roomBlocked, c.roomId, key);
        break;
      case "fixed_lesson":
        if (key && c.classId && c.subjectId) {
          const k = `${c.classId}-${c.subjectId}`;
          if (!fixedLessons.has(k)) fixedLessons.set(k, []);
          fixedLessons.get(k)!.push(key);
        }
        break;
      case "max_daily_subject":
        if (c.classId && c.subjectId && c.maxPeriods) {
          maxSubjectPerDay.set(`${c.classId}-${c.subjectId}`, c.maxPeriods);
        }
        break;
      case "max_daily_teacher":
        if (c.teacherId && c.maxPeriods) maxTeacherPerDay.set(c.teacherId, c.maxPeriods);
        break;
    }
  }

  for (const t of input.teachers) {
    for (const key of t.unavailableSlots ?? []) addBlock(teacherBlocked, t.id, key);
  }
  for (const r of input.rooms) {
    for (const key of r.unavailableSlots ?? []) addBlock(roomBlocked, r.id, key);
  }

  const locked = (input.lockedEntries ?? []).filter((e) =>
    e.dayIndex < days && e.periodIndex <= periods && e.subjectId != null
  );
  const lockedByPair = new Map<string, Placement[]>();
  for (const e of locked) {
    const k = `${e.classId}-${e.subjectId}`;
    if (!lockedByPair.has(k)) lockedByPair.set(k, []);
    lockedByPair.get(k)!.push({
      classId: e.classId,
      subjectId: e.subjectId!,
      teacherId: e.teacherId,
      roomId: e.roomId,
      dayIndex: e.dayIndex,
      periodIndex: e.periodIndex,
      isLocked: true,
      note: e.note ?? "",
      kind: e.kind ?? "lesson",
    });
  }

  // Build tokens from class-subject requirements
  const tokens: Token[] = [];
  for (const cs of input.classSubjects) {
    if (!classById.has(cs.classId) || !subjectById.has(cs.subjectId)) continue;
    const subject = subjectById.get(cs.subjectId)!;
    const teacherCandidates = cs.teacherId
      ? [cs.teacherId]
      : input.teachers
          .filter((t) => t.subjects.some((s) => s.toLowerCase() === subject.name.toLowerCase()))
          .map((t) => t.id);

    const pair = `${cs.classId}-${cs.subjectId}`;
    const alreadyLocked = lockedByPair.get(pair) ?? [];
    const remaining = Math.max(0, cs.weeklyPeriods - alreadyLocked.length);
    // Each fixed-lesson rule pins exactly one period; the rest of the subject stays flexible.
    const pinned = Array.from(new Set(fixedLessons.get(pair) ?? []))
      .filter((key) => !alreadyLocked.some((l) => slotKey(l.dayIndex, l.periodIndex) === key))
      .slice(0, remaining);
    const flexible = remaining - pinned.length;
    const pairCount = cs.blockSize >= 2 ? Math.floor(flexible / 2) : 0;
    const singleCount = flexible - pairCount * 2 + pinned.length;
    const limit =
      maxSubjectPerDay.get(`${cs.classId}-${cs.subjectId}`) ??
      (cs.weeklyPeriods >= 5 ? 2 : defaultMaxSubjectPerDay);

    for (let i = 0; i < pairCount; i++) {
      tokens.push({
        id: `${cs.id}-p${i}`,
        classId: cs.classId,
        subjectId: cs.subjectId,
        teacherCandidates,
        blockSize: 2,
        fixedSlots: [],
        maxPerDay: limit,
        weeklyTarget: cs.weeklyPeriods,
        isCore: subject.category === "core",
      });
    }
    for (let i = 0; i < singleCount; i++) {
      tokens.push({
        id: `${cs.id}-s${i}`,
        classId: cs.classId,
        subjectId: cs.subjectId,
        teacherCandidates,
        blockSize: 1,
        fixedSlots: i < pinned.length ? [pinned[i]] : [],
        maxPerDay: limit,
        weeklyTarget: cs.weeklyPeriods,
        isCore: subject.category === "core",
      });
    }
  }

  const allSlots: { dayIndex: number; periodIndex: number; key: string }[] = [];
  for (let d = 0; d < days; d++) {
    for (let p = 1; p <= periods; p++) {
      allSlots.push({ dayIndex: d, periodIndex: p, key: slotKey(d, p) });
    }
  }

  type State = {
    placements: Placement[];
    classSlot: Map<string, Placement>;
    teacherSlot: Map<string, Placement>;
    roomSlot: Map<string, Placement>;
    classSubjectDay: Map<string, number>;
    teacherDayLoad: Map<string, number>;
    teacherWeeklyLoad: Map<number, number>;
    unplaced: { classId: number; subjectId: number; reason: string }[];
    softPenalty: number;
  };

  const makeState = (): State => ({
    placements: [],
    classSlot: new Map(),
    teacherSlot: new Map(),
    roomSlot: new Map(),
    classSubjectDay: new Map(),
    teacherDayLoad: new Map(),
    teacherWeeklyLoad: new Map(),
    unplaced: [],
    softPenalty: 0,
  });

  const incMap = (map: Map<string, number>, key: string, by = 1) =>
    map.set(key, (map.get(key) ?? 0) + by);
  const decMap = (map: Map<string, number>, key: string, by = 1) =>
    map.set(key, Math.max(0, (map.get(key) ?? 0) - by));

  const pickRoom = (
    state: State,
    token: Token,
    dayIndex: number,
    periodIndex: number
  ): number | null => {
    const cls = classById.get(token.classId);
    const subject = subjectById.get(token.subjectId);
    const cs = input.classSubjects.find(
      (x) => x.classId === token.classId && x.subjectId === token.subjectId
    );
    const keys = Array.from({ length: token.blockSize }, (_, i) =>
      slotKey(dayIndex, periodIndex + i)
    );
    const isFree = (roomId: number) =>
      keys.every((k) => !roomBlocked.get(roomId)?.has(k) && !state.roomSlot.has(`${roomId}@${k}`));

    const candidates: number[] = [];
    if (cs?.preferredRoomId && isFree(cs.preferredRoomId)) candidates.push(cs.preferredRoomId);
    if (subject?.roomType && subject.roomType !== "any") {
      for (const r of input.rooms) {
        if (r.type === subject.roomType && r.capacity >= (cls?.studentCount ?? 0) && isFree(r.id)) {
          candidates.push(r.id);
        }
      }
      for (const r of input.rooms) {
        if (r.type === subject.roomType && isFree(r.id) && !candidates.includes(r.id)) {
          candidates.push(r.id);
        }
      }
    }
    if (cls?.roomId && isFree(cls.roomId) && !candidates.includes(cls.roomId)) {
      candidates.push(cls.roomId);
    }
    for (const r of input.rooms) {
      if (r.type === "classroom" && r.capacity >= (cls?.studentCount ?? 0) && isFree(r.id) && !candidates.includes(r.id)) {
        candidates.push(r.id);
      }
    }
    // Avoid placing in another class's assigned permanent room where possible
    const othersRooms = new Set(
      input.classes.filter((c) => c.id !== token.classId && c.roomId).map((c) => c.roomId!)
    );
    const preferred = candidates.filter((id) => !othersRooms.has(id) || id === cls?.roomId);
    const pool = preferred.length > 0 ? preferred : candidates;
    return pool.length > 0 ? pool[0] : null;
  };

  const canPlace = (
    state: State,
    token: Token,
    dayIndex: number,
    periodIndex: number,
    teacherId: number | null
  ): { ok: boolean; reason?: string } => {
    const keys = Array.from({ length: token.blockSize }, (_, i) => slotKey(dayIndex, periodIndex + i));
    for (const key of keys) {
      if (schoolEvents.has(key)) return { ok: false, reason: "Whole-school event" };
      if (classBlocked.get(token.classId)?.has(key))
        return { ok: false, reason: "Class unavailable" };
      if (state.classSlot.has(`${token.classId}@${key}`))
        return { ok: false, reason: "Class already booked" };
      if (teacherId != null) {
        if (teacherBlocked.get(teacherId)?.has(key)) return { ok: false, reason: "Teacher unavailable" };
        if (state.teacherSlot.has(`${teacherId}@${key}`))
          return { ok: false, reason: "Teacher already teaching" };
      }
    }
    if (incMapSafeRead(state.classSubjectDay, `${token.classId}-${token.subjectId}-${dayIndex}`) + token.blockSize > token.maxPerDay) {
      return { ok: false, reason: `Max ${token.maxPerDay}/day for subject` };
    }
    if (teacherId != null) {
      const maxDay = maxTeacherPerDay.get(teacherId) ?? periods;
      if ((state.teacherDayLoad.get(`${teacherId}-${dayIndex}`) ?? 0) + token.blockSize > maxDay) {
        return { ok: false, reason: "Teacher daily cap" };
      }
      const maxWeek = teacherById.get(teacherId)?.maxPeriodsPerWeek ?? 999;
      if ((state.teacherWeeklyLoad.get(teacherId) ?? 0) + token.blockSize > maxWeek) {
        return { ok: false, reason: "Teacher weekly cap" };
      }
    }
    return { ok: true };
  };

  const incMapSafeRead = (map: Map<string, number>, key: string) => map.get(key) ?? 0;

  const place = (state: State, token: Token, dayIndex: number, periodIndex: number, teacherId: number | null) => {
    const roomId = pickRoom(state, token, dayIndex, periodIndex);
    const entries: Placement[] = [];
    for (let i = 0; i < token.blockSize; i++) {
      const p = periodIndex + i;
      const key = slotKey(dayIndex, p);
      const entry: Placement = {
        classId: token.classId,
        subjectId: token.subjectId,
        teacherId,
        roomId,
        dayIndex,
        periodIndex: p,
        isLocked: false,
        note: token.blockSize > 1 ? (i === 0 ? "Double period (1/2)" : "Double period (2/2)") : "",
        kind: "lesson",
      };
      state.placements.push(entry);
      state.classSlot.set(`${token.classId}@${key}`, entry);
      if (teacherId != null) state.teacherSlot.set(`${teacherId}@${key}`, entry);
      if (roomId != null) state.roomSlot.set(`${roomId}@${key}`, entry);
      incMap(state.classSubjectDay, `${token.classId}-${token.subjectId}-${dayIndex}`);
      if (teacherId != null) {
        incMap(state.teacherDayLoad, `${teacherId}-${dayIndex}`);
        state.teacherWeeklyLoad.set(teacherId, (state.teacherWeeklyLoad.get(teacherId) ?? 0) + 1);
      }
      entries.push(entry);
    }
    return entries;
  };

  const removeEntries = (state: State, entries: Placement[]) => {
    for (const e of entries) {
      const key = slotKey(e.dayIndex, e.periodIndex);
      state.classSlot.delete(`${e.classId}@${key}`);
      if (e.teacherId != null) state.teacherSlot.delete(`${e.teacherId}@${key}`);
      if (e.roomId != null) state.roomSlot.delete(`${e.roomId}@${key}`);
      decMap(state.classSubjectDay, `${e.classId}-${e.subjectId}-${e.dayIndex}`);
      if (e.teacherId != null) {
        decMap(state.teacherDayLoad, `${e.teacherId}-${e.dayIndex}`);
        state.teacherWeeklyLoad.set(
          e.teacherId,
          Math.max(0, (state.teacherWeeklyLoad.get(e.teacherId) ?? 1) - 1)
        );
      }
    }
    state.placements = state.placements.filter((p) => !entries.includes(p));
  };

  const restoreEntries = (state: State, entries: Placement[]) => {
    for (const e of entries) {
      const key = slotKey(e.dayIndex, e.periodIndex);
      const roomOccupied = e.roomId != null && state.roomSlot.has(`${e.roomId}@${key}`);
      const restored: Placement = { ...e, roomId: roomOccupied ? null : e.roomId };
      state.placements.push(restored);
      state.classSlot.set(`${restored.classId}@${key}`, restored);
      if (restored.teacherId != null) state.teacherSlot.set(`${restored.teacherId}@${key}`, restored);
      if (restored.roomId != null) state.roomSlot.set(`${restored.roomId}@${key}`, restored);
      incMap(state.classSubjectDay, `${restored.classId}-${restored.subjectId}-${restored.dayIndex}`);
      if (restored.teacherId != null) {
        incMap(state.teacherDayLoad, `${restored.teacherId}-${restored.dayIndex}`);
        state.teacherWeeklyLoad.set(
          restored.teacherId,
          (state.teacherWeeklyLoad.get(restored.teacherId) ?? 0) + 1
        );
      }
    }
  };

  const teacherChoices = (token: Token): (number | null)[] =>
    token.teacherCandidates.length > 0 ? token.teacherCandidates : [null];

  const evaluateCandidate = (
    state: State,
    token: Token,
    dayIndex: number,
    periodIndex: number,
    teacherId: number | null,
    rand: () => number
  ): number => {
    let score = rand() * 2.2;
    const cls = classById.get(token.classId);
    const subject = subjectById.get(token.subjectId);

    // Keep core subjects in the earlier, higher-attention periods
    if (token.isCore) score += (periods - periodIndex) * 0.28;
    else score += periodIndex * 0.06;

    // Spread lessons of the same subject across different days
    let sameSubjectToday = state.classSubjectDay.get(`${token.classId}-${token.subjectId}-${dayIndex}`) ?? 0;
    // Spread other subjects of this class evenly through the day
    const dayLessonCount = allSlots.filter(
      (s) => s.dayIndex === dayIndex && state.classSlot.has(`${token.classId}@${s.key}`)
    ).length;
    score += dayLessonCount * 0.18;

    // Avoid consecutive identical subject for a class
    for (let i = 0; i < token.blockSize; i++) {
      const prev = state.classSlot.get(`${token.classId}@${slotKey(dayIndex, periodIndex + i - 1)}`);
      const next = state.classSlot.get(`${token.classId}@${slotKey(dayIndex, periodIndex + i + 1)}`);
      const last2 = state.classSlot.get(`${token.classId}@${slotKey(dayIndex, periodIndex + i - 2)}`);
      if (prev?.subjectId === token.subjectId || next?.subjectId === token.subjectId) score += 12;
      if (last2?.subjectId === token.subjectId && prev?.subjectId === token.subjectId) score += 18;
      // Variety: penalize same teacher back-to-back for the same class
      if (teacherId != null && (prev?.teacherId === teacherId || next?.teacherId === teacherId)) score += 1.5;
    }

    // Balance teacher weekly loads
    if (teacherId != null) {
      const load = state.teacherWeeklyLoad.get(teacherId) ?? 0;
      const max = teacherById.get(teacherId)?.maxPeriodsPerWeek ?? 25;
      score += (load / Math.max(1, max)) * 5;
      if (teacherId === cls?.classTeacherId) score -= 0.4;
    } else {
      score += 30;
    }

    // Prefer the class's own room or subject-appropriate room
    const room = pickRoom(state, token, dayIndex, periodIndex);
    if (room == null) score += 4;
    else if (room === cls?.roomId) score -= 1.2;
    else if (subject?.roomType !== "any" && roomById.get(room)?.type === subject?.roomType) score -= 0.8;

    void sameSubjectToday;
    return score;
  };

  const buildAttempt = (rand: () => number, lockedPlacements: Placement[]) => {
    const state = makeState();
    // Re-apply locked placements
    for (const e of lockedPlacements) {
      const key = slotKey(e.dayIndex, e.periodIndex);
      state.placements.push(e);
      state.classSlot.set(`${e.classId}@${key}`, e);
      if (e.teacherId != null) state.teacherSlot.set(`${e.teacherId}@${key}`, e);
      if (e.roomId != null) state.roomSlot.set(`${e.roomId}@${key}`, e);
      incMap(state.classSubjectDay, `${e.classId}-${e.subjectId}-${e.dayIndex}`);
      if (e.teacherId != null) {
        incMap(state.teacherDayLoad, `${e.teacherId}-${e.dayIndex}`);
        state.teacherWeeklyLoad.set(e.teacherId, (state.teacherWeeklyLoad.get(e.teacherId) ?? 0) + 1);
      }
    }

    const ordered = tokens
      .map((t) => ({
        token: t,
        priority:
          (t.fixedSlots.length > 0 ? 1000 : 0) +
          (t.teacherCandidates.length === 0 ? 120 : t.teacherCandidates.length === 1 ? 45 : 0) +
          t.weeklyTarget * 2 +
          t.blockSize * 3 +
          rand() * 22,
      }))
      .sort((a, b) => b.priority - a.priority)
      .map((x) => x.token);

    // Lowest-scoring legal slot for a token, or null if there is none
    const findBest = (token: Token) => {
      let best: { dayIndex: number; periodIndex: number; teacherId: number | null; score: number } | null = null;
      for (const teacherId of teacherChoices(token)) {
        for (const slot of allSlots) {
          if (token.fixedSlots.length > 0 && !token.fixedSlots.includes(slot.key)) continue;
          if (token.blockSize > 1 && slot.periodIndex + token.blockSize - 1 > periods) continue;
          if (!canPlace(state, token, slot.dayIndex, slot.periodIndex, teacherId).ok) continue;
          const score = evaluateCandidate(state, token, slot.dayIndex, slot.periodIndex, teacherId, rand);
          if (!best || score < best.score) {
            best = { dayIndex: slot.dayIndex, periodIndex: slot.periodIndex, teacherId, score };
          }
        }
      }
      return best;
    };

    const attemptUnplaced: { token: Token; reason: string }[] = [];

    for (const token of ordered) {
      const best = findBest(token);
      if (best) {
        place(state, token, best.dayIndex, best.periodIndex, best.teacherId);
        state.softPenalty += Math.max(0, best.score - 3);
      } else {
        attemptUnplaced.push({
          token,
          reason: token.fixedSlots.length > 0 ? "Fixed slot is blocked" : "No conflict-free slot available",
        });
      }
    }

    // Locked lessons, fixed lessons and double periods are never moved by the repair pass
    const isMovable = (p: Placement) =>
      !p.isLocked &&
      !p.note.startsWith("Double period") &&
      !fixedLessons.get(`${p.classId}-${p.subjectId}`)?.includes(slotKey(p.dayIndex, p.periodIndex));

    // Repair pass: move other lessons out of the way, but only keep the change
    // if every displaced lesson finds a new legal slot. Otherwise undo it all.
    const stillUnplaced: { token: Token; reason: string }[] = [];
    for (const item of attemptUnplaced) {
      const { token } = item;
      let repaired = false;

      for (const teacherId of teacherChoices(token)) {
        for (const slot of allSlots) {
          if (token.fixedSlots.length > 0 && !token.fixedSlots.includes(slot.key)) continue;
          if (token.blockSize > 1 && slot.periodIndex + token.blockSize - 1 > periods) continue;
          if (schoolEvents.has(slot.key)) continue;
          const blocks: Placement[] = [];
          let blockedByHard = false;

          for (let i = 0; i < token.blockSize; i++) {
            const key = slotKey(slot.dayIndex, slot.periodIndex + i);
            const occ = state.classSlot.get(`${token.classId}@${key}`);
            if (occ) {
              if (!isMovable(occ) || occ.subjectId === token.subjectId) {
                blockedByHard = true;
                break;
              }
              blocks.push(occ);
            }
            if (teacherId != null) {
              const tOcc = state.teacherSlot.get(`${teacherId}@${key}`);
              if (tOcc && !blocks.includes(tOcc)) {
                blockedByHard = true;
                break;
              }
            }
          }
          if (blockedByHard || blocks.length === 0) continue;

          removeEntries(state, blocks);
          if (canPlace(state, token, slot.dayIndex, slot.periodIndex, teacherId).ok) {
            const added = place(state, token, slot.dayIndex, slot.periodIndex, teacherId);
            const moved: Placement[] = [];
            const allMoved = blocks.every((b) => {
              const original = tokens.find((t) => t.classId === b.classId && t.subjectId === b.subjectId)!;
              const mover: Token = {
                ...original,
                blockSize: 1,
                fixedSlots: [],
                teacherCandidates: b.teacherId != null ? [b.teacherId] : [],
              };
              const spot = findBest(mover);
              if (!spot) return false;
              moved.push(...place(state, mover, spot.dayIndex, spot.periodIndex, spot.teacherId));
              return true;
            });
            if (allMoved) {
              state.softPenalty += 16;
              repaired = true;
              break;
            }
            removeEntries(state, [...added, ...moved]);
          }
          restoreEntries(state, blocks);
        }
        if (repaired) break;
      }
      if (!repaired) stillUnplaced.push(item);
    }

    return { state, unplaced: stillUnplaced };
  };

  const lockedPlacements = locked.map((e) => ({
    classId: e.classId,
    subjectId: e.subjectId!,
    teacherId: e.teacherId,
    roomId: e.roomId,
    dayIndex: e.dayIndex,
    periodIndex: e.periodIndex,
    isLocked: true,
    note: e.note ?? "",
    kind: e.kind ?? "lesson",
  }));

  let best: { state: State; unplaced: { token: Token; reason: string }[]; score: number } | null = null;
  let attemptsRun = 0;
  const rand = mulberry32(20261012 + input.school.id * 977);

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (Date.now() - started > timeBudgetMs && attempt >= 8) break;
    attemptsRun++;
    const { state, unplaced } = buildAttempt(rand, lockedPlacements);
    const score = unplaced.length * 10000 + state.softPenalty;
    if (!best || score < best.score) best = { state, unplaced, score };
    if (unplaced.length === 0 && state.softPenalty < 180) break;
  }

  const finalState = best!.state;
  const unplaced = best!.unplaced.flatMap(({ token, reason }) =>
    Array.from({ length: token.blockSize }, () => ({
      classId: token.classId,
      subjectId: token.subjectId,
      reason,
    }))
  );

  // Validate final placement for hard conflicts
  const hardConflicts: string[] = [];
  const softWarnings: string[] = [];
  const seen = new Map<string, Placement>();
  for (const p of finalState.placements) {
    const ck = `class:${p.classId}@${slotKey(p.dayIndex, p.periodIndex)}`;
    if (seen.has(ck)) hardConflicts.push(`Class double-booked on ${slotKey(p.dayIndex, p.periodIndex)}`);
    seen.set(ck, p);
    if (p.teacherId != null) {
      const tk = `teacher:${p.teacherId}@${slotKey(p.dayIndex, p.periodIndex)}`;
      if (seen.has(tk)) hardConflicts.push(`Teacher #${p.teacherId} double-booked on ${slotKey(p.dayIndex, p.periodIndex)}`);
      seen.set(tk, p);
    }
    if (p.roomId != null) {
      const rk = `room:${p.roomId}@${slotKey(p.dayIndex, p.periodIndex)}`;
      if (seen.has(rk)) hardConflicts.push(`Room #${p.roomId} double-booked on ${slotKey(p.dayIndex, p.periodIndex)}`);
      seen.set(rk, p);
    }
  }

  const noTeacher = finalState.placements.filter((p) => p.teacherId == null).length;
  const noRoom = finalState.placements.filter((p) => p.roomId == null).length;
  if (noTeacher > 0) softWarnings.push(`${noTeacher} lesson(s) need a teacher assignment (no matching specialist found).`);
  if (noRoom > 0) softWarnings.push(`${noRoom} lesson(s) have no room assigned.`);
  if (unplaced.length > 0) {
    softWarnings.push(`${unplaced.length} lesson(s) could not be placed — consider raising teacher limits, reducing weekly periods, or freeing blocked slots.`);
  }
  if (eventLabels.size > 0) {
    softWarnings.push(`${eventLabels.size} whole-school event slot(s) were protected from booking.`);
  }

  const total = tokens.reduce((sum, t) => sum + t.blockSize, 0) + lockedPlacements.length;
  const diagnostics: TimetableDiagnostics = {
    placed: finalState.placements.length,
    total,
    unplaced,
    hardConflicts: Array.from(new Set(hardConflicts)),
    softWarnings,
    attempts: attemptsRun,
    durationMs: Date.now() - started,
    optimized: unplaced.length === 0 && hardConflicts.length === 0,
  };

  return { lessons: finalState.placements, diagnostics };
}
