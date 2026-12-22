import { FieldValue } from "firebase-admin/firestore";
import { db } from "./_lib/admin.js";
import { handler, HttpError, requireMember } from "./_lib/http.js";

const PREFIX = "data:image/jpeg;base64,";
const MAX_BYTES = 60_000;

function validPhoto(v: string): boolean {
  if (!v.startsWith(PREFIX) || v.length > PREFIX.length + MAX_BYTES * 1.4) return false;
  const base64 = v.slice(PREFIX.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return false;
  const buf = Buffer.from(base64, "base64");
  return buf.length > 100 && buf.length <= MAX_BYTES && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

/**
 * Lagrer eller fjerner innlogget brukers profilbilde.
 * Body: { image: string } – JPEG som data-URL (beskåret i nettleseren), eller "" for å fjerne.
 */
export const POST = handler(async (req, body) => {
  const me = await requireMember(req);
  if (typeof body.image !== "string") throw new HttpError(400, "Mangler bilde.");
  if (body.image && !validPhoto(body.image)) throw new HttpError(400, "Ugyldig bilde. Prøv en annen fil.");
  await db()
    .doc(`users/${me.uid}`)
    .update({ photo: body.image || FieldValue.delete() });
  return { ok: true };
});
