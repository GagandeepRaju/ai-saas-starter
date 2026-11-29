/** Small helpers shared by the API routes. */
import { createHash } from "node:crypto";
import { config } from "./config.ts";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Run a route handler, turning HttpError into a JSON error response. */
export async function handle(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return Response.json({ error: "Something went wrong on the server." }, { status: 500 });
  }
}

/** The request body as an object, or a 400. */
export async function jsonBody(request: Request): Promise<Record<string, unknown>> {
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) {
    throw new HttpError(415, "Send JSON.");
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Send a JSON object.");
  return body as Record<string, unknown>;
}

/** A trimmed string field of at most `max` characters. Required unless `optional`. */
export function textField(body: Record<string, unknown>, name: string, max: number, optional = false): string {
  const value = body[name];
  if (optional && (value === undefined || value === null || value === "")) return "";
  if (typeof value !== "string" || (!optional && !value.trim())) throw new HttpError(400, `"${name}" is required.`);
  if (value.length > max) throw new HttpError(400, `"${name}" can be up to ${max} characters.`);
  return value.trim();
}

/**
 * Refuses a state-changing request that a different website made the browser
 * send. Browsers attach an Origin header to such requests; it must be ours.
 * (The session cookie is SameSite=Lax as well; this is the second lock.)
 */
export function sameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin) return; // not sent by a browser acting for another site
  const allowed = new Set([new URL(config.publicUrl).origin]);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (host) {
    allowed.add(`https://${host}`);
    allowed.add(`http://${host}`);
  }
  if (!allowed.has(origin)) throw new HttpError(403, "This request came from another site.");
}

/** The visitor's address, as reported by the reverse proxy in front of the app. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",").pop()?.trim() || "unknown";
}

/** What the daily count per visitor is kept under: a hash, so the address itself is not stored. */
export function visitorKey(ip: string): string {
  return createHash("sha256").update(`visitor:${ip}`).digest("hex");
}

/** In-memory sliding window per key. Enough for a single-instance demo. */
export class RateLimiter {
  private events = new Map<string, number[]>();
  private limit: number;
  private windowMs: number;

  constructor(limit: number, windowMs = 60 * 60 * 1000) {
    this.limit = limit;
    this.windowMs = windowMs;
  }

  allow(key: string, now = Date.now()): boolean {
    const recent = (this.events.get(key) ?? []).filter((time) => now - time < this.windowMs);
    if (recent.length >= this.limit) {
      this.events.set(key, recent);
      return false;
    }
    recent.push(now);
    this.events.set(key, recent);
    return true;
  }
}

const globals = globalThis as unknown as { saasLimiters?: Record<string, RateLimiter> };
const limiters = (globals.saasLimiters ??= {
  signIn: new RateLimiter(10, 15 * 60 * 1000), // per address and email: slows password guessing
  signUp: new RateLimiter(5), // per address
  demo: new RateLimiter(10), // per address
  generate: new RateLimiter(30), // per account
});

export function limit(kind: keyof typeof limiters, key: string, message: string): void {
  if (!limiters[kind].allow(key)) throw new HttpError(429, message);
}
