import type { DocumentData } from "firebase-admin/firestore";
import { db } from "./_lib/admin.js";
import { handler, HttpError, requireMember, str, type Member } from "./_lib/http.js";

const KEEP_MS = 7 * 24 * 60 * 60 * 1000;
const COLLECTION = { customer: "customers", appointment: "appointments" } as const;
type Kind = keyof typeof COLLECTION;

/** Samme regel som i firestore.rules: bare administratorer sletter (og gjenoppretter) kunder. */
function target(me: Member, body: Record<string, unknown>) {
  const kind = body.kind as Kind;
  const id = str(body.id, 200);
  if (!Object.hasOwn(COLLECTION, kind) || !id || id.includes("/")) throw new HttpError(400, "Ugyldig forespørsel.");
  if (kind === "customer" && me.role !== "admin") throw new HttpError(403, "Kun administratorer kan gjøre dette med kunder.");
  return { kind, id, original: db().doc(`${COLLECTION[kind]}/${id}`), trashed: db().doc(`trash/${kind}_${id}`) };
}

/** Sletter for godt det som har ligget i mappen i mer enn 7 dager. */
async function purge() {
  for (;;) {
    const old = await db().collection("trash").where("deletedAt", "<=", Date.now() - KEEP_MS).limit(400).get();
    if (old.empty) return;
    const batch = db().batch();
    old.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

/** Kjøres daglig av Vercel (se vercel.json). Fjerner bare det som uansett er utløpt, så den er åpen. */
export const GET = handler(async () => {
  await purge();
  return { ok: true };
});

/**
 * Mappen «Slettet». Klienten har ikke tilgang til samlingen, alt går hit.
 * Body: { action: "list" } eller { action: "delete" | "restore", kind: "customer" | "appointment", id }
 */
export const POST = handler(async (req, body) => {
  const me = await requireMember(req);

  if (body.action === "list") {
    await purge();
    const snap = await db().collection("trash").orderBy("deletedAt", "desc").limit(500).get();
    return {
      items: snap.docs.map((d) => {
        const x = d.data();
        const v: DocumentData = x.data;
        return {
          kind: x.kind,
          id: x.id,
          title: (x.kind === "customer" ? v.name : v.title) ?? "",
          vehicle: v.vehicle ?? "",
          customerName: v.customerName ?? "",
          start: v.start?.toMillis?.() ?? null,
          deletedByName: x.deletedByName ?? "",
          expiresAt: x.deletedAt + KEEP_MS,
        };
      }),
    };
  }

  const { kind, id, original, trashed } = target(me, body);
  if (body.action === "delete") {
    await db().runTransaction(async (tx) => {
      const data = (await tx.get(original)).data();
      if (!data) throw new HttpError(404, "Den er allerede slettet.");
      tx.set(trashed, { kind, id, data, deletedAt: Date.now(), deletedBy: me.uid, deletedByName: me.name });
      tx.delete(original);
    });
    return { ok: true };
  }
  if (body.action === "restore") {
    await db().runTransaction(async (tx) => {
      const x = (await tx.get(trashed)).data();
      if (!x || x.deletedAt <= Date.now() - KEEP_MS) throw new HttpError(404, "Den er slettet for godt eller allerede gjenopprettet.");
      tx.set(original, x.data); // samme id, så koblingen mellom kunde og avtaler er intakt
      tx.delete(trashed);
    });
    return { ok: true };
  }
  throw new HttpError(400, "Ugyldig forespørsel.");
});
