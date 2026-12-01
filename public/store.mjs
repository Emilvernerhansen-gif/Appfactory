// Local state for the house hunt: presets, triage (saved / viewing / hidden), ratings, notes, seen history. Pure functions.
import { validateFilter, emptyFilter, AREAS, TYPES, ENERGY } from './search.mjs';

export const KEY = 'boligjagt.v2', OLD_KEY = 'taulovhuse.user.v1';
export const STATUSES = ['saved', 'viewing', 'hidden'];
const DAY = 864e5, MAX_SEEN = 5000, MAX_HOMES = 2000;

const all = AREAS.map(a => a.zip);
export const defaultPresets = () => [
  { id: 'p-taulov', name: 'Taulov villa', filter: validateFilter({ ...emptyFilter(), zips: [7000], types: ['villa', 'farm'], priceMax: 1_000_000 }) },
  { id: 'p-grund', name: 'Trekantområdet stor grund', filter: validateFilter({ ...emptyFilter(), zips: all, types: ['villa', 'farm'], lotMin: 2000, sort: 'lot' }) },
  { id: 'p-nye', name: 'Nye emner', filter: validateFilter({ ...emptyFilter(), zips: all, types: ['villa', 'terraced', 'farm'], days: '7' }) },
];
export const defaultState = () => { const presets = defaultPresets(); return { version: 2, presets, active: presets[0].id, filter: presets[0].filter, homes: {}, seen: {} }; };

const s = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const n = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const https = (v, prefix = 'https://') => (typeof v === 'string' && v.startsWith(prefix) && v.length < 2000 ? v : '');
const iso = v => typeof v === 'string' && !Number.isNaN(Date.parse(v));

// Sanitise a listing card coming from storage, an import or the API.
export function cleanCard(x) {
  if (!x || typeof x !== 'object' || !s(x.id, 100) || !s(x.address, 200)) throw Error('Ugyldig bolig');
  return {
    id: s(x.id, 100), address: s(x.address, 200), road: s(x.road, 120), no: s(x.no, 20), zip: n(x.zip), city: s(x.city, 80),
    type: TYPES[x.type] ? x.type : '', price: n(x.price), expense: n(x.expense), area: n(x.area), basement: n(x.basement), lot: n(x.lot),
    rooms: n(x.rooms), floors: n(x.floors), year: n(x.year), energy: ENERGY.includes(x.energy) ? x.energy : '', days: n(x.days),
    realtor: s(x.realtor, 120), image: https(x.image, 'https://images.boligsiden.dk/'), url: https(x.url) || https(x.url, 'http://'), manual: x.manual === true,
  };
}

export function validateState(st) {
  if (!st || st.version !== 2) throw Error('Ukendt dataversion');
  if (!Array.isArray(st.presets) || st.presets.length > 50) throw Error('Ugyldige søgeprofiler');
  const ids = new Set();
  const presets = st.presets.map(p => {
    const name = s(p?.name, 60), id = s(p?.id, 60);
    if (!name || !id || ids.has(id)) throw Error('Ugyldig søgeprofil');
    ids.add(id); return { id, name, filter: validateFilter(p.filter) };
  });
  const homes = {}, entries = Object.entries(st.homes || {});
  if (entries.length > MAX_HOMES) throw Error('For mange boliger');
  for (const [id, h] of entries) {
    if (!STATUSES.includes(h?.status) || !Number.isInteger(h.rating) || h.rating < 0 || h.rating > 5 || typeof h.note !== 'string' || h.note.length > 2000) throw Error('Ugyldig bolig');
    const card = cleanCard(h.card);
    if (card.id !== id) throw Error('Ugyldig bolig');
    homes[id] = { status: h.status, rating: h.rating, note: h.note, card, added: iso(h.added) ? h.added : new Date(0).toISOString() };
  }
  const seen = {};
  for (const [id, t] of Object.entries(st.seen || {}).slice(-MAX_SEEN)) if (id.length <= 100 && iso(t)) seen[id] = t;
  const active = presets.some(p => p.id === st.active) ? st.active : null;
  return { version: 2, presets, active, filter: validateFilter(st.filter || emptyFilter()), homes, seen };
}

