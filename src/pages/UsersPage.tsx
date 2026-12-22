import { AlertCircle, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { Dialog } from "../components/Dialog";
import { Field, Select } from "../components/Field";
import { Avatar } from "../components/Avatar";
import { createUser, deleteUser, errorMessage, updateUser, useUsers } from "../data/api";
import type { Role, UserProfile } from "../data/types";

export function UsersPage() {
  const { profile } = useAuth();
  const users = useUsers();
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<UserProfile | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  if (profile?.role !== "admin") return <Navigate to="/" replace />;

  async function patch(u: UserProfile, p: { role?: Role; active?: boolean }) {
    setError("");
    setBusy(u.id);
    try {
      await updateUser({ uid: u.id, ...p });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function remove(u: UserProfile) {
    setError("");
    setBusy(u.id);
    try {
      await deleteUser(u.id);
      setConfirmDelete(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <header className="page-header">
        <div className="page-header__titles">
          <span className="t-label">{users.data.filter((u) => u.active).length} aktive</span>
          <h1 className="t-heading-lg">Brukere</h1>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setCreating(true)}>
          <Plus size={20} strokeWidth={1.75} /> Ny bruker
        </button>
      </header>

      <section className="panel">
        {error && (
          <p className="form-error" role="alert">
            <AlertCircle size={16} strokeWidth={1.75} /> {error}
          </p>
        )}
        <div className="table-wrap">
          <table className="table table--stack">
            <thead>
              <tr>
                <th scope="col">Navn</th>
                <th scope="col">E-post</th>
                <th scope="col">Rolle</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="sr-only">Handling</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.data.map((u) => {
                const self = u.id === profile.id;
                return (
                  <tr key={u.id}>
                    <td>
                      <span className="row">
                        <Avatar name={u.name} photo={u.photo} />
                        {u.name}
                      </span>
                    </td>
                    <td className="muted-cell" data-label="E-post">{u.email}</td>
                    <td data-label="Rolle">
                      {self ? (
                        <span className="pill">{u.role === "admin" ? "Admin" : "Bruker"}</span>
                      ) : (
                        <div style={{ maxWidth: 160 }}>
                          <Select
                            aria-label={`Rolle for ${u.name}`}
                            value={u.role}
                            disabled={busy === u.id}
                            onChange={(e) => patch(u, { role: e.target.value as Role })}
                          >
                            <option value="user">Bruker</option>
                            <option value="admin">Admin</option>
                          </Select>
                        </div>
                      )}
                    </td>
                    <td className={u.active ? "text-success" : "muted-cell"} data-label="Status">{u.active ? "Aktiv" : "Deaktivert"}</td>
                    <td className="table__actions">
                      {!self && (
                        <div className="row wrap" style={{ justifyContent: "flex-end", gap: "var(--space-2)" }}>
                          <button type="button" className="btn btn--secondary" disabled={busy === u.id} onClick={() => patch(u, { active: !u.active })}>
                            {u.active ? "Deaktiver" : "Aktiver"}
                          </button>
                          <button
                            type="button"
                            className="btn btn--danger btn--icon"
                            disabled={busy === u.id}
                            aria-label={`Slett ${u.name}`}
                            title="Slett bruker"
                            onClick={() => setConfirmDelete(u)}
                          >
                            <Trash2 size={20} strokeWidth={1.75} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {creating && <NewUserDialog onClose={() => setCreating(false)} />}

      {confirmDelete && (
        <Dialog
          label="Slett bruker"
          title={confirmDelete.name}
          onClose={() => (busy ? undefined : setConfirmDelete(null))}
          footer={
            <>
              <button type="button" className="btn btn--secondary" disabled={!!busy} onClick={() => setConfirmDelete(null)}>
                Avbryt
              </button>
              <button type="button" className="btn btn--danger" disabled={!!busy} onClick={() => remove(confirmDelete)}>
                {busy ? "Sletter" : "Slett bruker"}
              </button>
            </>
          }
        >
          <p className="t-body">
            Dette sletter innloggingen og brukerprofilen til <strong>{confirmDelete.name}</strong> ({confirmDelete.email}) permanent.
            Avtaler og kunder brukeren har opprettet blir værende. Handlingen kan ikke angres.
          </p>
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

function NewUserDialog({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("user");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Skriv inn navn.");
    if (password.length < 8) return setError("Passordet må ha minst 8 tegn.");
    setSaving(true);
    try {
      await createUser({ name: name.trim(), email: email.trim(), password, role });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Dialog label="Ny bruker" title="Opprett bruker" onClose={onClose}>
      <form className="stack-lg" onSubmit={submit} noValidate>
        <Field label="Navn" htmlFor="user-name">
          <input id="user-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </Field>
        <Field label="E-post" htmlFor="user-email">
          <input id="user-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
        </Field>
        <div className="field-row">
          <Field label="Midlertidig passord" htmlFor="user-pw">
            <input id="user-pw" type="text" className="input" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </Field>
          <Field label="Rolle" htmlFor="user-role">
            <Select id="user-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
              <option value="user">Bruker</option>
              <option value="admin">Admin</option>
            </Select>
          </Field>
        </div>
        <p className="t-body-sm muted">Brukeren kan bytte passord via Glemt passord på innloggingssiden.</p>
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
            {saving ? "Oppretter" : "Opprett"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
