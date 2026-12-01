import { TYPES, AREAS, ENERGY, SORTS, DAYS, emptyFilter, validateFilter, filterToQuery, parseLocations, sqmPrice, links, kr } from './search.mjs';
import { KEY, OLD_KEY, defaultState, validateState, migrateV1, importBackup, setStatus, patchHome, refreshCards, manualCard, markSeen, savePreset, deletePreset } from './store.mjs';

const $ = id => document.getElementById(id), LAST = 'boligjagt.last';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== false && k !== undefined)); return e; };
let toastTimer;
const toast = t => { $('toast').textContent = t; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').textContent = ''; }, 5000); };
let st = defaultState(), storageOK = true, results = [], fresh = new Set(), lastMeta = null, loading = 0;

// ---------- storage ----------
const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
async function loadState() {
  const raw = read(KEY);
  if (raw) { try { st = validateState(JSON.parse(raw)); } catch { storageOK = false; toast('Gemte data kunne ikke læses. Importér en backup – intet overskrives før da.'); } return; }
  const old = read(OLD_KEY);
  if (!old) return;
  try { // migrate v1 favourites, recovering addresses from the old snapshot
    let snap = []; try { snap = (await (await fetch('data/listings.json')).json()).items || []; } catch {}
    st = migrateV1(JSON.parse(old), snap); save(st); toast(`${Object.keys(st.homes).length} tidligere favoritter er flyttet til "Gemte".`);
  } catch { toast('Tidligere favoritter kunne ikke flyttes.'); }
}
function save(next, replace = false) {
  try {
    if (!storageOK && !replace) throw Error('lagring er låst efter en læsefejl – importér en backup');
    localStorage.setItem(KEY, JSON.stringify(next)); st = next; storageOK = true; return true;
  } catch (e) { toast('Kunne ikke gemme: ' + e.message); return false; }
}
const commit = (next, msg) => { if (save(next)) { if (msg) toast(msg); render(); } };

// ---------- search ----------
function summary(f) {
  const loc = [...f.zips.map(z => AREAS.find(a => a.zip === z)?.label.split(' / ')[0] || z), ...f.cities].join(', ') || 'Intet område';
  const types = f.types.length ? f.types.map(t => TYPES[t].label.split(' /')[0]).join(', ') : 'Alle typer';
  const bits = [f.priceMin !== null && `fra ${kr(f.priceMin)}`, f.priceMax !== null && `til ${kr(f.priceMax)}`, f.lotMin !== null && `grund ≥ ${f.lotMin} m²`, f.areaMin !== null && `bolig ≥ ${f.areaMin} m²`, f.days && DAYS[f.days]].filter(Boolean);
  return `${loc} · ${types}${bits.length ? ' · ' + bits.join(' · ') : ''} · ${SORTS[f.sort]}`;
}
async function search() {
  const f = st.filter, q = filterToQuery(f).toString(), my = ++loading;
  $('error').hidden = true; $('status').textContent = 'Henter boliger…'; $('results').setAttribute('aria-busy', 'true');
  try {
    if (!f.zips.length && !f.cities.length) throw Error('Vælg mindst ét område under Filtre');
    const res = await fetch('/api/listings?' + q);
    const d = await res.json().catch(() => ({ error: `Serveren svarede ${res.status}` }));
    if (!res.ok) throw Error(d.error || `Fejl ${res.status}`);
    if (my !== loading) return;
    try { localStorage.setItem(LAST, JSON.stringify({ q, d })); } catch {}
    show(d, false);
  } catch (e) {
    if (my !== loading) return;
    let last = null; try { last = JSON.parse(read(LAST)); } catch {}
    $('errorText').textContent = e instanceof TypeError ? 'Ingen forbindelse til serveren. Tjek internettet.' : e.message;
    $('error').hidden = false;
    if (last?.q === q && Array.isArray(last.d?.items)) show(last.d, true); else { results = []; $('status').textContent = ''; render(); }
  } finally { if (my === loading) $('results').removeAttribute('aria-busy'); }
}
function show(d, stale) {
  results = d.items; lastMeta = d;
  const r = markSeen(refreshCards(st, results), results.map(x => x.id)); fresh = r.fresh; save(r.state);
  const when = new Date(d.fetchedAt).toLocaleString('da-DK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  $('status').textContent = `${stale ? 'Offline – viser seneste resultat fra ' : 'Opdateret '}${when}.` + (d.truncated ? ` Boligsiden fandt ${d.total} – viser de nyeste. Indsnævr filtrene for at se alle.` : '');
  render();
}

// ---------- cards ----------
const fmt = (v, unit) => (v === null || v === undefined ? null : `${v.toLocaleString('da-DK')}${unit}`);
function facts(x) {
  return [fmt(x.area, ' m²'), x.basement ? `kælder ${fmt(x.basement, ' m²')}` : null, x.lot ? `grund ${fmt(x.lot, ' m²')}` : null, fmt(x.rooms, ' vær.'),
    x.floors ? (x.floors === 1 ? '1-plan' : `${x.floors} plan`) : null, x.year && `bygget ${x.year}`, x.energy && `energi ${x.energy}`].filter(Boolean).join(' · ');
}
function btn(text, onClick, { pressed, cls = 'secondary', label, icon } = {}) {
  const b = el('button', { type: 'button', className: cls }, icon ? el('span', { ariaHidden: 'true', textContent: icon + ' ' }) : null, text);
  if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed));
  if (label) b.setAttribute('aria-label', label);
  b.addEventListener('click', onClick); return b;
}
function card(x, { detail = false } = {}) {
  const h = st.homes[x.id], status = h?.status || '', where = `${x.address}`;
  const li = el('li', { className: 'card' }); li.dataset.status = status; li.dataset.id = x.id;
  if (x.image && !detail) { const img = el('img', { src: x.image, alt: '', loading: 'lazy', width: 600, height: 400 }); img.addEventListener('error', () => img.remove()); li.append(img); }
  const price = el('p', { className: 'price' }, x.price ? kr(x.price) : 'Pris ukendt');
  if (fresh.has(x.id) && !detail) price.append(' ', el('span', { className: 'badge', textContent: 'NY' }));
  const meta = [[x.zip, x.city].filter(Boolean).join(' '), TYPES[x.type]?.label, x.manual && 'Manuelt tilføjet'].filter(Boolean).join(' · ');
  const money = [sqmPrice(x) && `${sqmPrice(x).toLocaleString('da-DK')} kr./m²`, x.expense && `ejerudgift ${kr(x.expense)}/md.`, x.days !== null && x.days !== undefined && `${x.days} dage til salg`, x.realtor].filter(Boolean).join(' · ');
  const body = el('div', { className: 'body' }, price, el('h2', { textContent: where }), meta && el('p', { className: 'muted', textContent: meta }),
    facts(x) && el('p', { textContent: facts(x) }), money && el('p', { className: 'muted', textContent: money }));
  if (status === 'hidden') body.append(el('div', { className: 'actions' }, btn('Gendan', () => commit(setStatus(st, x, h.note || h.rating ? 'saved' : ''), 'Boligen er gendannet.'), { label: `Gendan: ${where}` })));
  else body.append(el('div', { className: 'actions' },
    btn(status ? 'Gemt' : 'Gem', () => {
      if (status && (h.note || h.rating) && !confirm('Fjern boligen fra Gemte? Note og vurdering slettes.')) return;
      commit(setStatus(st, x, status ? '' : 'saved'), status ? 'Fjernet fra Gemte.' : 'Gemt.');
    }, { pressed: !!status, icon: status ? '★' : '☆', label: `${status ? 'Gemt' : 'Gem'}: ${where}` }),
    btn('Fremvisning', () => commit(setStatus(st, x, status === 'viewing' ? 'saved' : 'viewing'), status === 'viewing' ? 'Fjernet fra Fremvisning.' : 'Tilføjet til Fremvisning.'), { pressed: status === 'viewing', label: `Fremvisning: ${where}` }),
    btn('Skjul', () => commit(setStatus(st, x, 'hidden'), 'Skjult – findes under "Skjulte".'), { label: `Skjul: ${where}` })));
  if (detail && h && status !== 'hidden') body.append(rating(x, h), note(x, h), linkRow(x));
  else if (x.url) body.append(el('a', { className: 'link', href: x.url, target: '_blank', rel: 'noopener noreferrer', textContent: 'Se salgsopstilling ↗' }));
  li.append(body); return li;
}
function rating(x, h) {
  const g = el('div', { className: 'stars', role: 'group' }); g.setAttribute('aria-label', `Vurdering af ${x.address}`);
  for (let i = 1; i <= 5; i++) g.append(btn(i <= h.rating ? '★' : '☆', () => commit(patchHome(st, x.id, { rating: h.rating === i ? 0 : i }), `Vurdering: ${h.rating === i ? 0 : i} af 5.`), { pressed: i <= h.rating, cls: 'star', label: `${i} ${i === 1 ? 'stjerne' : 'stjerner'}` }));
  return g;
}
function note(x, h) {
  const id = 'note-' + x.id, area = el('textarea', { id, maxLength: 2000, rows: 3, value: h.note, placeholder: 'Indtryk, spørgsmål til mægler, tilstand…' });
  return el('div', { className: 'note' }, el('label', { htmlFor: id, textContent: 'Noter til fremvisning' }), area,
    btn('Gem note', () => { try { commit(patchHome(st, x.id, { note: area.value.trim() }), 'Note gemt.'); } catch (e) { toast(e.message); } }, { cls: '', label: `Gem note: ${x.address}` }));
}
function linkRow(x) {
  const l = links(x), a = (href, text) => href && el('a', { className: 'button secondary', href, target: '_blank', rel: 'noopener noreferrer', textContent: text });
  return el('div', { className: 'line links' }, a(x.url, 'Salgsopstilling'), a(l.maps, 'Kort'), a(l.route, 'Rute'), a(l.dingeo, 'DinGeo'));
}
const empty = t => el('li', { className: 'empty', textContent: t });

