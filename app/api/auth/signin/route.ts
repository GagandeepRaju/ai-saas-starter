import { credentialsFor } from "@/lib/db";
import { clientIp, handle, HttpError, jsonBody, limit, sameOrigin, textField } from "@/lib/http";
import { hashPassword, verifyPassword } from "@/lib/passwords";
import { startSession } from "@/lib/session";

// Checked when the email is unknown, so that case takes as long as a wrong password
// and the response time doesn't reveal which emails have accounts.
const decoy = hashPassword("no account has this password");

export function POST(request: Request) {
  return handle(async () => {
    sameOrigin(request);
    const body = await jsonBody(request);
    const email = textField(body, "email", 254).toLowerCase();
    const password = typeof body.password === "string" ? body.password.slice(0, 200) : "";
    limit("signIn", `${clientIp(request)} ${email}`, "Too many attempts. Wait a few minutes and try again.");
    const found = await credentialsFor(email);
    const matches = await verifyPassword(password, found?.passwordHash ?? (await decoy));
    if (!found?.passwordHash || !matches) throw new HttpError(401, "That email and password don't match an account.");
    await startSession(found.user.id);
    return Response.json({ ok: true });
  });
}
