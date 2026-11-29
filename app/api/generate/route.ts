import Anthropic from "@anthropic-ai/sdk";
import { config } from "@/lib/config";
import { buildRequest, kindOf, SYSTEM_PROMPT, toolOf } from "@/lib/copy";
import { returnUsage, saveGeneration, takeUsage, usedThisMonth, workspaceOf } from "@/lib/db";
import { clientIp, handle, HttpError, jsonBody, limit, sameOrigin, textField, visitorKey } from "@/lib/http";
import { PLANS, usageFor } from "@/lib/plans";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Writes one piece of copy, streamed to the browser as it is written. */
export function POST(request: Request) {
  return handle(async () => {
    sameOrigin(request);
    const user = await requireUser();
    limit("generate", user.id, "That's a lot of writing in one hour. Take a short break and try again.");
    const body = await jsonBody(request);
    const kind = kindOf(body.kind);
    if (!kind) throw new HttpError(400, "Choose what to write.");
    const brief = textField(body, "brief", toolOf(kind.id).maxChars);
    if (!config.anthropicApiKey) throw new HttpError(503, "The writer isn't connected in this demo.");

    const workspace = await workspaceOf(user.id);
    const plan = PLANS[workspace.plan];
    // The allowance is taken before the model is called and given back if the call fails.
    // A free allowance is also counted per visitor, so a fresh demo workspace doesn't reset it.
    const visitor = plan.price ? null : visitorKey(clientIp(request));
    const refused = await takeUsage(workspace.id, plan.monthlyLimit, visitor);
    if (refused === "month") {
      throw new HttpError(402, `You've used all ${plan.monthlyLimit} pieces in this month's ${plan.name} allowance.`);
    }
    if (refused === "visitor") {
      throw new HttpError(
        429,
        `That's ${config.generationsPerVisitorPerDay} pieces from your connection today, which is the most the Free plan allows. It starts again tomorrow.`,
      );
    }
    if (refused === "site") throw new HttpError(429, "This demo has reached its limit for today. Try again tomorrow.");

    const anthropic = new Anthropic({ apiKey: config.anthropicApiKey, baseURL: config.anthropicBaseUrl });
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: string, data: unknown) =>
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        let output = "";
        try {
          const reply = anthropic.messages.stream({
            model: config.anthropicModel,
            max_tokens: config.maxOutputTokens,
            system: SYSTEM_PROMPT,
            messages: [{ role: "user", content: buildRequest(workspace, kind, brief) }],
          });
          for await (const event of reply) {
            if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
              output += event.delta.text;
              send("text", { text: event.delta.text });
            }
          }
          if (!output.trim()) throw new Error("The model returned no text");
          const saved = await saveGeneration(workspace.id, kind.id, brief, output.trim());
          send("done", { copy: saved, usage: usageFor(workspace.plan, await usedThisMonth(workspace.id)) });
        } catch (error) {
          console.error(error);
          await returnUsage(workspace.id, visitor).catch(() => undefined);
          send("error", { error: "That couldn't be written this time. Nothing was taken from your allowance." });
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, {
      headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        "x-accel-buffering": "no",
      },
    });
  });
}