// ---------- render ----------
function render() {
  const homes = Object.values(st.homes), by = s => homes.filter(h => h.status === s || (s === 'saved' && h.status === 'viewing'));
  $('presets').replaceChildren(...st.presets.map(p => btn(p.name, () => { st = { ...st, active: p.id, filter: p.filter }; save(st); render(); search(); }, { pressed: st.active === p.id, cls: 'chip' })));
  $('summary').textContent = summary(st.filter);
  const visible = results.filter(x => st.homes[x.id]?.status !== 'hidden' && (!$('onlyNew').checked || fresh.has(x.id)));
  $('results').replaceChildren(...(visible.length ? visible.map(x => card(x)) : results.length || lastMeta ? [empty($('onlyNew').checked ? 'Ingen nye boliger siden sidst.' : 'Ingen boliger matcher filtrene. Prøv at udvide område, pris eller boligtype.')] : []));
  for (const [list, s, t] of [['saved', 'saved', 'Ingen gemte boliger endnu. Tryk "Gem" på en bolig.'], ['viewing', 'viewing', 'Ingen boliger til fremvisning. Tryk "Fremvisning" på en bolig.'], ['hiddenList', 'hidden', 'Ingen skjulte boliger.']]) {
    const items = by(s).sort((a, b) => b.rating - a.rating || b.added.localeCompare(a.added));
    $(list).replaceChildren(...(items.length ? items.map(h => card(h.card, { detail: true })) : [empty(t)]));
    $('c-' + (s === 'hidden' ? 'hidden' : s)).textContent = items.length ? `(${items.length})` : '';
  }
}

