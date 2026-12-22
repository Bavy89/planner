# Designretningslinje: Dashboard med lyst og mørkt tema

Gjelder alt UI i appen. Tokens ligger i `src/styles/tokens.css`. (E-postmalen har sin egen lyse, nøytrale stil – se `api/_lib/email.ts`.)

Lyst tema er standard, mørkt tema kan velges. Rolig, presist, minimalistisk. Dybde via tynne kanter og flatefarger, ingen tunge skygger, ingen gradienter, ingen farger utenfor paletten.

**Farger (lyst):** --bg-base #f6f7f9, --surface #ffffff, --surface-raised #ffffff, --surface-hover #eff4f9, --surface-sunken #f6f7f9, --border #e7e7ec, --primary #1d548c, --primary-hover #174573, --primary-deep #11365a, --primary-soft #e9f1f8 (aktiv/valgt flate), --primary-text #1d548c, --on-primary #ffffff, --success #16a46b, --danger #e5484d, --ink #1b1b2b, --ink-muted #6b6b7b, --ink-subtle #9a9aa8 (kun store/dekorative elementer), --focus-ring #1d548c.
**Farger (mørkt, `[data-theme="dark"]`):** --bg-base #25231d, --surface #2e2c26, --surface-raised/--surface-hover #35332e, --surface-sunken #25231d, --border #46443d, --primary #1d548c, --primary-hover #256aaf, --primary-deep #174573, --primary-soft #2a3f54, --primary-text #94c2ec, --on-primary #ffffff, --success #3ecb8f, --danger #f58084, --ink #e6e6e5, --ink-muted #b0aea7, --ink-subtle #85837b, --focus-ring #7db3e6.
Bruk alltid tokens, aldri faste farger, så begge temaer virker. Blå tekst og ikoner bruker primary-text (primary er for mørk som tekst på mørk flate), fokuskanter bruker focus-ring. Bunnmenyen på mobil har egne --nav-tokens og er mørk i begge temaer. Temavalget lagres på brukeren i Firestore (`users.theme`) (`src/lib/theme.ts`).
Regler: primary (fylt) maks 1–2 ganger per skjerm utenom sidemeny. Aktive menyvalg og event-flater bruker primary-soft med primary-tekst, ikke fylt primary. Success/danger alltid med tall, ord eller ikon.

**Typografi:** Inter, system-ui, sans-serif. display 40/44 700 (-0.01em, nøkkeltall); heading-lg 24/32 700; heading-md 18/26 700; body 14/22 400; body-strong 14/20 600; body-sm 12/18 400; button 14/20 600; label 11/16 600, 0.12em, UPPERCASE, ink-muted.

**Spacing:** 4, 8, 12, 16, 24, 32, 48px. Panelpadding 24, kortpadding 16, mellom paneler 24, mellom kort 12, sidemarg 16.
**Radius:** sm 8 (knapper, kalenderdager), md 10 (kort, fremdriftsfelt), lg 14 (paneler, sidemeny, dialog), pill 999.
**Kanter:** 1px --border rundt paneler, kort, sidemeny, inputfelt, sekundærknapper og tabellrader. Dette er hovedkilden til dybde.

**Layout:** SideNav på surface med 1px kant, 72px kollapset / 224px utvidet (radius-lg, ikoner 20px, hvile ink-muted, aktiv primary-soft + primary-text, avatar nederst). Sekundærpanel ca. 280px surface. Temavalg ligger kun på profilsiden. Hovedflate bg-base med surface-paneler i rutenett.
**Komponenter:** Kort = surface/1px border/radius-md/16px, tittel body-strong ink, meta body-sm ink-muted, løst/ferdig = surface-sunken. Tabell = surface/radius-lg, header body-sm ink-muted, rader body-strong ink, 1px border mellom rader. Minikalender: 28px celler, valgt dag primary fylt pill med on-primary, ukedager label, ukenummer (ISO) i surface-sunken-stripe til venstre, valgt uke i ukesvisningen primary-soft med 1px focus-ring-kant. Knapper: primary (primary/on-primary/radius-sm/10x24), secondary (surface + 1px border/ink), ghost (transparent/primary-text), min-høyde 40px, disabled surface-sunken/ink-subtle. Inputfelt: surface med 1px kant, primary kant ved fokus. Dialog: surface med 1px kant og myk skygge over et halvtransparent mørkt slør.
**Ikoner:** Lucide (outline, 20px, 1.75px strek). Hvile ink-muted.
**Interaksjon:** hover surface-hover eller kant-fremheving, 120ms; kapselen i bunnmenyen glir mellom fanene på 380ms; fokus 2px ring + 2px avstand (inputfelt: primary kant); slå av overganger ved prefers-reduced-motion; min treffflate 40x40.

**Tone:** Kort, nøytral, handlingsorientert. Etiketter 1–2 ord, kategorietiketter i versaler, tall først, korte verb på knapper (Opprett, Lagre, Åpne). Ingen emoji, ingen utropstegn.
