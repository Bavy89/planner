import { doc, onSnapshot } from "firebase/firestore";
import { ArrowLeft, Check, Mail, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { AppointmentDialog } from "../components/AppointmentDialog";
import { CustomerDialog } from "../components/CustomerDialog";
import { deleteCustomer, errorMessage, updateCustomer, useCustomerAppointments, useCustomerEmails } from "../data/api";
import type { Appointment, Customer } from "../data/types";
import { db } from "../firebase";
import { fmt } from "../lib/dates";
import { AppointmentCard } from "./Dashboard";

export function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [customer, setCustomer] = useState<Customer | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState<Appointment | "new" | null>(null);
  const [notes, setNotes] = useState("");
  const [notesSaved, setNotesSaved] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!id) return;
    return onSnapshot(
      doc(db, "customers", id),
      (s) => {
        const x = s.data();
        const c = x ? ({ id: s.id, name: "", email: "", phone: "", vehicle: "", notes: "", ...x } as Customer) : null;
        setCustomer(c);
        if (c) setNotes((prev) => (prev === "" || !s.metadata.hasPendingWrites ? c.notes : prev));
      },
      () => setCustomer(null),
    );
  }, [id]);

  const appts = useCustomerAppointments(id);
  const emails = useCustomerEmails(id);

  if (customer === undefined) return <div className="center-fill">Laster</div>;
  if (customer === null)
    return (
      <div className="center-fill stack" style={{ justifyItems: "center" }}>
        <p>Fant ikke kunden.</p>
        <Link to="/kunder">Til kunder</Link>
      </div>
    );

  const now = new Date();
  const upcoming = appts.data.filter((a) => a.end >= now).reverse();
  const past = appts.data.filter((a) => a.end < now);

  async function saveNotes() {
    setError("");
    try {
      await updateCustomer(customer!.id, { notes: notes.trim() });
      setNotesSaved(true);
      setTimeout(() => setNotesSaved(false), 2000);
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function remove() {
    setError("");
    setDeleting(true);
    try {
      await deleteCustomer(customer!.id);
      navigate("/kunder");
    } catch (e) {
      setError(errorMessage(e));
      setDeleting(false);
    }
  }

  return (
    <>
      <header className="page-header">
        <div className="page-header__titles">
          <Link to="/kunder" className="t-label row" style={{ gap: 4 }}>
            <ArrowLeft size={14} strokeWidth={1.75} /> Kunder
          </Link>
          <h1 className="t-heading-lg">{customer.name}</h1>
        </div>
        <div className="row wrap">
          <button type="button" className="btn btn--secondary" onClick={() => setEditing(true)}>
            <Pencil size={20} strokeWidth={1.75} /> Rediger
          </button>
          <button type="button" className="btn btn--primary" onClick={() => setOpen("new")}>
            <Plus size={20} strokeWidth={1.75} /> Ny avtale
          </button>
        </div>
      </header>

      <div className="grid-2">
        <div className="stack-lg">
          <section className="panel" aria-labelledby="info-h">
            <h2 id="info-h" className="t-heading-md">
              Kontakt
            </h2>
            <dl className="detail-list">
              <dt>Telefon</dt>
              <dd>
                {customer.phone ? (
                  <a href={`tel:${customer.phone.replace(/\s/g, "")}`} className="row" style={{ gap: 8 }}>
                    <Phone size={16} strokeWidth={1.75} /> {customer.phone}
                  </a>
                ) : (
                  <span className="muted">–</span>
                )}
              </dd>
              <dt>E-post</dt>
              <dd>{customer.email || <span className="muted">–</span>}</dd>
              <dt>Bil</dt>
              <dd>{customer.vehicle || <span className="muted">–</span>}</dd>
            </dl>
          </section>

          <section className="panel" aria-labelledby="notes-h">
            <div className="panel__head">
              <h2 id="notes-h" className="t-heading-md">
                Notater
              </h2>
              {notesSaved && (
                <span className="t-body-sm row" style={{ gap: 4 }} role="status">
                  <Check size={16} strokeWidth={1.75} className="text-success" /> Lagret
                </span>
              )}
            </div>
            <label htmlFor="cust-notes-inline" className="sr-only">
              Notater
            </label>
            <textarea
              id="cust-notes-inline"
              className="textarea"
              style={{ minHeight: 180 }}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Skriv notater om kunden"
              maxLength={20000}
            />
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn btn--secondary" onClick={saveNotes} disabled={notes.trim() === customer.notes}>
                Lagre
              </button>
            </div>
            {error && <p className="form-error">{error}</p>}
          </section>

          {profile?.role === "admin" && (
            <section className="panel">
              {confirmDelete ? (
                <div className="row-between wrap">
                  <span className="t-body">Slette kunden? Avtalene beholdes, og kunden ligger i Slettet i 7 dager.</span>
                  <div className="row">
                    <button type="button" className="btn btn--secondary" onClick={() => setConfirmDelete(false)}>
                      Avbryt
                    </button>
                    <button type="button" className="btn btn--danger" disabled={deleting} onClick={remove}>
                      <Trash2 size={20} strokeWidth={1.75} /> {deleting ? "Sletter" : "Slett"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="row-between">
                  <span className="t-body-sm muted">Kun administratorer kan slette kunder.</span>
                  <button type="button" className="btn btn--danger" onClick={() => setConfirmDelete(true)}>
                    <Trash2 size={20} strokeWidth={1.75} /> Slett kunde
                  </button>
                </div>
              )}
            </section>
          )}
        </div>

        <div className="stack-lg">
          <section className="panel" aria-labelledby="appts-h">
            <h2 id="appts-h" className="t-heading-md">
              Avtaler
            </h2>
            <div className="stack">
              <span className="t-label">Kommende</span>
              {upcoming.length === 0 ? (
                <p className="empty">Ingen kommende avtaler.</p>
              ) : (
                upcoming.map((a) => <AppointmentCard key={a.id} a={a} showDate onClick={() => setOpen(a)} />)
              )}
            </div>
            {past.length > 0 && (
              <div className="stack">
                <span className="t-label">Tidligere</span>
                {past.map((a) => (
                  <AppointmentCard key={a.id} a={a} showDate onClick={() => setOpen(a)} />
                ))}
              </div>
            )}
          </section>

          <section className="panel" aria-labelledby="emails-h">
            <h2 id="emails-h" className="t-heading-md">
              Sendte e-poster
            </h2>
            {emails.data.length === 0 ? (
              <p className="empty">Ingen e-poster sendt.</p>
            ) : (
              <div className="stack">
                {emails.data.map((m) => (
                  <div key={m.id} className="card">
                    <span className="card__title row" style={{ gap: 8 }}>
                      <Mail size={16} strokeWidth={1.75} className="muted" /> {m.subject}
                    </span>
                    <span className="card__meta">
                      {m.sentAt ? fmt(m.sentAt, "d. MMM yyyy 'kl.' HH:mm") : "Sender"} · {m.sentByName} · {m.to}
                      {m.cc && ` · Kopi: ${m.cc}`}
                      {m.bcc && ` · Blindkopi: ${m.bcc}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {editing && <CustomerDialog customer={customer} onClose={() => setEditing(false)} />}
      {open && (
        <AppointmentDialog
          appointment={open === "new" ? undefined : (appts.data.find((x) => x.id === open.id) ?? open)}
          initialCustomerId={customer.id}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
