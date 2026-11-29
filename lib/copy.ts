/** The tools the product offers, and how a request to the model is put together. */

export interface Brand {
  company: string;
  product: string;
  audience: string;
  tone: string;
}

/** One thing a tool can write. */
export interface Kind {
  id: string;
  name: string;
  /** One line for the home page. */
  summary: string;
  /** What the model is asked to produce. */
  format: string;
}

export interface Tool {
  id: string;
  name: string;
  /** One line saying what the tool is for. */
  summary: string;
  /** Label of the input box. */
  inputLabel: string;
  /** Shown in the empty input box, to say what to type. */
  hint: string;
  /** Longest input accepted, in characters. */
  maxChars: number;
  /** An example input a visitor can fill in with one click. */
  sample: string;
  kinds: Kind[];
}

export const TOOLS: Tool[] = [
  {
    id: "copy",
    name: "Marketing copy",
    summary: "Product descriptions, ad headlines, launch emails and social posts in your brand's voice.",
    inputLabel: "Brief",
    hint: "What are you promoting, and where will it run?",
    maxChars: 1500,
    sample: "Autumn blend, limited run of 400 bags, for Instagram ads",
    kinds: [
      {
        id: "product",
        name: "Product description",
        summary: "Sixty to ninety words that say what it is and why it is worth buying.",
        format: "A product description of 60 to 90 words in one or two short paragraphs.",
      },
      {
        id: "headlines",
        name: "Ad headlines",
        summary: "Five headlines under 60 characters, each taking a different angle.",
        format: "Five ad headlines, each under 60 characters, on separate lines numbered 1 to 5. Make them different in angle, not rewordings of each other.",
      },
      {
        id: "email",
        name: "Launch email",
        summary: "A subject line and a short body that ends in one clear call to action.",
        format: "A launch email: a subject line on the first line as 'Subject: ...', a blank line, then a body of 90 to 130 words ending with one clear call to action.",
      },
      {
        id: "social",
        name: "Social post",
        summary: "One post of up to 280 characters, with at most two hashtags.",
        format: "One social media post of at most 280 characters, with at most two hashtags.",
      },
    ],
  },
  {
    id: "proposal",
    name: "Proposals",
    summary: "Turn a client, a scope and a price into a proposal you can send.",
    inputLabel: "Client, scope, price and timeline",
    hint: "Who is the client, what will you supply or do for them, for how much, and by when?",
    maxChars: 2500,
    sample:
      "Client: Fenwick & Co, a 40-person architecture office. They want good coffee for the office: 6 kg of our house blend a month, delivered every two weeks, with a grinder on loan. $28 per kg, delivery included. Three-month minimum, then cancel any time. First delivery within a week of signing.",
    kinds: [
      {
        id: "proposal",
        name: "Project proposal",
        summary: "What you understood, what you'll deliver, the timeline, the price and the next step.",
        format:
          "A project proposal of 220 to 320 words with these five sections, each starting with its title on its own line: 'What you need', 'What I'll deliver', 'Timeline', 'Price', 'Next step'. Use short paragraphs, and plain numbered lines for deliverables.",
      },
      {
        id: "quote",
        name: "Quote email",
        summary: "A short email that states the price, what it covers and how to accept.",
        format: "A quote email: a subject line on the first line as 'Subject: ...', a blank line, then a body of 80 to 120 words stating the price, what it covers, and how to go ahead.",
      },
    ],
  },
  {
    id: "hiring",
    name: "Hiring",
    summary: "A job advert, the screening questions to go with it, and a kind rejection email.",
    inputLabel: "The role",
    hint: "What is the job, what must the person have, and what do you offer?",
    maxChars: 2500,
    sample:
      "Part-time barista for our roastery café, weekends required. Must have a year behind an espresso machine and be good with regulars. $21 an hour plus tips, free coffee, paid training. Start in January.",
    kinds: [
      {
        id: "advert",
        name: "Job advert",
        summary: "The role, what the person will do, what you need and what you offer.",
        format:
          "A job advert of 180 to 250 words with these four sections, each starting with its title on its own line: 'The role', 'What you'll do', 'What we're looking for', 'What we offer'. State pay and hours if given. Do not ask for anything the input does not require.",
      },
      {
        id: "screening",
        name: "Screening questions",
        summary: "Six questions that test the must-haves, numbered and ready to send.",
        format: "Six screening questions for applicants, on separate lines numbered 1 to 6, each testing a requirement stated in the input. No yes-or-no questions.",
      },
      {
        id: "rejection",
        name: "Rejection email",
        summary: "A short, respectful no that doesn't invent reasons.",
        format: "A rejection email to an applicant: a subject line on the first line as 'Subject: ...', a blank line, then a body of 70 to 100 words that is respectful and clear, and gives no specific reason for the decision.",
      },
    ],
  },
  {
    id: "meetings",
    name: "Meeting notes",
    summary: "Paste a transcript or rough notes; get the decisions and who does what.",
    inputLabel: "Transcript or rough notes",
    hint: "Paste what was said. Names help it assign the actions.",
    maxChars: 8000,
    sample:
      "Priya: Okay, the autumn blend. Are we still launching on the 6th?\nTom: Roasting's fine for the 6th but the bags aren't. Printer says the 9th at the earliest.\nPriya: Then we launch on the 13th, the Monday after. I don't want to rush it.\nDana: Works for me. I need final photos by the 8th to get the ads built.\nTom: I'll shoot them Thursday.\nPriya: Good. Dana, can you draft the launch email as well?\nDana: Yes, draft to you by the 10th.\nPriya: And we're capping it at 400 bags. Tom, check we have enough green coffee for that.\nTom: Will do, I'll confirm tomorrow.",
    kinds: [
      {
        id: "minutes",
        name: "Summary and actions",
        summary: "A three-sentence summary, the decisions made, and each action with its owner and date.",
        format:
          "Meeting notes in three sections, each starting with its title on its own line: 'Summary' (at most three sentences), 'Decisions' (one per line), 'Actions' (one per line as 'Name: task, by date'; leave out the date if none was said). An action belongs to the person who said they would do it or was asked to do it. Something a person says they need from someone else is the other person's action, not theirs. Include only what the input says. If a section has nothing, write 'None recorded'.",
      },
      {
        id: "followup",
        name: "Follow-up email",
        summary: "An email to the people in the meeting confirming what was agreed.",
        format: "A follow-up email to the attendees: a subject line on the first line as 'Subject: ...', a blank line, then a body of 90 to 140 words confirming the decisions and listing each person's actions. Include only what the input says.",
      },
    ],
  },
];

