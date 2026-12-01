import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateFilter, emptyFilter, filterToQuery, queryToFilter, parseLocations, upstreamUrls, normalize, matches, sortCards, links, slug } from '../public/search.mjs';
import { handleListings, searchListings } from '../worker/index.mjs';

const fixture = JSON.parse(readFileSync('tests/fixtures/boligsiden-cases.json', 'utf8'));
const f = o => validateFilter({ ...emptyFilter(), zips: [7000], ...o });
const cards = fixture.cases.map(normalize).filter(Boolean);

test('filter validation rejects bad input with Danish messages', () => {
  assert.throws(() => f({ zips: [700] }), /4 cifre/);
  assert.throws(() => f({ types: ['slot'] }), /boligtype/);
  assert.throws(() => f({ priceMin: 2, priceMax: 1 }), /Pris/);
  assert.throws(() => f({ priceMax: -1 }));
  assert.throws(() => f({ energy: ['H'] }));
  assert.throws(() => f({ sort: 'x' }));
  assert.throws(() => f({ cities: ['<script>'] }));
  assert.equal(f({ priceMax: '1000000' }).priceMax, 1000000);
});
test('query string round-trip', () => {
  const x = f({ zips: [7000, 6000], cities: ['Viuf'], types: ['villa', 'farm'], energy: ['a', 'B'], lotMin: 2000, floors: '1', basement: 'yes', days: '90', sort: 'lot' });
  assert.deepEqual(queryToFilter(filterToQuery(x)), x);
});
test('free-text locations', () => {
  assert.deepEqual(parseLocations('7100, Børkop; 6040'), { zips: [7100, 6040], cities: ['Børkop'] });
  assert.throws(() => parseLocations('12345'), /Ukendt område/);
  assert.equal(slug('Sønder Stenderup'), 'soender-stenderup');
});
test('upstream URLs map filters to Boligsiden parameters', () => {
  const [z, c] = upstreamUrls(f({ zips: [7000, 6000], cities: ['Sønder Stenderup'], types: ['farm'], priceMax: 1e6, lotMin: 5000, expenseMax: 3000 }));
  assert.deepEqual(z.searchParams.getAll('zipCodes'), ['7000', '6000']);
  assert.equal(z.searchParams.get('addressTypes'), 'farm,hobby farm');
  assert.equal(z.searchParams.get('priceMax'), '1000000');
  assert.equal(z.searchParams.get('lotAreaMin'), '5000');
  assert.equal(z.searchParams.get('monthlyExpenseMax'), '3000');
  assert.equal(z.searchParams.get('sortBy'), 'daysListed');
  assert.equal(c.searchParams.get('cities'), 'soender-stenderup');
  assert.ok(!c.searchParams.has('zipCodes'));
  assert.throws(() => upstreamUrls(validateFilter(emptyFilter())), /mindst ét område/);
});
test('normalize real Boligsiden cases', () => {
  assert.ok(cards.length >= 30);
  assert.ok(!cards.some(x => x.type === undefined));
  assert.equal(fixture.cases.filter(c => c.addressType === 'cooperative').map(normalize).filter(Boolean).length, 0);
  const v = cards.find(x => x.type === 'villa');
  for (const k of ['id', 'address', 'zip', 'city', 'price', 'url']) assert.ok(v[k], k);
  assert.match(v.url, /^https:\/\/www\.boligsiden\.dk\/adresse\//);
  assert.ok(cards.every(x => !x.energy || /^[A-G]$/.test(x.energy)));
  assert.ok(cards.filter(x => x.type === 'condo').every(x => x.basement === null));
  assert.equal(normalize({ ...fixture.cases[0], slugAddress: 'javascript:alert(1)' }), null);
  assert.equal(normalize({ ...fixture.cases[0], defaultImage: { imageSources: [{ url: 'https://evil.example/x.webp', size: { width: 600 } }] } }).image, '');
});
test('matches applies every filter, sort orders', () => {
  const x = { zip: 7000, city: 'Fredericia', type: 'villa', price: 900000, expense: 2000, area: 140, lot: 1200, rooms: 5, floors: 1, year: 1970, basement: 0, energy: 'C', days: 5 };
  const ok = o => matches(x, f(o));
  assert.ok(ok({})); assert.ok(!ok({ zips: [6000] })); assert.ok(ok({ zips: [6000], cities: ['fredericia'] }));
  assert.ok(!ok({ types: ['farm'] })); assert.ok(!ok({ priceMax: 800000 })); assert.ok(!ok({ expenseMax: 1999 }));
  assert.ok(!ok({ areaMin: 150 })); assert.ok(!ok({ lotMin: 2000 })); assert.ok(!ok({ lotMax: 1000 })); assert.ok(!ok({ roomsMin: 6 }));
  assert.ok(ok({ floors: '1' })); assert.ok(!ok({ floors: '2' })); assert.ok(!ok({ basement: 'yes' })); assert.ok(ok({ basement: 'no' }));
  assert.ok(!ok({ yearMin: 1980 })); assert.ok(ok({ energy: ['C', 'D'] })); assert.ok(!ok({ energy: ['A'] }));
  assert.ok(ok({ days: '7' })); assert.ok(!ok({ days: '90' }));
  assert.ok(!matches({ ...x, lot: null }, f({ lotMin: 1 })), 'unknown value fails a set minimum');
  const s = [{ price: 3, area: 1, lot: 1, days: 9 }, { price: 1, area: 1, lot: 5, days: 1 }, { price: 2, area: null, lot: null, days: null }];
  assert.deepEqual(sortCards(s, 'price').map(x => x.price), [1, 2, 3]);
  assert.deepEqual(sortCards(s, 'lot').map(x => x.price), [1, 3, 2]);
  assert.deepEqual(sortCards(s, 'new').map(x => x.price), [1, 3, 2]);
  assert.deepEqual(sortCards(s, 'sqm').map(x => x.price), [1, 3, 2]);
});
test('links: Google Maps, route and DinGeo', () => {
  const l = links({ address: 'Skærbækvej 70', road: 'Skærbækvej', no: '70', zip: 7000, city: 'Fredericia' });
  assert.equal(l.dingeo, 'https://www.dingeo.dk/adresse/7000-fredericia/sk%C3%A6rb%C3%A6kvej-70/');
  assert.match(l.maps, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Sk%C3%A6rb%C3%A6kvej%2070%2C%207000%20Fredericia$/);
  assert.match(l.route, /maps\/dir\/\?api=1&destination=/);
  assert.equal(links({ address: 'Hovedgaden 3A', zip: 6052, city: 'Viuf' }).dingeo, 'https://www.dingeo.dk/adresse/6052-viuf/hovedgaden-3a/');
  assert.equal(links({ address: 'ukendt' }).dingeo, '');
});

// Worker with mocked upstream
const upstream = (pages, calls = []) => async (url) => { calls.push(String(url)); const p = pages(new URL(url)); return p instanceof Response ? p : Response.json(p); };
const req = q => new Request('https://app.test/api/listings?' + q);
const memCache = () => { const m = new Map(); return { match: async k => m.get(k.url)?.clone(), put: async (k, r) => { m.set(k.url, r); } }; };

test('worker: filters, normalizes and sorts live results', async () => {
  const res = await handleListings(req('zip=7000&type=villa,farm&priceMax=1000000&sort=price'), { fetchImpl: upstream(() => fixture), cache: null });
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.ok(d.items.length > 0);
  assert.ok(d.items.every(x => ['villa', 'farm'].includes(x.type) && x.price <= 1e6 && x.zip === 7000));
  assert.deepEqual(d.items.map(x => x.price), [...d.items.map(x => x.price)].sort((a, b) => a - b));
});
test('worker: pagination stops at totalHits and page budget; truncated flag', async () => {
  const calls = [];
  const page = u => ({ totalHits: 500, cases: fixture.cases.map(c => ({ ...c, caseID: c.caseID + u.searchParams.get('page') })) });
  const d = await searchListings(f({}), { fetchImpl: upstream(page, calls) });
  assert.equal(calls.length, 3); assert.equal(d.truncated, true); assert.equal(d.total, 500);
  const calls2 = [];
  const d2 = await searchListings(f({}), { fetchImpl: upstream(() => fixture, calls2) });
  assert.equal(calls2.length, 1); assert.equal(d2.truncated, false);
});
test('worker: "nye" stops paging once listings are older than the window', async () => {
  const calls = [];
  const page = () => ({ totalHits: 500, cases: fixture.cases.map((c, i) => ({ ...c, caseID: c.caseID + i + Math.random(), daysOnMarket: 100 })) });
  await searchListings(f({ days: '7' }), { fetchImpl: upstream(page, calls) });
  assert.equal(calls.length, 1);
});
test('worker: cache hit on repeated query', async () => {
  const calls = [], cache = memCache();
  const opt = { fetchImpl: upstream(() => fixture, calls), cache };
  assert.equal((await handleListings(req('zip=7000&sort=new'), opt)).headers.get('X-Cache'), 'MISS');
  const r2 = await handleListings(req('sort=new&zip=7000'), opt);
  assert.equal(r2.headers.get('X-Cache'), 'HIT'); assert.equal(calls.length, 1);
  assert.ok((await r2.json()).items.length);
});
test('worker: Danish errors for bad input and upstream failures', async () => {
  const bad = await handleListings(req('zip=12'), { fetchImpl: upstream(() => fixture), cache: null });
  assert.equal(bad.status, 400); assert.match((await bad.json()).error, /4 cifre/);
  const none = await handleListings(req('type=villa'), { fetchImpl: upstream(() => fixture), cache: null });
  assert.equal(none.status, 400); assert.match((await none.json()).error, /mindst ét område/);
  for (const [fail, msg] of [[() => new Response('nope', { status: 503 }), /fejl 503/], [() => ({ hits: [] }), /dataformat/], [() => new Response('<html>'), /ugyldigt svar/]]) {
    const r = await handleListings(req('zip=7000'), { fetchImpl: upstream(fail), cache: null });
    assert.equal(r.status, 502); const e = (await r.json()).error;
    assert.match(e, msg); assert.match(e, /manuelt/);
  }
  const down = await handleListings(req('zip=7000'), { fetchImpl: async () => { throw new TypeError('fetch failed'); }, cache: null });
  assert.match((await down.json()).error, /Kunne ikke forbinde/);
  assert.equal((await handleListings(new Request('https://app.test/api/listings?zip=7000', { method: 'POST' }))).status, 405);
});
