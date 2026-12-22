/** Dobbel oppløsning av største visning i e-posten (240 × 100). */
const MAX_W = 480;
const MAX_H = 200;
/** Samme grense som i api/_lib/logo.ts. */
const MAX_BYTES = 150_000;

/** Skalerer ned et bilde til en liten PNG (beholder gjennomsiktighet) og gir den som data-URL. */
export async function fileToLogo(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Bildet kan ikke leses"));
      img.src = url;
    });
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) throw new Error("Bildet mangler størrelse");
    const fit = Math.min(MAX_W / w, MAX_H / h);
    // Vektorgrafikk kan forstørres uten kvalitetstap, vanlige bilder kan ikke.
    let scale = file.type === "image/svg+xml" ? fit : Math.min(1, fit);
    for (let i = 0; i < 8; i++, scale *= 0.8) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/png");
      if ((data.length - data.indexOf(",") - 1) * 0.75 <= MAX_BYTES) return data;
    }
    throw new Error("Bildet er for stort");
  } finally {
    URL.revokeObjectURL(url);
  }
}