const OLD_TYPES = { villa: 'villa', farm: 'farm', 'hobby farm': 'farm', 'terraced house': 'terraced', 'holiday house': 'holiday' };
// v1: { [id]: { fav, note } } (+ the old listings snapshot to recover addresses)
export function migrateV1(old, snapshot = [], now = new Date().toISOString()) {
  const st = defaultState(), byId = new Map(snapshot.map(x => [x.id, x]));
  for (const [id, v] of Object.entries(old || {})) {
    if (!v || typeof v.fav !== 'boolean' || typeof v.note !== 'string' || (!v.fav && !v.note.trim())) continue;
    const x = byId.get(id);
    const card = x ? cleanCard({ ...x, type: OLD_TYPES[x.type] || '', expense: x.expense }) : cleanCard({ id, address: 'Tidligere favorit (adresse ukendt)' });
    st.homes[id] = { status: 'saved', rating: 0, note: v.note.trim().slice(0, 2000), card, added: now };
  }
  return st;
}

// Accept a v2 export or a v1 backup ({ version: 1, user }).
export function importBackup(data, snapshot) {
  if (data?.version === 1) return migrateV1(data.user, snapshot);
  return validateState(data);
}

export function setStatus(st, card, status) {
  const homes = { ...st.homes }, cur = homes[card.id];
  if (!status) delete homes[card.id];
  else homes[card.id] = { rating: 0, note: '', added: new Date().toISOString(), ...cur, status, card: cleanCard(card) };
  return { ...st, homes };
}
export function patchHome(st, id, patch) {
  const h = st.homes[id]; if (!h) throw Error('Boligen er ikke gemt');
  const next = { ...h, ...patch };
  if (!Number.isInteger(next.rating) || next.rating < 0 || next.rating > 5) throw Error('Vurdering skal være 0–5');
  if (typeof next.note !== 'string' || next.note.length > 2000) throw Error('Noten må højst være 2000 tegn');
  return { ...st, homes: { ...st.homes, [id]: next } };
}
// Keep saved snapshots fresh with the latest live data
export function refreshCards(st, cards) {
  let homes = st.homes;
  for (const c of cards) if (homes[c.id] && !homes[c.id].card.manual) homes = { ...homes, [c.id]: { ...homes[c.id], card: cleanCard(c) } };
  return homes === st.homes ? st : { ...st, homes };
}

export function manualCard({ address, url = '', price = '', area = '', lot = '', type = '', zip = '', city = '' }, id = 'manual-' + Math.random().toString(36).slice(2, 10)) {
  address = s(address, 200);
  if (address.length < 3) throw Error('Skriv adressen (mindst 3 tegn)');
  url = s(url, 1900);
  if (url && !/^https?:\/\/[^\s]+$/.test(url)) throw Error('Linket skal starte med https://');
  const int = (v, name, max) => { if (v === '' || v === null) return null; const x = Number(v); if (!Number.isInteger(x) || x < 0 || x > max) throw Error(`Ugyldig ${name}`); return x; };
  if (zip !== '' && !/^\d{4}$/.test(String(zip))) throw Error('Postnummer skal være 4 cifre');
  return cleanCard({ id, address, url, price: int(price, 'pris', 1e9), area: int(area, 'boligareal', 1e5), lot: int(lot, 'grundareal', 1e8), type, zip: zip === '' ? null : +zip, city, manual: true });
}

// Record which listings have been seen. Returns ids that are new (never seen before, or first seen < 24 h ago).
export function markSeen(st, ids, now = Date.now()) {
  const seen = { ...st.seen }, fresh = new Set();
  for (const id of ids) {
    if (!seen[id]) seen[id] = new Date(now).toISOString();
    if (now - Date.parse(seen[id]) < DAY) fresh.add(id);
  }
  const keys = Object.keys(seen);
  if (keys.length > MAX_SEEN) for (const k of keys.sort((a, b) => seen[a].localeCompare(seen[b])).slice(0, keys.length - MAX_SEEN)) delete seen[k];
  return { state: { ...st, seen }, fresh };
}

export function savePreset(st, name, filter, id = null) {
  name = s(name, 60); if (!name) throw Error('Giv søgeprofilen et navn');
  if (st.presets.some(p => p.name.toLocaleLowerCase('da') === name.toLocaleLowerCase('da') && p.id !== id)) throw Error('Der findes allerede en profil med det navn');
  const p = { id: id || 'p-' + Math.random().toString(36).slice(2, 10), name, filter: validateFilter(filter) };
  const presets = id ? st.presets.map(x => (x.id === id ? p : x)) : [...st.presets, p];
  if (presets.length > 50) throw Error('Højst 50 søgeprofiler');
  return { ...st, presets, active: p.id, filter: p.filter };
}
export const deletePreset = (st, id) => ({ ...st, presets: st.presets.filter(p => p.id !== id), active: st.active === id ? null : st.active });
