import { deleteGeneration, workspaceOf } from "@/lib/db";
import { handle, HttpError, sameOrigin } from "@/lib/http";
import { requireUser } from "@/lib/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    sameOrigin(request);
    const user = await requireUser();
    const { id } = await context.params;
    // The workspace id is part of the query, so one account can't delete another's copy.
    if (!UUID.test(id) || !(await deleteGeneration((await workspaceOf(user.id)).id, id))) {
      throw new HttpError(404, "Not found.");
    }
    return Response.json({ ok: true });
  });
}
