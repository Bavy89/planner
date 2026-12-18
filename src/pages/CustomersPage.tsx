import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CustomerDialog } from "../components/CustomerDialog";
import { useAppointments, useCustomers } from "../data/api";
import { fmt } from "../lib/dates";
import { addDays, startOfDay } from "date-fns";

export function CustomersPage() {
  const customers = useCustomers();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);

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
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Navn</th>
                  <th scope="col">Telefon</th>
                  <th scope="col">E-post</th>
                  <th scope="col">Bil</th>
                  <th scope="col">Neste avtale</th>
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
                      <td className="muted-cell">{c.phone || "–"}</td>
                      <td className="muted-cell">{c.email || "–"}</td>
                      <td className="muted-cell">{c.vehicle || "–"}</td>
                      <td className={next ? "" : "muted-cell"}>{next ? fmt(next, "d. MMM 'kl.' HH:mm") : "–"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {creating && <CustomerDialog onClose={() => setCreating(false)} onCreated={(id) => navigate(`/kunder/${id}`)} />}
    </>
  );
}
