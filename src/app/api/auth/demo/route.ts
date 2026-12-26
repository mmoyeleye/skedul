import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, schools } from "@/db/schema";
import { createSession } from "@/lib/auth";
import { DEMO_EMAIL, ensureDemoSchool } from "@/lib/seed";

export async function POST() {
  try {
    const userId = await ensureDemoSchool();
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    const [school] = await db.select().from(schools).where(eq(schools.ownerId, userId)).limit(1);
    const token = await createSession(userId);
    return Response.json({ token, user: { id: user.id, fullName: user.fullName, email: user.email }, school });
  } catch (err) {
    console.error("demo login error", err);
    return Response.json({ error: "Unable to open demo school." }, { status: 500 });
  }
}
