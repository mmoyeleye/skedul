import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users, schools } from "@/db/schema";
import { createSession, verifyPassword } from "@/lib/auth";
import { DEMO_EMAIL, ensureDemoSchool } from "@/lib/seed";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ error: "Enter a valid email and password." }, { status: 400 });
    }
    const email = parsed.data.email.trim().toLowerCase();
    if (email === DEMO_EMAIL.toLowerCase()) {
      await ensureDemoSchool();
    }

    const rows = await db
      .select()
      .from(users)
      .where(sql`lower(trim(${users.email})) = ${email}`)
      .limit(1);

    const user = rows[0];
    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return Response.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const token = await createSession(user.id);
    const schoolRows = await db.select().from(schools).where(eq(schools.ownerId, user.id)).limit(1);

    return Response.json({
      token,
      user: { id: user.id, fullName: user.fullName, email: user.email },
      school: schoolRows[0] ?? null,
    });
  } catch (err) {
    console.error("login error", err);
    return Response.json({ error: "Unable to sign in right now." }, { status: 500 });
  }
}


