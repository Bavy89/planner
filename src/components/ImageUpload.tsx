import { AlertCircle, Trash2, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { errorMessage } from "../data/api";

interface Props {
  /** «logo» eller «bilde», brukt i knappetekstene. */
  noun: string;
  hasImage: boolean;
  /** Godtatte MIME-typer, og navnene som vises i feilmeldingen. */
  accept: string;
  formats: string;
  /** Skalerer filen til en data-URL. */
  convert: (file: File) => Promise<string>;
  /** Lagrer data-URL-en, eller fjerner bildet ved tom streng. */
  save: (image: string) => Promise<unknown>;
  /** Id på filfeltet, så andre elementer kan åpne filvelgeren. */
  inputId?: string;
}

/** Knapper for å laste opp, bytte og fjerne et bilde. */
export function ImageUpload({ noun, hasImage, accept, formats, convert, save, inputId }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function store(image: string) {
    setBusy(true);
    try {
      await save(image);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // samme fil kan velges på nytt
    if (!file) return;
    setError("");
    let image: string;
    try {
      image = await convert(file);
    } catch {
      setError(`Kunne ikke lese bildet. Bruk ${formats}.`);
      return;
    }
    await store(image);
  }

  return (
    <>
      <input id={inputId} ref={fileRef} type="file" accept={accept} onChange={pick} hidden aria-label={`Velg ${noun}`} />
      <div className="row wrap">
        <button type="button" className="btn btn--secondary" onClick={() => fileRef.current?.click()} disabled={busy}>
          <Upload size={13} strokeWidth={2.25} />
          {busy ? "Lagrer" : `${hasImage ? "Bytt" : "Last opp"} ${noun}`}
        </button>
        {hasImage && (
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => {
              setError("");
              void store("");
            }}
            disabled={busy}
          >
            <Trash2 size={20} strokeWidth={1.75} /> Fjern
          </button>
        )}
      </div>
      {error && (
        <p className="form-error" role="alert">
          <AlertCircle size={16} strokeWidth={1.75} /> {error}
        </p>
      )}
    </>
  );
}
