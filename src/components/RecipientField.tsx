import { X } from "lucide-react";
import { useState, type ReactNode } from "react";

/** Samme regel som i api/send-appointment-email.ts. */
export const RECIPIENT_RE = /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/;

/** Deler opp innlimt/skrevet tekst: «a@b.no, Kari <kari@b.no>; c@d.no». */
export function parseRecipients(text: string): string[] {
  return text
    .split(/[,;\n]+/)
    .flatMap((part) => {
      const m = /<([^<>]+)>/.exec(part);
      return m ? [m[1]!.trim()] : part.trim().split(/\s+/);
    })
    .filter(Boolean);
}

/** Legger til adresser uten duplikater (store/små bokstaver regnes som like). */
export function mergeRecipients(list: string[], added: string[]): string[] {
  const seen = new Set<string>();
  return [...list, ...added].filter((e) => {
    const k = e.toLowerCase();
    return !seen.has(k) && !!seen.add(k);
  });
}

interface Props {
  id: string;
  label: string;
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  autoFocus?: boolean;
  /** Vises til høyre på linjen. */
  action?: ReactNode;
}

/** Linje i mail-fields med flere mottakere. Klikk på en adresse for å redigere den. */
export function RecipientField({ id, label, value, onChange, placeholder, autoFocus, action }: Props) {
  const [draft, setDraft] = useState("");

  function commit(text: string, base = value) {
    setDraft("");
    const added = parseRecipients(text);
    if (added.length || base !== value) onChange(mergeRecipients(base, added));
  }

  function edit(address: string) {
    // En halvskrevet adresse tas vare på før en annen åpnes for redigering.
    commit(draft, value.filter((e) => e !== address));
    setDraft(address);
    document.getElementById(id)?.focus();
  }

  return (
    <div className="mail-fields__row">
      <label className="mail-fields__label" htmlFor={id}>
        {label}
      </label>
      <div className="recipients" onClick={(e) => e.target === e.currentTarget && document.getElementById(id)?.focus()}>
        {value.map((address) => {
          const valid = RECIPIENT_RE.test(address);
          return (
            <span key={address} className={`recipients__chip${valid ? "" : " is-invalid"}`}>
              <button
                type="button"
                className="recipients__edit"
                // Beholder fokus, slik at blur ikke rekker å endre listen før klikket.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => edit(address)}
                aria-label={`Rediger ${address}${valid ? "" : " (ugyldig adresse)"}`}
              >
                {address}
              </button>
              <button
                type="button"
                className="recipients__remove"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(value.filter((e) => e !== address));
                  document.getElementById(id)?.focus();
                }}
                aria-label={`Fjern ${address}`}
              >
                <X size={14} strokeWidth={1.75} />
              </button>
            </span>
          );
        })}
        <input
          id={id}
          className="recipients__input"
          type="text"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus={autoFocus}
          value={draft}
          placeholder={value.length ? undefined : placeholder}
          onChange={(e) => {
            const text = e.target.value;
            if (/[,;]/.test(text) || (/\s$/.test(text) && RECIPIENT_RE.test(text.trim()))) commit(text);
            else setDraft(text);
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text");
            if (!/[,;\n<]/.test(text)) return;
            e.preventDefault();
            commit(`${draft}\n${text}`);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit(draft);
            } else if (e.key === "Backspace" && !draft && value.length) {
              e.preventDefault();
              edit(value[value.length - 1]!);
            }
          }}
          onBlur={() => commit(draft)}
        />
      </div>
      {action}
    </div>
  );
}
