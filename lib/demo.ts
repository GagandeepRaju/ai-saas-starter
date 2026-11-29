/** What a demo workspace starts with, so a visitor has something to look at. */
import type { Brand } from "./copy.ts";

export const DEMO_BRAND: Brand = {
  company: "Larkspur Coffee Roasters",
  product: "Small-batch coffee roasted to order and delivered within three days",
  audience: "People who make coffee at home and care where it comes from",
  tone: "Warm and plain-spoken, a little dry, never hype",
};

// Written by hand as examples; a real workspace fills this list by generating.
export const DEMO_HISTORY = [
  {
    kind: "headlines",
    brief: "Autumn blend, limited run, for Instagram ads",
    output:
      "1. Autumn in a cup. Roasted Tuesday.\n2. The limited blend your Sunday needs\n3. Roasted to order, gone by November\n4. Small batch. Shorter season.\n5. Coffee that hasn't sat on a shelf",
  },
  {
    kind: "product",
    brief: "Ethiopia Guji, washed, notes of peach and black tea, 250 g bag",
    output:
      "Guji is the bag we reach for when someone says they don't like coffee. Washed and lightly roasted, it tastes of ripe peach with a clean black-tea finish and none of the bitterness you may be bracing for.\n\nWe roast it the day after you order and it's with you inside three days, so the 250 g you open is at its best. Brew it as a pour-over if you can.",
  },
];
