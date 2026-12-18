import { AlertCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { createCustomer, errorMessage, updateCustomer } from "../data/api";
import type { Customer } from "../data/types";
import { Dialog } from "./Dialog";
import { Field } from "./Field";

interface Props {
  customer?: Customer;
  onClose: () => void;
  onCreated?: (id: string) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function CustomerDialog({ customer: c, onClose, onCreated }: Props) {
  const [name, setName] = useState(c?.name ?? "");
  const [email, setEmail] = useState(c?.email ?? "");
  const [phone, setPhone] = useState(c?.phone ?? "");
  const [vehicle, setVehicle] = useState(c?.vehicle ?? "");
  const [notes, setNotes] = useState(c?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Skriv inn navn.");
    if (email.trim() && !EMAIL_RE.test(email.trim())) return setError("Ugyldig e-postadresse.");
    const input = { name: name.trim(), email: email.trim(), phone: phone.trim(), vehicle: vehicle.trim(), notes: notes.trim() };
    setSaving(true);
    try {
      if (c) {
        await updateCustomer(c.id, input);
        onClose();
      } else {
        const id = await createCustomer(input);
        onCreated?.(id);
        onClose();
      }
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Dialog label={c ? "Rediger" : "Ny kunde"} title={c ? c.name : "Opprett kunde"} onClose={onClose}>
      <form className="stack-lg" onSubmit={submit} noValidate>
        <Field label="Navn" htmlFor="cust-name">
          <input id="cust-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} autoComplete="off" required />
        </Field>
        <div className="field-row">
          <Field label="E-post" htmlFor="cust-email">
            <input id="cust-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
          </Field>
          <Field label="Telefon" htmlFor="cust-phone">
            <input id="cust-phone" type="tel" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="off" />
          </Field>
        </div>
        <Field label="Bil / regnr." htmlFor="cust-vehicle">
          <input id="cust-vehicle" className="input" value={vehicle} onChange={(e) => setVehicle(e.target.value)} placeholder="F.eks. VW Golf, EK 12345" />
        </Field>
        <Field label="Notater" htmlFor="cust-notes">
          <textarea id="cust-notes" className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={20000} />
        </Field>
        {error && (
          <p className="form-error" role="alert">
            <AlertCircle size={16} strokeWidth={1.75} /> {error}
          </p>
        )}
        <div className="dialog__foot">
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            Avbryt
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? "Lagrer" : c ? "Lagre" : "Opprett"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
