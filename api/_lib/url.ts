import { HttpError } from "./errors.js";

/**
 * Adressen til appen. Host-headeren brukes bare lokalt: den styres av den som spør,
 * og kunne ellers sendt lenken i e-posten til et fremmed nettsted.
 */
export function appUrl(req: Request): string {
  const url = process.env.APP_URL?.trim() || process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (url) return (url.startsWith("http") ? url : `https://${url}`).replace(/\/+$/, "");
  const host = req.headers.get("host") ?? "";
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return `http://${host}`;
  throw new HttpError(500, "Oppsettfeil: APP_URL mangler i Vercel.");
}
