import { accountView } from "@/lib/account";
import { syncSubscription } from "@/lib/billing";
import { workspaceOf } from "@/lib/db";
import { handle, sameOrigin } from "@/lib/http";
import { requireUser } from "@/lib/session";

export function POST(request: Request) {
  return handle(async () => {
    sameOrigin(request);
    const user = await requireUser();
    const workspace = await workspaceOf(user.id);
    await syncSubscription(workspace);
    return Response.json(await accountView(user));
  });
}
