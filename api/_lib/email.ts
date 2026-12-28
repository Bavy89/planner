import type { Logo } from "./logo.js";

/** Content-ID for logoen, som sendes som innebygd vedlegg. */
export const LOGO_CID = "signatur-logo";

export interface AppointmentEmailInput {
  companyName: string;
  subject: string;
  message: string;
  /** Vises under meldingen, altså rett etter signaturteksten. */
  logo?: Logo | null;
  /** Knapp under meldingen. */
  button?: { label: string; url: string };
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Enkel, lys e-post. Tekstlogo øverst (som bgarasjen.no), deretter avsenderens
 * egen melding. Ingen bakgrunnsfarge, ingen avtaledetaljer – brukeren skriver alt selv.
 */
export function buildAppointmentEmail(i: AppointmentEmailInput) {
  const subject = i.subject;
  const font = `Inter, system-ui, -apple-system, 'Segoe UI', sans-serif`;

  const text = [i.message, ...(i.button ? ["", i.button.url] : []), "", i.companyName].join("\n");

  const logo = i.logo
    ? `
          <div style="padding-top:16px;"><img src="cid:${LOGO_CID}" width="${i.logo.width}" height="${i.logo.height}" alt="${esc(i.companyName)}" style="display:block;border:0;"></div>`
    : "";

  const button = i.button
    ? `
          <div style="padding-top:24px;"><a href="${esc(i.button.url)}" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#1D548C;color:#ffffff;font:600 15px/20px ${font};text-decoration:none;">${esc(i.button.label)}</a></div>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="nb">
<head><meta charset="utf-8"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#ffffff;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr><td style="padding:0 4px;">
          <div style="font:700 26px/32px ${font};color:#111111;display:inline-block;border-bottom:3px solid #1D548C;padding-bottom:4px;">${esc(i.companyName)}</div>
          <div style="height:28px;"></div>
          <div style="font:400 15px/24px ${font};color:#222222;white-space:pre-line;">${esc(i.message)}</div>${button}${logo}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}
