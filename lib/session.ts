/** Who is signed in. The browser holds a random token in a cookie; the database holds its hash. */
import { cookies } from "next/headers";
import { config } from "./config.ts";
import { createSession, deleteSession, userForSession, type User } from "./db.ts";
import { HttpError } from "./http.ts";
import { newToken, tokenHash } from "./passwords.ts";

const COOKIE = "copyloom_session";

export async function currentUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? userForSession(tokenHash(token)) : null;
}

export async function requireUser(): Promise<User> {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Sign in to continue.");
  return user;
}

export async function startSession(userId: string): Promise<void> {
  const token = newToken();
  await createSession(userId, tokenHash(token));
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, // scripts on the page can't read it
    sameSite: "lax", // other sites can't make the browser send it with a POST
    secure: config.publicUrl.startsWith("https://"),
    path: config.basePath || "/",
    maxAge: config.sessionDays * 24 * 60 * 60,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await deleteSession(tokenHash(token));
  jar.set(COOKIE, "", { httpOnly: true, sameSite: "lax", path: config.basePath || "/", maxAge: 0 });
}
