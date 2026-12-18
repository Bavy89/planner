import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, db } from "./_lib/admin.js";
import { EMAIL_RE, handler, HttpError, requireAdmin, str, type Role } from "./_lib/http.js";

/** Oppretter ny bruker (kun admin). Body: { name, email, password, role } */
export const POST = handler(async (req, body) => {
  await requireAdmin(req);
  const name = str(body.name, 200);
  const email = str(body.email, 320).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  const role: Role = body.role === "admin" ? "admin" : "user";

  if (!name) throw new HttpError(400, "Navn mangler.");
  if (!EMAIL_RE.test(email)) throw new HttpError(400, "Ugyldig e-postadresse.");
  if (password.length < 8) throw new HttpError(400, "Passordet må ha minst 8 tegn.");

  let uid: string;
  try {
    uid = (await adminAuth().createUser({ email, password, displayName: name })).uid;
  } catch (e) {
    if ((e as { code?: string }).code === "auth/email-already-exists") throw new HttpError(409, "E-postadressen er allerede i bruk.");
    throw e;
  }
  await db().doc(`users/${uid}`).set({ name, email, role, active: true, createdAt: FieldValue.serverTimestamp() });
  return { uid };
});
