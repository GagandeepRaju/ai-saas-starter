import { createUser } from "@/lib/db";
import { clientIp, handle, HttpError, jsonBody, limit, sameOrigin, textField } from "@/lib/http";
import { hashPassword, passwordProblem, validEmail } from "@/lib/passwords";
import { startSession } from "@/lib/session";

export function POST(request: Request) {
  return handle(async () => {
    sameOrigin(request);
    limit("signUp", clientIp(request), "Too many new accounts from this address. Try again in an hour.");
    const body = await jsonBody(request);
    const email = textField(body, "email", 254).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    if (!validEmail(email)) throw new HttpError(400, "Enter a valid email address.");
    const problem = passwordProblem(password);
    if (problem) throw new HttpError(400, problem);
    const user = await createUser(email, await hashPassword(password));
    if (!user) throw new HttpError(409, "An account with that email already exists. Sign in instead.");
    await startSession(user.id);
    return Response.json({ ok: true });
  });
}
