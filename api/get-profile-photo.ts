import { db } from "./_lib/admin.js";
import { handler, requireMember } from "./_lib/http.js";

/** Henter originalen og utsnittet til innlogget brukers eget profilbilde, for å justere det på nytt. */
export const POST = handler(async (req) => {
  const me = await requireMember(req);
  const d = (await db().doc(`profilePhotos/${me.uid}`).get()).data();
  return { source: d?.source ?? null, crop: d?.crop ?? null };
});
