/**
 * PostgreSQL access. Everything lives in one schema (default `saas`), so the
 * database can be shared with other applications.
 */
import pg from "pg";
import { config } from "./config.ts";
import type { Brand } from "./copy.ts";
import { DEMO_BRAND, DEMO_HISTORY } from "./demo.ts";
import { monthOf, type PlanId } from "./plans.ts";

export interface User {
  id: string;
  email: string;
  isDemo: boolean;
  createdAt: string;
}

export interface Workspace extends Brand {
  id: string;
  plan: PlanId;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string | null;
  currentPeriodEnd: string | null;
}

export interface Generation {
  id: string;
  kind: string;
  brief: string;
  output: string;
  createdAt: string;
}

// A schema name is an identifier, not a value, so it cannot be a query
// parameter. Refuse anything that is not a plain name before using it in SQL.
if (!/^[a-z_][a-z0-9_]*$/.test(config.dbSchema)) {
  throw new Error(`DB_SCHEMA must be a plain lowercase name, got "${config.dbSchema}"`);
}
const S = `"${config.dbSchema}"`;

// One pool and one setup run per server process, also across dev hot reloads.
const globals = globalThis as unknown as { saasDb?: Promise<pg.Pool>; saasPurged?: number };

export function db(): Promise<pg.Pool> {
  // A failed setup (database not up yet) is retried on the next request.
  globals.saasDb ??= setUp().catch((error) => {
    globals.saasDb = undefined;
    throw error;
  });
  return globals.saasDb;
}

