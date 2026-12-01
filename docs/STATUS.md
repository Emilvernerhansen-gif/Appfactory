# Projektstatus
Kort, maskinlæsbar overlevering til en ny session. `npm run status` viser branch, ændringer, commits og "Næste".

## Tilstand
- App: "Huse ved Taulov" i `public/` — villaer og landbrugsejendomme (Boligsiden: villa, farm, hobby farm) ≤ 1.000.000 kr. inden for 10 km (luftlinje) af Taulov (55,5381 N / 9,6102 Ø). Data: `public/data/listings.json` (25 huse, 1. dec. 2026) med `firstSeen` pr. hus; "Ny"-mærke i 7 dage. Favoritter/noter i localStorage med JSON-eksport/import.
- Løbende opdatering: `.github/workflows/update-listings.yml` kører hver 2. time (dagtimer) på default-branchen, committer data og opretter et GitHub-issue med nye huse (besked via mail/GitHub-app). Aktiv på `main`; første manuelle kørsel 1. dec. 2026 OK (184 annoncer, 25 huse, 0 nye).
- Live: https://appfactory.emilvernerhansen.workers.dev (Cloudflare Workers static assets fra `main`, deploy-kommando `npx wrangler deploy --assets=./public --name=appfactory --compatibility-date=2026-11-01`; udgiver automatisk ved push til `main`). Verificeret: siden viser 25 huse.
- Ultra Efficiency Mode aktiv: RTK-hook, kompakte tests (`npm run check`), `AGENTS.md` som eneste instruktionsfil (CLAUDE.md importerer den), OpenCode-konfiguration. Se `docs/TOOLS.md`.
- Cloud: `.claude/hooks/session-start.sh` installerer RTK ved opstart (aktiv på `main`).
- Modern Web Guidance (Google, 211 guides, offline) som projekt-skill; axe-core 4.14.0 WCAG-scan i e2e (kræver `npm ci`). Se `docs/TOOLS.md`.
- `npm run scan-skill -- <sti|url>`: NVIDIA SkillSpector-scanning før installation af skills (bruges af `/upgrade-stack`; dommen er støjende, HIGH-fund vurderes manuelt).
- Claude Code + Codex på Windows-laptoppen (`docs/CODEX.md`); `/codex:review --base main` før merge.
- Ugentligt planlagt tjek mandag 7:36 (rapport, ændrer intet).
- ECC-plugin blev tilføjet (PR #3) og fjernet igen: blev ikke indlæst i cloud-session og overlapper superpowers (72 agenter/328 skills).

## Næste
- Bekræft at første issue-besked om nye huse når frem som push i GitHub-appen.
- Mulige forbedringer: kort-visning, markering af prisfald.
