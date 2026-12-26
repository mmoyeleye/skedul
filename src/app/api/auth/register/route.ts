import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { users, schools } from "@/db/schema";
import { createSession, hashPassword, verifyPassword } from "@/lib/auth";
import { createStarterData } from "@/lib/seed";

const schema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name (at least 2 characters)"),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  schoolName: z.string().trim().min(2, "Please enter your school's name"),
  category: z.enum(["primary", "secondary", "combined"]).default("secondary"),
  address: z.string().trim().optional().default(""),
  loadSample: z.boolean().optional().default(true),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details." },
        { status: 400 }
      );
    }

    const { fullName, email, password, schoolName, category, address, loadSample } = parsed.data;

    // Check if user already exists
    const existingRows = await db
      .select()
      .from(users)
      .where(sql`lower(trim(${users.email})) = ${email}`)
      .limit(1);

    const existingUser = existingRows[0];
    if (existingUser) {
      // If the password matches, sign them in directly!
      if (verifyPassword(password, existingUser.passwordHash)) {
        const token = await createSession(existingUser.id);
        const schoolRows = await db
          .select()
          .from(schools)
          .where(eq(schools.ownerId, existingUser.id))
          .limit(1);
        return Response.json({
          token,
          user: { id: existingUser.id, fullName: existingUser.fullName, email: existingUser.email },
          school: schoolRows[0] ?? null,
          alreadyExisted: true,
        });
      }

      return Response.json(
        {
          error: "This email is already registered. If this is your account, please sign in. Or use a different email.",
          code: "EMAIL_EXISTS",
        },
        { status: 409 }
      );
    }

    // Create new user
    const [user] = await db
      .insert(users)
      .values({
        email,
        fullName,
        passwordHash: hashPassword(password),
      })
      .returning();

    // Create school
    const [school] = await db
      .insert(schools)
      .values({
        ownerId: user.id,
        name: schoolName,
        category,
        address,
      })
      .returning();

    // Populate starter data or sample dataset
    try {
      await createStarterData(school.id, category, loadSample);
    } catch (seedErr) {
      console.error("Failed to seed initial school data:", seedErr);
      // Non-fatal: school and user are created; they can add data via UI
    }

    const token = await createSession(user.id);

    return Response.json(
      {
        token,
        user: { id: user.id, fullName: user.fullName, email },
        school,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("register error", err);
    return Response.json(
      { error: "Unable to create school account. Please try again or explore the demo." },
      { status: 500 }
    );
  }
}
