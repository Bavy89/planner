import { AlertCircle, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import { errorMessage, listTrash, restoreFromTrash } from "../data/api";
import type { TrashItem } from "../data/types";
import { fmt } from "../lib/dates";

function details(it: TrashItem): string {
  if (it.kind === "customer") return it.vehicle;
  return [it.start && fmt(new Date(it.start), "d. MMM yyyy 'kl.' HH:mm"), it.customerName].filter(Boolean).join(" · ");
}

function timeLeft(expiresAt: number): string {
  const days = Math.ceil((expiresAt - Date.now()) / 86_400_000);
  return days <= 1 ? "Under 1 dag" : `${days} dager`;
}

export function TrashPage() {
  const { profile } = useAuth();
  const [items, setItems] = useState<TrashItem[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    listTrash()
      .then((r) => active && setItems(r.items))
      .catch((e) => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, []);

  async function restore(it: TrashItem) {
    setError("");
    setBusy(it.id);
    try {
      await restoreFromTrash(it.kind, it.id);
      setItems((list) => list?.filter((x) => x !== it) ?? null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <header className="page-header">
        <div className="page-header__titles">
          <span className="t-label">Kunder og avtaler</span>
          <h1 className="t-heading-lg">Slettet</h1>
        </div>
      </header>

      <section className="panel">
        <p className="t-body-sm muted">Slettede avtaler og kunder fjernes automatisk etter 7 dager.</p>
        {error && (
          <p className="form-error" role="alert">
            <AlertCircle size={16} strokeWidth={1.75} /> {error}
          </p>
        )}
        {!items ? (
          !error && <p className="muted">Laster</p>
        ) : items.length === 0 ? (
          <p className="empty">Ingenting er slettet de siste 7 dagene.</p>
        ) : (
          <div className="table-wrap">
            <table className="table table--stack">
              <thead>
                <tr>
                  <th scope="col">Navn</th>
                  <th scope="col">Type</th>
                  <th scope="col">Detaljer</th>
                  <th scope="col">Slettet av</th>
                  <th scope="col">Tid igjen</th>
                  <th scope="col">
                    <span className="sr-only">Handlinger</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={`${it.kind}_${it.id}`}>
                    <td>{it.title}</td>
                    <td className="muted-cell" data-label="Type">{it.kind === "customer" ? "Kunde" : "Avtale"}</td>
                    <td className="muted-cell" data-label="Detaljer">{details(it) || "–"}</td>
                    <td className="muted-cell" data-label="Slettet av">{it.deletedByName || "–"}</td>
                    <td className="muted-cell" data-label="Tid igjen">{timeLeft(it.expiresAt)}</td>
                    <td className="table__actions">
                      {(it.kind === "appointment" || profile?.role === "admin") && (
                        <button type="button" className="btn btn--secondary" disabled={!!busy} onClick={() => restore(it)} aria-label={`Gjenopprett ${it.title}`}>
                          <RotateCcw size={16} strokeWidth={1.75} /> {busy === it.id ? "Gjenoppretter" : "Gjenopprett"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
