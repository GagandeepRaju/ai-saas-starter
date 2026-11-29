// Browser-side helpers for calling the API.

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export interface Usage {
  plan: "free" | "pro";
  used: number;
  limit: number;
  remaining: number;
  resets: string;
}

export interface Copy {
  id: string;
  kind: string;
  brief: string;
  output: string;
  createdAt: string;
}

export interface Account {
  user: { email: string; isDemo: boolean };
  brand: { company: string; product: string; audience: string; tone: string };
  usage: Usage;
  plans: { id: "free" | "pro"; name: string; monthlyLimit: number; price: number; summary: string }[];
  billing: { enabled: boolean; status: string | null; periodEnd: string | null; hasCustomer: boolean };
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}/api/${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Couldn't reach the server. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? `The server returned an error (${response.status}).`);
  }
  return data as T;
}

/** Starts a piece of copy and calls back as text arrives. Resolves with the saved copy and the new usage. */
export async function write(
  kind: string,
  brief: string,
  onText: (text: string) => void,
): Promise<{ copy: Copy; usage: Usage }> {
  const response = await fetch(`${BASE}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, brief }),
  }).catch(() => {
    throw new ApiError(0, "Couldn't reach the server. Check your connection and try again.");
  });
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => null);
    throw new ApiError(response.status, data?.error ?? `The server returned an error (${response.status}).`);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let result: { copy: Copy; usage: Usage } | null = null;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    // Events are separated by a blank line; each has an "event:" and a "data:" line.
    let end: number;
    while ((end = buffer.indexOf("\n\n")) >= 0) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const event = /^event: (.+)$/m.exec(block)?.[1];
      const data = JSON.parse(/^data: (.+)$/m.exec(block)?.[1] ?? "null");
      if (event === "text") onText(data.text);
      if (event === "done") result = data;
      if (event === "error") throw new ApiError(502, data.error);
    }
  }
  if (!result) throw new ApiError(502, "The connection closed before the copy was finished. Try again.");
  return result;
}

export function go(path: string): void {
  window.location.assign(`${BASE}${path}`);
}
