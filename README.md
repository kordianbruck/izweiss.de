# izweiss.de – Internistisches Zentrum Dr. Weiß

Statische Hugo-Website für das **Internistische Zentrum Dr. Weiß** in München (`https://www.izweiss.de/`).  
Vollständig DSGVO-freundlich: keine Cookies, keine Tracking-Skripte, keine eingebetteten Drittanbieter-Karten und 100 % lokal ausgelieferte Webfonts (*Fraunces* und *Instrument Sans*).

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
- **Impressum & Datenschutz:** [`content/impressum.md`](content/impressum.md) und [`content/datenschutz.md`](content/datenschutz.md)
- **Optionale Online-Terminbuchung:** `bookingURL` in [`hugo.toml`](hugo.toml) setzen. Solange der Wert leer ist, führt der Button „Termin buchen“ zum Bereich Kontakt & Sprechzeiten (`#kontakt`).
- **Bilder:** `assets/images/` (Hugo erzeugt automatisch optimierte responsive WebP- und JPEG-Varianten).

## Vor dem Livegang prüfen

In [`content/impressum.md`](content/impressum.md) sind folgende Pflichtangaben noch für die Bestätigung durch die Praxis markiert:

- Vollständiger Vorname von Dr. med. Weiß
- Genaue gesetzliche Facharztbezeichnungen und Schwerpunkte

## Deployment (Netcup / Plesk Git)

Der GitHub-Actions-Workflow [`.github/workflows/hugo.yml`](.github/workflows/hugo.yml) baut die Seite bei jedem Push auf `main` mit `hugo --gc --minify --panicOnWarning`, prüft die erzeugte Ausgabe und veröffentlicht den Build auf den Orphan-Branch `deploy`.  
Der Netcup-Webspace bezieht den aktuellen Stand direkt aus dem Branch `deploy` (inkl. `static/.htaccess` mit HTTPS/www-Weiterleitung, 301-Redirects für alte Wix-URLs und Caching-Headern).

Lokal kann der Deploy-Branch über das Hilfsskript erzeugt werden:

```bash
scripts/build-deploy-branch.sh
```
