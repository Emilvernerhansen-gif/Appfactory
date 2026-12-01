import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CENTER, distanceKm, normalize, buildDataset, validateDataset, filterSort, validateUser, setEntry, mergeSeen, newListingsMarkdown, isNew } from '../public/listings.mjs';
const raw = (o = {}) => ({ caseID: 'c1', addressType: 'villa', priceCash: 795000, slugAddress: 'taulov-kirkevej-40-7000-fredericia', coordinates: { lat: 55.5405, lon: 9.611 },
  housingArea: 157, address: { roadName: 'Taulov Kirkevej', houseNumber: '40', zipCode: 7000, cityName: 'Fredericia' }, ...o });

test('distance: Taulov→Fredericia centre is about 9 km', () => {
  assert.equal(distanceKm(CENTER, CENTER), 0);
  assert.ok(Math.abs(distanceKm(CENTER, { lat: 55.5657, lon: 9.7524 }) - 9.4) < 0.5);
});
test('normalize keeps a house within brief and builds Boligsiden link', () => {
  const x = normalize(raw());
  assert.equal(x.address, 'Taulov Kirkevej 40'); assert.equal(x.price, 795000); assert.ok(x.km < 1);
  assert.equal(x.url, 'https://www.boligsiden.dk/adresse/taulov-kirkevej-40-7000-fredericia');
});
test('normalize rejects price > 1.000.000, > 10 km, non-villa/landbrug and bad data', () => {
  assert.equal(normalize(raw({ priceCash: 1_000_001 })), null);
  assert.ok(normalize(raw({ priceCash: 1_000_000 })));
  assert.equal(normalize(raw({ coordinates: { lat: 55.49, lon: 9.47 } })), null); // Kolding west, ~10.4 km
  for (const t of ['condo', 'cooperative', 'full year plot', 'villa apartment', 'terraced house', 'holiday house']) assert.equal(normalize(raw({ addressType: t })), null);
  assert.equal(normalize(raw({ slugAddress: 'javascript:alert(1)' })), null);
  assert.equal(normalize(raw({ coordinates: {} })), null);
  assert.equal(normalize(null), null);
});
test('only Boligsiden image hosts are accepted', () => {
  const img = u => normalize(raw({ defaultImage: { imageSources: [{ url: u, size: { width: 600 } }] } })).image;
  assert.match(img('https://images.boligsiden.dk/a.webp'), /^https:\/\/images\.boligsiden/);
  assert.equal(img('https://evil.example/a.webp'), '');
});
test('dataset dedupes and sorts by distance', () => {
  const d = buildDataset([raw({ caseID: 'far', coordinates: { lat: 55.58, lon: 9.65 } }), raw(), raw()], 'now');
  assert.deepEqual(d.items.map(x => x.id), ['c1', 'far']);
  assert.equal(validateDataset(d).length, 2);
  assert.throws(() => validateDataset({ version: 2, items: [] }));
});
test('shipped data respects the brief', () => {
  const items = validateDataset(JSON.parse(readFileSync('public/data/listings.json', 'utf8')));
  assert.ok(items.length > 0);
  for (const x of items) { assert.ok(x.price <= 1_000_000 && x.km <= 10, x.address); }
});
test('filterSort: price, radius, type, search, favourites, sort', () => {
  const items = [{ id: 'a', address: 'Vej 1', city: 'Viuf', zip: 6052, type: 'villa', price: 900000, km: 9, area: 100, days: 5 },
    { id: 'b', address: 'Gade 2', city: 'Fredericia', zip: 7000, type: 'farm', price: 500000, km: 2, area: 200, days: 50 }];
  const ids = (o, u) => filterSort(items, o, u).map(x => x.id);
  assert.deepEqual(ids({}), ['b', 'a']);
  assert.deepEqual(ids({ sort: 'new' }), ['a', 'b']);
  assert.deepEqual(ids({ maxPrice: 600000 }), ['b']);
  assert.deepEqual(ids({ maxKm: 5 }), ['b']);
  assert.deepEqual(ids({ type: 'villa' }), ['a']);
  assert.deepEqual(ids({ q: 'VIUF' }), ['a']);
  assert.deepEqual(ids({ q: 'have' }, { b: { fav: false, note: 'stor have' } }), ['b']);
  assert.deepEqual(ids({ favOnly: true }, { a: { fav: true, note: '' } }), ['a']);
});
test('user data: set, clear and reject malformed backups', () => {
  let u = setEntry({}, 'a', { fav: true });
  u = setEntry(u, 'a', { note: '  ring til mægler ' });
  assert.deepEqual(u, { a: { fav: true, note: 'ring til mægler' } });
  assert.deepEqual(setEntry(setEntry(u, 'a', { fav: false }), 'a', { note: '' }), {});
  assert.throws(() => validateUser([]));
  assert.throws(() => validateUser({ a: { fav: 'yes', note: '' } }));
  assert.throws(() => validateUser({ a: { fav: true, note: 'x'.repeat(1001) } }));
});
test('villa and landbrug are both kept', () => {
  for (const t of ['villa', 'farm', 'hobby farm']) assert.ok(normalize(raw({ addressType: t })), t);
});
test('mergeSeen: first run reports nothing, later runs report only new IDs and keep firstSeen', () => {
  const first = buildDataset([raw()], '2026-12-01T10:00:00Z');
  assert.deepEqual(mergeSeen(null, first), []);
  assert.equal(first.items[0].firstSeen, '2026-12-01T10:00:00Z');
  const second = buildDataset([raw(), raw({ caseID: 'c2', slugAddress: 'ny-vej-1-7000-fredericia' })], '2026-12-02T10:00:00Z');
  const fresh = mergeSeen(first, second);
  assert.deepEqual(fresh.map(x => x.id), ['c2']);
  assert.equal(second.items.find(x => x.id === 'c1').firstSeen, '2026-12-01T10:00:00Z');
  assert.equal(second.since, '2026-12-01T10:00:00Z');
  const md = newListingsMarkdown(fresh);
  assert.match(md, /^- \*\*795\.000 kr\.\*\* – \[Taulov Kirkevej 40, 7000 Fredericia\]\(https:\/\/www\.boligsiden\.dk\/adresse\/ny-vej-1-7000-fredericia\)/);
  assert.ok(isNew(fresh[0], second.since, Date.parse('2026-12-03T00:00:00Z')));
  assert.ok(!isNew(fresh[0], second.since, Date.parse('2026-12-20T00:00:00Z')));
  assert.ok(!isNew(second.items[0], second.since, Date.parse('2026-12-02T12:00:00Z')));
});
