# Designretningslinje: Dusk Dashboard

Gjelder alt UI i prosjektet, også e-postmaler. Tokens ligger i `src/styles/tokens.css`.

Mørkt tema. Rolig, presis, minimalistisk. Dybde via flatefarger, ingen skygger, ingen gradienter, ingen farger utenfor paletten.

**Farger:** --bg-base #1d1f2b, --surface #252837, --surface-raised #303346, --surface-hover #3a3d52, --surface-sunken #1c1e2b, --border #34364a, --primary #725dd6, --primary-hover #8570e0, --primary-deep #503fa7, --primary-text #a898ee, --on-primary #ffffff, --success #30c27c, --danger #ff6554, --ink #f3f5fa, --ink-muted #9a9db0, --ink-subtle #737581 (kun store/dekorative elementer), --focus-ring #a898ee.
Regler: primary maks 1–2 ganger per skjerm utenom sidemeny. Lilla tekst = primary-text, aldri primary. Success/danger alltid med tall, ord eller ikon.

**Typografi:** Inter, system-ui, sans-serif. display 40/44 700 (-0.01em, nøkkeltall); heading-lg 24/32 700; heading-md 18/26 700; body 14/22 400; body-strong 14/20 600; body-sm 12/18 400; button 14/20 600; label 11/16 600, 0.12em, UPPERCASE, ink-muted.

**Spacing:** 4, 8, 12, 16, 24, 32, 48px. Panelpadding 24, kortpadding 16, mellom paneler 24, mellom kort 12, sidemarg 32.
**Radius:** sm 8 (knapper, kalenderdager), md 12 (kort, fremdriftsfelt), lg 20 (paneler, banner), pill 999.
**Kanter:** kun 1px border mellom tabellrader.

**Layout:** SideNav 72px i primary (radius-lg, ikoner 20px, aktiv on-primary, avatar nederst, varselprikk 8px danger), sekundærpanel ca. 280px surface, hovedflate bg-base med paneler i rutenett.
**Komponenter:** Kort = surface-raised/radius-md/16px, tittel body-strong ink, meta body-sm ink-muted, løst = surface-sunken. Tabell = surface/radius-lg, header body-sm ink-muted, rader body-strong ink. Minikalender: 28px celler, valgt dag primary fylt pill med on-primary, ukedager label. Knapper: primary (primary/on-primary/radius-sm/10x24), secondary (surface-raised/ink), ghost (transparent/primary-text), min-høyde 40px, disabled surface/ink-muted.
**Ikoner:** Lucide (outline, 20px, 1.75px strek). Hvile ink-muted.
**Interaksjon:** hover surface-hover eller primary-hover, 120ms; fokus 2px ring + 2px avstand; slå av overganger ved prefers-reduced-motion; min treffflate 40x40.

**Tone:** Kort, nøytral, handlingsorientert. Etiketter 1–2 ord, kategorietiketter i versaler, tall først, korte verb på knapper (Opprett, Lagre, Åpne). Ingen emoji, ingen utropstegn.
