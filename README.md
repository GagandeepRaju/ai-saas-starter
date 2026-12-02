# Copyloom: an AI SaaS starter

A small but complete software-as-a-service product: people sign up, get a monthly allowance, use AI tools, hit the limit, and pay to raise it. The product is a workspace of four writing tools for small businesses, all writing in the customer's brand voice and sharing one allowance:

| Tool | What it writes |
| --- | --- |
| Marketing copy | Product descriptions, ad headlines, launch emails, social posts |
| Proposals | A project proposal or a quote email, from a client, a scope and a price |
| Hiring | A job advert, screening questions, a rejection email |
| Meeting notes | A summary with decisions and actions, or a follow-up email, from a transcript |

**Live demo:** https://gagan.mmigm.com/saas (the "Try the demo workspace" button needs no sign-up; billing is switched off there)

![The Copyloom workspace on the hiring tool, with a job advert it wrote](docs/workspace.jpg)

Copyloom is not a real company. This is a portfolio project that shows the parts every AI SaaS needs, working together:

| Part | What's here |
| --- | --- |
| Accounts | Email and password sign-up and sign-in, sessions, sign-out, account deletion, and a one-click demo workspace |
| The AI tools | Four tools and eleven formats, each a format definition in one file, streamed as they are written by the Claude API |
| Plans and limits | Free (10 pieces a month) and Pro (200), counted per calendar month across all tools, with a meter in the app |
| Billing | Stripe Checkout for the upgrade, the Stripe customer portal to cancel, and webhooks that keep the plan in step (code included; switched off in the live demo) |
| Operations | One Docker image, PostgreSQL, CI that starts the image and exercises it |

Built with Next.js (App Router), TypeScript, PostgreSQL, the Claude API and Stripe.

## How the pieces work

**Passwords and sessions.** Passwords are hashed with scrypt and a per-password salt. Signing in creates a random token; the browser gets it in an `HttpOnly`, `SameSite=Lax` cookie, and the database stores only its SHA-256 hash, so a copy of the sessions table can't be used to sign in. Sign-in takes the same time whether or not the email exists, and attempts are rate-limited.

**Cross-site requests.** Every state-changing route checks that the request's `Origin` is this site, on top of the cookie's `SameSite` setting.

**Usage that can't be overdrawn.** Taking a unit of allowance is a single SQL statement (`INSERT ... ON CONFLICT DO UPDATE ... WHERE count < limit`), so two requests arriving together can't both take the last unit. The unit is taken before the model is called and given back if the call fails. Usage is counted in its own table, so deleting a piece of copy doesn't hand the allowance back.

**Tools as data.** A tool is an entry in `lib/copy.ts`: its name, its input limit, an example input, and the formats it can write, each with exact length and layout instructions. Adding a tool or a format means adding an entry; the screen, the API and the allowance pick it up.

**The prompt.** The brand voice, the format and the input go to the model as separate, labelled parts. The model is told to use only facts it was given: no invented prices, dates, names or testimonials. For meeting notes that means decisions and owners come only from the transcript.

**Stripe, with one key.** The app needs only a Stripe test secret key. On first use it creates the Pro price, registers its own webhook endpoint (and remembers the signing secret), and configures the customer portal. It refuses a live key, because this is a demo.

**Two ways to learn about a payment.** Webhooks are verified against Stripe's signature and handled once each, even if Stripe delivers one twice. Separately, when someone returns from checkout the app asks Stripe directly for their subscription, so the page is right even if the webhook is late. Only a subscription in good standing gives Pro; a cancelled or unpaid one drops the workspace to Free.

## Billing in the live demo

Billing is switched off in the live demo: no Stripe key is configured there, so everyone is on the Free plan and nobody is asked for payment details. The app is built to run this way; the billing page says so and hides the upgrade button.

The Stripe integration is in `lib/billing.ts`. It is type-checked against Stripe's SDK and the rules for reading a subscription are unit-tested, but it has not been run against a Stripe account. To try it, run the app yourself with a Stripe test key and pay with the test card `4242 4242 4242 4242`.

## Run it

```bash
cp .env.example .env     # add a Claude API key; a Stripe test key is optional
docker compose up --build
```

Then open http://localhost:3000. Without a Stripe key the app runs with billing switched off. For Stripe's webhooks to arrive, `PUBLIC_URL` must be an address Stripe can reach; without that, the plan still updates when you return from checkout.

For development: `npm install`, start PostgreSQL (`docker compose up db`), then `npm run dev`.

## Tests

```bash
npm test
```

Unit tests cover password hashing, session tokens, plan and usage arithmetic, reading Stripe subscriptions, the tools and the prompt, input checks, the cross-site guard and the rate limiter. CI also type-checks, builds, starts the Docker image with a database, and checks that the workspace is closed to signed-out visitors and that a demo account opens with its sample content.

## What's in the repository

| Path | What it is |
| --- | --- |
| `lib/passwords.ts`, `lib/session.ts` | Hashing, tokens, the session cookie |
| `lib/db.ts` | Tables and queries, including the allowance |
| `lib/copy.ts` | The four tools, their formats, and the prompt |
| `lib/plans.ts` | Plans, usage, and which Stripe states pay for Pro |
| `lib/billing.ts` | Checkout, portal, webhooks, self-setup at Stripe |
| `app/api/` | The routes |
| `app/`, `components/` | The pages |

## Limits

- No email is ever sent: there is no address verification and no password reset.
- One person per workspace. No teams, roles or invitations.
- On the Free plan the server also counts writing per visitor address: 10 pieces a day, however many demo workspaces or accounts that address opens (`GENERATIONS_PER_VISITOR_PER_DAY`; the address is kept as a hash and dropped after two days). People behind one shared address share that count.
- The other rate limits are kept in memory, which suits one server process and not several.
- It is a public demo, so it cleans up after itself: demo workspaces are deleted after 24 hours and accounts after 7 days.

## License

Released under the [MIT License](LICENSE).
