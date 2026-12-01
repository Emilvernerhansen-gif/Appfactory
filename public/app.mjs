import { TYPES, validateDataset, filterSort, validateUser, setEntry, kr, isNew } from './listings.mjs';
const $ = id => document.getElementById(id), KEY = 'taulovhuse.user.v1';
let items = [], user = {}, storageOK = true, since = '';
const say = s => { $('status').textContent = s; };
try { user = validateUser(JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { storageOK = false; say('Favoritter kunne ikke læses. Importér en backup.'); }
function save(next, replace = false) {
  try { if (!storageOK && !replace) throw Error('lagring låst efter læsefejl'); localStorage.setItem(KEY, JSON.stringify(next)); user = next; storageOK = true; render(); return true; }
  catch (e) { say('Kunne ikke gemme: ' + e.message); return false; }
}
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const opts = () => ({ maxPrice: +$('maxPrice').value, maxKm: +$('maxKm').value, type: $('type').value, sort: $('sort').value, q: $('search').value, favOnly: $('favOnly').checked });

function card(x) {
  const u = user[x.id] || { fav: false, note: '' };
  const facts = [x.area && `${x.area} m²`, x.rooms && `${x.rooms} vær.`, x.lot && `grund ${x.lot.toLocaleString('da-DK')} m²`, x.year && `bygget ${x.year}`, x.energy && `energi ${x.energy}`].filter(Boolean).join(' · ');
  const li = el('li', { className: 'card' });
  li.dataset.fav = String(u.fav);
  if (x.image) { const img = el('img', { src: x.image, alt: `Foto af ${x.address}`, loading: 'lazy', width: 600, height: 400 }); img.addEventListener('error', () => img.remove()); li.append(img); }
  const fav = el('button', { type: 'button', className: 'secondary', textContent: u.fav ? '★ Favorit' : '☆ Favorit' });
  fav.setAttribute('aria-pressed', String(u.fav)); fav.setAttribute('aria-label', `Favorit: ${x.address}`);
  fav.addEventListener('click', () => { if (save(setEntry(user, x.id, { fav: !u.fav }))) say(u.fav ? 'Fjernet fra favoritter.' : 'Tilføjet til favoritter.'); });
  const area = el('textarea', { id: 'note-' + x.id, maxLength: 1000, rows: 3, value: u.note });
  const saveNote = el('button', { type: 'button', textContent: 'Gem note' });
  saveNote.addEventListener('click', () => { try { if (save(setEntry(user, x.id, { note: area.value }))) say('Note gemt.'); } catch (e) { say(e.message); } });
  const note = el('details', {}, el('summary', { textContent: u.note ? 'Note ✎' : 'Tilføj note' }), el('label', { htmlFor: area.id, textContent: `Note til ${x.address}` }), area, saveNote);
  li.append(el('div', { className: 'body' },
    el('p', { className: 'price', textContent: kr(x.price) }, ...(isNew(x, since) ? [' ', el('span', { className: 'badge', textContent: 'Ny' })] : [])),
    el('h2', { textContent: x.address }),
    el('p', { className: 'muted', textContent: `${x.zip} ${x.city} · ${TYPES[x.type]} · ${x.km.toLocaleString('da-DK')} km fra Taulov` }),
    el('p', { textContent: facts }),
    el('p', { className: 'muted', textContent: [x.area && `${Math.round(x.price / x.area).toLocaleString('da-DK')} kr./m²`, x.expense && `ejerudgift ${kr(x.expense)}/md.`, x.days !== null && `${x.days} dage til salg`].filter(Boolean).join(' · ') }),
    el('div', { className: 'line' }, fav, el('a', { className: 'button', href: x.url, target: '_blank', rel: 'noopener noreferrer', textContent: 'Se på Boligsiden' })),
    ...(u.note ? [el('p', { className: 'note', textContent: u.note })] : []),
    note));
  return li;
}

function render() {
  const list = $('items'), visible = filterSort(items, opts(), user);
  $('kmOut').textContent = `${$('maxKm').value} km`;
  $('count').textContent = visible.length;
  $('cheapest').textContent = visible.length ? kr(Math.min(...visible.map(x => x.price))) : '–';
  list.replaceChildren(...(visible.length ? visible.map(card) : [el('li', { className: 'empty', textContent: items.length ? 'Ingen huse matcher filtrene. Prøv større afstand eller højere pris.' : 'Ingen boligdata indlæst.' })]));
}

async function load() {
  say('Henter boligdata…');
  try {
    const res = await fetch('data/listings.json');
    if (!res.ok) throw Error('HTTP ' + res.status);
    const d = await res.json();
    items = validateDataset(d); since = typeof d.since === 'string' ? d.since : '';
    const fresh = items.filter(x => isNew(x, since)).length;
    for (const t of new Set(items.map(x => x.type))) $('type').append(el('option', { value: t, textContent: TYPES[t] }));
    $('meta').textContent = `${items.length} huse · senest ændret ${new Date(d.fetchedAt).toLocaleDateString('da-DK', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}${fresh ? ` · ${fresh} nye den seneste uge` : ''}`;
    say('');
  } catch (e) { say('Kunne ikke hente boligdata (' + e.message + '). Prøv igen når du er online.'); }
  render();
}

for (const id of ['maxPrice', 'type', 'sort', 'maxKm', 'search', 'favOnly']) $(id).addEventListener('input', render);
$('export').onclick = () => {
  const blob = new Blob([JSON.stringify({ version: 1, user }, null, 2)], { type: 'application/json' }), url = URL.createObjectURL(blob), a = el('a', { href: url, download: 'taulov-huse-favoritter.json' });
  a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  try {
    const f = $('file').files[0]; if (!f) return;
    if (f.size > 2_000_000) throw Error('filen er for stor');
    const d = JSON.parse(await f.text());
    if (d.version !== 1) throw Error('ukendt backupversion');
    const next = validateUser(d.user);
    if (confirm('Erstat nuværende favoritter og noter med denne backup?') && save(next, true)) say('Backup importeret.');
  } catch (e) { say('Import afvist: ' + e.message); } finally { $('file').value = ''; }
};
load();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => say('Offline-cache kunne ikke aktiveres.'));
