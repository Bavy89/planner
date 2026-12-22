import { AlertCircle, Check, ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useAuth } from "../auth/AuthProvider";
import { Field } from "../components/Field";
import { ThemeButton } from "../components/ThemeButton";
import { errorMessage, saveSignatureLogo, updateMyProfile } from "../data/api";
import { fileToLogo } from "../lib/logo";
import type { ThemeChoice } from "../data/types";
import { setTheme, useTheme } from "../lib/theme";

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: "light", label: "Lys" },
  { value: "dark", label: "Mørk" },
  { value: "auto", label: "Automatisk" },
];

export function ProfilePage() {
  const { profile } = useAuth();
  const { choice } = useTheme();
  const [name, setName] = useState("");
  const [nickname, setNickname] = useState("");
  const [phone, setPhone] = useState("");
  const [signature, setSignature] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!profile) return;
    setName(profile.name);
    setNickname(profile.nickname);
    setPhone(profile.phone);
    setSignature(profile.signature);
    // Kun tekstfeltene: ny logo skal ikke nullstille tekst som ikke er lagret.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, profile?.name, profile?.nickname, profile?.phone, profile?.signature]);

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

  async function storeLogo(image: string) {
    setLogoBusy(true);
    try {
      await saveSignatureLogo(image);
    } catch (e) {
      setLogoError(errorMessage(e));
    } finally {
      setLogoBusy(false);
    }
  }

  async function pickLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // samme fil kan velges på nytt
    if (!file) return;
    setLogoError("");
    let image: string;
    try {
      image = await fileToLogo(file);
    } catch {
      setLogoError("Kunne ikke lese bildet. Bruk PNG, JPG, WebP eller SVG.");
      return;
    }
    await storeLogo(image);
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
        <ThemeButton />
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
            placeholder={"F.eks.\nMed vennlig hilsen\nNavn Navnesen\nDaglig leder, Firma AS\nTlf. 123 45 678\nGateveien 1, 1700 Sarpsborg\nwww.firma.no · Org.nr. 123 456 789"}
            rows={8}
            maxLength={2000}
          />
        </Field>
        <div className="field">
          <span className="t-label">Logo i signaturen</span>
          {profile.signatureLogo && (
            <div className="signature-preview">
              <img src={profile.signatureLogo} alt="Logoen din" className="signature-logo" />
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={pickLogo}
            hidden
            aria-label="Velg logo"
          />
          <div className="row wrap">
            <button type="button" className="btn btn--secondary" onClick={() => fileRef.current?.click()} disabled={logoBusy}>
              <ImagePlus size={20} strokeWidth={1.75} />
              {logoBusy ? "Lagrer" : profile.signatureLogo ? "Bytt logo" : "Last opp logo"}
            </button>
            {profile.signatureLogo && (
              <button
                type="button"
                className="btn btn--danger"
                onClick={() => {
                  setLogoError("");
                  void storeLogo("");
                }}
                disabled={logoBusy}
              >
                <Trash2 size={20} strokeWidth={1.75} /> Fjern
              </button>
            )}
          </div>
          <div className="t-body-sm muted">
            <p style={{ margin: 0 }}>Vises under signaturteksten og lagres med en gang.</p>
            <ul style={{ margin: "var(--space-2) 0 0", paddingLeft: 20 }}>
              <li>Filformat: PNG, JPG, WebP eller SVG.</li>
              <li>Størrelse: skaleres automatisk til maks 240 × 100 piksler i e-posten.</li>
              <li>Anbefalt: PNG med gjennomsiktig bakgrunn, minst 480 piksler bred, uten tom plass rundt logoen.</li>
            </ul>
          </div>
          {logoError && (
            <p className="form-error" role="alert">
              <AlertCircle size={16} strokeWidth={1.75} /> {logoError}
            </p>
          )}
        </div>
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

      <section className="panel" style={{ maxWidth: 640 }} aria-labelledby="theme-h">
        <h2 id="theme-h" className="t-heading-md">
          Utseende
        </h2>
        <div className="segmented" role="group" aria-labelledby="theme-h" style={{ alignSelf: "flex-start" }}>
          {THEMES.map((t) => (
            <button key={t.value} type="button" aria-pressed={choice === t.value} onClick={() => setTheme(t.value)}>
              {t.label}
            </button>
          ))}
        </div>
        <p className="t-body-sm muted">Lagres på brukeren din og gjelder på alle enheter. Automatisk følger innstillingen på telefonen eller PC-en.</p>
      </section>
    </>
  );
}
