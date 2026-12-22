const PREFIX = "data:image/png;base64,";
const MAX_BYTES = 150_000;
/** Største visning i e-posten. Bildet lagres i dobbel oppløsning for skarpe skjermer. */
const MAX_WIDTH = 240;
const MAX_HEIGHT = 100;

export interface Logo {
  base64: string;
  width: number;
  height: number;
}

/** Leser en PNG som data-URL. Gir null hvis den er ugyldig eller for stor. */
export function parseLogo(v: unknown): Logo | null {
  if (typeof v !== "string" || !v.startsWith(PREFIX) || v.length > PREFIX.length + MAX_BYTES * 1.4) return null;
  const base64 = v.slice(PREFIX.length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return null;
  const buf = Buffer.from(base64, "base64");
  if (buf.length < 33 || buf.length > MAX_BYTES) return null;
  if (buf.toString("latin1", 0, 8) !== "\x89PNG\r\n\x1a\n" || buf.toString("latin1", 12, 16) !== "IHDR") return null;
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  if (!w || !h) return null;
  const scale = Math.min(1, MAX_WIDTH / w, MAX_HEIGHT / h);
  return { base64, width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}
