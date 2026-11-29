"use client";

import { useState, type FormEvent } from "react";
import { useAccount } from "@/components/Account";
import { api } from "@/lib/client";

const FIELDS = [
  { name: "company", label: "Company or brand name", hint: "Larkspur Coffee Roasters" },
  { name: "product", label: "What you sell", hint: "Small-batch coffee roasted to order" },
  { name: "audience", label: "Who buys it", hint: "People who make coffee at home and care where it comes from" },
  { name: "tone", label: "How you sound", hint: "Warm and plain-spoken, a little dry, never hype" },
] as const;

export default function BrandPage() {
  const { account, setAccount } = useAccount();
  const [brand, setBrand] = useState(account.brand);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [problem, setProblem] = useState<string | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    setState("saving");
    setProblem(null);
    try {
      const saved = await api<{ brand: typeof brand }>("brand", "PUT", brand);
      setAccount({ ...account, brand: saved.brand });
      setState("saved");
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Something went wrong.");
      setState("idle");
    }
  }

  return (
    <section className="narrow">
      <h1>Brand voice</h1>
      <p className="lede">Everything Copyloom writes for you starts from these four answers.</p>
      <form onSubmit={save} className="stack">
        {FIELDS.map((field) => (
          <label key={field.name}>
            {field.label}
            <input
              maxLength={300}
              placeholder={field.hint}
              value={brand[field.name]}
              onChange={(event) => {
                setBrand({ ...brand, [field.name]: event.target.value });
                setState("idle");
              }}
            />
          </label>
        ))}
        {problem && <p className="problem" role="alert">{problem}</p>}
        <button type="submit" className="button is-primary" disabled={state === "saving"}>
          {state === "saving" ? "Saving…" : state === "saved" ? "Saved" : "Save brand voice"}
        </button>
      </form>
    </section>
  );
}
