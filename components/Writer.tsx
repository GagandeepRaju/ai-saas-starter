"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { api, ApiError, write, type Copy } from "@/lib/client";
import { KINDS, titleFor, TOOLS, toolOf } from "@/lib/copy";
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
  const [toolId, setToolId] = useState(TOOLS[0].id);
  const [kind, setKind] = useState(TOOLS[0].kinds[0].id);
  const [brief, setBrief] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ message: string; upgrade: boolean } | null>(null);
  const [history, setHistory] = useState<Copy[] | null>(null);

  useEffect(() => {
    api<{ copy: Copy[] }>("copy").then((data) => setHistory(data.copy), () => setHistory([]));
  }, []);

  const tool = TOOLS.find((option) => option.id === toolId) ?? TOOLS[0];
  const chosen = tool.kinds.find((option) => option.id === kind) ?? tool.kinds[0];
  const brandEmpty = !account.brand.company && !account.brand.product && !account.brand.tone;
  const out = account.usage.remaining === 0;
  const shown = history?.filter((item) => toolOf(item.kind).id === tool.id);

  function chooseTool(id: string) {
    const next = TOOLS.find((option) => option.id === id) ?? TOOLS[0];
    setToolId(next.id);
    setKind(next.kinds[0].id);
    setBrief("");
    setProblem(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setDraft("");
    setProblem(null);
    try {
      const result = await write(chosen.id, brief, (text) => setDraft((current) => current + text));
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
    <>
      <nav className="tools" aria-label="Tools">
        {TOOLS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={option.id === tool.id ? "is-chosen" : ""}
            aria-pressed={option.id === tool.id}
            disabled={busy}
            onClick={() => chooseTool(option.id)}
          >
            {option.name}
          </button>
        ))}
      </nav>

      <div className="writer">
        <section className="compose">
          <h1>{tool.name}</h1>
          <p className="lede">{tool.summary}</p>
          {brandEmpty && (
            <p className="tip">
              Copyloom doesn't know your business yet. <Link href="/app/brand">Set your brand voice</Link> first
              and everything it writes will sound like you.
            </p>
          )}
          <form onSubmit={submit}>
            <fieldset className="kinds-picker">
              <legend>What to write</legend>
              {tool.kinds.map((option) => (
                <label key={option.id} className={option.id === chosen.id ? "is-chosen" : ""}>
                  <input type="radio" name="kind" checked={option.id === chosen.id} onChange={() => setKind(option.id)} />
                  {option.name}
                </label>
              ))}
            </fieldset>
            <div className="brief">
              <div className="brief-head">
                <label htmlFor="brief">{tool.inputLabel}</label>
                <button type="button" className="link" onClick={() => setBrief(tool.sample)}>
                  Fill in an example
                </button>
              </div>
              <textarea
                id="brief"
                required
                rows={tool.maxChars > 3000 ? 9 : 5}
                maxLength={tool.maxChars}
                placeholder={tool.hint}
                value={brief}
                onChange={(event) => setBrief(event.target.value)}
              />
            </div>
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
              {problem.message} {problem.upgrade && <Link href="/app/billing">See the plans</Link>}
            </p>
          )}
        </section>

        <section className="results" aria-live="polite">
          <h2>Written with this tool</h2>
          {busy && (
            <article className="piece is-writing">
              <p className="piece-kind">{chosen.name}</p>
              <p className="piece-text">{draft || "…"}</p>
            </article>
          )}
          {shown?.map((item) => (
            <article key={item.id} className="piece">
              <p className="piece-kind">{kindName(item.kind)}</p>
              <p className="piece-brief">{titleFor(item.brief, 140)}</p>
              <p className="piece-text">{item.output}</p>
              <div className="piece-actions">
                <CopyButton text={item.output} />
                <button type="button" className="link" onClick={() => remove(item.id)}>Delete</button>
              </div>
            </article>
          ))}
          {shown?.length === 0 && !busy && <p className="empty">Nothing yet. Your first piece will appear here.</p>}
        </section>
      </div>
    </>
  );
}
