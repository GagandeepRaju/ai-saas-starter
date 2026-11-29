/**
 * Billing through Stripe, in test mode only.
 *
 * The app needs one thing from the outside: a Stripe test secret key. The
 * rest it sets up itself on first use and remembers in the database: the Pro
 * price, the webhook endpoint (and its signing secret), and the settings of
 * the customer portal.
 */
import Stripe from "stripe";
import { config } from "./config.ts";
import { firstSight, saveSetting, setCustomer, setSubscription, setting, type User, type Workspace } from "./db.ts";
import { HttpError } from "./http.ts";
import { PLANS, readSubscription } from "./plans.ts";

const PRICE_KEY = "copyloom_pro_monthly";
const EVENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
];

/** Billing is on only with a test-mode key. A live key is refused: this is a demo. */
export function billingEnabled(): boolean {
  return /^(sk|rk)_test_/.test(config.stripeSecretKey);
}

const globals = globalThis as unknown as { saasStripe?: Stripe };

function stripe(): Stripe {
  if (!billingEnabled()) throw new HttpError(503, "Billing isn't connected in this demo.");
  return (globals.saasStripe ??= new Stripe(config.stripeSecretKey));
}

function webhookUrl(): string {
  return `${config.publicUrl}/api/stripe/webhook`;
}

async function priceId(): Promise<string> {
  const saved = await setting("stripe_price");
  if (saved) return saved;
  const existing = await stripe().prices.list({ lookup_keys: [PRICE_KEY], active: true, limit: 1 });
  const price =
    existing.data[0] ??
    (await stripe().prices.create({
      currency: "usd",
      unit_amount: PLANS.pro.price,
      recurring: { interval: "month" },
      lookup_key: PRICE_KEY,
      product_data: { name: "Copyloom Pro" },
    }));
  await saveSetting("stripe_price", price.id);
  return price.id;
}

/** The signing secret of this app's webhook endpoint, registering the endpoint if needed. */
async function webhookSecret(create: boolean): Promise<string | null> {
  const url = webhookUrl();
  // Remembered together with the address, so moving the site registers a new endpoint.
  const saved = await setting("stripe_webhook");
  if (saved?.startsWith(`${url}\n`)) return saved.slice(url.length + 1);
  if (!create) return null;
  // Stripe shows an endpoint's secret only when it is created, so an endpoint
  // left over without a remembered secret is replaced.
  const endpoints = await stripe().webhookEndpoints.list({ limit: 100 });
  for (const endpoint of endpoints.data) {
    if (endpoint.url === url) await stripe().webhookEndpoints.del(endpoint.id);
  }
  const created = await stripe().webhookEndpoints.create({ url, enabled_events: EVENTS });
  if (!created.secret) throw new Error("Stripe did not return a webhook secret");
  await saveSetting("stripe_webhook", `${url}\n${created.secret}`);
  return created.secret;
}

async function portalConfiguration(): Promise<string> {
  const saved = await setting("stripe_portal");
  if (saved) return saved;
  const created = await stripe().billingPortal.configurations.create({
    business_profile: { headline: "Copyloom: manage your subscription" },
    features: {
      subscription_cancel: { enabled: true, mode: "at_period_end" },
      payment_method_update: { enabled: true },
      invoice_history: { enabled: true },
    },
  });
  await saveSetting("stripe_portal", created.id);
  return created.id;
}

/** Where to send someone to pay for Pro. */
export async function checkoutUrl(workspace: Workspace, user: User): Promise<string> {
  if (workspace.plan === "pro") throw new HttpError(409, "This workspace is already on Pro.");
  await webhookSecret(true);
  let customer = workspace.stripeCustomerId;
  if (!customer) {
    customer = (await stripe().customers.create({ email: user.email, metadata: { workspace: workspace.id } })).id;
    await setCustomer(workspace.id, customer);
  }
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: workspace.id,
    line_items: [{ price: await priceId(), quantity: 1 }],
    success_url: `${config.publicUrl}/app/billing?checkout=done`,
    cancel_url: `${config.publicUrl}/app/billing`,
  });
  if (!session.url) throw new Error("Stripe did not return a checkout address");
  return session.url;
}

/** Where to send someone to change or cancel their subscription. */
export async function portalUrl(workspace: Workspace): Promise<string> {
  if (!workspace.stripeCustomerId) throw new HttpError(409, "This workspace has no subscription to manage.");
  const session = await stripe().billingPortal.sessions.create({
    customer: workspace.stripeCustomerId,
    configuration: await portalConfiguration(),
    return_url: `${config.publicUrl}/app/billing`,
  });
  return session.url;
}

/**
 * Asks Stripe for the customer's current subscription and records it. Used
 * when someone returns from checkout, so the page doesn't depend on the
 * webhook having arrived first.
 */
export async function syncSubscription(workspace: Workspace): Promise<void> {
  if (!billingEnabled() || !workspace.stripeCustomerId) return;
  const found = await stripe().subscriptions.list({ customer: workspace.stripeCustomerId, status: "all", limit: 5 });
  const current = found.data.find((item) => item.status === "active" || item.status === "trialing") ?? found.data[0];
  if (current) {
    await setSubscription(workspace.stripeCustomerId, readSubscription(current));
  }
}

/** Handles a webhook delivery. Throws a 400 if the signature doesn't check out. */
export async function handleWebhook(rawBody: string, signature: string | null): Promise<void> {
  const secret = billingEnabled() ? await webhookSecret(false) : null;
  if (!secret || !signature) throw new HttpError(400, "Webhook not configured or not signed.");
  let event: Stripe.Event;
  try {
    // Checks that Stripe sent this body, unchanged, in the last few minutes.
    event = stripe().webhooks.constructEvent(rawBody, signature, secret);
  } catch {
    throw new HttpError(400, "The webhook signature is not valid.");
  }
  if (!(await firstSight(event.id))) return; // Stripe delivers some events more than once

  if (event.type === "checkout.session.completed") {
    const subscription = event.data.object.subscription;
    if (subscription) {
      const id = typeof subscription === "string" ? subscription : subscription.id;
      const facts = readSubscription(await stripe().subscriptions.retrieve(id));
      await setSubscription(facts.customerId, facts);
    }
  } else if (
    event.type === "customer.subscription.created" ||
    event.type === "customer.subscription.updated" ||
    event.type === "customer.subscription.deleted"
  ) {
    const facts = readSubscription(event.data.object);
    await setSubscription(facts.customerId, facts);
  }
}

/** Cancels subscriptions of accounts that were deleted. Failures are ignored: it is tidying up. */
export async function cancelSubscriptions(ids: string[]): Promise<void> {
  if (!billingEnabled()) return;
  for (const id of ids) {
    await stripe().subscriptions.cancel(id).catch(() => undefined);
  }
}
