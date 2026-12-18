const TZ = "Europe/Oslo";

export interface AppointmentEmailInput {
  companyName: string;
  customerName: string;
  title: string;
  start: Date;
  end: Date;
  vehicle?: string;
  message?: string;
  senderName?: string;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatDate(d: Date): string {
  const s = new Intl.DateTimeFormat("nb-NO", {
    timeZone: TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatTime(d: Date): string {
  return new Intl.DateTimeFormat("nb-NO", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d);
}

/** E-postmal i Dusk Dashboard-palett. */
export function buildAppointmentEmail(i: AppointmentEmailInput) {
  const date = formatDate(i.start);
  const time = `${formatTime(i.start)}–${formatTime(i.end)}`;
  const subject = `Avtale ${date.toLowerCase()} kl. ${formatTime(i.start)} – ${i.companyName}`;
  const greeting = i.customerName ? `Hei ${i.customerName.split(" ")[0]},` : "Hei,";

  const rows: [string, string][] = [
    ["DATO", date],
    ["TID", time],
    ["GJELDER", i.title],
  ];
  if (i.vehicle) rows.push(["BIL", i.vehicle]);

  const text = [
    greeting,
    "",
    `Dette er en bekreftelse på din kommende avtale hos ${i.companyName}.`,
    "",
    ...rows.map(([k, v]) => `${k.charAt(0) + k.slice(1).toLowerCase()}: ${v}`),
    ...(i.message ? ["", i.message] : []),
    "",
    "Med vennlig hilsen",
    i.senderName ? `${i.senderName}, ${i.companyName}` : i.companyName,
  ].join("\n");

  const font = `Inter, system-ui, -apple-system, 'Segoe UI', sans-serif`;
  const rowHtml = rows
    .map(
      ([k, v]) => `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #34364a;font:600 11px/16px ${font};letter-spacing:0.12em;color:#9a9db0;width:110px;vertical-align:top;">${k}</td>
        <td style="padding:12px 0;border-bottom:1px solid #34364a;font:600 14px/20px ${font};color:#f3f5fa;">${esc(v)}</td>
      </tr>`,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="nb">
<head><meta charset="utf-8"><meta name="color-scheme" content="dark"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#1d1f2b;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#1d1f2b;">
    <tr><td align="center" style="padding:32px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#252837;border-radius:20px;">
        <tr><td style="padding:24px;">
          <div style="font:700 18px/26px ${font};color:#f3f5fa;">${esc(i.companyName)}</div>
          <div style="height:24px;"></div>
          <div style="font:400 14px/22px ${font};color:#f3f5fa;">${esc(greeting)}</div>
          <div style="font:400 14px/22px ${font};color:#9a9db0;margin-top:8px;">Dette er en bekreftelse på din kommende avtale hos ${esc(i.companyName)}.</div>
          <div style="height:16px;"></div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rowHtml}
          </table>
          ${
            i.message
              ? `<div style="margin-top:24px;padding:16px;background:#303346;border-radius:12px;font:400 14px/22px ${font};color:#f3f5fa;white-space:pre-line;">${esc(i.message)}</div>`
              : ""
          }
          <div style="height:24px;"></div>
          <div style="font:400 14px/22px ${font};color:#9a9db0;">Med vennlig hilsen</div>
          <div style="font:600 14px/20px ${font};color:#f3f5fa;">${esc(i.senderName ? `${i.senderName}, ${i.companyName}` : i.companyName)}</div>
        </td></tr>
      </table>
      <div style="font:400 12px/18px ${font};color:#9a9db0;margin-top:16px;">Denne e-posten er sendt automatisk fra ${esc(i.companyName)}.</div>
    </td></tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}
