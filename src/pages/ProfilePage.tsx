import { AlertCircle, Check } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import { Field } from "../components/Field";
import { errorMessage, updateMyProfile } from "../data/api";

export function ProfilePage() {
  const { profile } = useAuth();
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [phone, setPhone] = useState("");
  const [signature, setSignature] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profile) return;
    setName(profile.name);
    setNickname(profile.nickname);
    setPhone(profile.phone);
    setSignature(profile.signature);
  }, [profile]);

  if (!profile) return <div className="center-fill">Laster</div>;

  const dirty =
    name.trim() !== profile.name ||
    nickname.trim() !== profile.nickname ||
    phone.trim() !== profile.phone ||
    signature.trim() !== profile.signature;

  async function save() {
    setError("");
    setSaved(false);
    if (!name.trim()) {
      setError("Navn kan ikke være tomt.");
      return;
    }
    setSaving(true);
    try {
      await updateMyProfile({
        name: name.trim(),
        nickname: nickname.trim(),
        phone: phone.trim(),
        signature: signature.trim(),
      });
      setSaved(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <header className="page-header">
        <div className="page-header__titles">
          <span className="t-label">Min profil</span>
          <h1 className="t-heading-lg">{profile.nickname || profile.name}</h1>
        </div>
        <button type="button" className="btn btn--primary" onClick={save} disabled={saving || !dirty}>
          {saving ? "Lagrer" : "Lagre"}
        </button>
      </header>

      <section className="panel stack" style={{ gap: "var(--space-6)", maxWidth: 640 }}>
        <div className="grid-2">
          <Field label="Fullt navn" htmlFor="profile-name">
            <input
              id="profile-name"
              className="input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSaved(false);
              }}
              maxLength={200}
            />
          </Field>
          <Field label="Kallenavn" htmlFor="profile-nickname">
            <input
              id="profile-nickname"
              className="input"
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                setSaved(false);
              }}
              placeholder="F.eks. Bave"
              maxLength={100}
            />
          </Field>
          <Field label="Telefon" htmlFor="profile-phone">
            <input
              id="profile-phone"
              className="input"
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setSaved(false);
              }}
              placeholder="F.eks. 123 45 678"
              maxLength={40}
            />
          </Field>
          <Field label="E-post (innlogging)" htmlFor="profile-email">
            <input id="profile-email" className="input" value={profile.email} disabled />
          </Field>
        </div>

        <Field label="Signatur" htmlFor="profile-signature">
          <textarea
            id="profile-signature"
            className="textarea"
            value={signature}
            onChange={(e) => {
              setSignature(e.target.value);
              setSaved(false);
            }}
            placeholder={"F.eks.\nMed vennlig hilsen\nBave Ado\nBilgarasjen Sarpsborg AS"}
            rows={6}
            maxLength={2000}
          />
        </Field>
        <p className="t-body-sm muted">Signaturen fylles automatisk inn nederst når du sender e-post til en kunde.</p>

        {saved && (
          <p className="notice">
            <Check size={20} strokeWidth={1.75} className="text-success" />
            <span className="t-body">Profilen er lagret.</span>
          </p>
        )}
        {error && (
          <p className="form-error" role="alert">
            <AlertCircle size={16} strokeWidth={1.75} /> {error}
          </p>
        )}
      </section>
    </>
  );
}
