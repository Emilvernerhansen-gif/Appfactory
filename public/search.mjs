// Shared search logic for the browser and the Cloudflare Worker: filters, Boligsiden mapping, normalising and links.
export const UPSTREAM = 'https://api.boligsiden.dk';
export const PER_PAGE = 50;
export const MAX_PAGES = 3; // Workers Free has 10 ms CPU per request; one 50-case page is ~2 MB JSON
export const MAX_LOCATIONS = 12;

export const TYPES = {
  villa: { label: 'Villa', up: ['villa'] },
  terraced: { label: 'Rækkehus', up: ['terraced house'] },
  farm: { label: 'Landejendom / nedlagt landbrug', up: ['farm', 'hobby farm'] },
  villaApt: { label: 'Villalejlighed', up: ['villa apartment'] },
  condo: { label: 'Ejerlejlighed', up: ['condo'] },
  holiday: { label: 'Fritidshus', up: ['holiday house'] },
  plot: { label: 'Helårsgrund', up: ['full year plot'] },
};
const TYPE_BY_UP = Object.fromEntries(Object.entries(TYPES).flatMap(([k, t]) => t.up.map(u => [u, k])));

export const AREAS = [
  { zip: 7000, label: '7000 Fredericia / Taulov' }, { zip: 6000, label: '6000 Kolding' }, { zip: 7100, label: '7100 Vejle' },
  { zip: 7080, label: '7080 Børkop' }, { zip: 6051, label: '6051 Almind' }, { zip: 6052, label: '6052 Viuf' }, { zip: 5500, label: '5500 Middelfart' },
];
export const ENERGY = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
export const SORTS = { new: 'Nyeste først', price: 'Laveste pris', sqm: 'Laveste pris pr. m²', lot: 'Største grund', days: 'Længste liggetid' };
export const DAYS = { '': 'Alle', 7: 'Nye (seneste 7 dage)', 30: 'Seneste 30 dage', 90: 'Ligget længe (over 90 dage)' };

// name: [min, max] for whole-number range fields
const NUMS = { priceMin: [0, 1e9], priceMax: [0, 1e9], expenseMax: [0, 1e6], areaMin: [0, 1e5], areaMax: [0, 1e5], lotMin: [0, 1e8], lotMax: [0, 1e8], roomsMin: [0, 50], yearMin: [1000, 2100], yearMax: [1000, 2100] };

export const emptyFilter = () => ({ zips: [], cities: [], types: [], energy: [], floors: '', basement: '', days: '', sort: 'new', ...Object.fromEntries(Object.keys(NUMS).map(k => [k, null])) });