// ---------- tabs ----------
const TABS = { search: ['p-search', 'Søg & nye'], saved: ['p-saved', 'Gemte'], viewing: ['p-viewing', 'Fremvisning'], hidden: ['p-hidden', 'Skjulte'] };
const HASH = { '#gemte': 'saved', '#fremvisning': 'viewing', '#skjulte': 'hidden' };
function tab(name) {
  for (const [k, [panel]] of Object.entries(TABS)) { $(panel).hidden = k !== name; $('t-' + k).setAttribute('aria-selected', String(k === name)); }
  $('title').textContent = TABS[name][1];
}
for (const b of document.querySelectorAll('[data-tab]')) b.addEventListener('click', () => { const n = b.dataset.tab; history.replaceState(null, '', n === 'search' ? location.pathname : '#' + Object.keys(HASH).find(h => HASH[h] === n).slice(1)); tab(n); scrollTo(0, 0); });
document.querySelector('[data-manual]').addEventListener('click', e => { e.preventDefault(); tab('saved'); $('manual').open = true; $('mAddress').focus(); });

// ---------- filter dialog ----------
const chip = (name, value, text) => el('label', { className: 'chipbox' }, el('input', { type: 'checkbox', name, value }), el('span', { textContent: text }));
$('fAreas').append(...AREAS.map(a => chip('area', a.zip, a.label)));
$('fTypes').append(...Object.entries(TYPES).map(([k, t]) => chip('type', k, t.label)));
$('fEnergy').append(...ENERGY.map(e => chip('energy', e, e)));
$('fDays').append(...Object.entries(DAYS).map(([v, t]) => el('option', { value: v, textContent: t })));
$('fSort').append(...Object.entries(SORTS).map(([v, t]) => el('option', { value: v, textContent: t })));
$('mType').append(...Object.entries(TYPES).map(([v, t]) => el('option', { value: v, textContent: t.label })));
const NUM_FIELDS = ['priceMin', 'priceMax', 'expenseMax', 'areaMin', 'areaMax', 'lotMin', 'lotMax', 'roomsMin', 'yearMin', 'yearMax'];
const fid = k => 'f' + k[0].toUpperCase() + k.slice(1);
const checked = name => [...document.querySelectorAll(`#filterForm input[name=${name}]:checked`)].map(i => i.value);
function writeForm(f) {
  for (const i of document.querySelectorAll('#filterForm input[type=checkbox]')) i.checked = false;
  const quick = AREAS.map(a => a.zip);
  for (const i of document.querySelectorAll('#filterForm input[name=area]')) i.checked = f.zips.includes(+i.value);
  for (const [n, list] of [['type', f.types], ['energy', f.energy]]) for (const i of document.querySelectorAll(`#filterForm input[name=${n}]`)) i.checked = list.includes(i.value);
  $('fExtra').value = [...f.zips.filter(z => !quick.includes(z)), ...f.cities].join(', ');
  for (const k of NUM_FIELDS) $(fid(k)).value = f[k] ?? '';
  for (const k of ['floors', 'basement', 'days', 'sort']) $(fid(k)).value = f[k];
  $('fName').value = st.presets.find(p => p.id === st.active)?.name || '';
  $('fError').textContent = '';
}
function readForm() {
  const extra = parseLocations($('fExtra').value);
  const f = { ...emptyFilter(), zips: [...checked('area').map(Number), ...extra.zips], cities: extra.cities, types: checked('type'), energy: checked('energy') };
  for (const k of NUM_FIELDS) { const v = $(fid(k)).value.trim(); if ($(fid(k)).validity.badInput) throw Error('Skriv kun hele tal i talfelterne'); f[k] = v === '' ? null : v; }
  for (const k of ['floors', 'basement', 'days', 'sort']) f[k] = $(fid(k)).value;
  const out = validateFilter(f);
  if (!out.zips.length && !out.cities.length) throw Error('Vælg mindst ét område');
  return out;
}
const formTry = fn => { try { fn(); } catch (e) { $('fError').textContent = e.message; } };
$('openFilters').addEventListener('click', () => { writeForm(st.filter); $('filters').showModal(); });
$('fClose').addEventListener('click', () => $('filters').close());
$('fAllAreas').addEventListener('click', () => { for (const i of document.querySelectorAll('#filterForm input[name=area]')) i.checked = true; });
$('fReset').addEventListener('click', () => writeForm({ ...emptyFilter(), zips: [7000] }));
$('filterForm').addEventListener('submit', e => { e.preventDefault(); formTry(() => { const f = readForm(); const p = st.presets.find(x => x.id === st.active); save({ ...st, filter: f, active: p && JSON.stringify(p.filter) === JSON.stringify(f) ? p.id : null }); $('filters').close(); render(); search(); }); });
$('fSaveNew').addEventListener('click', () => formTry(() => { commit(savePreset(st, $('fName').value, readForm()), 'Søgeprofil gemt.'); $('filters').close(); search(); }));
$('fUpdate').addEventListener('click', () => formTry(() => { if (!st.active) throw Error('Ingen profil er valgt – brug "Gem som ny"'); commit(savePreset(st, $('fName').value, readForm(), st.active), 'Søgeprofil opdateret.'); $('filters').close(); search(); }));
$('fDelete').addEventListener('click', () => formTry(() => { const p = st.presets.find(x => x.id === st.active); if (!p) throw Error('Ingen profil er valgt'); if (confirm(`Slet søgeprofilen "${p.name}"?`)) { commit(deletePreset(st, p.id), 'Søgeprofil slettet.'); $('filters').close(); } }));

