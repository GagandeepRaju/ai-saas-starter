/** What a demo workspace starts with, so a visitor has something to look at. */
import { toolOf, TOOLS } from "./copy.ts";
import type { Brand } from "./copy.ts";

export const DEMO_BRAND: Brand = {
  company: "Larkspur Coffee Roasters",
  product: "Small-batch coffee roasted to order and delivered within three days",
  audience: "People who make coffee at home and care where it comes from",
  tone: "Warm and plain-spoken, a little dry, never hype",
};

export interface Sample {
  kind: string;
  brief: string;
  output: string;
}

const OFFICE_COFFEE =
  "Fenwick & Co, an architecture office of 40. 6 kg of house blend a month, delivered every two weeks, grinder on loan. $28 per kg with delivery. Three-month minimum. First delivery within a week of signing.";

const BARISTA =
  "Part-time barista for our roastery café, weekends required. Must have a year behind an espresso machine and be good with regulars. $21 an hour plus tips, free coffee, paid training. Start in January.";

// Written by hand as examples; a real workspace fills this list by generating.
// Every tool has at least one, so no tab of the demo opens on an empty page.
export const DEMO_HISTORY: Sample[] = [
  {
    kind: "headlines",
    brief: "Autumn blend, limited run, for Instagram ads",
    output:
      "1. Autumn in a cup. Roasted Tuesday.\n2. The limited blend your Sunday needs\n3. Roasted to order, gone by November\n4. Small batch. Shorter season.\n5. Coffee that hasn't sat on a shelf",
  },
  {
    kind: "proposal",
    brief: OFFICE_COFFEE,
    output:
      "What you need\nFenwick & Co wants coffee in the office that people look forward to, without anyone having to remember to order it. With 40 people, that means a steady supply of fresh beans and a grinder that can keep up with the morning.\n\nWhat I'll deliver\n1. 6 kg of our house blend every month, roasted to order.\n2. Delivery to your office every two weeks, so nothing sits in a cupboard going stale.\n3. A grinder on loan for as long as the arrangement runs.\n\nTimeline\nYour first delivery arrives within a week of signing. After that we deliver every two weeks, which keeps the coffee in the office fresh without anyone placing an order. The arrangement runs for a minimum of three months. Once those are up you can cancel at any time.\n\nPrice\n$28 per kg, with delivery included. At 6 kg a month that comes to $168 a month. The price covers the coffee, both deliveries each month and the loan of the grinder.\n\nNext step\nIf this looks right, reply to say so and we'll send the agreement to sign. Your first delivery follows within the week. If 6 kg turns out to be too much or too little once the office gets going, tell us and we'll talk about the quantity.",
  },
  {
    kind: "advert",
    brief: BARISTA,
    output:
      "The role\nLarkspur Coffee Roasters is looking for a part-time barista for our roastery café, starting in January. Weekends are part of the job, so it suits someone who would rather have a busy Saturday than a quiet one.\n\nWhat you'll do\nYou'll make coffee properly, on beans roasted a few steps from the counter. You'll get to know the regulars and remember what they drink. Most of our customers make coffee at home and care where it comes from, so expect questions, and expect to enjoy answering them.\n\nWhat we're looking for\nAt least a year behind an espresso machine.\nSomeone who is good with regulars: friendly, unhurried, and able to hold a conversation while the queue builds.\nAvailability at weekends.\n\nWhat we offer\n$21 an hour, plus tips.\nFree coffee, which we'd call a small perk if it were one.\nPaid training, so you'll know how we do things before you're on the bar alone.\n\nIf that sounds like you, we'd like to hear from you. Tell us where you've worked and which weekend hours you can do.",
  },
  {
    kind: "minutes",
    brief: "Transcript of the launch planning call for the autumn blend (Priya, Tom, Dana)",
    output:
      "Summary\nThe autumn blend launch moves from the 6th to Monday the 13th because the printed bags won't arrive before the 9th. The run is capped at 400 bags.\n\nDecisions\nLaunch on Monday the 13th.\nCap the run at 400 bags.\n\nActions\nTom: shoot the product photos, by Thursday\nTom: confirm there is enough green coffee for 400 bags, by tomorrow\nDana: build the ads once photos arrive, photos needed by the 8th\nDana: draft the launch email and send it to Priya, by the 10th",
  },
  {
    kind: "product",
    brief: "Ethiopia Guji, washed, notes of peach and black tea, 250 g bag",
    output:
      "Guji is the bag we reach for when someone says they don't like coffee. Washed and lightly roasted, it tastes of ripe peach with a clean black-tea finish and none of the bitterness you may be bracing for.\n\nWe roast it the day after you order and it's with you inside three days, so the 250 g you open is at its best. Brew it as a pour-over if you can.",
  },
  {
    kind: "quote",
    brief: OFFICE_COFFEE,
    output:
      "Subject: Coffee for the Fenwick & Co office: our quote\n\nHello,\n\nThank you for asking us about coffee for the office. Here is what we'd suggest.\n\nWe'll supply 6 kg of our house blend a month at $28 per kg, which comes to $168 a month. That covers delivery every two weeks and a grinder on loan, so the coffee you drink is always freshly roasted.\n\nThere is a three-month minimum, and after that you can cancel at any time. Your first delivery arrives within a week of signing.\n\nTo go ahead, reply to this email and we'll send the agreement.\n\nLarkspur Coffee Roasters",
  },
  {
    kind: "screening",
    brief: BARISTA,
    output:
      "1. Where have you worked behind an espresso machine, and for how long in each place?\n2. Talk us through how you set up the grinder and machine at the start of a shift.\n3. Tell us about a regular you got to know. What did you do that kept them coming back?\n4. A regular says their usual tastes different today. What do you do?\n5. Which weekend days and hours can you work?\n6. What is the earliest date in January you could start?",
  },
];

/** One example per tool for the home page, skipping any kind already shown elsewhere on it. */
export function exampleForEachTool(skipKind?: string): { toolId: string; sample: Sample }[] {
  return TOOLS.flatMap((tool) => {
    const mine = DEMO_HISTORY.filter((sample) => toolOf(sample.kind).id === tool.id);
    const sample = mine.find((item) => item.kind !== skipKind) ?? mine[0];
    return sample ? [{ toolId: tool.id, sample }] : [];
  });
}
