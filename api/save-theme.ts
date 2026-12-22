import { db } from "./_lib/admin.js";
import { handler, HttpError, requireMember } from "./_lib/http.js";

/** Lagrer innlogget brukers temavalg. Body: { theme: "light" | "dark" | "auto" } */
export const POST = handler(async (req, body) => {
  const me = await requireMember(req);
  const theme = body.theme;
  if (theme !== "light" && theme !== "dark" && theme !== "auto") throw new HttpError(400, "Ugyldig temavalg.");
  await db().doc(`users/${me.uid}`).update({ theme });
  return { ok: true };
});
