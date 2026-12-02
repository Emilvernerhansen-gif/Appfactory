# Privatøkonomi

Et browserbaseret værktøj til privatøkonomi: budget, gæld, afvikling og opsparing – med parametre, du kan justere og se effekten af med det samme. Alle data gemmes lokalt i din browser.

## Funktioner

- **Oversigt** – nøgletal for måneden, gældfri-dato, besparelse ift. minimumsydelser og advarsler (underskud, ydelser der ikke dækker renter, høj gældsandel).
- **Budget** – indtægter og udgifter med hyppighed (ugentlig til årlig), kategorier og fordeling pr. kategori. Rådighedsbeløbet beregnes efter gældsydelser og fast opsparing.
- **Gæld** – lån med restgæld, rente, minimumsydelse og gebyr. Viser månedlig rente, effektiv årlig rente og løbetid ved kun minimum. Rækkefølgen kan ændres (bruges af strategien "Egen rækkefølge").
- **Afvikling** – simulering måned for måned med:
  - fast ekstra afdrag og/eller en andel af det månedlige overskud,
  - strategi: lavine (højeste rente først), snebold (mindste gæld først) eller egen rækkefølge,
  - sneboldeffekt (frigivne ydelser rulles videre),
  - renteændring i procentpoint for stresstest,
  - stablet graf over restgæld, indfrielse pr. lån, sammenligning af strategier og afviklingstabel pr. måned/år.
- **Opsparing** – prognose med rentes rente, inflationsjusteret købekraft, frigivne gældsydelser efter gældfrihed og nettoformue over tid.
- **Indstillinger** – eksport/import af JSON og nulstilling til eksempeldata.
- Lys/mørk tilstand og mobilvenligt layout.

## Kom i gang

```bash
npm install
npm run dev      # udviklingsserver
npm test         # kør tests (Vitest)
npm run build    # typecheck + produktionsbuild i dist/
```

## Struktur

| Mappe | Indhold |
| --- | --- |
| `src/lib` | Ren beregningslogik uden UI: budget, lånematematik, afviklingsmotor, opsparing, lagring, samlet plan |
| `src/components` | React-komponenter for hver fane, grafer (afhængighedsfri SVG) og inputfelter |
| `src/hooks` | State-hook med automatisk lagring samt tema |
| `PRD.json` | Opgaveliste for udviklingen |

## Beregningsforudsætninger

- Renter tilskrives månedligt med den nominelle årsrente / 12. Justerede renter kan ikke blive negative.
- Hver måned betales først minimumsydelser, derefter fordeles resten af gældsbudgettet efter strategien.
- Gebyrer betales oven i ydelsen og nedbringer ikke gælden.
- Opsparingens afkast og inflation omregnes geometrisk til månedlige satser.
- Værktøjet er vejledende og erstatter ikke rådgivning.

## Én HTML-fil (fx til en Android-APK)

```bash
npm run build:single   # skriver release/privatokonomi.html
```

Filen indeholder al JS og CSS og virker offline fra `file://`. Data gemmes i `localStorage`. I en Android-WebView skal `settings.setDomStorageEnabled(true)` være slået til, ellers gemmes intet.
