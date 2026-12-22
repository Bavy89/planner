import { doc, getDoc } from "firebase/firestore";
import { AlertCircle, Check, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { errorMessage, sendAppointmentEmail } from "../data/api";
import type { Appointment } from "../data/types";
import { db } from "../firebase";
import { Dialog } from "./Dialog";
import { Field } from "./Field";
import { mergeRecipients, RECIPIENT_RE, RecipientField } from "./RecipientField";

const MAX_RECIPIENTS = 20;
/** Maks lengde på serveren, inkludert signatur. */
const MAX_MESSAGE = 4000;

export function SendEmailDialog({ appointment: a, onClose }: { appointment: Appointment; onClose: () => void }) {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(!!a.customerId);
  const [missingEmail, setMissingEmail] = useState(false);
  const [to, setTo] = useState<string[]>([]);
  const [cc, setCc] = useState<string[]>([]);
  const [bcc, setBcc] = useState<string[]>([]);
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const signature = profile?.signature.trim() ?? "";
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  useEffect(() => {
    if (!a.customerId) return;
    let active = true;
    const done = (email: string) => {
      if (!active) return;
      if (email) setTo((prev) => mergeRecipients([email], prev));
      setMissingEmail(!email);
      setLoading(false);
    };
    getDoc(doc(db, "customers", a.customerId)).then(
      (s) => done(((s.data()?.email as string | undefined) ?? "").trim()),
      () => done(""),
    );
    return () => {
      active = false;
    };
  }, [a.customerId]);

  async function send() {
    setError("");
    const all = [...to, ...cc, ...bcc];
    const invalid = all.find((e) => !RECIPIENT_RE.test(e));
    if (invalid) return setError(`Ugyldig e-postadresse: ${invalid}`);
    if (to.length === 0) return setError("Legg til minst én mottaker i Til-feltet.");
    if (all.length > MAX_RECIPIENTS) return setError(`Du kan sende til maks ${MAX_RECIPIENTS} mottakere om gangen.`);
    setSending(true);
    try {
      const res = await sendAppointmentEmail({ appointmentId: a.id, to, cc, bcc, subject: subject.trim(), message: signature ? `${message.trim()}\n\n${signature}` : message.trim() });
      setSentTo([...res.to, ...res.cc, ...res.bcc].join(", "));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  if (sentTo) {
    return (
      <Dialog label="E-post" title="Sendt" onClose={onClose} footer={<button className="btn btn--secondary" onClick={onClose}>Lukk</button>}>
        <div className="notice">
          <Check size={20} strokeWidth={1.75} className="text-success" />
          <p className="t-body" style={{ minWidth: 0, overflowWrap: "anywhere" }}>E-posten er sendt til {sentTo}.</p>
        </div>
      </Dialog>
    );
  }

  const noMessage = message.trim().length === 0;

  return (
    <Dialog
      label="E-post til kunde"
      title={a.customerName}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Avbryt
          </button>
          <button type="button" className="btn btn--primary" onClick={send} disabled={sending || loading || noMessage}>
            <Send size={20} strokeWidth={1.75} /> {sending ? "Sender" : "Send"}
          </button>
        </>
      }
    >
      <div className="mail-fields">
        <RecipientField
          id="email-to"
          label="Til"
          value={to}
          onChange={setTo}
          placeholder={loading ? "Henter" : undefined}
          action={
            (!showCc || !showBcc) && (
              <div className="mail-fields__toggles">
                {!showCc && (
                  <button type="button" onClick={() => setShowCc(true)}>
                    Kopi
                  </button>
                )}
                {!showBcc && (
                  <button type="button" onClick={() => setShowBcc(true)}>
                    Blindkopi
                  </button>
                )}
              </div>
            )
          }
        />
        {showCc && <RecipientField id="email-cc" label="Kopi" value={cc} onChange={setCc} autoFocus />}
        {showBcc && <RecipientField id="email-bcc" label="Blindkopi" value={bcc} onChange={setBcc} autoFocus />}
        <div className="mail-fields__row mail-fields__row--subject">
          <label className="mail-fields__label" htmlFor="email-subject">
            Emne
          </label>
          <input
            id="email-subject"
            className="recipients__input"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="F.eks. Avtale hos Bilgarasjen"
            maxLength={200}
          />
        </div>
      </div>
      {missingEmail && to.length === 0 && (
        <p className="t-body-sm muted">Kunden er ikke registrert med e-post. Skriv inn en adresse i Til-feltet.</p>
      )}
      <Field label="Melding" htmlFor="email-msg">
        <textarea
          id="email-msg"
          className="textarea"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Skriv meldingen til kunden."
          rows={10}
          maxLength={MAX_MESSAGE - (signature ? signature.length + 2 : 0)}
        />
      </Field>
      <div className="field">
        <span className="t-label">Signatur</span>
        {signature || profile?.signatureLogo ? (
          <div className="signature-preview">
            {signature && <p>{signature}</p>}
            {profile?.signatureLogo && <img src={profile.signatureLogo} alt="Logo" className="signature-logo" />}
          </div>
        ) : (
          <p className="t-body-sm muted">
            Du har ingen signatur ennå. <Link to="/profil">Legg den til på profilen din</Link>
          </p>
        )}
      </div>
      {error && (
        <p className="form-error" role="alert">
          <AlertCircle size={16} strokeWidth={1.75} /> {error}
        </p>
      )}
    </Dialog>
  );
}
