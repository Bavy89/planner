import { addDays, addHours, isSameDay, startOfDay } from "date-fns";
import { AlertCircle, Mail, Pencil, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import {
  createAppointment,
  createCustomer,
  deleteAppointment,
  errorMessage,
  updateAppointment,
  useCustomers,
  useUsers,
  type AppointmentInput,
} from "../data/api";
import { APPOINTMENT_TYPES, typeLabel, type Appointment, type AppointmentType } from "../data/types";
import { cap, fmt, fromInputs, timeRange, toDateInput, toTimeInput } from "../lib/dates";
import { Dialog } from "./Dialog";
import { Field, Select } from "./Field";
import { SendEmailDialog } from "./SendEmailDialog";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  appointment?: Appointment;
  initialStart?: Date;
  initialCustomerId?: string;
  onClose: () => void;
}

export function AppointmentDialog({ appointment, initialStart, initialCustomerId, onClose }: Props) {
  const [editing, setEditing] = useState(!appointment);
  const [emailing, setEmailing] = useState(false);

  if (emailing && appointment) {
    return <SendEmailDialog appointment={appointment} onClose={() => setEmailing(false)} />;
  }
  if (appointment && !editing) {
    return (
      <AppointmentView
        appointment={appointment}
        onEdit={() => setEditing(true)}
        onEmail={() => setEmailing(true)}
        onClose={onClose}
      />
    );
  }
  return (
    <AppointmentForm
      appointment={appointment}
      initialStart={initialStart}
      initialCustomerId={initialCustomerId}
      onCancel={appointment ? () => setEditing(false) : onClose}
      onSaved={onClose}
    />
  );
}

function AppointmentView({
  appointment: a,
  onEdit,
  onEmail,
  onClose,
}: {
  appointment: Appointment;
  onEdit: () => void;
  onEmail: () => void;
  onClose: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setError("");
    setDeleting(true);
    try {
      await deleteAppointment(a.id);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
      setDeleting(false);
    }
  }

  return (
    <Dialog
      label={typeLabel(a.type)}
      title={a.title}
      onClose={onClose}
      footer={
        confirmDelete ? (
          <>
            <span className="t-body muted" style={{ alignSelf: "center" }}>
              Slette avtalen?
            </span>
            <span className="spacer" />
            <button type="button" className="btn btn--secondary" onClick={() => setConfirmDelete(false)}>
              Avbryt
            </button>
            <button type="button" className="btn btn--danger" disabled={deleting} onClick={remove}>
              <Trash2 size={20} strokeWidth={1.75} /> {deleting ? "Sletter" : "Slett"}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn--danger btn--icon" aria-label="Slett avtale" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={20} strokeWidth={1.75} />
            </button>
            <span className="spacer" />
            <button type="button" className="btn btn--secondary" onClick={onEdit}>
              <Pencil size={20} strokeWidth={1.75} /> Rediger
            </button>
            {a.customerId && (
              <button type="button" className="btn btn--primary" onClick={onEmail}>
                <Mail size={20} strokeWidth={1.75} /> Send e-post
              </button>
            )}
          </>
        )
      }
    >
      <dl className="detail-list">
        <dt>Dato</dt>
        <dd>{cap(fmt(a.start, "EEEE d. MMMM yyyy"))}</dd>
        <dt>Tid</dt>
        <dd>{timeRange(a.start, a.end)}</dd>
        <dt>Kunde</dt>
        <dd>{a.customerId ? <Link to={`/kunder/${a.customerId}`}>{a.customerName}</Link> : <span className="muted">Ingen</span>}</dd>
        <dt>E-post</dt>
        <dd>{a.customerEmail || <span className="muted">Ingen</span>}</dd>
        <dt>Bil / regnr.</dt>
        <dd>{a.vehicle || <span className="muted">Ingen</span>}</dd>
        <dt>Ansvarlig</dt>
        <dd>{a.assignedName || <span className="muted">Ingen</span>}</dd>
        <dt>Notater</dt>
        <dd style={{ fontWeight: 400 }}>{a.notes || <span className="muted">Ingen</span>}</dd>
        <dt>Bekreftelse</dt>
        <dd className={a.lastEmailSentAt ? "" : "muted"}>
          {a.lastEmailSentAt ? `Sendt ${fmt(a.lastEmailSentAt, "d. MMM 'kl.' HH:mm")}` : "Ikke sendt"}
        </dd>
      </dl>
      {error && (
        <p className="form-error" role="alert">
          <AlertCircle size={16} strokeWidth={1.75} /> {error}
        </p>
      )}
    </Dialog>
  );
}

