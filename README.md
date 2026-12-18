# Bilgarasjen – internt system

Felles kalender, kundeoversikt og utgående e-post for Bilgarasjen. Erstatter Outlook-kalender og Notepad-notater.

- **Innlogging** med flere brukere (Firebase Authentication, e-post og passord). Kun brukere en administrator har opprettet får tilgang.
- **Felles kalender** med uke- og månedsvisning. Avtaler har type (Møte, Service, Notat, Annet), tid, kunde, ansvarlig og notater.
- **Kunder** med kontaktinfo, bil/regnr., notater, avtalehistorikk og logg over sendte e-poster.
- **E-post til kunde** om kommende avtale via Resend. Kun utgående. API-nøkkelen ligger i en Cloud Function, aldri i nettleseren.
- **Brukere** (kun admin): opprette brukere, endre rolle, deaktivere.

Teknologi: React + Vite + TypeScript, Firebase (Auth, Firestore, Cloud Functions v2, Hosting), Resend. Design følger *Dusk Dashboard* (se [DESIGN.md](DESIGN.md)).

## Struktur

```
src/                 Nettapp (React)
  pages/             Oversikt, Kalender, Kunder, Kundedetalj, Brukere, Innlogging
  components/        Dialoger, minikalender, skjema
  data/api.ts        Firestore-spørringer og kall til Cloud Functions
  styles/            Designtokens og CSS
functions/src/       Cloud Functions: sendAppointmentEmail, createUser, updateUser
firestore.rules      Tilgangsregler
```

### Datamodell (Firestore)

| Samling        | Innhold                                                                 | Skrives av            |
| -------------- | ----------------------------------------------------------------------- | --------------------- |
| `users`        | `name`, `email`, `role` (`admin`/`user`), `active`                      | Kun Cloud Functions   |
| `customers`    | `name`, `email`, `phone`, `vehicle`, `notes`                            | Innloggede brukere    |
| `appointments` | `title`, `type`, `start`, `end`, `customerId`, `assignedTo`, `notes` …  | Innloggede brukere    |
| `emails`       | Logg over sendte e-poster                                               | Kun Cloud Functions   |

## Oppsett første gang

1. **Opprett Firebase-prosjekt** på <https://console.firebase.google.com>. Velg Blaze-planen (kreves for Cloud Functions og hemmeligheter; normal bruk her ligger innenfor gratiskvoten).
2. **Authentication** → Sign-in method → aktiver *E-post/passord*. Under Settings → User actions: slå av *Enable create (sign-up)* slik at ingen kan registrere seg selv.
3. **Firestore** → Opprett database i region `eur3` (Europa).
4. **Web-app**: Prosjektinnstillinger → Dine apper → legg til web-app. Kopier verdiene til `.env.local` (se `.env.example`).
5. Oppdater prosjekt-ID i `.firebaserc`.
6. **Resend**:
   ```bash
   npx firebase functions:secrets:set RESEND_API_KEY   # lim inn nøkkelen fra Resend
   cp functions/.env.example functions/.env            # sett RESEND_FROM til en adresse på et verifisert domene
   ```
7. **Installer og rull ut**:
   ```bash
   npm install
   npm --prefix functions install
   npm run build
   npx firebase deploy
   ```
8. **Første administrator**: Opprett brukeren under Authentication → Users → *Add user*. Kopier *User UID*. Gå til Firestore og lag dokumentet `users/<UID>` med feltene:
   - `name` (string): fullt navn
   - `email` (string): e-postadressen
   - `role` (string): `admin`
   - `active` (boolean): `true`

   Deretter kan administratoren opprette resten av brukerne fra siden **Brukere** i appen.

## Lokal utvikling med emulatorer

Krever Java 21+ (firebase-tools 15).

```bash
cp .env.example .env.local          # sett VITE_USE_EMULATORS=true
echo 'RESEND_API_KEY=re_test' > functions/.secret.local
printf 'RESEND_FROM="Bilgarasjen <test@example.com>"\n' > functions/.env.local
npm --prefix functions run build
npm run emulators                   # Auth, Firestore, Functions, UI på http://127.0.0.1:4000
npm run dev                         # app på http://127.0.0.1:5173
```

Opprett første admin i Emulator UI på samme måte som i steg 8. For å teste e-post uten å sende ekte e-post kan du sette `RESEND_BASE_URL` i `functions/.env.local` til en lokal mock-server.

## E-post

`sendAppointmentEmail` henter avtale og kunde serverside, bygger e-posten (dato og tid i Europe/Oslo) og sender via Resend. Sendt e-post logges i `emails` og vises på kunden og avtalen. Systemet mottar ikke e-post; sett `REPLY_TO` i `functions/.env` hvis svar fra kunder skal gå til en vanlig innboks.
