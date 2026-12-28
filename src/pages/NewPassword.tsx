import { confirmPasswordReset, signInWithEmailAndPassword, verifyPasswordResetCode } from "firebase/auth";
import { AlertCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Field } from "../components/Field";
import { errorMessage } from "../data/api";
import { auth } from "../firebase";

/** Åpnes fra lenken i e-posten «Nytt passord». Logger rett inn etterpå. */
export function NewPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const code = params.get("kode") ?? "";
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!code) return setError("Lenken er ikke komplett. Be om en ny på innloggingssiden.");
    if (password.length < 8) return setError("Passordet må ha minst 8 tegn.");
    setBusy(true);
    try {
      const email = await verifyPasswordResetCode(auth, code);
      await confirmPasswordReset(auth, code, password);
      // Passordet er byttet. Feiler innloggingen, havner man på innloggingssiden.
      await signInWithEmailAndPassword(auth, email, password).catch(() => {});
      navigate("/", { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <form className="login__card" onSubmit={submit} noValidate>
        <h1 className="t-heading-md">Velg nytt passord</h1>
        <Field label="Nytt passord" htmlFor="new-password">
          <input id="new-password" type="password" className="input" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        <p className="t-body-sm muted">Minst 8 tegn.</p>
        {error && (
          <p className="form-error" role="alert">
            <AlertCircle size={16} strokeWidth={1.75} /> {error}
          </p>
        )}
        <div className="stack">
          <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
            {busy ? "Lagrer" : "Lagre"}
          </button>
          <Link to="/" className="btn btn--ghost btn--block">
            Til innlogging
          </Link>
        </div>
      </form>
    </div>
  );
}
