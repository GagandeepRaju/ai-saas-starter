import { handle, sameOrigin } from "@/lib/http";
import { endSession } from "@/lib/session";

export function POST(request: Request) {
  return handle(async () => {
    sameOrigin(request);
    await endSession();
    return Response.json({ ok: true });
  });
}
