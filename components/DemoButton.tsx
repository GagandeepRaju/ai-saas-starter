"use client";

import { useState } from "react";
import { api, go } from "@/lib/client";

/** Signs the visitor into a ready-made workspace with nothing to type. */
export default function DemoButton({ className = "button is-primary" }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setProblem(null);
    try {
      await api("auth/demo", "POST", {});
      go("/app");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={start}>
        {busy ? "Opening the demo…" : "Try the demo workspace"}
      </button>
      {problem && <p className="problem" role="alert">{problem}</p>}
    </>
  );
}
