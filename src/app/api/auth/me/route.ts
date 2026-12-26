import { getAuthContext } from "@/lib/auth";

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return Response.json({ user: null, school: null });
  return Response.json({
    user: { id: ctx.user.id, fullName: ctx.user.fullName, email: ctx.user.email },
    school: ctx.school,
  });
}
