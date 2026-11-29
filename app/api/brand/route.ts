import { config } from "@/lib/config";
import { saveBrand, workspaceOf } from "@/lib/db";
import { handle, jsonBody, sameOrigin, textField } from "@/lib/http";
import { requireUser } from "@/lib/session";

export function PUT(request: Request) {
  return handle(async () => {
    sameOrigin(request);
    const user = await requireUser();
    const body = await jsonBody(request);
    const brand = {
      company: textField(body, "company", config.maxFieldChars, true),
      product: textField(body, "product", config.maxFieldChars, true),
      audience: textField(body, "audience", config.maxFieldChars, true),
      tone: textField(body, "tone", config.maxFieldChars, true),
    };
    await saveBrand((await workspaceOf(user.id)).id, brand);
    return Response.json({ brand });
  });
}