async function setUp(): Promise<pg.Pool> {
  const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 5 });
  await pool.query(`CREATE SCHEMA IF NOT EXISTS ${S}`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${S}.users (
      id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      email         text NOT NULL UNIQUE,      -- stored in lower case
      password_hash text,                      -- NULL for demo accounts, which have no password
      is_demo       boolean NOT NULL DEFAULT false,
      created_at    timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS ${S}.sessions (
      token_hash  text PRIMARY KEY,            -- SHA-256 of the cookie value
      user_id     uuid NOT NULL REFERENCES ${S}.users(id) ON DELETE CASCADE,
      expires_at  timestamptz NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ${S}.workspaces (
      id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      owner_id               uuid NOT NULL UNIQUE REFERENCES ${S}.users(id) ON DELETE CASCADE,
      company                text NOT NULL DEFAULT '',
      product                text NOT NULL DEFAULT '',
      audience               text NOT NULL DEFAULT '',
      tone                   text NOT NULL DEFAULT '',
      plan                   text NOT NULL DEFAULT 'free',
      stripe_customer_id     text UNIQUE,
      stripe_subscription_id text,
      subscription_status    text,
      current_period_end     timestamptz
    );
    CREATE TABLE IF NOT EXISTS ${S}.generations (
      id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      workspace_id  uuid NOT NULL REFERENCES ${S}.workspaces(id) ON DELETE CASCADE,
      kind          text NOT NULL,
      brief         text NOT NULL,
      output        text NOT NULL,
      created_at    timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS generations_workspace ON ${S}.generations (workspace_id, created_at DESC);
    -- Counted separately from the history, so deleting a piece of copy doesn't hand back usage.
    CREATE TABLE IF NOT EXISTS ${S}.usage (
      workspace_id  uuid NOT NULL REFERENCES ${S}.workspaces(id) ON DELETE CASCADE,
      month         date NOT NULL,
      count         integer NOT NULL DEFAULT 0,
      PRIMARY KEY (workspace_id, month)
    );
    -- Site-wide count per day, for the demo's overall spending cap.
    CREATE TABLE IF NOT EXISTS ${S}.daily (
      day    date PRIMARY KEY,
      count  integer NOT NULL DEFAULT 0
    );
    -- Count per visitor per day, so opening more accounts doesn't buy more free writing.
    CREATE TABLE IF NOT EXISTS ${S}.visitor_daily (
      day      date NOT NULL,
      visitor  text NOT NULL,
      count    integer NOT NULL DEFAULT 0,
      PRIMARY KEY (day, visitor)
    );
    -- Things the app sets up at Stripe once and must remember (price, webhook secret).
    CREATE TABLE IF NOT EXISTS ${S}.settings (
      key    text PRIMARY KEY,
      value  text NOT NULL
    );
    -- Webhook events already handled; Stripe may deliver the same event twice.
    CREATE TABLE IF NOT EXISTS ${S}.stripe_events (
      id           text PRIMARY KEY,
      received_at  timestamptz NOT NULL DEFAULT now()
    );
  `);
  return pool;
}

const userColumns = `id, email, is_demo AS "isDemo", created_at AS "createdAt"`;
const workspaceColumns = `id, company, product, audience, tone, plan,
  stripe_customer_id AS "stripeCustomerId", stripe_subscription_id AS "stripeSubscriptionId",
  subscription_status AS "subscriptionStatus", current_period_end AS "currentPeriodEnd"`;

// --- Accounts ------------------------------------------------------------------

/** Creates a user with an empty workspace. Returns null if the email is taken. */
export async function createUser(email: string, passwordHash: string | null, isDemo = false): Promise<User | null> {
  const pool = await db();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const inserted = await client.query(
      `INSERT INTO ${S}.users (email, password_hash, is_demo) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING RETURNING ${userColumns}`,
      [email.toLowerCase(), passwordHash, isDemo],
    );
    const user = inserted.rows[0] as User | undefined;
    if (!user) {
      await client.query("ROLLBACK");
      return null;
    }
    const brand = isDemo ? DEMO_BRAND : { company: "", product: "", audience: "", tone: "" };
    const workspace = await client.query(
      `INSERT INTO ${S}.workspaces (owner_id, company, product, audience, tone) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [user.id, brand.company, brand.product, brand.audience, brand.tone],
    );
    if (isDemo) {
      for (const [index, sample] of DEMO_HISTORY.entries()) {
        await client.query(
          `INSERT INTO ${S}.generations (workspace_id, kind, brief, output, created_at)
           VALUES ($1, $2, $3, $4, now() - ($5 || ' minutes')::interval)`,
          [workspace.rows[0].id, sample.kind, sample.brief, sample.output, String((index + 1) * 7)],
        );
      }
    }
    await client.query("COMMIT");
    return user;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function credentialsFor(email: string): Promise<{ user: User; passwordHash: string | null } | null> {
  const pool = await db();
  const found = await pool.query(
    `SELECT ${userColumns}, password_hash AS "passwordHash" FROM ${S}.users WHERE email = $1`,
    [email.toLowerCase()],
  );
  if (!found.rows[0]) return null;
  const { passwordHash, ...user } = found.rows[0];
  return { user, passwordHash };
}

export async function createSession(userId: string, tokenHash: string): Promise<void> {
  const pool = await db();
  await pool.query(
    `INSERT INTO ${S}.sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + ($3 || ' days')::interval)`,
    [tokenHash, userId, String(config.sessionDays)],
  );
}

export async function deleteSession(tokenHash: string): Promise<void> {
  const pool = await db();
  await pool.query(`DELETE FROM ${S}.sessions WHERE token_hash = $1`, [tokenHash]);
}

export async function userForSession(tokenHash: string): Promise<User | null> {
  const pool = await db();
  const found = await pool.query(
    `SELECT u.id, u.email, u.is_demo AS "isDemo", u.created_at AS "createdAt"
       FROM ${S}.sessions s JOIN ${S}.users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [tokenHash],
  );
  return found.rows[0] ?? null;
}

/** Deletes a user and, through the foreign keys, everything that belongs to them. */
export async function deleteUser(userId: string): Promise<void> {
  const pool = await db();
  await pool.query(`DELETE FROM ${S}.users WHERE id = $1`, [userId]);
}

// --- Workspace -------------------------------------------------------------------

export async function workspaceOf(userId: string): Promise<Workspace> {
  const pool = await db();
  const found = await pool.query(`SELECT ${workspaceColumns} FROM ${S}.workspaces WHERE owner_id = $1`, [userId]);
  return found.rows[0];
}

export async function saveBrand(workspaceId: string, brand: Brand): Promise<void> {
  const pool = await db();
  await pool.query(
    `UPDATE ${S}.workspaces SET company = $2, product = $3, audience = $4, tone = $5 WHERE id = $1`,
    [workspaceId, brand.company, brand.product, brand.audience, brand.tone],
  );
}

// --- Copy and usage ----------------------------------------------------------------

export async function usedThisMonth(workspaceId: string, now = new Date()): Promise<number> {
  const pool = await db();
  const found = await pool.query(`SELECT count FROM ${S}.usage WHERE workspace_id = $1 AND month = $2`, [
    workspaceId,
    monthOf(now),
  ]);
  return found.rows[0]?.count ?? 0;
}

/**
 * Takes one unit of this month's allowance, one of the visitor's daily
 * allowance (if a visitor is given) and one of the site's daily allowance, if
 * all have room. Returns which limit refused, or null if the unit was taken.
 * One statement each, so two requests at once can't both take the last unit.
 */
export async function takeUsage(
  workspaceId: string,
  monthlyLimit: number,
  visitor: string | null = null,
  now = new Date(),
): Promise<"month" | "visitor" | "site" | null> {
  const pool = await db();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const month = await client.query(
      `INSERT INTO ${S}.usage AS u (workspace_id, month, count) VALUES ($1, $2, 1)
       ON CONFLICT (workspace_id, month) DO UPDATE SET count = u.count + 1 WHERE u.count < $3
       RETURNING count`,
      [workspaceId, monthOf(now), monthlyLimit],
    );
    if (!month.rows[0] || monthlyLimit < 1) {
      await client.query("ROLLBACK");
      return "month";
    }
    if (visitor && config.generationsPerVisitorPerDay > 0) {
      const mine = await client.query(
        `INSERT INTO ${S}.visitor_daily AS v (day, visitor, count) VALUES (current_date, $1, 1)
         ON CONFLICT (day, visitor) DO UPDATE SET count = v.count + 1 WHERE v.count < $2
         RETURNING count`,
        [visitor, config.generationsPerVisitorPerDay],
      );
      if (!mine.rows[0]) {
        await client.query("ROLLBACK");
        return "visitor";
      }
    }
    const site = await client.query(
      `INSERT INTO ${S}.daily AS d (day, count) VALUES (current_date, 1)
       ON CONFLICT (day) DO UPDATE SET count = d.count + 1 WHERE d.count < $1
       RETURNING count`,
      [config.generationsPerDay],
    );
    if (!site.rows[0]) {
      await client.query("ROLLBACK");
      return "site";
    }
    await client.query("COMMIT");
    return null;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/** Gives back a unit taken for a request that then failed. */
export async function returnUsage(workspaceId: string, visitor: string | null = null, now = new Date()): Promise<void> {
  const pool = await db();
  await pool.query(
    `UPDATE ${S}.usage SET count = greatest(count - 1, 0) WHERE workspace_id = $1 AND month = $2`,
    [workspaceId, monthOf(now)],
  );
  if (visitor) {
    await pool.query(
      `UPDATE ${S}.visitor_daily SET count = greatest(count - 1, 0) WHERE day = current_date AND visitor = $1`,
      [visitor],
    );
  }
}

export async function saveGeneration(workspaceId: string, kind: string, brief: string, output: string): Promise<Generation> {
  const pool = await db();
  const saved = await pool.query(
    `INSERT INTO ${S}.generations (workspace_id, kind, brief, output) VALUES ($1, $2, $3, $4)
     RETURNING id, kind, brief, output, created_at AS "createdAt"`,
    [workspaceId, kind, brief, output],
  );
  return saved.rows[0];
}

export async function listGenerations(workspaceId: string, limit = 30): Promise<Generation[]> {
  const pool = await db();
  const found = await pool.query(
    `SELECT id, kind, brief, output, created_at AS "createdAt" FROM ${S}.generations
      WHERE workspace_id = $1 ORDER BY created_at DESC LIMIT $2`,
    [workspaceId, limit],
  );
  return found.rows;
}

export async function deleteGeneration(workspaceId: string, id: string): Promise<boolean> {
  const pool = await db();
  const removed = await pool.query(`DELETE FROM ${S}.generations WHERE workspace_id = $1 AND id = $2`, [workspaceId, id]);
  return (removed.rowCount ?? 0) > 0;
}

// --- Billing ---------------------------------------------------------------------------

export async function setting(key: string): Promise<string | null> {
  const pool = await db();
  const found = await pool.query(`SELECT value FROM ${S}.settings WHERE key = $1`, [key]);
  return found.rows[0]?.value ?? null;
}

export async function saveSetting(key: string, value: string): Promise<void> {
  const pool = await db();
  await pool.query(
    `INSERT INTO ${S}.settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [key, value],
  );
}

export async function setCustomer(workspaceId: string, customerId: string): Promise<void> {
  const pool = await db();
  await pool.query(`UPDATE ${S}.workspaces SET stripe_customer_id = $2 WHERE id = $1`, [workspaceId, customerId]);
}

/** Records what Stripe says about a customer's subscription. Returns false if no workspace has that customer. */
export async function setSubscription(
  customerId: string,
  subscription: { id: string | null; status: string | null; plan: PlanId; periodEnd: Date | null },
): Promise<boolean> {
  const pool = await db();
  const updated = await pool.query(
    `UPDATE ${S}.workspaces
        SET stripe_subscription_id = $2, subscription_status = $3, plan = $4, current_period_end = $5
      WHERE stripe_customer_id = $1`,
    [customerId, subscription.id, subscription.status, subscription.plan, subscription.periodEnd],
  );
  return (updated.rowCount ?? 0) > 0;
}

/** True the first time an event id is seen, false if it was handled before. */
export async function firstSight(eventId: string): Promise<boolean> {
  const pool = await db();
  const inserted = await pool.query(
    `INSERT INTO ${S}.stripe_events (id) VALUES ($1) ON CONFLICT (id) DO NOTHING RETURNING id`,
    [eventId],
  );
  return (inserted.rowCount ?? 0) > 0;
}

// --- Housekeeping ------------------------------------------------------------------------

/**
 * Deletes what the demo no longer keeps: expired sessions, demo accounts after
 * a day, other accounts after a week. Returns the Stripe subscriptions that
 * belonged to deleted accounts, so they can be cancelled.
 */
export async function purgeExpired(): Promise<string[]> {
  const pool = await db();
  await pool.query(`DELETE FROM ${S}.sessions WHERE expires_at < now()`);
  await pool.query(`DELETE FROM ${S}.stripe_events WHERE received_at < now() - interval '30 days'`);
  await pool.query(`DELETE FROM ${S}.visitor_daily WHERE day < current_date - 1`);
  const expired = `(u.is_demo AND u.created_at < now() - ($1 || ' hours')::interval)
                   OR (NOT u.is_demo AND u.created_at < now() - ($2 || ' days')::interval)`;
  const parameters = [String(config.demoAccountHours), String(config.accountDays)];
  const subscriptions = await pool.query(
    `SELECT w.stripe_subscription_id AS id FROM ${S}.workspaces w JOIN ${S}.users u ON u.id = w.owner_id
      WHERE w.stripe_subscription_id IS NOT NULL AND w.plan = 'pro' AND (${expired})`,
    parameters,
  );
  await pool.query(`DELETE FROM ${S}.users u WHERE ${expired}`, parameters);
  return subscriptions.rows.map((row) => row.id);
}

/** True at most once every ten minutes: time for the housekeeping to run. */
export function purgeDue(now = Date.now()): boolean {
  if (now - (globals.saasPurged ?? 0) < 10 * 60 * 1000) return false;
  globals.saasPurged = now;
  return true;
}
