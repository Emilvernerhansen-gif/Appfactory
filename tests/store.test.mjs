import test from 'node:test'; import assert from 'node:assert/strict';
import { defaultState, validateState, migrateV1, importBackup, setStatus, patchHome, refreshCards, manualCard, markSeen, savePreset, deletePreset, cleanCard } from '../public/store.mjs';
import { emptyFilter } from '../public/search.mjs';

const card = { id: 'a', address: 'Vej 1', zip: 7000, city: 'Fredericia', type: 'villa', price: 900000, url: 'https://www.boligsiden.dk/adresse/vej-1' };

test('default state has three presets and validates', () => {
  const st = defaultState();
  assert.deepEqual(st.presets.map(p => p.name), ['Taulov villa', 'Trekantområdet stor grund', 'Nye emner']);
  assert.deepEqual(validateState(JSON.parse(JSON.stringify(st))), st);
});
test('triage: save, viewing, hide, rating, note, remove', () => {
  let st = setStatus(defaultState(), card, 'saved');
  assert.equal(st.homes.a.status, 'saved');
  st = patchHome(setStatus(st, card, 'viewing'), 'a', { rating: 4, note: 'fint' });
  assert.deepEqual([st.homes.a.status, st.homes.a.rating, st.homes.a.note], ['viewing', 4, 'fint']);
  st = setStatus(st, card, 'hidden'); assert.equal(st.homes.a.note, 'fint', 'note survives hiding');
  assert.throws(() => patchHome(st, 'a', { rating: 6 }));
  assert.throws(() => patchHome(st, 'b', { rating: 1 }));
  assert.equal(setStatus(st, card, '').homes.a, undefined);
});
test('refreshCards updates live snapshots but not manual ones', () => {
  let st = setStatus(defaultState(), card, 'saved');
  st = setStatus(st, manualCard({ address: 'Skuffevej 2' }, 'manual-1'), 'saved');
  st = refreshCards(st, [{ ...card, price: 800000 }, { ...card, id: 'manual-1', address: 'X' }]);
  assert.equal(st.homes.a.card.price, 800000); assert.equal(st.homes['manual-1'].card.address, 'Skuffevej 2');
});
test('manual card validation', () => {
  assert.throws(() => manualCard({ address: 'ab' }), /adressen/);
  assert.throws(() => manualCard({ address: 'Vej 1', url: 'javascript:alert(1)' }), /https/);
  assert.throws(() => manualCard({ address: 'Vej 1', zip: '70' }), /Postnummer/);
  assert.throws(() => manualCard({ address: 'Vej 1', price: '-5' }), /pris/);
  const c = manualCard({ address: ' Vej 1 ', url: 'https://x.dk/1', price: '850000', zip: '7000', type: 'farm' }, 'manual-x');
  assert.deepEqual([c.id, c.address, c.price, c.zip, c.type, c.manual], ['manual-x', 'Vej 1', 850000, 7000, 'farm', true]);
});
test('cleanCard strips unsafe URLs and unknown fields', () => {
  const c = cleanCard({ ...card, image: 'https://evil.example/x.png', url: 'javascript:alert(1)', evil: 1, energy: 'Z' });
  assert.equal(c.image, ''); assert.equal(c.url, ''); assert.equal(c.evil, undefined); assert.equal(c.energy, '');
});
test('seen history: NY for 24 h, then not; capped', () => {
  const t0 = Date.parse('2026-12-01T10:00:00Z');
  let r = markSeen(defaultState(), ['a', 'b'], t0);
  assert.deepEqual([...r.fresh], ['a', 'b']);
  r = markSeen(r.state, ['a', 'c'], t0 + 3600e3); assert.deepEqual([...r.fresh], ['a', 'c']);
  r = markSeen(r.state, ['a', 'c'], t0 + 2 * 864e5); assert.deepEqual([...r.fresh], []);
  const many = markSeen(defaultState(), Array.from({ length: 5100 }, (_, i) => 'x' + i), t0);
  assert.equal(Object.keys(many.state.seen).length, 5000);
});
test('presets: save, rename guard, update, delete', () => {
  let st = savePreset(defaultState(), 'Min søgning', { ...emptyFilter(), zips: [6000] }, null);
  const id = st.active; assert.equal(st.presets.at(-1).name, 'Min søgning'); assert.deepEqual(st.filter.zips, [6000]);
  assert.throws(() => savePreset(st, 'taulov VILLA', emptyFilter()), /findes allerede/);
  assert.throws(() => savePreset(st, ' ', emptyFilter()), /navn/);
  st = savePreset(st, 'Min søgning', { ...emptyFilter(), zips: [7100] }, id);
  assert.equal(st.presets.length, 4); assert.deepEqual(st.presets.at(-1).filter.zips, [7100]);
  st = deletePreset(st, id); assert.equal(st.presets.length, 3); assert.equal(st.active, null);
});
test('import: v2 schema validation', () => {
  const st = setStatus(defaultState(), card, 'saved'), json = JSON.parse(JSON.stringify(st));
  assert.deepEqual(importBackup(json), validateState(json));
  for (const bad of [null, { version: 3 }, { ...json, presets: 'x' }, { ...json, homes: { a: { ...json.homes.a, status: 'owned' } } },
    { ...json, homes: { b: json.homes.a } }, { ...json, presets: [{ id: 'x', name: 'y', filter: { zips: ['abc'] } }] }])
    assert.throws(() => importBackup(bad));
});
test('migration from v1 favourites keeps notes and recovers addresses', () => {
  const snap = [{ id: 'old1', address: 'Taulov Kirkevej 40', zip: 7000, city: 'Fredericia', type: 'hobby farm', price: 795000, url: 'https://www.boligsiden.dk/adresse/x' }];
  const st = migrateV1({ old1: { fav: true, note: ' ring ' }, old2: { fav: false, note: 'kun note' }, old3: { fav: false, note: '' }, bad: { fav: 'ja' } }, snap, '2026-12-01T00:00:00Z');
  assert.deepEqual(Object.keys(st.homes), ['old1', 'old2']);
  assert.deepEqual([st.homes.old1.card.address, st.homes.old1.card.type, st.homes.old1.note], ['Taulov Kirkevej 40', 'farm', 'ring']);
  assert.match(st.homes.old2.card.address, /adresse ukendt/);
  assert.equal(importBackup({ version: 1, user: { old1: { fav: true, note: '' } } }, snap).homes.old1.status, 'saved');
  validateState(JSON.parse(JSON.stringify(st)));
});
