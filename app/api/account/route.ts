import { accountView } from "@/lib/account";
import { cancelSubscriptions } from "@/lib/billing";
import { deleteUser, purgeDue, purgeExpired, workspaceOf } from "@/lib/db";
import { handle, sameOrigin } from "@/lib/http";
import { endSession, requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => {
    // Housekeeping rides along with ordinary traffic; a demo needs no scheduler.
    if (purgeDue()) void purgeExpired().then(cancelSubscriptions).catch(console.error);
    return Response.json(await accountView(await requireUser()));
  });
}

/** Deletes the account and everything in it. */
export function DELETE(request: Request) {
  return handle(async () => {
    sameOrigin(request);
    const user = await requireUser();
    const workspace = await workspaceOf(user.id);
    if (workspace.stripeSubscriptionId) await cancelSubscriptions([workspace.stripeSubscriptionId]);
    await endSession();
    await deleteUser(user.id);
    return Response.json({ ok: true });
  });
}
