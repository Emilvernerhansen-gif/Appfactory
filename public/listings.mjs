// Pure logic for the Taulov house search: normalising Boligsiden data, distance, filtering and user data.
export const CENTER = { name: 'Taulov', lat: 55.538146, lon: 9.610191 }; // GeoNames: Taulov, 7000 Fredericia
export const MAX_KM = 10;
export const MAX_PRICE = 1_000_000;
export const TYPES = { villa: 'Villa', farm: 'Landbrugsejendom', 'hobby farm': 'Landbrugsejendom (fritid)' };
// Postal codes that touch the 10 km circle around Taulov; distance is filtered exactly afterwards.
export const ZIP_CODES = [7000, 6000, 6040, 6051, 6052, 6092, 6093, 5500, 7080];

export function distanceKm(a, b) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// One Boligsiden API case -> compact listing, or null when it is not a house within the brief.
export function normalize(c) {
  const a = c?.address || {}, co = c?.coordinates || a.coordinates || {};
  const lat = num(co.lat), lon = num(co.lon), price = num(c?.priceCash);
  const slug = str(c?.slugAddress || a.slugAddress);
  if (!TYPES[c?.addressType] || lat === null || lon === null || price === null || price <= 0 || price > MAX_PRICE || !/^[a-z0-9.-]+$/.test(slug)) return null;
  const km = Math.round(distanceKm(CENTER, { lat, lon }) * 100) / 100;
  if (km > MAX_KM) return null;
  const door = [a.floor && a.floor !== '0' ? `${a.floor}.` : a.floor === '0' ? 'st.' : '', a.door].filter(Boolean).join(' ');
  const img = (c.defaultImage?.imageSources || []).find(s => s?.size?.width === 600) || c.defaultImage?.imageSources?.at(-1);
  return {
    id: str(c.caseID, 100),
    address: [`${str(a.roadName)} ${str(a.houseNumber, 20)}`.trim(), door].filter(Boolean).join(', '),
    zip: num(a.zipCode), city: str(a.cityName || a.zip?.name, 80),
    type: c.addressType, price, km,
    area: num(c.housingArea), lot: num(c.lotArea), rooms: num(c.numberOfRooms), year: num(c.yearBuilt),
    energy: str(c.energyLabel, 4).toUpperCase(), days: num(c.daysOnMarket), expense: num(c.monthlyExpense),
    image: typeof img?.url === 'string' && img.url.startsWith('https://images.boligsiden.dk/') ? img.url : '',
    url: `https://www.boligsiden.dk/adresse/${slug}`,
  };
}

export function buildDataset(cases, fetchedAt) {
  const seen = new Set(), items = [];
  for (const c of cases) { const x = normalize(c); if (x && x.id && !seen.has(x.id)) { seen.add(x.id); items.push(x); } }
  items.sort((a, b) => a.km - b.km);
  return { version: 1, source: 'Boligsiden.dk', fetchedAt, center: CENTER, maxKm: MAX_KM, maxPrice: MAX_PRICE, items };
}

// Carry firstSeen over from the previous dataset and report listings that are new since then.
export function mergeSeen(prev, data) {
  const seen = new Map((prev?.items || []).map(x => [x.id, x.firstSeen || prev.fetchedAt]));
  data.since = prev?.since || prev?.fetchedAt || data.fetchedAt;
  for (const x of data.items) x.firstSeen = seen.get(x.id) || data.fetchedAt;
  return prev ? data.items.filter(x => !seen.has(x.id)) : [];
}

export function newListingsMarkdown(items) {
  return items.map(x => `- **${kr(x.price)}** – [${x.address}, ${x.zip} ${x.city}](${x.url}) · ${TYPES[x.type]}${x.area ? ` · ${x.area} m²` : ''} · ${String(x.km).replace('.', ',')} km fra Taulov`).join('\n') + '\n';
}

export const isNew = (x, since, now = Date.now()) => !!x.firstSeen && x.firstSeen > since && now - Date.parse(x.firstSeen) < 7 * 864e5;

export function validateDataset(d) {
  if (!d || d.version !== 1 || !Array.isArray(d.items)) throw Error('Ugyldig boligdata');
  return d.items.filter(x => x && typeof x.id === 'string' && typeof x.address === 'string' && Number.isFinite(x.price) && Number.isFinite(x.km)
    && TYPES[x.type] && x.price <= MAX_PRICE && x.km <= MAX_KM && typeof x.url === 'string' && x.url.startsWith('https://www.boligsiden.dk/'));
}

const sorters = {
  km: (a, b) => a.km - b.km,
  price: (a, b) => a.price - b.price,
  sqm: (a, b) => (a.area ? a.price / a.area : Infinity) - (b.area ? b.price / b.area : Infinity),
  area: (a, b) => (b.area || 0) - (a.area || 0),
  new: (a, b) => (a.days ?? Infinity) - (b.days ?? Infinity),
};
export function filterSort(items, { maxPrice = MAX_PRICE, maxKm = MAX_KM, type = '', q = '', favOnly = false, sort = 'km' } = {}, user = {}) {
  const needle = q.trim().toLocaleLowerCase('da');
  return items.filter(x => x.price <= maxPrice && x.km <= maxKm && (!type || x.type === type) && (!favOnly || user[x.id]?.fav)
    && (!needle || `${x.address} ${x.zip} ${x.city} ${user[x.id]?.note || ''}`.toLocaleLowerCase('da').includes(needle)))
    .sort(sorters[sort] || sorters.km);
}

// User data: { [listingId]: { fav: boolean, note: string } }
export function validateUser(u) {
  if (!u || typeof u !== 'object' || Array.isArray(u)) throw Error('Ugyldige favoritter');
  const out = {}, keys = Object.keys(u);
  if (keys.length > 5000) throw Error('For mange poster');
  for (const k of keys) {
    const v = u[k];
    if (!k || k.length > 100 || !v || typeof v.fav !== 'boolean' || typeof v.note !== 'string' || v.note.length > 1000) throw Error('Ugyldig post');
    if (v.fav || v.note.trim()) out[k] = { fav: v.fav, note: v.note.trim() };
  }
  return out;
}

export function setEntry(user, id, patch) {
  const cur = user[id] || { fav: false, note: '' }, next = { ...user, [id]: { ...cur, ...patch } };
  return validateUser(next);
}

export const kr = n => `${n.toLocaleString('da-DK')} kr.`;
