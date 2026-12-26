import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { eq, and, gt } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users, schools, type User, type School } from "@/db/schema";

const COOKIE_NAME = "skedul_session";
const SESSION_DAYS = 30;

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

export async function createSession(userId: number): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({ userId, token, expiresAt });

  try {
    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, token, {
      httpOnly: false,
      sameSite: "none",
      secure: true,
      path: "/",
      expires: expiresAt,
    });
  } catch {
    // cookies() might not be writable in some contexts
  }

  return token;
}

export async function destroySession(): Promise<void> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (token) {
      await db.delete(sessions).where(eq(sessions.token, token));
    }
    cookieStore.delete(COOKIE_NAME);
  } catch {
    // Ignore
  }
}

export type AuthContext = { user: User; school: School };

export async function getAuthContext(): Promise<AuthContext | null> {
  let token: string | undefined;

  // 1. Try x-session-token or authorization from headers (e.g. from middleware or client API)
  try {
    const headerStore = await headers();
    const xToken = headerStore.get("x-session-token");
    if (xToken) {
      token = xToken.trim();
    }

    if (!token) {
      const auth = headerStore.get("authorization");
      if (auth?.startsWith("Bearer ")) {
        token = auth.slice(7).trim();
      }
    }
  } catch {
    // headers() might fail outside request scope
  }

  // 2. Try cookie
  if (!token) {
    try {
      const cookieStore = await cookies();
      token = cookieStore.get(COOKIE_NAME)?.value;
    } catch {
      // cookies() might fail outside request scope
    }
  }

  if (!token) return null;

  const rows = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.token, token), gt(sessions.expiresAt, new Date())))
    .limit(1);

  if (rows.length === 0) return null;
  const user = rows[0].user;

  const schoolRows = await db
    .select()
    .from(schools)
    .where(eq(schools.ownerId, user.id))
    .limit(1);

  let school = schoolRows[0];
  if (!school) {
    const [createdSchool] = await db
      .insert(schools)
      .values({
        ownerId: user.id,
        name: `${user.fullName}'s School`,
        category: "secondary",
        term: "First Term",
        session: "2026/2027",
      })
      .returning();
    school = createdSchool;
  }

  return { user, school };
}

export async function requirePageAuth(): Promise<AuthContext> {
  const ctx = await getAuthContext();
  if (!ctx) redirect("/login");
  return ctx;
}

export async function requireApiAuth(): Promise<
  { ctx: AuthContext } | { error: Response }
> {
  const ctx = await getAuthContext();
  if (!ctx) {
    return { error: Response.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { ctx };
}
