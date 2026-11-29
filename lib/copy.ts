/** What the product writes, and how the request to the model is put together. */

export interface Brand {
  company: string;
  product: string;
  audience: string;
  tone: string;
}

export interface Kind {
  id: string;
  name: string;
  /** One line for the home page. */
  summary: string;
  /** Shown in the brief box, to say what to type. */
  hint: string;
  /** What the model is asked to produce. */
  format: string;
}

export const KINDS: Kind[] = [
  {
    id: "product",
    name: "Product description",
    summary: "Sixty to ninety words that say what it is and why it is worth buying.",
    hint: "What is the product, and what makes it worth buying?",
    format: "A product description of 60 to 90 words in one or two short paragraphs.",
  },
  {
    id: "headlines",
    name: "Ad headlines",
    summary: "Five headlines under 60 characters, each taking a different angle.",
    hint: "What are you advertising, and where will the ad run?",
    format: "Five ad headlines, each under 60 characters, on separate lines numbered 1 to 5. Make them different in angle, not rewordings of each other.",
  },
  {
    id: "email",
    name: "Launch email",
    summary: "A subject line and a short body that ends in one clear call to action.",
    hint: "What are you launching, and what should the reader do next?",
    format: "A launch email: a subject line on the first line as 'Subject: ...', a blank line, then a body of 90 to 130 words ending with one clear call to action.",
  },
  {
    id: "social",
    name: "Social post",
    summary: "One post of up to 280 characters, with at most two hashtags.",
    hint: "What is the post about, and which network is it for?",
    format: "One social media post of at most 280 characters, with at most two hashtags.",
  },
];

export function kindOf(id: unknown): Kind | null {
  return KINDS.find((kind) => kind.id === id) ?? null;
}

export const SYSTEM_PROMPT = `You are a marketing copywriter working inside a copywriting tool. The user's message gives the brand you are writing for, the kind of copy wanted, and a brief.

Rules:
- Write only the copy itself, ready to paste. No introduction, no explanation, no notes, no alternatives beyond what the format asks for.
- Follow the requested format and length exactly.
- Write in the brand's tone for the brand's audience. If a brand detail is missing, write sensibly without it; never invent a placeholder like [Company].
- Use only facts given in the brand details and the brief. Do not invent prices, statistics, awards, testimonials or guarantees.
- Plain text only: no Markdown, no asterisks, no headings.
- If the brief is not a request for marketing copy, or asks for something deceptive or harmful, reply with one sentence saying what you need instead.`;

function field(label: string, value: string): string {
  return value.trim() ? `${label}: ${value.trim()}\n` : "";
}

/** The user message sent to the model. */
export function buildRequest(brand: Brand, kind: Kind, brief: string): string {
  const details =
    field("Company", brand.company) +
    field("What it sells", brand.product) +
    field("Audience", brand.audience) +
    field("Tone of voice", brand.tone);
  return (
    `<brand>\n${details || "No brand details given.\n"}</brand>\n\n` +
    `<format>\n${kind.format}\n</format>\n\n` +
    `<brief>\n${brief.trim()}\n</brief>`
  );
}

/** A short title for a piece of copy in the history list. */
export function titleFor(brief: string, max = 70): string {
  const line = brief.trim().split(/\s*\n\s*/)[0] ?? "";
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}
