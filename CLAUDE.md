# Prosjektinstrukser

- All UI-tekst er på norsk (bokmål).
- Følg designretningslinjen i [DESIGN.md](DESIGN.md) for alt UI, også e-postmaler.
- Firebase brukes på gratisplanen (Spark): kun Auth og Firestore. Serverlogikk ligger i Vercel-funksjoner i `/api`.
- Resend-nøkkelen og Firebase-tjenestekontoen ligger kun som miljøvariabler i Vercel, aldri i klienten.
- Systemet sender kun e-post ut, det mottar ikke e-post.
