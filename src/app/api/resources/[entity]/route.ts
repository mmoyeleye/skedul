import { requireApiAuth } from "@/lib/auth";
import { isResourceEntity, resourceSchemas } from "@/lib/resource-validation";
import { createResource, listResources } from "@/lib/resource-db";

type Context = { params: Promise<{ entity: string }> };

export async function GET(_request: Request, context: Context) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const { entity } = await context.params;
  if (!isResourceEntity(entity)) {
    return Response.json({ error: "Unknown resource" }, { status: 404 });
  }
  const rows = await listResources(entity, auth.ctx.school.id);
  return Response.json({ items: rows });
}

export async function POST(request: Request, context: Context) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const { entity } = await context.params;
  if (!isResourceEntity(entity)) {
    return Response.json({ error: "Unknown resource" }, { status: 404 });
  }
  try {
    const body = await request.json();
    const parsed = resourceSchemas[entity].safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid details" },
        { status: 400 }
      );
    }
    const created = await createResource(entity, auth.ctx.school.id, parsed.data as Record<string, unknown>);
    return Response.json({ item: created[0] }, { status: 201 });
  } catch (err) {
    console.error("create resource error", err);
    const message = err instanceof Error && err.message.includes("unique")
      ? "That item already exists."
      : "Unable to create item.";
    return Response.json({ error: message }, { status: 400 });
  }
}
