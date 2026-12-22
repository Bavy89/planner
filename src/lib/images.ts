/** Logo: dobbel oppløsning av største visning i e-posten (240 × 100). */
const LOGO_W = 480;
const LOGO_H = 200;
/** Samme grense som i api/_lib/logo.ts. */
const LOGO_MAX_BYTES = 150_000;

/** Profilbilde: kvadratisk utsnitt, og originalen det tas fra. Samme grenser som i api/save-profile-photo.ts. */
const PHOTO_SIZE = 256;
const PHOTO_MAX_BYTES = 60_000;
const SOURCE_SIZE = 1200;
const SOURCE_MAX_BYTES = 350_000;

async function withImage<T>(file: File, fn: (img: HTMLImageElement, w: number, h: number) => T): Promise<T> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Bildet kan ikke leses"));
      img.src = url;
    });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("Bildet mangler størrelse");
    return fn(img, img.naturalWidth, img.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvas(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = Math.max(1, Math.round(w));
  el.height = Math.max(1, Math.round(h));
  const ctx = el.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  return { el, ctx };
}

const byteSize = (dataUrl: string) => (dataUrl.length - dataUrl.indexOf(",") - 1) * 0.75;

/** Skalerer ned et bilde til en liten PNG (beholder gjennomsiktighet) og gir den som data-URL. */
export function fileToLogo(file: File): Promise<string> {
  return withImage(file, (img, w, h) => {
    const fit = Math.min(LOGO_W / w, LOGO_H / h);
    // Vektorgrafikk kan forstørres uten kvalitetstap, vanlige bilder kan ikke.
    let scale = file.type === "image/svg+xml" ? fit : Math.min(1, fit);
    for (let i = 0; i < 8; i++, scale *= 0.8) {
      const { el, ctx } = canvas(w * scale, h * scale);
      ctx.drawImage(img, 0, 0, el.width, el.height);
      const data = el.toDataURL("image/png");
      if (byteSize(data) <= LOGO_MAX_BYTES) return data;
    }
    throw new Error("Bildet er for stort");
  });
}

/** Utsnitt av profilbildet: midtpunkt som andel av bildet (0–1), og zoom fra 1 (størst mulig) til MAX_ZOOM. */
export interface Crop {
  x: number;
  y: number;
  zoom: number;
}
export const MAX_ZOOM = 4;
export const CENTER_CROP: Crop = { x: 0.5, y: 0.5, zoom: 1 };

/** Holder utsnittet innenfor bildet. */
export function clampCrop(c: Crop, w: number, h: number): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, c.zoom));
  const half = Math.min(w, h) / zoom / 2;
  const clamp = (v: number, margin: number) => Math.min(1 - margin, Math.max(margin, v));
  return { x: clamp(c.x, half / w), y: clamp(c.y, half / h), zoom };
}

function toJpeg(el: HTMLCanvasElement, maxBytes: number): string {
  for (const quality of [0.85, 0.7, 0.5, 0.3]) {
    const data = el.toDataURL("image/jpeg", quality);
    if (byteSize(data) <= maxBytes) return data;
  }
  throw new Error("Bildet er for stort");
}

/** Skalerer ned et valgt bilde til en JPEG som utsnittet kan tas fra, også senere. */
export function fileToPhotoSource(file: File): Promise<string> {
  return withImage(file, (img, w, h) => {
    const scale = Math.min(1, SOURCE_SIZE / Math.max(w, h));
    const { el, ctx } = canvas(w * scale, h * scale);
    ctx.fillStyle = "#ffffff"; // JPEG har ikke gjennomsiktighet
    ctx.fillRect(0, 0, el.width, el.height);
    ctx.drawImage(img, 0, 0, el.width, el.height);
    return toJpeg(el, SOURCE_MAX_BYTES);
  });
}

/** Lager det ferdige, kvadratiske profilbildet fra et utsnitt. */
export function cropPhoto(img: HTMLImageElement, crop: Crop): string {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const c = clampCrop(crop, w, h);
  const side = Math.min(w, h) / c.zoom;
  const { el, ctx } = canvas(PHOTO_SIZE, PHOTO_SIZE);
  ctx.drawImage(img, c.x * w - side / 2, c.y * h - side / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  return toJpeg(el, PHOTO_MAX_BYTES);
}
