# Projektstatus
Kort, maskinlæsbar overlevering til en ny session. `npm run status` viser branch, ændringer, commits og "Næste".

## Tilstand
- App: "Huse ved Taulov" i `public/` — villaer og landbrugsejendomme (Boligsiden: villa, farm, hobby farm) ≤ 1.000.000 kr. inden for 10 km (luftlinje) af Taulov (55,5381 N / 9,6102 Ø). Data: `public/data/listings.json` (25 huse, 1. dec. 2026) med `firstSeen` pr. hus; "Ny"-mærke i 7 dage. Favoritter/noter i localStorage med JSON-eksport/import.
- Løbende opdatering: `.github/workflows/update-listings.yml` kører hver 2. time (dagtimer) på default-branchen, committer data og opretter et GitHub-issue med nye huse (besked via mail/GitHub-app). Aktiv først efter merge til `main`; ikke kørt endnu (api.boligsiden.dk blokeret i cloud-sessionen).
- Ultra Efficiency Mode aktiv: RTK-hook, kompakte tests (`npm run check`), `AGENTS.md` som eneste instruktionsfil (CLAUDE.md importerer den), OpenCode-konfiguration. Se `docs/TOOLS.md`.
- Cloud: `.claude/hooks/session-start.sh` installerer RTK ved opstart (aktiv på `main`).
- Modern Web Guidance (Google, 211 guides, offline) som projekt-skill; axe-core 4.14.0 WCAG-scan i e2e (kræver `npm ci`). Se `docs/TOOLS.md`.
- `npm run scan-skill -- <sti|url>`: NVIDIA SkillSpector-scanning før installation af skills (bruges af `/upgrade-stack`; dommen er støjende, HIGH-fund vurderes manuelt).
- Claude Code + Codex på Windows-laptoppen (`docs/CODEX.md`); `/codex:review --base main` før merge.
- Ugentligt planlagt tjek mandag 7:36 (rapport, ændrer intet).
- App 2: "Privatøkonomi" i `apps/privatokonomi/` (Vite/React/TS) på branch `claude/privatokonomi` — budget, gæld med justeringer pr. lån (ekstra afdrag, renteændring, engangsbeløb), afviklingsplan, opsparing med buffer. Gemmer lokalt + i brugerens claude.ai-konto (artifact `db`, `data/users/<id>/privatokonomi`) når den åbnes via artifact-linket https://claude.ai/artifact/QoyWND3JqGi1J9meLuwJjt. Test: `cd apps/privatokonomi && npm ci && npm test && npm run build`. Opgaveliste: `apps/privatokonomi/PRD.json`.
- ECC-plugin blev tilføjet (PR #3) og fjernet igen: blev ikke indlæst i cloud-session og overlapper superpowers (72 agenter/328 skills).

## Næste
- Privatøkonomi: brugeren afprøver artifact-linket på telefonen (gem i konto bekræftes ved at åbne på to enheder); evt. offline-PWA når appen hostes.
- Merge til `main` (kræver godkendelse), kør workflowet manuelt én gang (Actions → "Opdatér huse ved Taulov" → Run workflow) og bekræft at Boligsiden svarer fra GitHub; slå GitHub-appens push-notifikationer til for issues.
- Hosting af appen (så telefonen får nye data) kræver godkendelse: `/publish-app`.
