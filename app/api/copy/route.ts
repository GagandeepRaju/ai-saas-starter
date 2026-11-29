import { listGenerations, workspaceOf } from "@/lib/db";
import { handle } from "@/lib/http";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => {
    const user = await requireUser();
    return Response.json({ copy: await listGenerations((await workspaceOf(user.id)).id) });
  });
}
