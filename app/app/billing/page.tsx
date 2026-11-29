"use client";

import { useEffect, useState } from "react";
import { Meter, useAccount } from "@/components/Account";
import { api, go, type Account } from "@/lib/client";

export default function BillingPage() {
  const { account, setAccount } = useAccount();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [welcome, setWelcome] = useState(false);
  const { usage, billing, plans } = account;
  const pro = usage.plan === "pro";

  // Back from Stripe's checkout: ask Stripe directly, so the page doesn't wait on the webhook.
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("checkout")) return;
    window.history.replaceState(null, "", window.location.pathname);
    api<Account>("billing/sync", "POST", {}).then(
      (fresh) => {
        setAccount(fresh);
        setWelcome(fresh.usage.plan === "pro");
      },
      () => undefined,
    );
  }, [setAccount]);

  async function open(action: "checkout" | "portal") {
    setBusy(true);
    setProblem(null);
    try {
      const { url } = await api<{ url: string }>(`billing/${action}`, "POST", {});
      window.location.assign(url);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Something went wrong.");
      setBusy(false);
    }
  }

  async function removeAccount() {
    if (!window.confirm("Delete this account and everything in it? This can't be undone.")) return;
    await api("account", "DELETE").catch(() => undefined);
    go("/");
  }

  return (
    <section className="narrow">
      <h1>Plan and billing</h1>
      {welcome && <p className="tip is-good">You're on Pro. Your allowance is now 200 pieces of writing a month.</p>}

      <div className="current">
        <p>
          You're on the <strong>{pro ? "Pro" : "Free"}</strong> plan.
          {pro && billing.periodEnd && ` It renews on ${new Date(billing.periodEnd).toLocaleDateString(undefined, { day: "numeric", month: "long" })}.`}
          {` Your allowance resets on ${new Date(`${usage.resets}T00:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "long", timeZone: "UTC" })}.`}
        </p>
        <Meter />
      </div>

      <div className="plans">
        {plans.map((plan) => (
          <div key={plan.id} className={`plan${plan.id === usage.plan ? " is-current" : ""}`}>
            <h2>{plan.name}</h2>
            <p className="price">{plan.price ? `$${plan.price / 100} a month` : "$0"}</p>
            <p>{plan.summary}</p>
            {plan.id === usage.plan && <p className="plan-state">Your plan</p>}
            {plan.id === "pro" && !pro && billing.enabled && (
              <button type="button" className="button is-primary" disabled={busy} onClick={() => open("checkout")}>
                {busy ? "Opening checkout…" : "Upgrade to Pro"}
              </button>
            )}
          </div>
        ))}
      </div>

      {problem && <p className="problem" role="alert">{problem}</p>}

      {billing.enabled ? (
        <p className="tip">
          Payments are in Stripe's test mode, so no real money moves. At checkout, pay with card number{" "}
          <strong>4242 4242 4242 4242</strong>, any future expiry date and any three-digit code.
        </p>
      ) : (
        <p className="tip">
          Upgrading is switched off in this demo, so no payment details are ever asked for. With a Stripe test key
          configured, the Pro plan gets an upgrade button that opens Stripe Checkout.
        </p>
      )}

      {billing.enabled && billing.hasCustomer && (
        <p>
          <button type="button" className="link" disabled={busy} onClick={() => open("portal")}>
            Manage or cancel your subscription
          </button>
        </p>
      )}

      <h2 className="danger-title">Delete account</h2>
      <p>Removes your account, brand voice and everything you've written straight away{pro ? ", and cancels the subscription" : ""}.</p>
      <p>
        <button type="button" className="button is-danger" onClick={removeAccount}>Delete my account</button>
      </p>
    </section>
  );
}
