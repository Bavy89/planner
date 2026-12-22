import { FieldValue } from "firebase-admin/firestore";
import { Resend } from "resend";
import { db } from "./_lib/admin.js";
import { buildAppointmentEmail, LOGO_CID } from "./_lib/email.js";
import { handler, HttpError, requireMember, str } from "./_lib/http.js";
import { parseLogo } from "./_lib/logo.js";

const MAX_RECIPIENTS = 20;
/** Samme regel som i src/components/RecipientField.tsx. */
const RECIPIENT_RE = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;

/** Leser en adresseliste, validerer den og hopper over adresser som allerede er brukt. */
function recipients(v: unknown, seen: Set<string>): string[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new HttpError(400, "Ugyldig mottakerliste.");
  const out: string[] = [];
  for (const item of v) {
    const email = str(item, 320);
    if (!RECIPIENT_RE.test(email)) throw new HttpError(400, `Ugyldig e-postadresse: ${email || "(tom)"}`);
    const key = email.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(email);
    if (seen.size > MAX_RECIPIENTS) throw new HttpError(400, `Du kan sende til maks ${MAX_RECIPIENTS} mottakere om gangen.`);
  }
  return out;
}

/**
 * Sender e-post til kunden om en avtale. Kun utgående.
 * Avsenderen skriver selv emne og melding (med egen signatur).
 * Body: { appointmentId: string, to?: string[], cc?: string[], bcc?: string[], subject?: string, message: string }
 * Uten `to` brukes e-postadressen som er lagret på kunden.
 * Miljøvariabler: RESEND_API_KEY, RESEND_FROM, COMPANY_NAME, REPLY_TO
 */
export const POST = handler(async (req, body) => {
  const me = await requireMember(req);
  const appointmentId = str(body.appointmentId, 200);
  const message = str(body.message, 4000);
  if (!appointmentId) throw new HttpError(400, "Mangler avtale.");

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM;
  if (!apiKey || !from) throw new HttpError(500, "E-post er ikke satt opp (RESEND_API_KEY / RESEND_FROM).");
  const company = process.env.COMPANY_NAME || "Bilgarasjen";

  const apptRef = db().doc(`appointments/${appointmentId}`);
  const apptSnap = await apptRef.get();
  if (!apptSnap.exists) throw new HttpError(404, "Fant ikke avtalen.");
  const appt = apptSnap.data()!;
  if (!appt.customerId) throw new HttpError(400, "Avtalen er ikke knyttet til en kunde.");

  const custSnap = await db().doc(`customers/${appt.customerId}`).get();
  if (!custSnap.exists) throw new HttpError(404, "Fant ikke kunden.");
  const customer = custSnap.data()!;
  const seen = new Set<string>();
  const to = recipients(body.to ?? (customer.email ? [customer.email] : []), seen);
  const cc = recipients(body.cc, seen);
  const bcc = recipients(body.bcc, seen);
  if (to.length === 0) throw new HttpError(400, "Legg til minst én mottaker i Til-feltet.");

  if (!message) throw new HttpError(400, "Skriv en melding før du sender.");
  const emailSubject = str(body.subject, 200) || company;

  const logo = parseLogo((await db().doc(`users/${me.uid}`).get()).data()?.signatureLogo);

  const { subject, html, text } = buildAppointmentEmail({
    companyName: company,
    subject: emailSubject,
    message,
    logo,
  });

  const replyTo = process.env.REPLY_TO;
  const { data: sent, error } = await new Resend(apiKey).emails.send({
    from,
    to,
    ...(cc.length ? { cc } : {}),
    ...(bcc.length ? { bcc } : {}),
    subject,
    html,
    text,
    ...(logo
      ? { attachments: [{ content: logo.base64, filename: "logo.png", contentType: "image/png", contentId: LOGO_CID }] }
      : {}),
    ...(replyTo ? { replyTo } : {}),
  });
  if (error || !sent) {
    console.error("Resend feilet", error);
    throw new HttpError(502, "E-posten kunne ikke sendes. Prøv igjen senere.");
  }

  const now = FieldValue.serverTimestamp();
  await Promise.all([
    db().collection("emails").add({
      appointmentId,
      customerId: appt.customerId,
      customerName: str(customer.name, 200),
      to: to.join(", "),
      cc: cc.join(", "),
      bcc: bcc.join(", "),
      subject,
      message,
      resendId: sent.id,
      sentBy: me.uid,
      sentByName: me.name,
      sentAt: now,
    }),
    apptRef.update({ lastEmailSentAt: now }),
  ]);
  return { id: sent.id, to, cc, bcc };
});