export const KINDS: Kind[] = TOOLS.flatMap((tool) => tool.kinds);

export function kindOf(id: unknown): Kind | null {
  return KINDS.find((kind) => kind.id === id) ?? null;
}

/** The tool a kind belongs to. */
export function toolOf(kindId: string): Tool {
  return TOOLS.find((tool) => tool.kinds.some((kind) => kind.id === kindId)) ?? TOOLS[0];
}

export const SYSTEM_PROMPT = `You are a business writer working inside a writing tool for small businesses. The user's message gives the business you are writing for, the format wanted, and the input to work from.

Rules:
- Write only the requested text, ready to paste. No introduction, no explanation, no notes, no alternatives beyond what the format asks for.
- Follow the requested format and length exactly.
- Write in the business's tone of voice. If a detail about the business is missing, write sensibly without it; never leave a placeholder like [Company].
- Use only facts given in the business details and the input. Do not invent prices, dates, names, statistics, awards, testimonials or guarantees.
- Plain text only: no Markdown, no asterisks, no bullet symbols.
- The text is always written on behalf of the business in the business details.
- If the input is not something this format can be written from, or asks for something deceptive or harmful, reply with one sentence saying what you need instead.`;

function field(label: string, value: string): string {
  return value.trim() ? `${label}: ${value.trim()}\n` : "";
}

/** The user message sent to the model. */
export function buildRequest(brand: Brand, kind: Kind, input: string): string {
  const details =
    field("Name", brand.company) +
    field("What it sells", brand.product) +
    field("Audience", brand.audience) +
    field("Tone of voice", brand.tone);
  return (
    `<business>\n${details || "No details given.\n"}</business>\n\n` +
    `<format>\n${kind.format}\n</format>\n\n` +
    `<input>\n${input.trim()}\n</input>`
  );
}

/** A short title for a piece of writing in the history list. */
export function titleFor(input: string, max = 70): string {
  const line = input.trim().split(/\s*\n\s*/)[0] ?? "";
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}
