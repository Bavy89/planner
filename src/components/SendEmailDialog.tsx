import { doc, getDoc } from "firebase/firestore";
import { AlertCircle, Check, Info, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { errorMessage, sendAppointmentEmail } from "../data/api";
import type { Appointment } from "../data/types";
import { db } from "../firebase";
import { cap, fmt, timeRange } from "../lib/dates";
import { Dialog } from "./Dialog";
import { Field } from "./Field";

export function SendEmailDialog({ appointment: a, onClose }: { appointment: Appointment; onClose: () => void }) {
  const [to, setTo] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  useEffect(() => {
    if (!a.customerId) return;
    getDoc(doc(db, "customers", a.customerId)).then(
      (s) => setTo((s.data()?.email as string | undefined) ?? ""),
      () => setTo(""),
    );
  }, [a.customerId]);

  async function send() {
    setError("");
    setSending(true);
    try {
      const res = await sendAppointmentEmail(a.id, message.trim());
      setSentTo(res.to);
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
          <p className="t-body">E-posten er sendt til {sentTo}.</p>
        </div>
      </Dialog>
    );
  }

  const missingEmail = to === "";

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
          <button type="button" className="btn btn--primary" onClick={send} disabled={sending || !to}>
            <Send size={20} strokeWidth={1.75} /> {sending ? "Sender" : "Send"}
          </button>
        </>
      }
    >
      <dl className="detail-list">
        <dt>Til</dt>
        <dd>{to === null ? <span className="muted">Henter</span> : to || <span className="text-danger">Mangler e-post</span>}</dd>
        <dt>Avtale</dt>
        <dd>{a.title}</dd>
        <dt>Tid</dt>
        <dd>
          {cap(fmt(a.start, "EEEE d. MMMM"))}, {timeRange(a.start, a.end)}
        </dd>
      </dl>
      <Field label="Melding (valgfritt)" htmlFor="email-msg">
        <textarea
          id="email-msg"
          className="textarea"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="F.eks. Husk å ta med vognkort."
          maxLength={4000}
        />
      </Field>
      <div className="notice">
        <Info size={20} strokeWidth={1.75} className="muted" />
        <p className="t-body-sm muted">
          Kunden får en bekreftelse med dato, tid og hva avtalen gjelder. Systemet sender kun e-post ut og tar ikke imot svar.
        </p>
      </div>
      {missingEmail && (
        <p className="form-error" role="alert">
          <AlertCircle size={16} strokeWidth={1.75} /> Legg inn e-postadresse på kunden først.
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          <AlertCircle size={16} strokeWidth={1.75} /> {error}
        </p>
      )}
    </Dialog>
  );
}
