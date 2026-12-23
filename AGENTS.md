# AGENTS.md – izweiss.de

Static Hugo website for **Internistisches Zentrum Dr. Weiß** (Rotbuchenstraße 1, 81547 München), migrated from Wix to a fast, zero-tracker, DSGVO-compliant static site deployed to Netcup via the orphan `deploy` branch.

## Commands

```sh
nix develop                                          # dev shell (Hugo, Node 22, pnpm, Playwright Chromium)
hugo server                                          # local dev server (http://localhost:1313)
HUGO_ENVIRONMENT=production hugo --gc --minify --panicOnWarning  # production build (what CI runs)
pnpm --dir tests install --frozen-lockfile           # install Playwright test dependencies
pnpm --dir tests test                                # 35 E2E checks across 5 viewports against ./public
scripts/build-deploy-branch.sh                       # build production output onto orphan `deploy` branch
```

Note: `hugo` is not on the default `$PATH` outside `nix develop` (use `nix-shell -p hugo` if needed). In `nix develop`, `shellHook` automatically sets `PLAYWRIGHT_CHROMIUM_EXECUTABLE` so Playwright uses NixOS-packaged Chromium.

## Layout

| Path | Purpose |
|---|---|
| `hugo.toml` | Site config (`locale = "de-DE"`, `title`, `description`, `themeColor`, optional `bookingURL`, `preloadFonts`) |
| `data/practice.yaml` | Single source of truth for homepage copy, address, Google Maps + OpenStreetMap links, opening hours, emergency numbers, services (`coverage: gkv\|privat\|both`), diagnostic groups, therapies, and FAQ |
| `data/team.yaml` | `/team/` page content (`leadDoctor` + `staff.members` placeholders) |
| `data/booking.yaml` | `/termin/` **medatixx `x.webtermin`** integration (`mode: placeholder\|embed\|link`, main `url`, per-category `calendars[]`, visit checklist) |
| `content/team.md`, `content/termin.md` | Page stubs wired to `layouts/team.html` and `layouts/termin.html` |
| `content/impressum.md`, `content/datenschutz.md` | German legal pages (DDG § 5 / DSGVO) |
| `layouts/baseof.html` | `<head>`, SEO/OG/Twitter metadata, Hugo-generated PNG favicons, WOFF2 font preloads, fingerprinted CSS/JS, skip link, and JSON-LD `MedicalClinic` on `/` |
| `layouts/home.html` | Composes `layouts/_partials/sections/*.html` (`hero`, `transition`, `welcome`, `services`, `diagnostics`, `therapies`, `faq`, `contact`) |
| `layouts/_partials/` | `header.html`, `footer.html`, `picture.html` (responsive WebP + fallback), `icon.html` (inline stroke SVGs), `munich-map.html` (real OSM-derived Munich vector SVG), `schema-org.html` |
| `assets/css/main.css` | Complete design system and responsive rules (single stylesheet, minified + fingerprinted) |
| `assets/js/main.js` | Progressive enhancement: sticky header, accessible drawer, services filter, active nav highlight, scroll reveal, and 2-click `medatixx x.webtermin` iframe mount |
| `assets/images/` | Original practice media (`logo.png`, `hero.jpg`, `dr-weiss.png`) processed to WebP/JPG by Hugo |
| `static/fonts/` | Self-hosted variable WOFF2 fonts (`Fraunces` 400–700, `Instrument Sans` 400–600, `latin` + `latin-ext`) |
| `static/.htaccess` | Netcup Apache config: HTTPS+`www` 301, legacy Wix 301 redirects (`/portfolio`, `/portfolio-collections/...`), `/.git` 404, security/cache headers, deflate |
| `tests/` | `pnpm` Playwright E2E suite (`support/static-server.mjs` serves `../public`; `e2e/responsive-clipping.spec.mjs` tests 5 viewports) |
| `scripts/build-deploy-branch.sh` | Clean orphan `deploy` branch builder (worktree + `rsync --delete`) |
| `.github/workflows/hugo.yml` | CI: Hugo build (`v0.173.0`), output audit, Playwright Chromium E2E, and deploy to `deploy` branch on `main` |
| `.github/dependabot.yml` | Monthly grouped updates for `github-actions` (`/`) and `npm` (`/tests`) |
| `flake.nix` | Reproducible Nix dev shell with Hugo, Node 22, pnpm, and Playwright browsers |

## Conventions

