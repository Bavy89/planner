import { FieldValue } from "firebase-admin/firestore";
import { db } from "./_lib/admin.js";
import { handler, HttpError, requireMember } from "./_lib/http.js";

const PREFIX = "data:image/jpeg;base64,";
/** Samme grenser som i src/lib/images.ts. */
const PHOTO_MAX_BYTES = 60_000;
const SOURCE_MAX_BYTES = 350_000;

function validJpeg(v: unknown, maxBytes: number): v is string {
  if (typeof v !== "string" || !v.startsWith(PREFIX) || v.length > PREFIX.length + maxBytes * 1.4) return false;
  const base64 = v.slice(PREFIX.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return false;
  const buf = Buffer.from(base64, "base64");
  return buf.length > 100 && buf.length <= maxBytes && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

/** Utsnitt: midtpunkt som andel av bildet (0–1) og zoom (1–4). */
function parseCrop(v: unknown): { x: number; y: number; zoom: number } | null {
  const c = v as { x?: unknown; y?: unknown; zoom?: unknown } | null;
  const within = (n: unknown, min: number, max: number): n is number => typeof n === "number" && n >= min && n <= max;
  return c && within(c.x, 0, 1) && within(c.y, 0, 1) && within(c.zoom, 1, 4) ? { x: c.x, y: c.y, zoom: c.zoom } : null;
}

/**
 * Lagrer eller fjerner innlogget brukers profilbilde.
 * Body: { image, source, crop } – det ferdige utsnittet, bildet det er tatt fra, og hvor utsnittet er.
 * image "" fjerner begge. Originalen ligger i en egen samling, så den ikke lastes med brukerlisten.
 */
export const POST = handler(async (req, body) => {
  const me = await requireMember(req);
  const userRef = db().doc(`users/${me.uid}`);
  const sourceRef = db().doc(`profilePhotos/${me.uid}`);
  const batch = db().batch();

  if (body.image === "") {
    batch.update(userRef, { photo: FieldValue.delete() });
    batch.delete(sourceRef);
  } else {
    const crop = parseCrop(body.crop);
    if (!validJpeg(body.image, PHOTO_MAX_BYTES) || !validJpeg(body.source, SOURCE_MAX_BYTES) || !crop)
      throw new HttpError(400, "Ugyldig bilde. Prøv en annen fil.");
    batch.update(userRef, { photo: body.image });
    batch.set(sourceRef, { source: body.source, crop });
  }
  await batch.commit();
  return { ok: true };
});
