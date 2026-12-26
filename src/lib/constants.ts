export const DAYS = [
  { index: 0, short: "Mon", name: "Monday" },
  { index: 1, short: "Tue", name: "Tuesday" },
  { index: 2, short: "Wed", name: "Wednesday" },
  { index: 3, short: "Thu", name: "Thursday" },
  { index: 4, short: "Fri", name: "Friday" },
  { index: 5, short: "Sat", name: "Saturday" },
  { index: 6, short: "Sun", name: "Sunday" },
] as const;

export const SUBJECT_COLORS = [
  "#16794F",
  "#1D6FA5",
  "#C77D1F",
  "#8B4FA8",
  "#C04B4B",
  "#2A8C8C",
  "#5D6B3C",
  "#B35B8E",
  "#4B5FA8",
  "#A66B2B",
  "#3F7D4E",
  "#7B5E42",
] as const;

export const SUBJECT_CATEGORIES = [
  "core",
  "elective",
  "vocational",
  "language",
  "activity",
  "religious",
] as const;

export const ROOM_TYPES = [
  "classroom",
  "laboratory",
  "workshop",
  "library",
  "field",
  "hall",
] as const;

export const CONSTRAINT_LABELS: Record<
  string,
  { label: string; description: string; icon: string }
> = {
  school_event: {
    label: "Whole-school event",
    description: "Blocks a slot for every class, teacher and room (e.g. Assembly, Chapel).",
    icon: "calendar",
  },
  teacher_unavailable: {
    label: "Teacher unavailable",
    description: "A teacher cannot take a particular period (e.g. training, leave).",
    icon: "user-x",
  },
  class_unavailable: {
    label: "Class unavailable",
    description: "A class is engaged elsewhere in a slot (e.g. sports practice).",
    icon: "users",
  },
  room_reservation: {
    label: "Facility reservation",
    description: "A room or lab is booked and cannot be scheduled.",
    icon: "door",
  },
  fixed_lesson: {
    label: "Fixed lesson",
    description: "Pins a subject for a class to an exact day and period.",
    icon: "pin",
  },
  max_daily_subject: {
    label: "Max periods per day",
    description: "Limits how many periods of a subject a class can have in one day.",
    icon: "gauge",
  },
  max_daily_teacher: {
    label: "Teacher daily load cap",
    description: "Limits the number of periods a teacher can take in one day.",
    icon: "clock",
  },
};

export const PRIMARY_SUBJECTS: { name: string; code: string; category: string; color: string; roomType: string }[] = [
  { name: "Mathematics", code: "MTH", category: "core", color: "#16794F", roomType: "any" },
  { name: "English Language", code: "ENG", category: "core", color: "#1D6FA5", roomType: "any" },
  { name: "Basic Science", code: "BSC", category: "core", color: "#2A8C8C", roomType: "any" },
  { name: "Basic Technology", code: "BTE", category: "vocational", color: "#C77D1F", roomType: "workshop" },
  { name: "Social Studies", code: "SOS", category: "core", color: "#8B4FA8", roomType: "any" },
  { name: "Civic Education", code: "CVE", category: "core", color: "#4B5FA8", roomType: "any" },
  { name: "Religious & Moral Education", code: "RME", category: "religious", color: "#5D6B3C", roomType: "any" },
  { name: "Agricultural Science", code: "AGS", category: "vocational", color: "#A66B2B", roomType: "field" },
  { name: "Home Economics", code: "HME", category: "vocational", color: "#B35B8E", roomType: "workshop" },
  { name: "Fine Art & Craft", code: "FAC", category: "activity", color: "#C04B4B", roomType: "workshop" },
  { name: "Music", code: "MUS", category: "activity", color: "#7B5E42", roomType: "any" },
  { name: "Physical & Health Education", code: "PHE", category: "activity", color: "#3F7D4E", roomType: "field" },
  { name: "Mother Tongue", code: "MTT", category: "language", color: "#2A8C8C", roomType: "any" },
  { name: "French", code: "FRN", category: "language", color: "#1D6FA5", roomType: "any" },
  { name: "Information Technology", code: "ICT", category: "vocational", color: "#4B5FA8", roomType: "laboratory" },
  { name: "Reading & Dictionary", code: "RDD", category: "core", color: "#C77D1F", roomType: "any" },
];

