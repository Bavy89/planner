import { AlertCircle } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { errorMessage, saveProfilePhoto } from "../data/api";
import { CENTER_CROP, clampCrop, cropPhoto, MAX_ZOOM, type Crop } from "../lib/images";
import { Dialog } from "./Dialog";
import { Field } from "./Field";

interface Props {
  source: string;
  initialCrop: Crop | null;
  onClose: () => void;
}

/** Dra bildet for å flytte utsnittet, zoom med glidebryteren eller to fingre. */
export function PhotoCropDialog({ source, initialCrop, onClose }: Props) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [crop, setCrop] = useState<Crop>(initialCrop ?? CENTER_CROP);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  const w = size?.w ?? 1;
  const h = size?.h ?? 1;
  /** Bildets størrelse i forhold til rammen ved et gitt zoom-nivå. */
  const rel = (zoom: number) => ({ x: (w / Math.min(w, h)) * zoom, y: (h / Math.min(w, h)) * zoom });
  const r = rel(crop.zoom);

  /** Flytter bildet en andel av rammens bredde, og zoomer med en faktor. */
  function change(dx: number, dy: number, factor = 1) {
    setCrop((c) => {
      const s = rel(c.zoom);
      return clampCrop({ x: c.x - dx / s.x, y: c.y - dy / s.y, zoom: c.zoom * factor }, w, h);
    });
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const map = pointers.current;
    const prev = map.get(e.pointerId);
    if (!prev) return;
    const next = { x: e.clientX, y: e.clientY };
    const other = [...map].find(([id]) => id !== e.pointerId)?.[1];
    map.set(e.pointerId, next);
    const stage = e.currentTarget.clientWidth;
    const share = map.size || 1; // to fingre: midtpunktet flytter seg halvparten
    const dist = (p: { x: number; y: number }) => (other ? Math.hypot(p.x - other.x, p.y - other.y) : 0);
    const factor = other && dist(prev) > 0 ? dist(next) / dist(prev) : 1;
    change((next.x - prev.x) / stage / share, (next.y - prev.y) / stage / share, factor);
  }

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => void pointers.current.delete(e.pointerId);

  function onKeyDown(e: KeyboardEvent) {
    const step = 0.03;
    const move: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    const m = move[e.key];
    if (!m) return;
    e.preventDefault();
    change(...m);
  }

  async function save() {
    setError("");
    setSaving(true);
    try {
      await saveProfilePhoto({ image: cropPhoto(imgRef.current!, crop), source, crop });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
      setSaving(false);
    }
  }

  return (
    <Dialog
      label="Profilbilde"
      title="Juster utsnitt"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--secondary" onClick={onClose} disabled={saving}>
            Avbryt
          </button>
          <button type="button" className="btn btn--primary" onClick={save} disabled={saving || !size}>
            {saving ? "Lagrer" : "Lagre"}
          </button>
        </>
      }
    >
      <div
        className="crop"
        tabIndex={0}
        role="group"
        aria-label="Utsnitt. Dra bildet, eller bruk piltastene."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
      >
        <img
          ref={imgRef}
          src={source}
          alt=""
          draggable={false}
          onLoad={(e) => {
            const { naturalWidth: nw, naturalHeight: nh } = e.currentTarget;
            setSize({ w: nw, h: nh });
            setCrop((c) => clampCrop(c, nw, nh));
          }}
          style={{
            visibility: size ? "visible" : "hidden",
            width: `${r.x * 100}%`,
            height: `${r.y * 100}%`,
            left: `${50 - crop.x * r.x * 100}%`,
            top: `${50 - crop.y * r.y * 100}%`,
          }}
        />
        <span className="crop__circle" aria-hidden="true" />
      </div>
      <Field label="Zoom" htmlFor="crop-zoom">
        <input
          id="crop-zoom"
          className="range"
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={crop.zoom}
          onChange={(e) => {
            const zoom = Number(e.target.value);
            setCrop((c) => clampCrop({ ...c, zoom }, w, h));
          }}
        />
      </Field>
      <p className="t-body-sm muted">Dra i bildet for å flytte det. Det som er inni sirkelen vises.</p>
      {error && (
        <p className="form-error" role="alert">
          <AlertCircle size={16} strokeWidth={1.75} /> {error}
        </p>
      )}
    </Dialog>
  );
}
