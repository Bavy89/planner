/** Logo: dobbel oppløsning av største visning i e-posten (240 × 100). */
const LOGO_W = 480;
const LOGO_H = 200;
/** Samme grense som i api/_lib/logo.ts. */
const LOGO_MAX_BYTES = 150_000;

/** Profilbilde: kvadratisk. Samme grense som i api/save-profile-photo.ts. */
const PHOTO_SIZE = 256;
const PHOTO_MAX_BYTES = 60_000;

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

/** Beskjærer midten av bildet til et kvadrat og gir en liten JPEG som data-URL. */
export function fileToPhoto(file: File): Promise<string> {
  return withImage(file, (img, w, h) => {
    const side = Math.min(w, h);
    const { el, ctx } = canvas(PHOTO_SIZE, PHOTO_SIZE);
    ctx.fillStyle = "#ffffff"; // JPEG har ikke gjennomsiktighet
    ctx.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
    ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    for (const quality of [0.85, 0.7, 0.5, 0.3]) {
      const data = el.toDataURL("image/jpeg", quality);
      if (byteSize(data) <= PHOTO_MAX_BYTES) return data;
    }
    throw new Error("Bildet er for stort");
  });
}
