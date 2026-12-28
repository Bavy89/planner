# Bilgarasjen – internt system

Felles kalender, kundeoversikt og utgående e-post for Bilgarasjen. Erstatter Outlook-kalender og Notepad-notater.

- **Innlogging** med flere brukere (Firebase Authentication, e-post og passord). Kun brukere en administrator har opprettet får tilgang.
- **Felles kalender** med uke- og månedsvisning. Avtaler har type (Møte, Service, Utlån, Prøvekjøring, Notat, Annet), tid, kunde, ansvarlig og notater.
- **Kunder** med kontaktinfo, bil/regnr., notater, avtalehistorikk og logg over sendte e-poster.
- **E-post til kunde** om kommende avtale via Resend. Kun utgående. API-nøkkelen ligger i en Vercel-funksjon, aldri i nettleseren.
- **Påminnelse på e-post** til den ansvarlige 1 time før avtalen.
- **Brukere** (kun admin): opprette brukere, endre rolle, deaktivere.

Teknologi: React + Vite + TypeScript på **Vercel** (nettside og serverfunksjoner i `/api`), **Firebase på gratisplanen (Spark)** for innlogging og database, og Resend for e-post. Design følger et lyst dashboard-tema (se [DESIGN.md](DESIGN.md)).

## Struktur

```
src/                 Nettapp (React)
  pages/             Oversikt, Kalender, Kunder, Kundedetalj, Brukere, Innlogging
  components/        Dialoger, minikalender, skjema
  data/api.ts        Firestore-spørringer og kall til /api
  styles/            Designtokens og CSS
api/                 Vercel-funksjoner: send-appointment-email, send-reminders, request-password-reset, trash, save-signature-logo, save-theme, save-profile-photo, get-profile-photo, create-user, update-user, delete-user
firestore.rules      Tilgangsregler
```

Serverfunksjonene sjekker brukerens Firebase-innlogging (ID-token) og at brukeren har en aktiv profil før de gjør noe. Resend-nøkkelen og Firebase-tjenestekontoen ligger kun som miljøvariabler i Vercel.

### Datamodell (Firestore)

| Samling        | Innhold                                                                 | Skrives av              |
| -------------- | ----------------------------------------------------------------------- | ----------------------- |
| `users`        | `name`, `email`, `role` (`admin`/`user`), `active`                      | Kun serverfunksjonene   |
| `customers`    | `name`, `email`, `phone`, `vehicle`, `notes`                            | Innloggede brukere      |
| `appointments` | `title`, `type`, `start`, `end`, `customerId`, `assignedTo`, `notes` …  | Innloggede brukere      |
| `emails`       | Logg over sendte e-poster                                               | Kun serverfunksjonene   |
| `trash`        | Slettede kunder og avtaler, fjernes for godt etter 7 dager               | Kun serverfunksjonene   |
| `passwordResets` | Når hver bruker sist fikk lenke for nytt passord (maks én i minuttet)    | Kun serverfunksjonene   |
| `profilePhotos` | Originalen bak hver brukers profilbilde, og valgt utsnitt               | Kun serverfunksjonene   |

## Oppsett første gang

### Firebase (gratisplan)
1. **Authentication** → Kom i gang → aktiver *E-post/passord*. Under Settings → User actions: slå av *Enable create (sign-up)*.
2. **Firestore Database** → Opprett database, region `eur3` (Europa), produksjonsmodus.
3. **Regler og indekser**: `npx firebase deploy --only firestore` (krever `npx firebase login`), eller lim inn innholdet i `firestore.rules` under Firestore → Regler.
4. **Web-app**: Prosjektinnstillinger → Generelt → Dine apper → legg til web-app (`</>`). Verdiene i `firebaseConfig` ligger allerede i `src/firebase.ts`.
5. **Tjenestekonto**: Prosjektinnstillinger → Tjenestekontoer → *Generer ny privat nøkkel*. Last ned JSON-filen og hold den hemmelig.
6. **Autoriserte domener**: Authentication → Settings → Authorized domains → legg til Vercel-domenet (f.eks. `planner.vercel.app`).

### Vercel
Settings → Environment Variables (se `.env.example`):

| Variabel | Verdi |
| --- | --- |
| `FIREBASE_SERVICE_ACCOUNT` | Hele innholdet i JSON-filen fra steg 5 (Sensitive) |
| `RESEND_API_KEY` | Nøkkelen fra Resend (Sensitive) |
| `RESEND_FROM` | F.eks. `Bilgarasjen <post@bilgarasjen.no>`, domenet må være verifisert i Resend |
| `COMPANY_NAME` | `Bilgarasjen` |
| `REPLY_TO` | Valgfritt, f.eks. vanlig innboks for svar |
| `CRON_SECRET` | Valgfritt, tilfeldig tekst. Da kan bare Vercel starte utsending av påminnelser |
| `APP_URL` | Valgfritt, adressen til appen i lenkene i e-post. Standard er produksjonsdomenet i Vercel |

Deploy på nytt etter at variablene er lagt inn.

### Første administrator
Opprett brukeren under Authentication → Users → *Add user*. Kopier *User UID*. Lag dokumentet `users/<UID>` i Firestore med feltene `name` (string), `email` (string), `role` (string) = `admin`, `active` (boolean) = `true`. Resten av brukerne opprettes fra siden **Brukere** i appen.

## Lokal utvikling med emulatorer

Krever Java 21+.

```bash
cp .env.example .env.local
# i .env.local: VITE_USE_EMULATORS=true og de tre emulatorlinjene nederst
npm install
npm run emulators   # Auth + Firestore, UI på http://127.0.0.1:4000
npm run dev         # app og /api på http://127.0.0.1:5173
```

`npm run dev` kjører også funksjonene i `/api` lokalt. For å teste e-post uten å sende ekte e-post, sett `RESEND_BASE_URL` til en lokal mock-server.

## E-post

`/api/send-appointment-email` henter avtale og kunde på serveren, sender til mottakerne fra dialogen (Til, Kopi og Blindkopi, maks 20 totalt), bygger e-posten (dato og tid i Europe/Oslo) og sender via Resend. Sendt e-post logges i `emails` og vises på kunden og avtalen. Logoen i brukerens signatur lagres som en liten PNG i `users.signatureLogo` (Firebase Storage krever betalt plan) og sendes som innebygd vedlegg. Systemet mottar ikke e-post; sett `REPLY_TO` hvis svar fra kunder skal gå til en vanlig innboks.

`/api/request-password-reset` sender lenken for nytt passord fra samme avsender. Lenken går til `/nytt-passord` i appen.

`/api/send-reminders` kjøres hvert 5. minutt av Vercel (krever Pro) og sender påminnelse til kontoadressen til den ansvarlige for avtaler som starter innen en time. `remindedFor` på avtalen hindrer dobbel utsending. Ny tid eller ny ansvarlig gir ny påminnelse. Avtaler uten ansvarlig gir ingen e-post.

## Slettet

`/api/trash` flytter slettede kunder og avtaler til `trash` og kan gjenopprette dem. Det som er eldre enn 7 dager, fjernes når mappen åpnes og av en daglig jobb i Vercel (`crons` i `vercel.json`).

## Installerbar app (PWA)

`public/manifest.webmanifest` gjør at appen kan legges på hjemskjermen. Det er ingen service worker: appen krever nett, og brukerne får alltid siste versjon.
