/** The plans, and the rules that follow from them. */

export type PlanId = "free" | "pro";

export interface Plan {
  id: PlanId;
  name: string;
  /** Pieces of writing per calendar month, across all tools. */
  monthlyLimit: number;
  /** Price in US cents per month. */
  price: number;
  summary: string;
}

export const PLANS: Record<PlanId, Plan> = {
  free: { id: "free", name: "Free", monthlyLimit: 10, price: 0, summary: "10 pieces of writing a month" },
  pro: { id: "pro", name: "Pro", monthlyLimit: 200, price: 1900, summary: "200 pieces of writing a month" },
};

export interface Usage {
  plan: PlanId;
  used: number;
  limit: number;
  remaining: number;
  /** First day of next month, when the count starts again (ISO date). */
  resets: string;
}

export function usageFor(plan: PlanId, used: number, now = new Date()): Usage {
  const limit = PLANS[plan].monthlyLimit;
  const resets = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return { plan, used, limit, remaining: Math.max(0, limit - used), resets: resets.toISOString().slice(0, 10) };
}

/** The month a moment falls in, as its first day (ISO date). Usage is counted per month. */
export function monthOf(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
}

/**
 * Which plan a Stripe subscription status pays for. Only a subscription in
 * good standing gets Pro; anything else (unpaid, cancelled, incomplete) is Free.
 */
export function planForSubscription(status: string | null | undefined): PlanId {
  return status === "active" || status === "trialing" ? "pro" : "free";
}

/** The parts of a Stripe subscription this app keeps. */
export interface SubscriptionFacts {
  customerId: string;
  id: string | null;
  status: string | null;
  plan: PlanId;
  periodEnd: Date | null;
}

/**
 * Reads a Stripe subscription object. Written against the plain shape, not
 * Stripe's types, because where the billing period lives has moved between
 * API versions: older ones have it on the subscription, newer ones on its items.
 */
export function readSubscription(subscription: {
  id: string;
  status: string;
  customer: string | { id: string };
  current_period_end?: number | null;
  items?: { data?: { current_period_end?: number | null }[] };
}): SubscriptionFacts {
  const seconds = subscription.items?.data?.[0]?.current_period_end ?? subscription.current_period_end ?? null;
  const ended = subscription.status === "canceled" || subscription.status === "incomplete_expired";
  return {
    customerId: typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id,
    id: ended ? null : subscription.id,
    status: subscription.status,
    plan: planForSubscription(subscription.status),
    periodEnd: seconds ? new Date(seconds * 1000) : null,
  };
}
