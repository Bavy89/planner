import { adminAuth, db } from "./_lib/admin.js";
import { handler, HttpError, requireAdmin, str } from "./_lib/http.js";

/** Sletter en bruker helt – både Auth-kontoen og /users-dokumentet (kun admin). Body: { uid } */
export const POST = handler(async (req, body) => {
  const me = await requireAdmin(req);
  const uid = str(body.uid, 200);
  if (!uid) throw new HttpError(400, "Mangler bruker.");
  if (uid === me.uid) throw new HttpError(400, "Du kan ikke slette din egen bruker.");

  const ref = db().doc(`users/${uid}`);
  if (!(await ref.get()).exists) throw new HttpError(404, "Fant ikke brukeren.");

  // Slett innloggingskontoen. Hvis Auth-brukeren allerede er borte, fortsett likevel.
  try {
    await adminAuth().deleteUser(uid);
  } catch (e) {
    if ((e as { code?: string }).code !== "auth/user-not-found") throw e;
  }
  await ref.delete();
  await db().doc(`profilePhotos/${uid}`).delete();
  await db().doc(`passwordResets/${uid}`).delete();
  return { ok: true };
});
