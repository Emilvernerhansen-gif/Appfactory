// Refresh public/data/listings.json with houses <= 1.000.000 kr. within 10 km of Taulov.
//   node scripts/fetch-listings.mjs            fetch live from Boligsiden's public search API
//   node scripts/fetch-listings.mjs a.json ... build from saved API responses ({cases:[...]})
// With NEW_LISTINGS_FILE set, listings not seen in the previous data are written there as Markdown.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { buildDataset, mergeSeen, newListingsMarkdown, ZIP_CODES, MAX_PRICE } from '../public/listings.mjs';

const OUT = 'public/data/listings.json';
const files = process.argv.slice(2);
let cases = [];

if (files.length) {
  for (const f of files) cases.push(...(JSON.parse(await readFile(f, 'utf8')).cases || []));
} else {
  for (let page = 1; page <= 20; page++) {
    const url = new URL('https://api.boligsiden.dk/search/cases');
    for (const z of ZIP_CODES) url.searchParams.append('zipCodes', z);
    url.searchParams.set('priceMax', MAX_PRICE); url.searchParams.set('per_page', 50); url.searchParams.set('page', page);
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw Error(`Boligsiden svarede ${res.status} på side ${page}`);
    const d = await res.json();
    cases.push(...(d.cases || []));
    if (!d.cases?.length || cases.length >= d.totalHits) break;
  }
}

let prev = null;
try { prev = JSON.parse(await readFile(OUT, 'utf8')); } catch {}
const data = buildDataset(cases, new Date().toISOString());
const fresh = mergeSeen(prev, data);
await mkdir('public/data', { recursive: true });
// Unchanged listings: keep the file as is, so the scheduled job makes no commit (and no new deploy).
if (JSON.stringify(prev?.items) !== JSON.stringify(data.items)) await writeFile(OUT, JSON.stringify(data, null, 1) + '\n');
if (fresh.length && process.env.NEW_LISTINGS_FILE) await writeFile(process.env.NEW_LISTINGS_FILE, newListingsMarkdown(fresh));
console.log(`${cases.length} annoncer læst, ${data.items.length} huse gemt i ${OUT}, ${fresh.length} nye`);