export const slug = s => s.toLocaleLowerCase('da').replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Free text "7100, Børkop; 6040" -> { zips, cities }
export function parseLocations(text) {
  const zips = [], cities = [];
  for (const part of String(text).split(/[,;\n]+/).map(s => s.trim()).filter(Boolean)) {
    if (/^\d{4}$/.test(part)) zips.push(+part);
    else if (/^[\p{L} .'-]{2,40}$/u.test(part)) cities.push(part);
    else throw Error(`Ukendt område: "${part.slice(0, 40)}". Skriv postnumre (4 cifre) eller bynavne.`);
  }
  return { zips, cities };
}

// Validate a filter object (from the UI, a preset or a query string). Throws a Danish message on bad input.
export function validateFilter(f) {
  const out = emptyFilter();
  if (!f || typeof f !== 'object') throw Error('Ugyldigt filter');
  out.zips = [...new Set((f.zips || []).map(Number))];
  if (out.zips.some(z => !Number.isInteger(z) || z < 1000 || z > 9999)) throw Error('Postnumre skal være 4 cifre');
  out.cities = [...new Set((f.cities || []).map(c => String(c).trim()).filter(Boolean))];
  if (out.cities.some(c => !/^[\p{L} .'-]{2,40}$/u.test(c))) throw Error('Ugyldigt bynavn');
  if (out.zips.length + out.cities.length > MAX_LOCATIONS) throw Error(`Vælg højst ${MAX_LOCATIONS} områder`);
  out.types = [...new Set(f.types || [])]; if (out.types.some(t => !TYPES[t])) throw Error('Ukendt boligtype');
  out.energy = [...new Set((f.energy || []).map(e => String(e).toUpperCase()))]; if (out.energy.some(e => !ENERGY.includes(e))) throw Error('Ukendt energimærke');
  for (const [k, [lo, hi]] of Object.entries(NUMS)) {
    const v = f[k];
    if (v === null || v === undefined || v === '') continue;
    const n = Number(v);
    if (!Number.isInteger(n) || n < lo || n > hi) throw Error(`Ugyldig værdi i ${k}`);
    out[k] = n;
  }
  for (const [a, b, name] of [['priceMin', 'priceMax', 'Pris'], ['areaMin', 'areaMax', 'Boligareal'], ['lotMin', 'lotMax', 'Grundareal'], ['yearMin', 'yearMax', 'Byggeår']])
    if (out[a] !== null && out[b] !== null && out[a] > out[b]) throw Error(`${name}: "fra" er større end "til"`);
  out.floors = ['', '1', '2'].includes(String(f.floors ?? '')) ? String(f.floors ?? '') : (() => { throw Error('Ugyldigt antal plan'); })();
  out.basement = ['', 'yes', 'no'].includes(f.basement ?? '') ? (f.basement ?? '') : (() => { throw Error('Ugyldig kældervalg'); })();
  out.days = ['', '7', '30', '90'].includes(String(f.days ?? '')) ? String(f.days ?? '') : (() => { throw Error('Ugyldig liggetid'); })();
  out.sort = SORTS[f.sort || 'new'] ? (f.sort || 'new') : (() => { throw Error('Ukendt sortering'); })();
  return out;
}

const LIST = { zips: 'zip', cities: 'city', types: 'type', energy: 'energy' };
export function filterToQuery(f) {
  const q = new URLSearchParams();
  for (const [k, p] of Object.entries(LIST)) if (f[k].length) q.set(p, f[k].join(','));
  for (const k of [...Object.keys(NUMS), 'floors', 'basement', 'days']) if (f[k] !== null && f[k] !== '') q.set(k, f[k]);
  q.set('sort', f.sort);
  return q;
}
export function queryToFilter(q) {
  const f = {};
  for (const [k, p] of Object.entries(LIST)) f[k] = (q.get(p) || '').split(',').filter(Boolean);
  for (const k of [...Object.keys(NUMS), 'floors', 'basement', 'days', 'sort']) if (q.has(k)) f[k] = q.get(k);
  return validateFilter(f);
}

// Boligsiden requests for a filter: one for the postal codes, one per city name.
export function upstreamUrls(f, base = UPSTREAM) {
  if (!f.zips.length && !f.cities.length) throw Error('Vælg mindst ét område');
  const common = new URLSearchParams();
  common.set('addressTypes', (f.types.length ? f.types : Object.keys(TYPES)).flatMap(t => TYPES[t].up).join(','));
  for (const [k, up] of [['priceMin', 'priceMin'], ['priceMax', 'priceMax'], ['expenseMax', 'monthlyExpenseMax'], ['areaMin', 'areaMin'], ['areaMax', 'areaMax'], ['lotMin', 'lotAreaMin'], ['roomsMin', 'numberOfRoomsMin']])
    if (f[k] !== null) common.set(up, f[k]);
  common.set('sortBy', 'daysListed'); common.set('sortAscending', f.days === '90' || f.sort === 'days' ? 'false' : 'true');
  common.set('per_page', PER_PAGE);
  const urls = [];
  const make = add => { const u = new URL(base.replace(/\/$/, '') + '/search/cases'); u.search = common.toString(); add(u.searchParams); return u; };
  if (f.zips.length) urls.push(make(p => f.zips.forEach(z => p.append('zipCodes', z))));
  for (const c of f.cities) urls.push(make(p => p.set('cities', slug(c))));
  return urls;
}

const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// One Boligsiden case -> clean card, or null when unusable.
export function normalize(c) {
  const a = c?.address || {}, type = TYPE_BY_UP[c?.addressType], s = str(c?.slugAddress || a.slugAddress);
  if (!type || !str(c.caseID) || !/^[a-z0-9.-]+$/.test(s)) return null;
  const road = str(a.roadName), no = str(a.houseNumber, 20);
  const door = [a.floor === '0' ? 'st.' : a.floor ? `${a.floor}.` : '', str(a.door, 10)].filter(Boolean).join(' ');
  const img = (c.defaultImage?.imageSources || []).find(i => i?.size?.width === 600) || c.defaultImage?.imageSources?.at(-1);
  const building = (a.buildings || []).find(b => b?.housingArea > 0);
  const e = /^[a-g]/i.exec(str(c.energyLabel, 8));
  return {
    id: str(c.caseID, 100), address: [`${road} ${no}`.trim(), door].filter(Boolean).join(', '), road, no,
    zip: num(a.zipCode), city: str(a.cityName || a.zip?.name, 80), type,
    price: num(c.priceCash), expense: num(c.monthlyExpense), area: num(c.housingArea),
    basement: ['condo', 'villaApt'].includes(type) ? null : num(building?.basementArea), lot: num(c.lotArea),
    rooms: num(c.numberOfRooms), floors: num(c.numberOfFloors), year: num(c.yearBuilt), energy: e ? e[0].toUpperCase() : '',
    days: num(c.daysOnMarket), realtor: str(c.realtor?.name, 120),
    image: typeof img?.url === 'string' && img.url.startsWith('https://images.boligsiden.dk/') ? img.url : '',
    url: `https://www.boligsiden.dk/adresse/${s}`,
  };
}

export function matches(x, f) {
  const has = (v, min, max) => (min === null || (v !== null && v >= min)) && (max === null || (v !== null && v <= max));
  return (!f.zips.length && !f.cities.length || f.zips.includes(x.zip) || f.cities.some(c => slug(c) === slug(x.city || '')))
    && (!f.types.length || f.types.includes(x.type))
    && has(x.price, f.priceMin, f.priceMax) && has(x.expense, null, f.expenseMax) && has(x.area, f.areaMin, f.areaMax)
    && has(x.lot, f.lotMin, f.lotMax) && has(x.rooms, f.roomsMin, null) && has(x.year, f.yearMin, f.yearMax)
    && (!f.floors || (f.floors === '1' ? x.floors === 1 : x.floors >= 2))
    && (!f.basement || (f.basement === 'yes' ? x.basement > 0 : !x.basement))
    && (!f.energy.length || f.energy.includes(x.energy))
    && (!f.days || (f.days === '90' ? x.days > 90 : x.days !== null && x.days <= +f.days));
}

export const sqmPrice = x => (x.price && x.area ? Math.round(x.price / x.area) : null);
const last = v => (v === null || v === undefined ? Infinity : v);
const SORTERS = {
  new: (a, b) => last(a.days) - last(b.days), price: (a, b) => last(a.price) - last(b.price),
  sqm: (a, b) => last(sqmPrice(a)) - last(sqmPrice(b)), lot: (a, b) => (b.lot || 0) - (a.lot || 0), days: (a, b) => (b.days || 0) - (a.days || 0),
};
export const sortCards = (cards, sort) => [...cards].sort(SORTERS[sort] || SORTERS.new);

const seg = s => encodeURIComponent(s.toLocaleLowerCase('da').trim().replace(/\s+/g, '-'));
export function links(x) {
  const full = [x.address, [x.zip, x.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const m = !x.road && /^(.*?)\s+(\d+\w*)/.exec(x.address || ''), road = x.road || m?.[1], no = x.no || m?.[2];
  return {
    maps: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(full)}`,
    route: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(full)}`,
    dingeo: road && no && x.zip && x.city ? `https://www.dingeo.dk/adresse/${x.zip}-${seg(x.city)}/${seg(road)}-${seg(no)}/` : '',
  };
}

export const kr = n => `${Math.round(n).toLocaleString('da-DK')} kr.`;
