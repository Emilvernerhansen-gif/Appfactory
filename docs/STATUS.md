# Projektstatus
Kort, maskinlæsbar overlevering til en ny session. `npm run status` viser branch, ændringer, commits og "Næste".

## Tilstand
- App: "Huse ved Taulov" i `public/` — huse til salg ≤ 1.000.000 kr. inden for 10 km (luftlinje) af Taulov (55,5381 N / 9,6102 Ø). Data: `public/data/listings.json` fra Boligsidens offentlige søge-API (snapshot 1. dec. 2026, 26 huse). Opdatér med `npm run update-data` (kræver adgang til api.boligsiden.dk; cloud-sessionen er blokeret, snapshot hentet via Firecrawl). Favoritter/noter i localStorage med JSON-eksport/import.
- Ultra Efficiency Mode aktiv: RTK-hook, kompakte tests (`npm run check`), `AGENTS.md` som eneste instruktionsfil (CLAUDE.md importerer den), OpenCode-konfiguration. Se `docs/TOOLS.md`.
- Cloud: `.claude/hooks/session-start.sh` installerer RTK ved opstart (aktiv på `main`).
- Modern Web Guidance (Google, 211 guides, offline) som projekt-skill; axe-core 4.14.0 WCAG-scan i e2e (kræver `npm ci`). Se `docs/TOOLS.md`.
- `npm run scan-skill -- <sti|url>`: NVIDIA SkillSpector-scanning før installation af skills (bruges af `/upgrade-stack`; dommen er støjende, HIGH-fund vurderes manuelt).
- Claude Code + Codex på Windows-laptoppen (`docs/CODEX.md`); `/codex:review --base main` før merge.
- Ugentligt planlagt tjek mandag 7:36 (rapport, ændrer intet).
- ECC-plugin blev tilføjet (PR #3) og fjernet igen: blev ikke indlæst i cloud-session og overlapper superpowers (72 agenter/328 skills).

## Næste
- Kør `npm run update-data` på laptoppen for friske annoncer (ikke verificeret live: api.boligsiden.dk blokeret i cloud-sessionen), commit `public/data/listings.json`.
- Mulige forbedringer: kort-visning, automatisk dagligt dataudtræk (GitHub Actions kræver godkendelse), markering af nye/solgte huse siden sidst.
