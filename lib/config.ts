/** Settings, read from environment variables. */

function number(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && process.env[name] !== undefined ? value : fallback;
}

export const config = {
  anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? "",
  anthropicModel: process.env.ANTHROPIC_MODEL ?? "claude-haiku-5-5",
  // Only set in tests, to point the SDK at a local stand-in for the API.
  anthropicBaseUrl: process.env.ANTHROPIC_BASE_URL || undefined,
  // An upper bound that leaves room for the model's reasoning as well as the copy.
  maxOutputTokens: number("MAX_OUTPUT_TOKENS", 2000),

  basePath: process.env.BASE_PATH ?? "",
  // The address visitors use, without a trailing slash. Stripe sends people
  // back here after checkout and posts webhooks here.
  publicUrl: (process.env.PUBLIC_URL ?? "http://localhost:3000").replace(/\/$/, ""),

  databaseUrl: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/portfolio",
  // The app keeps its tables in its own schema, so the database can be shared.
  dbSchema: process.env.DB_SCHEMA ?? "saas",

  // Stripe secret key. Billing is switched off without one, and this demo
  // refuses anything but a test-mode key.
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? "",

  // This is a public demo: accounts and everything in them are deleted after a while.
  demoAccountHours: number("DEMO_ACCOUNT_HOURS", 24),
  accountDays: number("ACCOUNT_DAYS", 7),
  sessionDays: 7,

  // Limits that keep a public demo cheap and safe.
  generationsPerDay: number("GENERATIONS_PER_DAY", 500), // across all accounts
  // On the Free plan, from one network address, however many accounts it opens. 0 turns it off.
  generationsPerVisitorPerDay: number("GENERATIONS_PER_VISITOR_PER_DAY", 10),
  maxFieldChars: 300,
};
