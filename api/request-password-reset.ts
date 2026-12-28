import { Resend } from "resend";
import { adminAuth, db } from "./_lib/admin.js";
import { buildAppointmentEmail } from "./_lib/email.js";
import { EMAIL_RE, handler, HttpError, str } from "./_lib/http.js";

const COOLDOWN_MS = 60_000;

/**
 * Adressen til appen. Host-headeren brukes bare lokalt: den styres av den som spør,
 * og kunne ellers sendt lenken med koden til et fremmed nettsted.
 */
function appUrl(req: Request): string {
  const url = process.env.APP_URL?.trim() || process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (url) return (url.startsWith("http") ? url : `https://${url}`).replace(/\/+$/, "");
  const host = req.headers.get("host") ?? "";
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return `http://${host}`;
  throw new HttpError(500, "Oppsettfeil: APP_URL mangler i Vercel.");
}

/** Maks én e-post i minuttet per bruker. */
async function takeTurn(uid: string): Promise<boolean> {
  const ref = db().doc(`passwordResets/${uid}`);
  return db().runTransaction(async (tx) => {
    const last = (await tx.get(ref)).data()?.sentAt ?? 0;
    if (Date.now() - last < COOLDOWN_MS) return false;
    tx.set(ref, { sentAt: Date.now() });
    return true;
  });
}

/**
 * Sender lenke for nytt passord. Krever ikke innlogging. Body: { email }
 * Svaret er likt enten kontoen finnes eller ikke, så feil etter oppslaget logges bare.
 */
export const POST = handler(async (req, body) => {
  const email = str(body.email, 320);
  if (!EMAIL_RE.test(email)) throw new HttpError(400, "Ugyldig e-postadresse.");
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM;
  if (!apiKey || !from) throw new HttpError(500, "E-post er ikke satt opp (RESEND_API_KEY / RESEND_FROM).");
  const base = appUrl(req);
  const auth = adminAuth();

  try {
    const user = await auth.getUserByEmail(email);
    const active = (await db().doc(`users/${user.uid}`).get()).data()?.active === true;
    if (user.disabled || !user.email || !active || !(await takeTurn(user.uid))) return { ok: true };

    const code = new URL(await auth.generatePasswordResetLink(user.email)).searchParams.get("oobCode");
    if (!code) throw new Error("Fikk ingen kode fra Firebase");
    const { error } = await new Resend(apiKey).emails.send({
      from,
      to: user.email,
      ...buildAppointmentEmail({
        companyName: process.env.COMPANY_NAME || "Bilgarasjen",
        subject: "Nytt passord",
        message: "Trykk på knappen for å velge nytt passord. Lenken virker i én time.\n\nHar du ikke bedt om dette? Da kan du se bort fra e-posten.",
        button: { label: "Velg nytt passord", url: `${base}/nytt-passord?kode=${encodeURIComponent(code)}` },
      }),
    });
    if (error) {
      await db().doc(`passwordResets/${user.uid}`).delete();
      throw new Error(`Resend feilet: ${error.message}`);
    }
  } catch (e) {
    if ((e as { code?: string }).code !== "auth/user-not-found") console.error("Nytt passord feilet", e);
  }
  return { ok: true };
});
