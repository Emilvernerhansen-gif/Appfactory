# Designkontrakt – Privatøkonomi

Skandinavisk, saglig og rolig. Tal er hovedpersonen; pynt er fravalgt.

## Farver (kontrast mod overflade ≥ 7:1 for tekst)
| Token | Lys | Mørk | Brug |
| --- | --- | --- | --- |
| `--bg` | `#f3f2ee` | `#121416` | Eneste baggrundsfarve |
| `--card` | `#ffffff` | `#1b1e21` | Eneste overfladefarve (kort, felter) |
| `--text` | `#111418` | `#eceae4` | Brødtekst og tal |
| `--muted` | `#3d4550` | `#b5b9bf` | Sekundær tekst |
| `--accent` | `#1f4e79` | `#9cc3e6` | Eneste accent: aktiv fane, links, skydere |
| `--good` / `--bad` / `--warn` | `#1d5e2c` / `#8f1d22` / `#6b4a00` | `#8fd19e` / `#f2a7a3` / `#e8c46a` | Kun status, aldrig dekoration |
| `--border` | `#c9c6bd` | `#3a3f45` | Hårlinjer |

Grafer bruger dæmpede, mørke serifarver (`#1f4e79`, `#a4262c`, `#2f6b3a`, `#8a5a00` …) – ingen gradienter.

## Typografi
- Systemfont (`system-ui`), 15 px brødtekst, overskrifter 600–700.
- Alle beløb med `tabular-nums` og højrestillet i tabeller.

## Form
- Hjørneradius 6 px, ingen skygger; kort adskilles med 1 px hårlinje.
- Nøgletal vises som label/værdi-rækker, ikke som farvede bokse.
- Ingen emojis i knapper eller labels.

## Mobil
- Designet til 360–430 px; 0 px vandret scroll (brede tabeller scroller i egen beholder).
- Klikflader mindst 44 × 44 px; primære handlinger i fuld bredde på smalle skærme.
- Synligt fokus: 2 px accent-outline.
