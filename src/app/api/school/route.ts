import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { schools } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth";

const schema = z.object({
  name: z.string().min(2),
  category: z.enum(["primary", "secondary", "combined"]),
  address: z.string().optional().default(""),
  term: z.string().min(2),
  session: z.string().min(2),
  daysPerWeek: z.coerce.number().int().min(3).max(6),
  periodsPerDay: z.coerce.number().int().min(4).max(12),
  periodMinutes: z.coerce.number().int().min(20).max(90),
  breakAfterPeriod: z.coerce.number().int().min(0).max(12),
  breakMinutes: z.coerce.number().int().min(0).max(60),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
});

export async function GET() {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  return Response.json({ school: auth.ctx.school });
}

export async function PATCH(request: Request) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid school settings" },
        { status: 400 }
      );
    }
    const [updated] = await db
      .update(schools)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(schools.id, auth.ctx.school.id))
      .returning();
    return Response.json({ school: updated });
  } catch (err) {
    console.error("school update error", err);
    return Response.json({ error: "Unable to save school settings" }, { status: 500 });
  }
}
