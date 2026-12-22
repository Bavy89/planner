# Prosjektinstrukser

- All UI-tekst er på norsk (bokmål).
- Følg designretningslinjen i [DESIGN.md](DESIGN.md) (lyst og mørkt tema) for alt UI i appen. E-postmalen har sin egen lyse, nøytrale stil i `api/_lib/email.ts`.
- Firebase brukes på gratisplanen (Spark): kun Auth og Firestore. Serverlogikk ligger i Vercel-funksjoner i `/api`.
- Resend-nøkkelen og Firebase-tjenestekontoen ligger kun som miljøvariabler i Vercel, aldri i klienten.
- Systemet sender kun e-post ut, det mottar ikke e-post.
