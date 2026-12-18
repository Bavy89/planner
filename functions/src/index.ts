import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";
import { setGlobalOptions } from "firebase-functions/v2";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";
import { defineSecret, defineString } from "firebase-functions/params";
import * as logger from "firebase-functions/logger";
import { Resend } from "resend";
import { buildAppointmentEmail } from "./email.js";

initializeApp();
setGlobalOptions({ region: "europe-west1", maxInstances: 10 });

const db = getFirestore();

// Resend-nøkkelen ligger kun her, som hemmelighet i Secret Manager.
const RESEND_API_KEY = defineSecret("RESEND_API_KEY");
const RESEND_FROM = defineString("RESEND_FROM", {
  description: "Avsender, f.eks. Bilgarasjen <post@bilgarasjen.no> (domenet må være verifisert i Resend)",
});
const COMPANY_NAME = defineString("COMPANY_NAME", { default: "Bilgarasjen" });
const REPLY_TO = defineString("REPLY_TO", { default: "" });

type Role = "admin" | "user";

interface Profile {
  name: string;
  email: string;
  role: Role;
  active: boolean;
}

async function requireMember(req: CallableRequest<unknown>): Promise<Profile & { uid: string }> {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Du må være logget inn.");
  const snap = await db.doc(`users/${uid}`).get();
  const profile = snap.data() as Profile | undefined;
  if (!profile || !profile.active) throw new HttpsError("permission-denied", "Brukeren har ikke tilgang.");
  return { ...profile, uid };
}

async function requireAdmin(req: CallableRequest<unknown>) {
  const me = await requireMember(req);
  if (me.role !== "admin") throw new HttpsError("permission-denied", "Kun administratorer kan gjøre dette.");
  return me;
}

function str(v: unknown, max = 2000): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Sender e-post til kunden om en avtale. Kun utgående e-post.
 * Input: { appointmentId: string, message?: string }
 */
export const sendAppointmentEmail = onCall({ secrets: [RESEND_API_KEY] }, async (req) => {
  const me = await requireMember(req);
  const data = (req.data ?? {}) as Record<string, unknown>;
  const appointmentId = str(data.appointmentId, 200);
  const message = str(data.message, 4000);
  if (!appointmentId) throw new HttpsError("invalid-argument", "Mangler avtale.");

  const apptRef = db.doc(`appointments/${appointmentId}`);
  const apptSnap = await apptRef.get();
  if (!apptSnap.exists) throw new HttpsError("not-found", "Fant ikke avtalen.");
  const appt = apptSnap.data()!;
  if (!appt.customerId) throw new HttpsError("failed-precondition", "Avtalen er ikke knyttet til en kunde.");

  const custSnap = await db.doc(`customers/${appt.customerId}`).get();
  if (!custSnap.exists) throw new HttpsError("not-found", "Fant ikke kunden.");
  const customer = custSnap.data()!;
  const to = str(customer.email, 320);
  if (!EMAIL_RE.test(to)) throw new HttpsError("failed-precondition", "Kunden har ingen gyldig e-postadresse.");

  const from = RESEND_FROM.value();
  if (!from) throw new HttpsError("failed-precondition", "RESEND_FROM er ikke satt.");

  const { subject, html, text } = buildAppointmentEmail({
    companyName: COMPANY_NAME.value(),
    customerName: str(customer.name, 200),
    title: str(appt.title, 200),
    start: (appt.start as Timestamp).toDate(),
    end: (appt.end as Timestamp).toDate(),
    vehicle: str(customer.vehicle, 200),
    message,
    senderName: me.name,
  });

  const resend = new Resend(RESEND_API_KEY.value());
  const replyTo = REPLY_TO.value();
  const { data: sent, error } = await resend.emails.send({
    from,
    to: [to],
    subject,
    html,
    text,
    ...(replyTo ? { replyTo } : {}),
  });

  if (error || !sent) {
    logger.error("Resend feilet", { error, appointmentId });
    throw new HttpsError("internal", "E-posten kunne ikke sendes. Prøv igjen senere.");
  }

  const now = FieldValue.serverTimestamp();
  await Promise.all([
    db.collection("emails").add({
      appointmentId,
      customerId: appt.customerId,
      customerName: str(customer.name, 200),
      to,
      subject,
      message,
      resendId: sent.id,
      sentBy: me.uid,
      sentByName: me.name,
      sentAt: now,
    }),
    apptRef.update({ lastEmailSentAt: now }),
  ]);

  return { id: sent.id, to };
});

/**
 * Oppretter en ny bruker (kun admin).
 * Input: { name, email, password, role }
 */
export const createUser = onCall(async (req) => {
  await requireAdmin(req);
  const data = (req.data ?? {}) as Record<string, unknown>;
  const name = str(data.name, 200);
  const email = str(data.email, 320).toLowerCase();
  const password = typeof data.password === "string" ? data.password : "";
  const role: Role = data.role === "admin" ? "admin" : "user";

  if (!name) throw new HttpsError("invalid-argument", "Navn mangler.");
  if (!EMAIL_RE.test(email)) throw new HttpsError("invalid-argument", "Ugyldig e-postadresse.");
  if (password.length < 8) throw new HttpsError("invalid-argument", "Passordet må ha minst 8 tegn.");

  let uid: string;
  try {
    const user = await getAuth().createUser({ email, password, displayName: name });
    uid = user.uid;
  } catch (e: unknown) {
    const code = (e as { code?: string }).code;
    if (code === "auth/email-already-exists") throw new HttpsError("already-exists", "E-postadressen er allerede i bruk.");
    throw new HttpsError("internal", "Kunne ikke opprette brukeren.");
  }

  await db.doc(`users/${uid}`).set({
    name,
    email,
    role,
    active: true,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { uid };
});

/**
 * Endrer rolle eller aktiv-status for en bruker (kun admin).
 * Input: { uid, role?, active? }
 */
export const updateUser = onCall(async (req) => {
  const me = await requireAdmin(req);
  const data = (req.data ?? {}) as Record<string, unknown>;
  const uid = str(data.uid, 200);
  if (!uid) throw new HttpsError("invalid-argument", "Mangler bruker.");
  if (uid === me.uid) throw new HttpsError("failed-precondition", "Du kan ikke endre din egen tilgang.");

  const patch: Record<string, unknown> = {};
  if (data.role === "admin" || data.role === "user") patch.role = data.role;
  if (typeof data.active === "boolean") patch.active = data.active;
  if (Object.keys(patch).length === 0) throw new HttpsError("invalid-argument", "Ingen endringer.");

  const ref = db.doc(`users/${uid}`);
  if (!(await ref.get()).exists) throw new HttpsError("not-found", "Fant ikke brukeren.");

  if (typeof patch.active === "boolean") {
    await getAuth().updateUser(uid, { disabled: !patch.active });
    if (!patch.active) await getAuth().revokeRefreshTokens(uid);
  }
  await ref.update(patch);
  return { ok: true };
});
