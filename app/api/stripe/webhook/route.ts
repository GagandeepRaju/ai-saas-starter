import { handleWebhook } from "@/lib/billing";
import { handle } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Stripe calls this when a subscription starts, changes or ends. */
export function POST(request: Request) {
  return handle(async () => {
    // The signature covers the exact bytes Stripe sent, so the body is read as text, not parsed.
    await handleWebhook(await request.text(), request.headers.get("stripe-signature"));
    return Response.json({ received: true });
  });
}
