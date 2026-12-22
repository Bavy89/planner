import { FieldValue } from "firebase-admin/firestore";
import { db } from "./_lib/admin.js";
import { parseLogo } from "./_lib/logo.js";
import { handler, HttpError, requireMember } from "./_lib/http.js";

/**
 * Lagrer eller fjerner logoen i innlogget brukers signatur.
 * Body: { image: string } – PNG som data-URL (nedskalert i nettleseren), eller "" for å fjerne.
 */
export const POST = handler(async (req, body) => {
  const me = await requireMember(req);
  if (typeof body.image !== "string") throw new HttpError(400, "Mangler bilde.");
  if (body.image && !parseLogo(body.image)) throw new HttpError(400, "Ugyldig bilde. Prøv en annen fil.");
  await db()
    .doc(`users/${me.uid}`)
    .update({ signatureLogo: body.image || FieldValue.delete() });
  return { ok: true };
});
