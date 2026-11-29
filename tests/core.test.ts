import assert from "node:assert/strict";
import { test } from "node:test";
import { buildRequest, kindOf, KINDS, titleFor, toolOf, TOOLS } from "../lib/copy.ts";
import { DEMO_HISTORY, exampleForEachTool } from "../lib/demo.ts";
import { hashPassword, newToken, passwordProblem, tokenHash, validEmail, verifyPassword } from "../lib/passwords.ts";
import { monthOf, planForSubscription, usageFor } from "../lib/plans.ts";

test("a password verifies against its own hash and nothing else", async () => {
  const stored = await hashPassword("correct horse battery");
  assert.ok(stored.startsWith("scrypt$"));
  assert.equal(await verifyPassword("correct horse battery", stored), true);
  assert.equal(await verifyPassword("correct horse batterx", stored), false);
  assert.equal(await verifyPassword("anything", "not-a-hash"), false);
});

test("the same password hashes differently each time", async () => {
  assert.notEqual(await hashPassword("same password"), await hashPassword("same password"));
});

test("session tokens are random, and only their hash is stored", () => {
  const token = newToken();
  assert.notEqual(token, newToken());
  assert.equal(tokenHash(token), tokenHash(token));
  assert.equal(tokenHash(token).length, 64);
  assert.ok(!tokenHash(token).includes(token));
});

test("email and password checks", () => {
  assert.equal(validEmail("ana@example.com"), true);
  for (const bad of ["ana", "ana@", "@example.com", "ana @example.com", "ana@example"]) assert.equal(validEmail(bad), false);
  assert.match(passwordProblem("short") ?? "", /8 characters/);
  assert.equal(passwordProblem("long enough"), null);
});

test("usage counts down to zero and resets on the first of next month", () => {
  const now = new Date("2026-11-29T20:00:00Z");
  assert.deepEqual(usageFor("free", 3, now), { plan: "free", used: 3, limit: 10, remaining: 7, resets: "2026-12-01" });
  assert.equal(usageFor("free", 12, now).remaining, 0);
  assert.equal(usageFor("pro", 12, now).remaining, 188);
  assert.equal(usageFor("free", 0, new Date("2026-12-31T23:59:59Z")).resets, "2027-01-01");
  assert.equal(monthOf(now), "2026-11-01");
});

test("only a subscription in good standing pays for Pro", () => {
  assert.equal(planForSubscription("active"), "pro");
  assert.equal(planForSubscription("trialing"), "pro");
  for (const status of ["past_due", "canceled", "unpaid", "incomplete", "incomplete_expired", "paused", null, undefined]) {
    assert.equal(planForSubscription(status), "free");
  }
});

test("the request to the model carries the business, the format and the input", () => {
  const brand = { company: "Larkspur Coffee", product: "Small-batch coffee", audience: "", tone: "Warm, plain-spoken" };
  const request = buildRequest(brand, kindOf("headlines")!, "  Autumn blend launch, Instagram  ");
  assert.match(request, /Name: Larkspur Coffee/);
  assert.match(request, /Tone of voice: Warm, plain-spoken/);
  assert.ok(!request.includes("Audience:"), "an empty field is left out");
  assert.match(request, /Five ad headlines/);
  assert.match(request, /<input>\nAutumn blend launch, Instagram\n<\/input>/);
});

test("a workspace with no business details still makes a valid request", () => {
  const request = buildRequest({ company: "", product: "", audience: "", tone: "" }, KINDS[0], "A candle");
  assert.match(request, /No details given/);
});

test("kinds are looked up by id, and unknown ones are refused", () => {
  assert.equal(kindOf("email")?.name, "Launch email");
  assert.equal(kindOf("minutes")?.name, "Summary and actions");
  assert.equal(kindOf("essay"), null);
  assert.equal(kindOf(undefined), null);
});

test("every tool is usable: unique ids, at least one kind, and a sample that fits its own limit", () => {
  assert.deepEqual(TOOLS.map((tool) => tool.id), ["copy", "proposal", "hiring", "meetings"]);
  assert.equal(new Set(KINDS.map((kind) => kind.id)).size, KINDS.length, "kind ids are unique across tools");
  for (const tool of TOOLS) {
    assert.ok(tool.kinds.length >= 1);
    assert.ok(tool.sample.length > 20 && tool.sample.length <= tool.maxChars, tool.id);
  }
});

test("a kind knows which tool it belongs to, and so how long its input may be", () => {
  assert.equal(toolOf("minutes").id, "meetings");
  assert.equal(toolOf("quote").id, "proposal");
  assert.ok(toolOf("minutes").maxChars > toolOf("social").maxChars, "transcripts may be longer than briefs");
});

test("history titles are the first line of the brief, shortened", () => {
  assert.equal(titleFor("Autumn blend\nmore detail"), "Autumn blend");
  const long = titleFor("x".repeat(200));
  assert.equal(long.length, 70);
  assert.ok(long.endsWith("…"));
});

