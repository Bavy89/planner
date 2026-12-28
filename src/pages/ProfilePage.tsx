import { AlertCircle, Check, Crop as CropIcon, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { Avatar } from "../components/Avatar";
import { Field } from "../components/Field";
import { ImageUpload } from "../components/ImageUpload";
import { PhotoCropDialog } from "../components/PhotoCropDialog";
import { errorMessage, getProfilePhoto, removeProfilePhoto, saveSignatureLogo, updateMyProfile } from "../data/api";
import { fileToLogo, fileToPhotoSource, type Crop } from "../lib/images";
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
  const [cropping, setCropping] = useState<{ source: string; crop: Crop | null } | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");

  useEffect(() => {
    if (!profile) return;
    setName(profile.name);
    setNickname(profile.nickname);
    setPhone(profile.phone);
    setSignature(profile.signature);
    // Kun tekstfeltene: nytt bilde skal ikke nullstille tekst som ikke er lagret.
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

  /** Trykk på sirkelen: juster utsnittet, eller velg bilde hvis det mangler. */
  async function openPhoto(photo: string) {
    if (!photo) {
      document.getElementById("profile-photo")?.click();
      return;
    }
    setPhotoError("");
    setPhotoBusy(true);
    try {
      const { source, crop } = await getProfilePhoto();
      setCropping({ source: source ?? photo, crop });
    } catch (e) {
      setPhotoError(errorMessage(e));
    } finally {
      setPhotoBusy(false);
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
        <div className="field">
          <span className="t-label">Profilbilde</span>
          <div className="row wrap" style={{ gap: "var(--space-4)" }}>
            <button
              type="button"
              className="photo-btn"
              onClick={() => openPhoto(profile.photo)}
              disabled={photoBusy}
              aria-label={profile.photo ? "Juster utsnitt av profilbildet" : "Last opp profilbilde"}
              title={profile.photo ? "Juster utsnitt" : "Last opp bilde"}
            >
              <Avatar name={profile.nickname || profile.name} photo={profile.photo} large />
              {profile.photo && (
                <span className="photo-btn__badge">
                  <CropIcon size={14} strokeWidth={2} />
                </span>
              )}
            </button>
            <div className="stack" style={{ flex: 1, minWidth: 200, gap: "var(--space-2)" }}>
              <ImageUpload
                noun="bilde"
                hasImage={!!profile.photo}
                accept="image/png,image/jpeg,image/webp"
                formats="PNG, JPG eller WebP"
                inputId="profile-photo"
                convert={fileToPhotoSource}
                save={async (image) => (image ? setCropping({ source: image, crop: null }) : removeProfilePhoto())}
              />
              <p className="t-body-sm muted">PNG, JPG eller WebP. Trykk på bildet for å justere utsnittet.</p>
              {photoError && (
                <p className="form-error" role="alert">
                  <AlertCircle size={16} strokeWidth={1.75} /> {photoError}
                </p>
              )}
            </div>
          </div>
        </div>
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
          <ImageUpload
            noun="logo"
            hasImage={!!profile.signatureLogo}
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            formats="PNG, JPG, WebP eller SVG"
            convert={fileToLogo}
            save={saveSignatureLogo}
          />
          <div className="t-body-sm muted">
            <p style={{ margin: 0 }}>Vises under signaturteksten og lagres med en gang.</p>
            <ul style={{ margin: "var(--space-2) 0 0", paddingLeft: 20 }}>
              <li>Filformat: PNG, JPG, WebP eller SVG.</li>
              <li>Størrelse: skaleres automatisk til maks 240 × 100 piksler i e-posten.</li>
              <li>Anbefalt: PNG med gjennomsiktig bakgrunn, minst 480 piksler bred, uten tom plass rundt logoen.</li>
            </ul>
          </div>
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

      {/* På PC ligger «Slettet» i sidemenyen. */}
      <section className="panel mobile-only">
        <Link to="/slettet" className="btn btn--secondary btn--block">
          <Trash2 size={20} strokeWidth={1.75} /> Slettede kunder og avtaler
        </Link>
      </section>
      {cropping && <PhotoCropDialog source={cropping.source} initialCrop={cropping.crop} onClose={() => setCropping(null)} />}
    </>
  );
}
