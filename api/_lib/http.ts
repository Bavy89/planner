import { adminAuth, db } from "./admin.js";

export type Role = "admin" | "user";
export interface Member {
  uid: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
}

import { HttpError } from "./errors.js";
export { HttpError };

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function str(v: unknown, max = 2000): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

/** Leser Firebase ID-token fra Authorization-headeren og krever aktiv profil i /users. */
export async function requireMember(req: Request): Promise<Member> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) throw new HttpError(401, "Du må være logget inn.");
  let uid: string;
  try {
    uid = (await adminAuth().verifyIdToken(token, true)).uid;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    const code = (e as { code?: string }).code ?? "";
    if (code === "auth/id-token-expired" || code === "auth/id-token-revoked" || code === "auth/user-disabled")
      throw new HttpError(401, "Innloggingen er utløpt. Logg inn på nytt.");
    if (code === "auth/argument-error" || code === "auth/invalid-id-token")
      throw new HttpError(401, "Ugyldig innlogging. Logg inn på nytt.");
    throw e;
  }
  const snap = await db().doc(`users/${uid}`).get();
  const p = snap.data();
  if (!p || p.active !== true) throw new HttpError(403, "Brukeren har ikke tilgang.");
  return { uid, name: p.name ?? "", email: p.email ?? "", role: p.role === "admin" ? "admin" : "user", active: true };
}

export async function requireAdmin(req: Request): Promise<Member> {
  const me = await requireMember(req);
  if (me.role !== "admin") throw new HttpError(403, "Kun administratorer kan gjøre dette.");
  return me;
}

/** Felles innpakning: JSON inn, JSON ut, norske feilmeldinger. */
export function handler(fn: (req: Request, body: Record<string, unknown>) => Promise<unknown>) {
  return async (req: Request): Promise<Response> => {
    try {
      let body: Record<string, unknown> = {};
      try {
        body = (await req.json()) as Record<string, unknown>;
      } catch {
        /* tom body */
      }
      return json(await fn(req, body ?? {}));
    } catch (e) {
      if (e instanceof HttpError) {
        if (e.status >= 500) console.error(e.message);
        return json({ error: e.message }, e.status);
      }
      console.error(e);
      const code = (e as { code?: string }).code;
      const detail = code || (e instanceof Error ? e.message.slice(0, 160) : "");
      return json({ error: `Serverfeil${detail ? `: ${detail}` : ""}. Se loggen i Vercel.` }, 500);
    }
  };
}
