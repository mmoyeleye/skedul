import { requireApiAuth } from "@/lib/auth";
import { isResourceEntity, resourceSchemas } from "@/lib/resource-validation";
import { deleteResource, updateResource } from "@/lib/resource-db";

type Context = { params: Promise<{ entity: string; id: string }> };

export async function PATCH(request: Request, context: Context) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const { entity, id } = await context.params;
  if (!isResourceEntity(entity)) return Response.json({ error: "Unknown resource" }, { status: 404 });
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId < 1) {
    return Response.json({ error: "Invalid id" }, { status: 400 });
  }
  try {
    const body = await request.json();
    const parsed = resourceSchemas[entity].partial().safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid details" },
        { status: 400 }
      );
    }
    // Zod fills in defaults even on partial schemas, so save only the fields actually sent.
    // Otherwise pausing a rule would blank out its label, day and period.
    const changes = Object.fromEntries(
      Object.entries(parsed.data).filter(([key]) => key in body)
    );
    const updated = await updateResource(entity, auth.ctx.school.id, numericId, changes);
    if (updated.length === 0) return Response.json({ error: "Item not found" }, { status: 404 });
    return Response.json({ item: updated[0] });
  } catch (err) {
    console.error("update resource error", err);
    return Response.json({ error: "Unable to update item." }, { status: 400 });
  }
}

export async function DELETE(_request: Request, context: Context) {
  const auth = await requireApiAuth();
  if ("error" in auth) return auth.error;
  const { entity, id } = await context.params;
  if (!isResourceEntity(entity)) return Response.json({ error: "Unknown resource" }, { status: 404 });
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId < 1) {
    return Response.json({ error: "Invalid id" }, { status: 400 });
  }
  const deleted = await deleteResource(entity, auth.ctx.school.id, numericId);
  if (deleted.length === 0) return Response.json({ error: "Item not found" }, { status: 404 });
  return Response.json({ ok: true });
}
