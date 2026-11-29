// Password hashing and session tokens, on Node's built-in crypto.
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const KEY_BYTES = 64;
// scrypt's work factor. Stored with each hash, so it can be raised later
// without breaking existing passwords.
const COST = 32768;

function derive(password: string, salt: Buffer, cost: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_BYTES, { N: cost, maxmem: 128 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

/** Returns a string to store: the algorithm, its cost, the salt and the hash. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return `scrypt$${COST}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, cost, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !cost || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = await derive(password, Buffer.from(salt, "base64"), Number(cost));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** A new random session token, to be sent to the browser in a cookie. */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

/** What the database stores for a session: a hash, so a leaked table can't be used to sign in. */
export function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function validEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "Use at least 8 characters.";
  if (password.length > 200) return "Use at most 200 characters.";
  return null;
}
