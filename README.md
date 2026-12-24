# izweiss.de – Internistisches Zentrum Dr. Weiß

Statische Hugo-Website für das **Internistische Zentrum Dr. Weiß** in München (`https://www.izweiss.de/`).  
Vollständig DSGVO-freundlich: keine Cookies, keine Tracking-Skripte, keine eingebetteten Drittanbieter-Karten und 100 % lokal ausgelieferte Webfonts (*Inter*).

## Lokale Entwicklung

Mit Nix (`flake.nix`):

```bash
nix develop
hugo server
```

Ohne Dev-Shell direkt mit `nix-shell`:

```bash
nix-shell -p hugo --run "hugo server"
```

## Inhalte pflegen

- **Startseite (Texte, Leistungen, Untersuchungen, Therapien, Sprechzeiten, FAQ, Kontakt):** [`data/practice.yaml`](data/practice.yaml)
- **Team-Seite (`/team/`):** [`data/team.yaml`](data/team.yaml) – enthält Dr. Markus Weiß, Dr. Eberhard Koll, Dr. med. Ulrich Valta-Seufzer, das Praxisteam sowie Praxis- und Therapiehund Paolo; sobald Fotos (`assets/images/...`) vorliegen, einfach bei den jeweiligen Einträgen unter `image` ergänzen.
- **Online-Terminbuchung (`/termin/`, medatixx `x.webtermin`):** [`data/booking.yaml`](data/booking.yaml)
  - `mode: "placeholder"` (Standard): Hinweis auf die laufende Anbindung + Telefon/E-Mail.
  - `mode: "embed"`: DSGVO-konforme 2-Klick-Iframe-Einbindung (lädt `x.webtermin` erst nach aktivem Klick).
  - `mode: "link"`: Direkter Buchungslink in einem neuen Tab.
  - Die Buchungs-URL(s) aus **medatixx x.webtermin** unter `url` (und/oder pro Terminart unter `calendars[].url`) eintragen. *(Hinweis: `x.webtermin` bietet keine öffentliche REST-API für statische Frontends; eine direkte serverseitige API-Anbindung wäre nur über den lizenzpflichtigen medatixx-HealthHub mit FHIR-R4-Partnerregistrierung möglich.)*
- **Impressum & Datenschutz:** [`content/impressum.md`](content/impressum.md) und [`content/datenschutz.md`](content/datenschutz.md)
- **Optionale globale Weiterleitung:** `bookingURL` in [`hugo.toml`](hugo.toml) setzen, falls „Termin buchen“ im Header/Hero direkt extern statt auf `/termin/` führen soll.
- **Bilder:** `assets/images/` (Hugo erzeugt automatisch optimierte responsive WebP- und JPEG-Varianten).

## Vor dem Livegang prüfen

In [`content/impressum.md`](content/impressum.md) ist folgende Pflichtangabe noch für die Bestätigung durch die Praxis markiert:

- Genaue gesetzliche Facharzt- und Zusatzbezeichnungen

## Tests

Die Playwright-Testsuite in [`tests/`](tests/) prüft alle Seiten (`/`, `/team/`, `/termin/`, `/impressum/`, `/datenschutz/`) auf fünf Bildschirmgrößen (`320×568`, `390×844`, `768×1024`, `1024×768`, `1440×900`) auf fehlendes horizontales Scrollen, kein Clipping von Text/Elementen/SVG-Kartenlabels, kollisionsfreie Header-Navigation, keine Drittanbieter-Requests sowie Filter-, FAQ- und Drawer-Interaktionen:

```bash
hugo --gc --minify
pnpm --dir tests install --frozen-lockfile
pnpm --dir tests test
```

## Deployment (Netcup / Plesk Git)

Der GitHub-Actions-Workflow [`.github/workflows/hugo.yml`](.github/workflows/hugo.yml) baut die Seite bei jedem Push auf `main` mit `hugo --gc --minify --panicOnWarning`, prüft die erzeugte Ausgabe und veröffentlicht den Build auf den Orphan-Branch `deploy`.  
Der Netcup-Webspace bezieht den aktuellen Stand direkt aus dem Branch `deploy` (inkl. `static/.htaccess` mit HTTPS/www-Weiterleitung, 301-Redirects für alte Wix-URLs und Caching-Headern).

Lokal kann der Deploy-Branch über das Hilfsskript erzeugt werden:

```bash
scripts/build-deploy-branch.sh
```