export const SECONDARY_SUBJECTS: { name: string; code: string; category: string; color: string; roomType: string }[] = [
  { name: "Mathematics", code: "MTH", category: "core", color: "#16794F", roomType: "any" },
  { name: "English Language", code: "ENG", category: "core", color: "#1D6FA5", roomType: "any" },
  { name: "Basic Science", code: "BSC", category: "core", color: "#2A8C8C", roomType: "any" },
  { name: "Physics", code: "PHY", category: "core", color: "#4B5FA8", roomType: "laboratory" },
  { name: "Chemistry", code: "CHM", category: "core", color: "#8B4FA8", roomType: "laboratory" },
  { name: "Biology", code: "BIO", category: "core", color: "#3F7D4E", roomType: "laboratory" },
  { name: "Further Mathematics", code: "FMM", category: "core", color: "#16794F", roomType: "any" },
  { name: "Literature-in-English", code: "LIT", category: "language", color: "#B35B8E", roomType: "any" },
  { name: "Government", code: "GOV", category: "core", color: "#C77D1F", roomType: "any" },
  { name: "Economics", code: "ECO", category: "core", color: "#A66B2B", roomType: "any" },
  { name: "Geography", code: "GEO", category: "elective", color: "#2A8C8C", roomType: "any" },
  { name: "History", code: "HIS", category: "elective", color: "#7B5E42", roomType: "any" },
  { name: "Civic Education", code: "CVE", category: "core", color: "#4B5FA8", roomType: "any" },
  { name: "Social Studies", code: "SOS", category: "core", color: "#2A8C8C", roomType: "any" },
  { name: "Christian Religious Studies", code: "CRS", category: "religious", color: "#5D6B3C", roomType: "any" },
  { name: "Islamic Religious Studies", code: "IRS", category: "religious", color: "#5D6B3C", roomType: "any" },
  { name: "Agricultural Science", code: "AGS", category: "vocational", color: "#A66B2B", roomType: "field" },
  { name: "Basic Technology", code: "BTE", category: "vocational", color: "#C77D1F", roomType: "workshop" },
  { name: "Technical Drawing", code: "TDW", category: "vocational", color: "#C04B4B", roomType: "workshop" },
  { name: "Home Economics", code: "HME", category: "vocational", color: "#B35B8E", roomType: "workshop" },
  { name: "Computer Studies", code: "CMP", category: "vocational", color: "#1D6FA5", roomType: "laboratory" },
  { name: "French", code: "FRN", category: "language", color: "#1D6FA5", roomType: "any" },
  { name: "Igbo", code: "IGB", category: "language", color: "#C77D1F", roomType: "any" },
  { name: "Yoruba", code: "YRB", category: "language", color: "#8B4FA8", roomType: "any" },
  { name: "Physical & Health Education", code: "PHE", category: "activity", color: "#3F7D4E", roomType: "field" },
  { name: "Fine Art", code: "FAR", category: "activity", color: "#C04B4B", roomType: "workshop" },
  { name: "Music", code: "MUS", category: "activity", color: "#7B5E42", roomType: "any" },
  { name: "Commerce", code: "COM", category: "elective", color: "#4B5FA8", roomType: "any" },
  { name: "Accounting", code: "ACC", category: "elective", color: "#16794F", roomType: "any" },
];

export function slotKey(dayIndex: number, periodIndex: number): string {
  return `${dayIndex}-${periodIndex}`;
}

export function parseSlotKey(key: string): { dayIndex: number; periodIndex: number } | null {
  const parts = key.split("-").map(Number);
  if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
  return { dayIndex: parts[0], periodIndex: parts[1] };
}

export function formatSlot(dayIndex: number | null, periodIndex: number | null): string {
  if (dayIndex === null || periodIndex === null) return "Any slot";
  const day = DAYS[dayIndex]?.name ?? "Day";
  return `${day} · Period ${periodIndex}`;
}

export function periodTime(school: { startTime: string; periodMinutes: number; breakAfterPeriod: number; breakMinutes: number }, periodIndex: number): string {
  const [h, m] = school.startTime.split(":").map(Number);
  let minutes = (h || 8) * 60 + (m || 0);
  for (let p = 1; p < periodIndex; p++) {
    minutes += school.periodMinutes;
    if (p === school.breakAfterPeriod) minutes += school.breakMinutes;
  }
  const hh = Math.floor(minutes / 60) % 24;
  const mm = minutes % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}
