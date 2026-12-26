import { requireApiAuth } from "@/lib/auth";
import { getSchoolBundle } from "@/lib/data";
import { analyzeTimetable } from "@/lib/analyze";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const bundle = await getSchoolBundle(auth.ctx.school.id);
  if (!bundle.school) return Response.json({ error: "School not found" }, { status: 404 });
  const analysis = analyzeTimetable({
    entries: bundle.latestEntries,
    classes: bundle.classes,
    teachers: bundle.teachers,
    rooms: bundle.rooms,
    subjects: bundle.subjects,
    constraints: bundle.constraints,
    periodsPerDay: bundle.school.periodsPerDay,
  });
  return Response.json({ ...bundle, analysis });
}
