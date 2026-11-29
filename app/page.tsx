import Link from "next/link";
import DemoButton from "@/components/DemoButton";
import Examples from "@/components/Examples";
import { billingEnabled } from "@/lib/billing";
import { kindOf, TOOLS } from "@/lib/copy";
import { DEMO_BRAND, DEMO_HISTORY, exampleForEachTool } from "@/lib/demo";
import { PLANS } from "@/lib/plans";
import { currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await currentUser().catch(() => null);
  // The example at the top is the ad headlines one, whatever order the samples are kept in.
  const sample = DEMO_HISTORY.find((item) => item.kind === "headlines") ?? DEMO_HISTORY[0];
  // Further down, each tool shows a piece of its own.
  const examples = exampleForEachTool(sample.kind).map(({ toolId, sample: piece }) => {
    const tool = TOOLS.find((option) => option.id === toolId) ?? TOOLS[0];
    return {
      id: tool.id,
      name: tool.name,
      summary: tool.summary,
      kinds: tool.kinds.map((kind) => kind.name).join(", "),
      kindName: kindOf(piece.kind)?.name ?? tool.name,
      brief: piece.brief,
      output: piece.output,
    };
  });
  return (
    <div className="landing">
      <header className="topbar">
        <span className="wordmark">Copyloom</span>
        <nav>
          {user ? <Link href="/app">Open your workspace</Link> : <Link href="/signin">Sign in</Link>}
        </nav>
      </header>

      <main>
        <section className="hero">
          <div>
            <h1>The writing your business keeps putting off.</h1>
            <p className="lede">
              Copyloom writes your marketing copy, client proposals, job adverts and meeting notes. Tell it once
              who you are and how you sound; after that, a few lines of input are enough.
            </p>
            <div className="actions">
              {user ? (
                <Link href="/app" className="button is-primary">Open your workspace</Link>
              ) : (
                <>
                  <DemoButton />
                  <Link href="/signup" className="button">Create an account</Link>
                </>
              )}
            </div>
            <p className="fineprint">The demo opens a ready-made workspace. Nothing to type, nothing to pay.</p>
          </div>

          <figure className="specimen" aria-label="An example from the demo workspace">
            <div className="specimen-brief">
              <p className="specimen-label">Marketing copy brief, for {DEMO_BRAND.company}</p>
              <p>{sample.brief}</p>
            </div>
            <div className="specimen-copy">
              <p className="specimen-label">Ad headlines</p>
              <ol>
                {sample.output.split("\n").filter((line) => line.trim()).map((line) => (
                  <li key={line}>{line.replace(/^\d+\.\s*/, "")}</li>
                ))}
              </ol>
            </div>
          </figure>
        </section>

        <section className="kinds">
          <h2>Four tools, one allowance</h2>
          <p className="lede">Choose a tool to read something it wrote for {DEMO_BRAND.company}.</p>
          <Examples company={DEMO_BRAND.company} tools={examples} />
        </section>

        <section className="pricing">
          <h2>Plans</h2>
          <div className="plans">
            {Object.values(PLANS).map((plan) => (
              <div key={plan.id} className="plan">
                <h3>{plan.name}</h3>
                <p className="price">{plan.price ? `$${plan.price / 100} a month` : "$0"}</p>
                <p>{plan.summary}, across all four tools, with your brand voice and a saved history.</p>
              </div>
            ))}
          </div>
          <p className="fineprint">
            {billingEnabled()
              ? "Payments run in Stripe's test mode: upgrading uses a test card and no real money moves."
              : "Upgrading is switched off in this demo, so everyone is on the Free plan. The Stripe checkout code is in the repository."}
          </p>
        </section>
      </main>

      <footer className="foot">
        <p>
          Copyloom is not a real company. It is a portfolio project by{" "}
          <a href="/">Gagandeep Raju</a> showing sign-up, plans, usage limits, billing and an AI feature working
          together. <a href="https://github.com/GagandeepRaju/ai-saas-starter">Source on GitHub</a>.
        </p>
      </footer>
    </div>
  );
}