// ---------- other controls ----------
$('refresh').addEventListener('click', search);
$('onlyNew').addEventListener('change', render);
$('manualForm').addEventListener('submit', e => {
  e.preventDefault();
  try {
    const c = manualCard({ address: $('mAddress').value, zip: $('mZip').value.trim(), city: $('mCity').value, url: $('mUrl').value, price: $('mPrice').value, area: $('mArea').value, lot: $('mLot').value, type: $('mType').value });
    if (save(setStatus(st, c, 'saved'))) { $('manualForm').reset(); $('manual').open = false; toast('Boligen er gemt.'); render(); }
  } catch (err) { toast(err.message); }
});
const backupFile = () => new File([JSON.stringify(st, null, 2)], `boligjagt-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
function download(file) { const url = URL.createObjectURL(file), a = el('a', { href: url, download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
$('export').addEventListener('click', () => { download(backupFile()); toast('Backup hentet.'); });
$('share').addEventListener('click', async () => {
  const file = backupFile();
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Boligjagt backup' }); toast('Backup delt.'); } catch (e) { if (e.name !== 'AbortError') toast('Deling mislykkedes: ' + e.message); }
  } else { download(file); toast('Deling understøttes ikke her – filen er hentet i stedet.'); }
});
$('import').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  try {
    const f = $('file').files[0]; if (!f) return;
    if (f.size > 5_000_000) throw Error('filen er for stor');
    let snap = []; const data = JSON.parse(await f.text());
    if (data?.version === 1) { try { snap = (await (await fetch('data/listings.json')).json()).items || []; } catch {} }
    const next = importBackup(data, snap);
    if (confirm(`Erstat alle data med backuppen (${Object.keys(next.homes).length} boliger, ${next.presets.length} søgeprofiler)?`) && save(next, true)) { toast('Backup importeret.'); render(); search(); }
  } catch (e) { toast('Import afvist: ' + e.message); } finally { $('file').value = ''; }
});

// ---------- start ----------
await loadState();
tab(HASH[location.hash] || 'search');
render();
search();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => toast('Offline-cache kunne ikke aktiveres.'));