- **Content lives in `data/*.yaml`**, not hardcoded in templates. Update `practice.yaml`, `team.yaml`, or `booking.yaml` for copy, hours, phone, address, staff, or booking URL changes.
- **Hugo `v0.170+` / `v0.173+` strictness (`--panicOnWarning`)**:
  - Use `locale` in `hugo.toml` (not deprecated `languageCode`).
  - Use `hugo.Data` in templates (not deprecated `site.Data`).
  - Use `.Description` on pages (not deprecated `.Params.description`).
  - Pipe dynamic `tel:` URLs through `| safeURL` so Go `html/template` never emits `#ZgotmplZ`.
  - Use `&#160;` inside inline SVG `<text>` spans when whitespace must survive Hugo's HTML minifier (e.g., `U1&#160;St.-Quirin-Platz`).
- **German tone & medical accuracy**: Polite „Sie“, typographic quotes „…“, en-dash `–`. Never invent physician first names, statutory Facharzt titles, or staff biographies. Open pre-launch placeholders remain clearly marked in `content/impressum.md` and `data/team.yaml`.
- **DSGVO privacy invariant**: Zero cookies, zero analytics/tracking, self-hosted fonts, no eagerly loaded third-party embeds. The location map (`munich-map.html`) is a static inline vector SVG derived from OpenStreetMap (ODbL `© OpenStreetMap` attributed) with external click-only links to Google Maps and OpenStreetMap. `medatixx x.webtermin` on `/termin/` is click-gated via a 2-click consent panel (`mode: "embed"`) or external link (`mode: "link"`); Playwright fails on any third-party network request.
- **Brand palette**: Forest teal `#0D5D56` (primary), sage `#A7C4BC` / `#5C8B81`, warm alabaster `#FAF9F5`, linen `#F2F2E7`, deep petrol-teal `#0F2B2E`, and logo light blue `#9ABDE3` (`--accent-blue`, `#2C5E8F` ink, `#E6F0FA` soft wash) sampled from `assets/images/logo.png`. Do not reintroduce terracotta/red-orange accents.
- **Responsive & zero-clipping rules**:
  - Breakpoints: `>= 1100px` single-line desktop nav; `641px–1099px` tablet header (logo + `"Termin buchen"` CTA + phone icon + drawer); `<= 899px` stacked hero (2-column split hero stays active at `1024×768` landscape); `<= 640px` compact mobile header and stacked grids.
  - Keep `overflow-x: clip` on both `html` and `body`, and `.mobile-drawer[hidden], .drawer-backdrop[hidden] { display: none; }` so off-canvas transforms never introduce horizontal scrollbars.
  - Headings use `overflow-wrap: break-word; hyphens: auto;` for long German medical compound words.
  - Always keep `pnpm --dir tests test` green across all 5 viewports (`320×568`, `390×844`, `768×1024`, `1024×768`, `1440×900`).
- **Package management & CI**: Use **`pnpm`** only (never `npm`/`yarn`) with `pnpm-lock.yaml` and `pnpm install --frozen-lockfile`. Pin every external GitHub Action in `.github/workflows/` to a full 40-char commit SHA with an inline version tag comment.

## Testing

`pnpm --dir tests test` runs `tests/e2e/responsive-clipping.spec.mjs` against `./public` (build with Hugo first):
- Verifies HTTP `200`, zero console/page errors, zero broken images, and **zero external third-party requests** on `/`, `/team/`, `/termin/`, `/impressum/`, and `/datenschutz/`.
- Enforces zero horizontal overflow, zero viewport clipping, zero internal `scrollWidth`/`scrollHeight` clipping, zero header item collisions, and zero SVG map `<text>` clipping across all 5 viewports.
- Exercises desktop single-line nav, mobile/tablet drawer (`Escape` close, no drawer clipping), `#Leistungen` filter counts (`6` → `4` → `3` → `6`), `#faq` `<details>` accordion, and both map buttons.

## Deploy

Push to `main` → GitHub Actions builds with Hugo extended `v0.173.0` (`--gc --minify --panicOnWarning`), runs output audits + Playwright Chromium E2E, and force-updates the orphan `deploy` branch for Netcup Plesk Git.

## Don'ts

- Don't commit `public/`, `resources/_gen/`, `tests/node_modules/`, `tests/playwright-report/`, or `tests/test-results/`.
- Don't hardcode phone numbers, hours, addresses, services, or staff data in templates.
- Don't add Google Fonts, analytics, cookie banners, or eager third-party map/booking iframes.
- Don't use `npm`/`yarn` or unpinned GitHub Action tags.
