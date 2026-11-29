"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api, go } from "@/lib/client";
import DemoButton from "./DemoButton";

export default function AuthForm({ mode }: { mode: "signin" | "signup" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const creating = mode === "signup";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      await api(`auth/${mode}`, "POST", { email, password });
      go("/app");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <Link href="/" className="wordmark">Copyloom</Link>
      <h1>{creating ? "Create your account" : "Sign in"}</h1>
      <form onSubmit={submit}>
        <label>
          Email
          <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete={creating ? "new-password" : "current-password"}
            required
            minLength={creating ? 8 : undefined}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {creating && <span className="hint">At least 8 characters.</span>}
        </label>
        {problem && <p className="problem" role="alert">{problem}</p>}
        <button type="submit" className="button is-primary" disabled={busy}>
          {busy ? "One moment…" : creating ? "Create account" : "Sign in"}
        </button>
      </form>
      {creating && (
        <p className="fineprint">
          This is a portfolio demo. Accounts and everything in them are deleted after 7 days, and there is no
          password reset, so don't reuse a password you care about.
        </p>
      )}
      <p className="switch">
        {creating ? "Already have an account? " : "No account yet? "}
        <Link href={creating ? "/signin" : "/signup"}>{creating ? "Sign in" : "Create one"}</Link>
      </p>
      <div className="or">
        <p>Just looking?</p>
        <DemoButton className="button" />
      </div>
    </main>
  );
}
