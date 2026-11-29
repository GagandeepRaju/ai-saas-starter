"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError, go, type Account } from "@/lib/client";

interface Value {
  account: Account;
  setAccount: (account: Account) => void;
  refresh: () => Promise<void>;
}

const Context = createContext<Value | null>(null);

export function useAccount(): Value {
  const value = useContext(Context);
  if (!value) throw new Error("useAccount must be used inside the app shell");
  return value;
}

const LINKS = [
  { href: "/app", label: "Write" },
  { href: "/app/brand", label: "Brand voice" },
  { href: "/app/billing", label: "Plan and billing" },
];

/** The signed-in frame: loads the account once, shows the navigation, and shares the account with the pages. */
export default function AppShell({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const path = usePathname();

  const refresh = useCallback(async () => {
    try {
      setAccount(await api<Account>("account"));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) go("/signin");
      else setProblem(error instanceof Error ? error.message : "Something went wrong.");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function signOut() {
    await api("auth/signout", "POST", {}).catch(() => undefined);
    go("/");
  }

  return (
    <div className="shell">
      <header className="appbar">
        <Link href="/" className="wordmark">Copyloom</Link>
        <nav aria-label="Workspace">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} aria-current={path === link.href ? "page" : undefined}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="who">
          {account && <span>{account.user.isDemo ? "Demo workspace" : account.user.email}</span>}
          <button type="button" className="link" onClick={signOut}>Sign out</button>
        </div>
      </header>
      {account?.user.isDemo && (
        <p className="banner">
          You're in a demo workspace of your own. It is deleted after 24 hours.{" "}
          <Link href="/signup">Create an account</Link> to keep your work for a week.
        </p>
      )}
      <main className="content">
        {problem && <p className="problem" role="alert">{problem}</p>}
        {account ? (
          <Context.Provider value={{ account, setAccount, refresh }}>{children}</Context.Provider>
        ) : (
          !problem && <p className="loading">Loading your workspace…</p>
        )}
      </main>
    </div>
  );
}

export function Meter() {
  const { usage } = useAccount().account;
  const share = Math.min(100, (usage.used / usage.limit) * 100);
  return (
    <div className="meter">
      <p>
        <strong>{usage.remaining}</strong> of {usage.limit} left this month
      </p>
      <div className="meter-track" role="img" aria-label={`${usage.used} of ${usage.limit} used`}>
        <span style={{ width: `${share}%` }} className={usage.remaining === 0 ? "is-empty" : ""} />
      </div>
    </div>
  );
}
