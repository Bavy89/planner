import { AlertCircle, Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { CustomerDialog } from "../components/CustomerDialog";
import { Dialog } from "../components/Dialog";
import { deleteCustomer, errorMessage, useAppointments, useCustomers } from "../data/api";
import type { Customer } from "../data/types";
import { fmt } from "../lib/dates";
import { addDays, startOfDay } from "date-fns";

export function CustomersPage() {
  const customers = useCustomers();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin"; // jf. firestore.rules
  const [confirmDelete, setConfirmDelete] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function remove(c: Customer) {
    setError("");
    setDeleting(true);
    try {
      await deleteCustomer(c.id);
      setConfirmDelete(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setDeleting(false);
    }
  }

  const today = useMemo(() => startOfDay(new Date()), []);
  const upcoming = useAppointments(today, addDays(today, 180));
  const nextByCustomer = useMemo(() => {
    const m = new Map<string, Date>();
    for (const a of upcoming.data) if (a.customerId && !m.has(a.customerId) && a.end >= new Date()) m.set(a.customerId, a.start);
    return m;
  }, [upcoming.data]);

  const term = q.trim().toLowerCase();
  const rows = term
    ? customers.data.filter((c) => [c.name, c.email, c.phone, c.vehicle].some((v) => v.toLowerCase().includes(term)))
    : customers.data;

  return (
    <>
      <header className="page-header">
        <div className="page-header__titles">
          <span className="t-label">{customers.data.length} kunder</span>
          <h1 className="t-heading-lg">Kunder</h1>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setCreating(true)}>
          <Plus size={20} strokeWidth={1.75} /> Ny kunde
        </button>
      </header>

      <section className="panel">
        <div className="search" style={{ maxWidth: 360 }}>
          <Search size={20} strokeWidth={1.75} />
          <label htmlFor="cust-search" className="sr-only">
            Søk
          </label>
          <input id="cust-search" className="input" placeholder="Søk navn, telefon, e-post eller bil" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {customers.loading ? (
          <p className="muted">Laster</p>
        ) : rows.length === 0 ? (
          <p className="empty">{term ? "Ingen treff." : "Ingen kunder ennå. Opprett den første."}</p>
        ) : (
          <div className="table-wrap">
            <table className="table table--stack">
              <thead>
                <tr>
                  <th scope="col">Navn</th>
                  <th scope="col">Telefon</th>
                  <th scope="col">E-post</th>
                  <th scope="col">Bil</th>
                  <th scope="col">Neste avtale</th>
                  {isAdmin && (
                    <th scope="col">
                      <span className="sr-only">Handlinger</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const next = nextByCustomer.get(c.id);
                  return (
                    <tr key={c.id} className="is-clickable" onClick={() => navigate(`/kunder/${c.id}`)}>
                      <td>
                        <a
                          href={`/kunder/${c.id}`}
                          style={{ color: "inherit" }}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/kunder/${c.id}`);
                          }}
                        >
                          {c.name}
                        </a>
                      </td>
                      <td className="muted-cell" data-label="Telefon">{c.phone || "–"}</td>
                      <td className="muted-cell" data-label="E-post">{c.email || "–"}</td>
                      <td className="muted-cell" data-label="Bil">{c.vehicle || "–"}</td>
                      <td className={next ? "" : "muted-cell"} data-label="Neste avtale">{next ? fmt(next, "d. MMM 'kl.' HH:mm") : "–"}</td>
                      {isAdmin && (
                        <td className="table__corner" style={{ width: 40, paddingTop: 4, paddingBottom: 4 }} onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="btn btn--ghost btn--icon"
                            style={{ color: "var(--danger)" }}
                            aria-label={`Slett ${c.name}`}
                            title="Slett kunde"
                            onClick={() => {
                              setError("");
                              setConfirmDelete(c);
                            }}
                          >
                            <X size={20} strokeWidth={1.75} />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {creating && <CustomerDialog onClose={() => setCreating(false)} onCreated={(id) => navigate(`/kunder/${id}`)} />}
      {confirmDelete && (
        <Dialog
          label="Slett kunde"
          title={confirmDelete.name}
          onClose={() => (deleting ? undefined : setConfirmDelete(null))}
          footer={
            <>
              <button type="button" className="btn btn--secondary" disabled={deleting} onClick={() => setConfirmDelete(null)}>
                Avbryt
              </button>
              <button type="button" className="btn btn--danger" disabled={deleting} onClick={() => remove(confirmDelete)}>
                {deleting ? "Sletter" : "Slett kunde"}
              </button>
            </>
          }
        >
          <p className="t-body">
            <strong>Er du sikker på at du vil slette kunden?</strong>
          </p>
          <p className="t-body">
            {confirmDelete.name} ligger i Slettet i 7 dager og kan gjenopprettes derfra. Deretter slettes kontaktinfo og notater for godt.
            Avtalene blir værende i kalenderen.
          </p>
          {nextByCustomer.has(confirmDelete.id) && (
            <p className="t-body">
              Kunden har en kommende avtale {fmt(nextByCustomer.get(confirmDelete.id)!, "d. MMMM 'kl.' HH:mm")}.
            </p>
          )}
          {error && (
            <p className="form-error" role="alert">
              <AlertCircle size={16} strokeWidth={1.75} /> {error}
            </p>
          )}
        </Dialog>
      )}
    </>
  );
}