function AppointmentForm({
  appointment: a,
  initialStart,
  initialCustomerId,
  onCancel,
  onSaved,
}: {
  appointment?: Appointment;
  initialStart?: Date;
  initialCustomerId?: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { profile } = useAuth();
  const customers = useCustomers();
  const users = useUsers();

  const start0 = a?.start ?? initialStart ?? roundToNextHalfHour(new Date());
  // Nye avtaler sent på kvelden avsluttes senest ved midnatt.
  const oneHourLater = addHours(start0, 1);
  const end0 = a?.end ?? (isSameDay(start0, oneHourLater) ? oneHourLater : startOfDay(oneHourLater));

  const [title, setTitle] = useState(a?.title ?? "");
  const [type, setType] = useState<AppointmentType>(a?.type ?? "mote");
  const [date, setDate] = useState(toDateInput(start0));
  const [startTime, setStartTime] = useState(toTimeInput(start0));
  const [endTime, setEndTime] = useState(toTimeInput(end0));
  // Kunde: enten en valgt eksisterende (customerId satt) eller en ny som skrives inn.
  const [customerId, setCustomerId] = useState(a?.customerId ?? initialCustomerId ?? "");
  const [custName, setCustName] = useState(a?.customerName ?? "");
  const [custEmail, setCustEmail] = useState(a?.customerEmail ?? "");
  const [custVehicle, setCustVehicle] = useState(a?.vehicle ?? "");
  // Kundelisten kan komme etter at skjemaet er åpnet, så en valgt kunde leses alltid derfra.
  const linked = customers.data.find((c) => c.id === customerId);
  const [showSuggest, setShowSuggest] = useState(false);
  const [assignedTo, setAssignedTo] = useState(a ? (a.assignedTo ?? "") : (profile?.id ?? ""));
  const [notes, setNotes] = useState(a?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const term = custName.trim().toLowerCase();
  const suggestions =
    term.length >= 1 && !customerId
      ? customers.data
          .filter((c) => [c.name, c.phone, c.email, c.vehicle].some((v) => v.toLowerCase().includes(term)))
          .slice(0, 6)
      : [];

  function pickCustomer(c: (typeof customers.data)[number]) {
    setCustomerId(c.id);
    setCustName(c.name);
    setCustEmail(c.email);
    setCustVehicle(c.vehicle);
    setShowSuggest(false);
  }

  function clearCustomerLink() {
    // Når navnet endres manuelt, løsrives koblingen til eksisterende kunde.
    if (customerId) setCustomerId("");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const start = fromInputs(date, startTime);
    // Sluttid 00:00 betyr midnatt på slutten av dagen.
    const endInput = fromInputs(date, endTime);
    const end = endTime === "00:00" && startTime !== "00:00" ? addDays(endInput, 1) : endInput;
    if (!title.trim()) return setError("Skriv inn en tittel.");
    if (end < start) return setError("Sluttid må være etter starttid.");

    const name = custName.trim();
    const email = custEmail.trim();
    if (!customerId && email && !EMAIL_RE.test(email)) return setError("Ugyldig e-postadresse på kunden.");

    if (!customerId && !name && (email || custVehicle.trim())) return setError("Skriv inn navnet på kunden, ellers blir ikke e-post og bil lagret.");

    const user = users.data.find((u) => u.id === assignedTo);

    setSaving(true);
    try {
      // Finn/opprett kunde. Valgt eksisterende beholdes; ny kunde opprettes automatisk.
      let linkedId: string | null = null;
      let linkedName = "";
      if (customerId) {
        linkedId = customerId;
        linkedName = linked?.name ?? name;
      } else if (name) {
        linkedId = await createCustomer({ name, email, phone: "", vehicle: custVehicle.trim(), notes: "" });
        linkedName = name;
      }

      const input: AppointmentInput = {
        title: title.trim(),
        type,
        start,
        end,
        customerId: linkedId,
        customerName: linkedName,
        assignedTo: user ? user.id : null,
        assignedName: user?.name ?? "",
        notes: notes.trim(),
      };
      if (a) await updateAppointment(a.id, input);
      else await createAppointment(input);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Dialog label={a ? "Rediger" : "Ny avtale"} title={a ? a.title : "Opprett avtale"} onClose={onCancel}>
      <form className="stack-lg" onSubmit={submit} noValidate>
        <Field label="Tittel" htmlFor="appt-title">
          <input id="appt-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="F.eks. EU-kontroll" maxLength={200} required />
        </Field>
        <div className="field-row">
          <Field label="Type" htmlFor="appt-type">
            <Select id="appt-type" value={type} onChange={(e) => setType(e.target.value as AppointmentType)}>
              {APPOINTMENT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Dato" htmlFor="appt-date">
            <input id="appt-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
        </div>
        <div className="field-row">
          <Field label="Fra" htmlFor="appt-start">
            <input id="appt-start" type="time" step={900} className="input" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
          </Field>
          <Field label="Til" htmlFor="appt-end">
            <input id="appt-end" type="time" step={900} className="input" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
          </Field>
        </div>
        <Field label="Kunde" htmlFor="appt-customer">
          <div className="combo">
            <input
              id="appt-customer"
              className="input"
              value={linked?.name ?? custName}
              onChange={(e) => {
                setCustName(e.target.value);
                clearCustomerLink();
                setShowSuggest(true);
              }}
              onFocus={() => setShowSuggest(true)}
              onBlur={() => setTimeout(() => setShowSuggest(false), 120)}
              placeholder="Navn på kunden"
              autoComplete="off"
              maxLength={200}
            />
            {showSuggest && suggestions.length > 0 && (
              <ul className="combo__list" role="listbox">
                {suggestions.map((c) => (
                  <li key={c.id}>
                    <button type="button" className="combo__item" onMouseDown={(e) => e.preventDefault()} onClick={() => pickCustomer(c)}>
                      <span className="combo__name">{c.name}</span>
                      {(c.phone || c.vehicle) && <span className="combo__meta">{[c.phone, c.vehicle].filter(Boolean).join(" · ")}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {customerId ? (
            <span className="t-body-sm muted">Koblet til eksisterende kunde. Endre navnet for å lage en ny.</span>
          ) : custName.trim() ? (
            <span className="t-body-sm muted">Ny kunde – lagres automatisk når du oppretter avtalen.</span>
          ) : null}
        </Field>
        <div className="field-row">
          <Field label="E-post" htmlFor="appt-cust-email">
            <input
              id="appt-cust-email"
              type="email"
              className="input"
              value={linked?.email ?? custEmail}
              onChange={(e) => setCustEmail(e.target.value)}
              placeholder="For avtalebekreftelse"
              autoComplete="off"
              disabled={!!customerId}
            />
          </Field>
          <Field label="Bil / regnr." htmlFor="appt-cust-vehicle">
            <input
              id="appt-cust-vehicle"
              className="input"
              value={linked?.vehicle ?? custVehicle}
              onChange={(e) => setCustVehicle(e.target.value)}
              placeholder="F.eks. EK 12345"
              autoComplete="off"
              disabled={!!customerId}
            />
          </Field>
        </div>
        <Field label="Ansvarlig" htmlFor="appt-user">
          <Select id="appt-user" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)}>
            <option value="">Ingen</option>
            {users.data
              .filter((u) => u.active || u.id === assignedTo)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
          </Select>
          {assignedTo && <p className="t-body-sm muted">Får påminnelse på e-post 1 time før.</p>}
        </Field>
        <Field label="Notater" htmlFor="appt-notes">
          <textarea id="appt-notes" className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Hva gjelder avtalen" maxLength={20000} />
        </Field>
        {error && (
          <p className="form-error" role="alert">
            <AlertCircle size={16} strokeWidth={1.75} /> {error}
          </p>
        )}
        <div className="dialog__foot">
          <button type="button" className="btn btn--secondary" onClick={onCancel}>
            Avbryt
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? "Lagrer" : a ? "Lagre" : "Opprett"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function roundToNextHalfHour(d: Date): Date {
  const r = new Date(d);
  r.setSeconds(0, 0);
  const m = r.getMinutes();
  r.setMinutes(m < 30 ? 30 : 60);
  return r;
}
