import { FieldValue } from "firebase-admin/firestore";
import { Resend } from "resend";
import { db } from "./_lib/admin.js";
import { buildAppointmentEmail } from "./_lib/email.js";
import { EMAIL_RE, handler, HttpError, requireMember, str } from "./_lib/http.js";

/**
 * Sender e-post til kunden om en avtale. Kun utgående.
 * Avsenderen skriver selv emne og melding (med egen signatur).
 * Body: { appointmentId: string, subject?: string, message: string }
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
  const to = str(customer.email, 320);
  if (!EMAIL_RE.test(to)) throw new HttpError(400, "Kunden har ingen gyldig e-postadresse.");

  if (!message) throw new HttpError(400, "Skriv en melding før du sender.");
  const emailSubject = str(body.subject, 200) || company;

  const { subject, html, text } = buildAppointmentEmail({
    companyName: company,
    subject: emailSubject,
    message,
  });

  const replyTo = process.env.REPLY_TO;
  const { data: sent, error } = await new Resend(apiKey).emails.send({
    from,
    to: [to],
    subject,
    html,
    text,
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
