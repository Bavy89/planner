import { Timestamp, type DocumentData, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { Resend } from "resend";
import { db } from "./_lib/admin.js";
import { buildAppointmentEmail } from "./_lib/email.js";
import { EMAIL_RE, handler, HttpError, str } from "./_lib/http.js";
import { appUrl } from "./_lib/url.js";

/** Hvor lenge før avtalen varselet sendes. Står også i AppointmentDialog.tsx. */
const LEAD_MS = 60 * 60 * 1000;

const oslo = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("nb-NO", { timeZone: "Europe/Oslo", ...o }).format(d);
const clock = (d: Date) => oslo(d, { hour: "2-digit", minute: "2-digit" });

/** Varsler den ansvarlige om én avtale. Gir true hvis e-post ble sendt. */
async function remind(doc: QueryDocumentSnapshot, resend: Resend, from: string, url: string): Promise<boolean> {
  const a = doc.data();
  if (!a.assignedTo) return false;
  const start: Date = a.start.toDate();
  // Ny tid eller ny ansvarlig gir ny nøkkel, og dermed nytt varsel.
  const key = `${start.getTime()}_${a.assignedTo}`;
  if (a.remindedFor === key) return false;

  const user = (await db().doc(`users/${a.assignedTo}`).get()).data();
  if (user?.active !== true || !EMAIL_RE.test(user.email ?? "")) return false;
  const customer: DocumentData = (a.customerId && (await db().doc(`customers/${a.customerId}`).get()).data()) || {};

  const title = str(a.title, 200);
  const day = oslo(start, { weekday: "long", day: "numeric", month: "long" });
  const details = [
    ["Tid", `${day} kl. ${clock(start)}–${clock(a.end.toDate())}`],
    ["Kunde", str(customer.name, 200) || str(a.customerName, 200)],
    ["Telefon", str(customer.phone, 40)],
    ["Bil / regnr.", str(customer.vehicle, 200)],
    ["Notater", str(a.notes, 1000)],
  ].filter(([, v]) => v);

  // Nøkkelen gjør at Resend ikke sender samme varsel to ganger, selv om to kjøringer overlapper.
  const { error } = await resend.emails.send(
    {
      from,
      to: user.email,
      ...buildAppointmentEmail({
        companyName: process.env.COMPANY_NAME || "Bilgarasjen",
        subject: `Påminnelse kl. ${clock(start)}: ${title}`,
        message: `${title}\n\n${details.map(([k, v]) => `${k}: ${v}`).join("\n")}`,
        button: { label: "Åpne planleggeren", url },
      }),
    },
    { idempotencyKey: `reminder_${doc.id}_${key}` },
  );
  if (error) throw new Error(`Resend feilet: ${error.message}`);
  await doc.ref.update({ remindedFor: key });
  return true;
}

/**
 * Kjøres hvert 5. minutt av Vercel (se vercel.json) og sender e-post til den ansvarlige
 * for avtaler som starter innen en time. Hvert varsel sendes bare én gang, og feiler
 * det, prøves det igjen neste gang frem til avtalen starter.
 * Er CRON_SECRET satt i Vercel, kreves den.
 */
export const GET = handler(async (req) => {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) throw new HttpError(401, "Ingen tilgang.");
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM;
  if (!apiKey || !from) throw new HttpError(500, "E-post er ikke satt opp (RESEND_API_KEY / RESEND_FROM).");
  const url = appUrl(req);
  const resend = new Resend(apiKey);

  const now = Date.now();
  const due = await db()
    .collection("appointments")
    .where("start", ">", Timestamp.fromMillis(now))
    .where("start", "<=", Timestamp.fromMillis(now + LEAD_MS))
    .get();

  let sent = 0;
  let failed = 0;
  for (const doc of due.docs) {
    try {
      if (await remind(doc, resend, from, url)) sent++;
    } catch (e) {
      failed++;
      console.error("Varsel feilet", doc.id, e);
    }
  }
  if (failed) throw new HttpError(500, `${failed} varsler kunne ikke sendes.`);
  return { sent };
});
