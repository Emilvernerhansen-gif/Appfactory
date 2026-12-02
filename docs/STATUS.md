# Projektstatus
Kort, maskinlæsbar overlevering til en ny session. `npm run status` viser branch, ændringer, commits og "Næste".

## Tilstand
- Ultra Efficiency Mode aktiv: RTK-hook, kompakte tests (`npm run check`), `AGENTS.md` som eneste instruktionsfil (CLAUDE.md importerer den), OpenCode-konfiguration. Se `docs/TOOLS.md`.
- App: "Boligjagt" (`public/`): fleksibelt boligkøbsværktøj. Filterpanel (dialog) med flere områder (hurtigvalg Trekantområdet + fritekst postnr./byer), 7 boligtyper, pris/ejerudgift/areal/grund/værelser/plan/byggeår/kælder/energimærke/liggetid, 5 sorteringer; gemte søgeprofiler; 4 faner (Søg & nye, Gemte, Fremvisning, Skjulte); NY-badge fra lokal set-historik (24 t); stjerner, noter, kr./m², Google Maps/rute/DinGeo-links; manuel tilføjelse; JSON-backup (v2, migrerer v1-favoritter) + Del (Web Share). Logik: `public/search.mjs` (delt med Worker), `public/store.mjs`.
- Worker: `worker/index.mjs` + `wrangler.jsonc` – statiske filer fra `public/` og `GET /api/listings` (live Boligsiden `api.boligsiden.dk/search/cases`, verificerede parametre: zipCodes (gentaget), cities (slug), addressTypes (komma), priceMin/Max, areaMin, lotAreaMin, sortBy=daysListed; resten filtreres i Workeren). Cache API 10 min. Maks 3 sider à 50 pr. søgning (Workers Free: 10 ms CPU; ~3 ms/MB JSON). `npm start` kører samme Worker-kode lokalt; `FIXTURE=` til offline-test.
- Live: https://appfactory.emilvernerhansen.workers.dev (Cloudflare Workers Builds fra `main`; deploy-kommando `npx wrangler deploy --assets=./public --name=appfactory --compatibility-date=2026-11-01` virker også med Worker-scriptet – verificeret med `--dry-run`).
- Notifikationer: `.github/workflows/update-listings.yml` (hver 2. time) opretter GitHub-issue ved nye villaer/landbrug ≤ 1 mio. kr. ≤ 10 km fra Taulov (`scripts/fetch-listings.mjs`, `public/listings.mjs`, `public/data/listings.json` – sidstnævnte bruges også til migrering af gamle favoritter).
- Cloud: `.claude/hooks/session-start.sh` installerer RTK ved opstart (aktiv på `main`).
- Modern Web Guidance (Google, 211 guides, offline) som projekt-skill; axe-core 4.14.0 WCAG-scan i e2e (kræver `npm ci`). Se `docs/TOOLS.md`.
- `npm run scan-skill -- <sti|url>`: NVIDIA SkillSpector-scanning før installation af skills (bruges af `/upgrade-stack`; dommen er støjende, HIGH-fund vurderes manuelt).
- Claude Code + Codex på Windows-laptoppen (`docs/CODEX.md`); `/codex:review --base main` før merge.
- Ugentligt planlagt tjek mandag 7:36 (rapport, ændrer intet).
- ECC-plugin blev tilføjet (PR #3) og fjernet igen: blev ikke indlæst i cloud-session og overlapper superpowers (72 agenter/328 skills).

## Næste
- `/api/listings` verificeret live 2. dec. 2026 (lille søgning: 18 huse; stor søgning 7 postnr. + by: 200 OK, 1393 hits, afkortet). Ved fejl 1102 (CPU) sænk MAX_PAGES/PER_PAGE i `public/search.mjs`.
- Cloudflare preview-builds af andre branches fejler (fejlede også før Worker-koden); tjek "Preview command" i Cloudflare.
- Mulige forbedringer: notifikationer pr. søgeprofil (kræver profiler i repo), kort-visning, prisfald-markering.
