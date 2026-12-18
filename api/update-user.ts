import { adminAuth, db } from "./_lib/admin.js";
import { handler, HttpError, requireAdmin, str } from "./_lib/http.js";

/** Endrer rolle eller aktiv-status (kun admin). Body: { uid, role?, active? } */
export const POST = handler(async (req, body) => {
  const me = await requireAdmin(req);
  const uid = str(body.uid, 200);
  if (!uid) throw new HttpError(400, "Mangler bruker.");
  if (uid === me.uid) throw new HttpError(400, "Du kan ikke endre din egen tilgang.");

  const patch: Record<string, unknown> = {};
  if (body.role === "admin" || body.role === "user") patch.role = body.role;
  if (typeof body.active === "boolean") patch.active = body.active;
  if (Object.keys(patch).length === 0) throw new HttpError(400, "Ingen endringer.");

  const ref = db().doc(`users/${uid}`);
  if (!(await ref.get()).exists) throw new HttpError(404, "Fant ikke brukeren.");
  if (typeof patch.active === "boolean") {
    await adminAuth().updateUser(uid, { disabled: !patch.active });
    if (!patch.active) await adminAuth().revokeRefreshTokens(uid);
  }
  await ref.update(patch);
  return { ok: true };
});
