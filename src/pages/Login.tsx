import { signInWithEmailAndPassword } from "firebase/auth";
import { AlertCircle, CarFront, Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Field } from "../components/Field";
import { errorMessage, requestPasswordReset } from "../data/api";
import { auth } from "../firebase";

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  async function reset() {
    setError("");
    setInfo("");
    if (!email.trim()) return setError("Skriv inn e-postadressen din først.");
    setSending(true);
    try {
      await requestPasswordReset(email.trim());
      setInfo("Hvis kontoen finnes, er en lenke for nytt passord sendt.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="login">
      <form className="login__card" onSubmit={submit} noValidate>
        <div className="login__brand">
          <div className="login__logo">
            <CarFront size={20} strokeWidth={1.75} />
          </div>
          <div>
            <h1 className="t-heading-md">Bilgarasjen</h1>
            <p className="t-body-sm muted">Internt system</p>
          </div>
        </div>
        <Field label="E-post" htmlFor="login-email">
          <input id="login-email" type="email" className="input" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Passord" htmlFor="login-password">
          <input id="login-password" type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Field>
        {error && (
          <p className="form-error" role="alert">
            <AlertCircle size={16} strokeWidth={1.75} /> {error}
          </p>
        )}
        {info && (
          <p className="t-body-sm row" role="status" style={{ gap: 8 }}>
            <Check size={16} strokeWidth={1.75} className="text-success" /> {info}
          </p>
        )}
        <div className="stack">
          <button type="submit" className="btn btn--primary btn--block" disabled={busy || sending}>
            {busy ? "Logger inn" : "Logg inn"}
          </button>
          <button type="button" className="btn btn--ghost btn--block" onClick={reset} disabled={busy || sending}>
            {sending ? "Sender" : "Glemt passord"}
          </button>
        </div>
      </form>
    </div>
  );
}
