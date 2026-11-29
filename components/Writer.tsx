"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, write, type Copy } from "@/lib/client";
import { KINDS } from "@/lib/copy";
import { Meter, useAccount } from "./Account";

function kindName(id: string): string {
  return KINDS.find((kind) => kind.id === id)?.name ?? id;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="button is-small"
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => undefined);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export default function Writer() {
  const { account, setAccount } = useAccount();
  const [kind, setKind] = useState(KINDS[0].id);
  const [brief, setBrief] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ message: string; upgrade: boolean } | null>(null);
  const [history, setHistory] = useState<Copy[] | null>(null);

  useEffect(() => {
    api<{ copy: Copy[] }>("copy").then((data) => setHistory(data.copy), () => setHistory([]));
  }, []);

  const chosen = KINDS.find((option) => option.id === kind) ?? KINDS[0];
  const brandEmpty = !account.brand.company && !account.brand.product && !account.brand.tone;
  const out = account.usage.remaining === 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setDraft("");
    setProblem(null);
    try {
      const result = await write(kind, brief, (text) => setDraft((current) => current + text));
      setDraft("");
      setHistory((current) => [result.copy, ...(current ?? [])]);
      setAccount({ ...account, usage: result.usage });
    } catch (error) {
      setDraft("");
      setProblem({
        message: error instanceof Error ? error.message : "Something went wrong.",
        upgrade: error instanceof ApiError && error.status === 402,
      });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    await api(`copy/${id}`, "DELETE").catch(() => undefined);
    setHistory((current) => (current ?? []).filter((item) => item.id !== id));
  }

  return (
    <div className="writer">
      <section className="compose">
        <h1>What do you need written?</h1>
        {brandEmpty && (
          <p className="tip">
            Copyloom doesn't know your brand yet. <Link href="/app/brand">Set your brand voice</Link> first and
            everything it writes will sound like you.
          </p>
        )}
        <form onSubmit={submit}>
          <fieldset className="kinds-picker">
            <legend>Kind of copy</legend>
            {KINDS.map((option) => (
              <label key={option.id} className={option.id === kind ? "is-chosen" : ""}>
                <input type="radio" name="kind" checked={option.id === kind} onChange={() => setKind(option.id)} />
                {option.name}
              </label>
            ))}
          </fieldset>
          <label className="brief">
            Brief
            <textarea
              required
              rows={4}
              maxLength={1500}
              placeholder={chosen.hint}
              value={brief}
              onChange={(event) => setBrief(event.target.value)}
            />
          </label>
          <div className="compose-foot">
            <button type="submit" className="button is-primary" disabled={busy || out}>
              {busy ? "Writing…" : "Write it"}
            </button>
            <Meter />
          </div>
        </form>
        {out && !problem && (
          <p className="tip">
            You've used this month's allowance. <Link href="/app/billing">See the plans</Link>.
          </p>
        )}
        {problem && (
          <p className="problem" role="alert">
            {problem.message} {problem.upgrade && <Link href="/app/billing">Upgrade to Pro</Link>}
          </p>
        )}
      </section>

      <section className="results" aria-live="polite">
        <h2>Your copy</h2>
        {busy && (
          <article className="piece is-writing">
            <p className="piece-kind">{chosen.name}</p>
            <p className="piece-text">{draft || "…"}</p>
          </article>
        )}
        {history?.map((item) => (
          <article key={item.id} className="piece">
            <p className="piece-kind">{kindName(item.kind)}</p>
            <p className="piece-brief">{item.brief}</p>
            <p className="piece-text">{item.output}</p>
            <div className="piece-actions">
              <CopyButton text={item.output} />
              <button type="button" className="link" onClick={() => remove(item.id)}>Delete</button>
            </div>
          </article>
        ))}
        {history?.length === 0 && !busy && <p className="empty">Nothing yet. Your first piece will appear here.</p>}
      </section>
    </div>
  );
}
