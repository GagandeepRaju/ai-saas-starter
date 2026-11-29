import { randomBytes } from "node:crypto";
import { createUser } from "@/lib/db";
import { clientIp, handle, limit, sameOrigin } from "@/lib/http";
import { startSession } from "@/lib/session";

/** Signs the visitor into a fresh demo workspace of their own. No password; it is deleted after a day. */
export function POST(request: Request) {
  return handle(async () => {
    sameOrigin(request);
    limit("demo", clientIp(request), "Too many demo workspaces from this address. Try again in an hour.");
    // ".invalid" can never be a real address, so no demo account collides with a person's email.
    const user = await createUser(`demo-${randomBytes(6).toString("hex")}@demo.invalid`, null, true);
    if (!user) throw new Error("Could not create a demo account");
    await startSession(user.id);
    return Response.json({ ok: true });
  });
}