// --- HTTP helpers ---------------------------------------------------------------------
import { clientIp, HttpError, jsonBody, RateLimiter, sameOrigin, textField } from "../lib/http.ts";

function request(headers: Record<string, string>, body?: string): Request {
  return new Request("http://localhost:3000/api/x", { method: "POST", headers, body });
}

test("requests from another site are refused, our own and non-browser ones pass", () => {
  sameOrigin(request({ host: "localhost:3000", origin: "http://localhost:3000" }));
  sameOrigin(request({ host: "gagan.example", origin: "https://gagan.example" }));
  sameOrigin(request({ host: "localhost:3000" })); // curl, server to server
  assert.throws(() => sameOrigin(request({ host: "localhost:3000", origin: "https://evil.example" })), HttpError);
});

test("only JSON objects are accepted as a body", async () => {
  const json = { "content-type": "application/json" };
  assert.deepEqual(await jsonBody(request(json, '{"a": 1}')), { a: 1 });
  await assert.rejects(jsonBody(request(json, "[1]")), /JSON object/);
  await assert.rejects(jsonBody(request(json, "{oops")), /JSON object/);
  await assert.rejects(jsonBody(request({ "content-type": "text/plain" }, "a=1")), /Send JSON/);
});

test("text fields are trimmed, bounded, and required unless optional", () => {
  assert.equal(textField({ name: "  Ana " }, "name", 10), "Ana");
  assert.throws(() => textField({}, "name", 10), /required/);
  assert.throws(() => textField({ name: 7 }, "name", 10), /required/);
  assert.throws(() => textField({ name: "x".repeat(11) }, "name", 10), /up to 10/);
  assert.equal(textField({}, "tone", 10, true), "");
});

test("the visitor's address is the one the proxy appended", () => {
  assert.equal(clientIp(request({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" })), "203.0.113.9");
  assert.equal(clientIp(request({})), "unknown");
});

test("the rate limiter allows a burst, then waits for the window to pass", () => {
  const limiter = new RateLimiter(2, 1000);
  assert.deepEqual([limiter.allow("a", 0), limiter.allow("a", 1), limiter.allow("a", 2)], [true, true, false]);
  assert.equal(limiter.allow("b", 2), true);
  assert.equal(limiter.allow("a", 1001), true);
});

// --- Stripe subscriptions -----------------------------------------------------------------
import { readSubscription } from "../lib/plans.ts";

test("an active subscription is read as Pro, with its period end from either place Stripe puts it", () => {
  const newer = readSubscription({ id: "sub_1", status: "active", customer: "cus_1", items: { data: [{ current_period_end: 1800000000 }] } });
  assert.deepEqual(newer, { customerId: "cus_1", id: "sub_1", status: "active", plan: "pro", periodEnd: new Date(1800000000 * 1000) });
  const older = readSubscription({ id: "sub_1", status: "active", customer: { id: "cus_1" }, current_period_end: 1800000000 });
  assert.equal(older.customerId, "cus_1");
  assert.equal(older.periodEnd?.getTime(), 1800000000 * 1000);
});

test("a cancelled or unpaid subscription drops the workspace to Free", () => {
  const cancelled = readSubscription({ id: "sub_1", status: "canceled", customer: "cus_1" });
  assert.equal(cancelled.plan, "free");
  assert.equal(cancelled.id, null, "a finished subscription is no longer the workspace's subscription");
  const unpaid = readSubscription({ id: "sub_1", status: "past_due", customer: "cus_1" });
  assert.equal(unpaid.plan, "free");
  assert.equal(unpaid.id, "sub_1", "an unpaid one can still recover, so it is kept");
});

test("the demo workspace has something written with every tool", () => {
  for (const sample of DEMO_HISTORY) {
    assert.ok(kindOf(sample.kind), `${sample.kind} is not something a tool writes`);
    assert.ok(sample.brief.trim() && sample.output.trim());
  }
  for (const tool of TOOLS) {
    assert.ok(DEMO_HISTORY.some((sample) => toolOf(sample.kind).id === tool.id), `${tool.name} has no example`);
  }
});

test("the home page gets one example per tool and does not repeat the one at the top", () => {
  const examples = exampleForEachTool("headlines");
  assert.deepEqual(examples.map((example) => example.toolId), TOOLS.map((tool) => tool.id));
  assert.ok(examples.every((example) => example.sample.kind !== "headlines"));
  assert.ok(examples.every((example) => toolOf(example.sample.kind).id === example.toolId));
});

test("a visitor's daily count is kept under a hash of the address, not the address", async () => {
  const { visitorKey } = await import("../lib/http.ts");
  assert.equal(visitorKey("203.0.113.7"), visitorKey("203.0.113.7"));
  assert.notEqual(visitorKey("203.0.113.7"), visitorKey("203.0.113.8"));
  assert.ok(!visitorKey("203.0.113.7").includes("203.0.113.7"));
});
