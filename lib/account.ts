/** What the browser is told about the signed-in account. */
import { billingEnabled } from "./billing.ts";
import { usedThisMonth, workspaceOf, type User } from "./db.ts";
import { PLANS, usageFor } from "./plans.ts";

export async function accountView(user: User) {
  const workspace = await workspaceOf(user.id);
  return {
    user: { email: user.email, isDemo: user.isDemo },
    brand: { company: workspace.company, product: workspace.product, audience: workspace.audience, tone: workspace.tone },
    usage: usageFor(workspace.plan, await usedThisMonth(workspace.id)),
    plans: Object.values(PLANS),
    billing: {
      enabled: billingEnabled(),
      status: workspace.subscriptionStatus,
      periodEnd: workspace.currentPeriodEnd,
      hasCustomer: Boolean(workspace.stripeCustomerId),
    },
  };
}
