// Browser end-to-end test of Boligjagt in Chromium at 360x800 and 412x915.
// The local server runs the real Worker code (/api/listings) against a saved Boligsiden response (tests/fixtures).
// Uses a locally available Playwright (no npm dependency). Exits 2 with "SKIPPED" when Playwright/Chromium is missing.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { writeFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
let axePath = null;
try { axePath = require.resolve('axe-core/axe.min.js'); } catch {}
let chromium;
try { ({ chromium } = require('playwright')); }
catch { console.log('SKIPPED: playwright not available (npm i -D playwright to enable)'); process.exit(2); }

const port = 4300 + Math.floor(Math.random() * 500);
const base = `http://localhost:${port}/`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(port), FIXTURE: 'tests/fixtures/boligsiden-cases.json' }, stdio: 'ignore' });
const tmp = await mkdtemp(join(tmpdir(), 'boligjagt-e2e-'));
const oldData = JSON.parse(await readFile('public/data/listings.json', 'utf8'));
let browser, failures = 0, passed = 0;
const verbose = process.env.E2E_VERBOSE === '1';

async function waitForServer() {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) return; } catch {} await new Promise(r => setTimeout(r, 100)); }
  throw Error('server did not start');
}

async function newPage(width, height, opts = {}) {
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true, ...opts });
  await context.route('https://images.boligsiden.dk/**', r => r.fulfill({ path: 'public/icon-192.png', contentType: 'image/png' }));
  const page = await context.newPage(), errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  return { context, page, errors };
}

async function run(width, height) {
  const { context, page, errors } = await newPage(width, height);
  const step = async (name, fn) => {
    try { await fn(); passed++; if (verbose) console.log(`ok   ${width}px ${name}`); }
    catch (e) { failures++; console.log(`FAIL ${width}px ${name}: ${process.env.E2E_DEBUG ? e.message.slice(0, 900) : e.message.split('\n')[0]}`); }
  };
  const results = page.locator('#results li.card');
  const loaded = () => page.waitForFunction(() => !document.getElementById('results').hasAttribute('aria-busy') && document.querySelector('#results li'));
  const metas = () => results.locator('.muted').first().allTextContents();
  const tabTo = async name => { await page.click(`#t-${name}`); };

  await page.goto(base); await loaded();
  const first = await results.first().locator('h2').textContent();
  await step('live results via Worker, presets and NY badges', async () => {
    assert.ok(await results.count() > 0);
    assert.equal(await page.locator('#presets button').count(), 3);
    assert.equal(await page.getAttribute('#presets button >> nth=0', 'aria-pressed'), 'true');
    assert.equal(await page.locator('#results .badge').count(), await results.count());
    for (const t of await page.locator('#results .card .muted:nth-of-type(2)').allTextContents()) assert.match(t, /^7000 Fredericia · (Villa|Landejendom)/);
    assert.match(await results.first().locator('a.link').getAttribute('href'), /^https:\/\/www\.boligsiden\.dk\/adresse\//);
  });
  await step('filter panel: multi-select type, area and price', async () => {
    await page.click('#openFilters');
    await page.click('label.chipbox:has-text("Villa") >> nth=0');            // untick Villa
    await page.click('label.chipbox:has-text("Ejerlejlighed")');
    await page.click('#fAllAreas');
    await page.fill('#fPriceMax', '2000000');
    await page.click('#fApply'); await loaded();
    assert.equal(await page.locator('#filters[open]').count(), 0);
    const ts = await page.locator('#results .card .muted:nth-of-type(2)').allTextContents();
    assert.ok(ts.length > 0);
    for (const t of ts) assert.match(t, /· (Landejendom|Ejerlejlighed)/, t);
    for (const p of await page.locator('#results .price').allTextContents()) assert.ok(+p.replace(/\D/g, '') <= 2e6, p);
    assert.equal(await page.locator('#presets button[aria-pressed=true]').count(), 0);
  });
  await step('filter validation message', async () => {
    await page.click('#openFilters');
    await page.fill('#fPriceMin', '3000000');
    await page.click('#fApply');
    assert.match(await page.textContent('#fError'), /Pris: "fra" er større end "til"/);
    await page.fill('#fPriceMin', '');
    await page.fill('#fExtra', '123');
    await page.click('#fApply');
    assert.match(await page.textContent('#fError'), /Ukendt område/);
    await page.fill('#fExtra', 'Viuf, 6040');
  });
  await step('save search profile and switch with one tap', async () => {
    await page.fill('#fName', 'Min test');
    await page.click('#fSaveNew'); await loaded();
    assert.equal(await page.getAttribute('#presets button:has-text("Min test")', 'aria-pressed'), 'true');
    assert.match(await page.textContent('#summary'), /Viuf/);
    await page.click('#presets button:has-text("Taulov villa")'); await loaded();
    assert.equal(await results.first().locator('h2').textContent(), first);
  });
  await step('sort by lowest price', async () => {
    await page.click('#openFilters'); await page.selectOption('#fSort', 'price'); await page.click('#fApply'); await loaded();
    const p = (await page.locator('#results .price').allTextContents()).map(t => +t.replace(/\D/g, ''));
    assert.deepEqual(p, [...p].sort((a, b) => a - b));
  });
  const target = await results.first().locator('h2').textContent();
  await step('triage: save, viewing, rating, note, links', async () => {
    const c = results.first();
    await c.getByRole('button', { name: /^Gemt?:/ }).click();
    await page.locator('#results li.card').first().getByRole('button', { name: /^Fremvisning/ }).click();
    assert.match(await page.textContent('#c-saved'), /\(1\)/);
    await tabTo('viewing');
    const v = page.locator('#viewing li.card');
    assert.equal(await v.locator('h2').textContent(), target);
    await v.getByRole('button', { name: '4 stjerner' }).click();
    await page.locator('#viewing li.card textarea').fill('Tjek tag og kælder');
    await page.locator('#viewing li.card').getByRole('button', { name: /^Gem note/ }).click();
    assert.equal(await page.locator('#viewing .stars button[aria-pressed=true]').count(), 4);
    const href = n => page.locator(`#viewing .links a:has-text("${n}")`).getAttribute('href');
    assert.match(await href('Kort'), /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
    assert.match(await href('Rute'), /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
    assert.match(await href('DinGeo'), /^https:\/\/www\.dingeo\.dk\/adresse\/\d{4}-[^/]+\/[^/]+\/$/);
    assert.match(await page.locator('#viewing .muted').nth(1).textContent(), /kr\.\/m²/);
  });
  await step('hide and restore', async () => {
    await tabTo('search');
    const second = await results.nth(1).locator('h2').textContent(), n = await results.count();
    await results.nth(1).getByRole('button', { name: /^Skjul/ }).click();
    assert.equal(await results.count(), n - 1);
    await tabTo('hidden');
    assert.equal(await page.locator('#hiddenList li.card h2').textContent(), second);
    await page.locator('#hiddenList li.card').getByRole('button', { name: /^Gendan/ }).click();
    assert.match(await page.locator('#hiddenList').innerText(), /Ingen skjulte/);
    await tabTo('search'); assert.equal(await results.count(), n);
    await results.nth(1).getByRole('button', { name: /^Skjul/ }).click(); // keep one hidden for persistence check
  });
  await step('reload persistence (presets, triage, NY history)', async () => {
    await page.reload(); await loaded();
    assert.equal(await page.locator('#presets button').count(), 4);
    assert.match(await page.textContent('#c-viewing'), /\(1\)/);
    assert.match(await page.textContent('#c-hidden'), /\(1\)/);
    await tabTo('viewing');
    assert.equal(await page.locator('#viewing textarea').inputValue(), 'Tjek tag og kælder');
    assert.equal(await page.locator('#viewing .stars button[aria-pressed=true]').count(), 4);
    await tabTo('search');
    await page.check('#onlyNew'); assert.ok(await results.count() > 0); await page.uncheck('#onlyNew');
  });
  await step('manual add (skuffesag) with validation', async () => {
    await tabTo('saved');
    await page.click('#manual summary');
    await page.fill('#mAddress', 'Skærbækvej 70'); await page.fill('#mUrl', 'ftp://x'); await page.click('#mAdd');
    assert.match(await page.textContent('#toast'), /https:\/\//);
    await page.fill('#mUrl', 'https://www.example.dk/sag/1'); await page.fill('#mZip', '7000'); await page.fill('#mCity', 'Fredericia'); await page.fill('#mPrice', '850000'); await page.fill('#mArea', '100');
    await page.click('#mAdd');
    const m = page.locator('#saved li.card', { hasText: 'Skærbækvej 70' });
    assert.match(await m.innerText(), /Manuelt tilføjet/);
    assert.match(await m.innerText(), /8\.500 kr\.\/m²/);
    assert.equal(await m.locator('.links a:has-text("DinGeo")').getAttribute('href'), 'https://www.dingeo.dk/adresse/7000-fredericia/sk%C3%A6rb%C3%A6kvej-70/');
  });
  let backup;
  await step('export backup (v2)', async () => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
    backup = join(tmp, `backup-${width}.json`); await dl.saveAs(backup);
    const d = JSON.parse(await readFile(backup, 'utf8'));
    assert.equal(d.version, 2); assert.equal(Object.keys(d.homes).length, 3); assert.equal(d.presets.length, 4);
  });
  await step('share falls back to download when Web Share is missing', async () => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#share')]);
    assert.match(dl.suggestedFilename(), /^boligjagt-backup-.*\.json$/);
    assert.match(await page.textContent('#toast'), /Deling understøttes ikke/);
  });
  await step('import rejects malformed file, restores valid backup', async () => {
    await page.evaluate(() => localStorage.clear()); await page.reload(); await loaded();
    assert.equal(await page.textContent('#c-saved'), '');
    const bad = join(tmp, 'bad.json'); await writeFile(bad, JSON.stringify({ version: 2, presets: [], homes: { x: { status: 'owned' } } }));
    await page.setInputFiles('#file', bad);
    await page.waitForFunction(() => document.getElementById('toast').textContent.includes('afvist'));
    await page.setInputFiles('#file', backup);
    await page.waitForFunction(() => document.getElementById('toast').textContent.includes('importeret'));
    assert.match(await page.textContent('#c-saved'), /\(2\)/);
    assert.equal(await page.locator('#presets button').count(), 4);
  });
  await step('import migrates an old v1 favourites backup', async () => {
    const v1 = join(tmp, 'v1.json'), id = oldData.items[0].id;
    await writeFile(v1, JSON.stringify({ version: 1, user: { [id]: { fav: true, note: 'gammel note' } } }));
    await page.setInputFiles('#file', v1);
    await page.waitForFunction(() => document.getElementById('toast').textContent.includes('importeret'));
    await tabTo('saved');
    assert.match(await page.locator('#saved li.card').first().innerText(), new RegExp(oldData.items[0].address));
    assert.equal(await page.locator('#saved textarea').inputValue(), 'gammel note');
    await tabTo('search');
  });
  await step('API error: Danish message, manual-add link, last result kept', async () => {
    await page.route('**/api/listings*', r => r.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ error: 'Boligsiden svarede med fejl 503. Prøv igen om lidt – eller tilføj boligen manuelt under "Gemte".' }) }));
    await page.click('#refresh');
    await page.waitForSelector('#error:not([hidden])');
    assert.match(await page.textContent('#errorText'), /Boligsiden svarede med fejl 503/);
    assert.match(await page.textContent('#status'), /Offline – viser seneste resultat/);
    assert.ok(await results.count() > 0);
    await page.click('#error a[data-manual]');
    assert.equal(await page.isVisible('#p-saved'), true); assert.equal(await page.getAttribute('#manual', 'open'), '');
    await page.unroute('**/api/listings*'); await tabTo('search');
  });
  await step('accessibility (axe-core WCAG 2.1 AA): list, filter dialog, saved tab', async () => {
    assert.ok(axePath, 'axe-core missing: run npm ci');
    await page.addScriptTag({ path: axePath });
    const scan = () => page.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations
      .map(x => `${x.id} (${x.impact}): ${x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`));
    assert.deepEqual(await scan(), []);
    await page.click('#openFilters'); assert.deepEqual(await scan(), []); await page.click('#fClose');
    await tabTo('viewing'); assert.deepEqual(await scan(), []); await tabTo('search');
  });
  await step('no horizontal overflow (all tabs, dialog)', async () => {
    const over = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    for (const t of ['search', 'saved', 'viewing', 'hidden']) { await tabTo(t); assert.ok(await over() <= 0, t); }
    await tabTo('search'); await page.click('#openFilters');
    assert.ok(await page.evaluate(() => { const d = document.getElementById('filters'); return d.scrollWidth <= d.clientWidth; }));
    await page.click('#fClose');
  });
  await step('touch targets >= 44px', async () => {
    const small = async () => page.evaluate(() => [...document.querySelectorAll('button,a.button,a.link,.error a,summary,select,input:not([type=file]):not([type=checkbox]),.chipbox span')]
      .filter(e => e.checkVisibility()).map(e => [e.textContent.trim().slice(0, 20) || e.id, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.height < 44 || r.width < 44)).map(([n, r]) => `${n} ${Math.round(r.width)}x${Math.round(r.height)}`));
    for (const t of ['search', 'saved', 'viewing']) { await tabTo(t); if (t === 'saved') await page.evaluate(() => { document.getElementById('manual').open = true; }); assert.deepEqual(await small(), [], t); }
    await tabTo('search'); await page.click('#openFilters'); assert.deepEqual(await small(), []); await page.click('#fClose');
  });
  await step('offline reload shows app and last results', async () => {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); await loaded();
    await context.setOffline(true);
    await page.reload();
    await page.waitForSelector('#error:not([hidden])');
    assert.equal(await page.textContent('h1'), 'Søg & nye');
    assert.ok(await results.count() > 0);
    await context.setOffline(false);
  });
  await step('no console errors', async () => assert.deepEqual(errors.filter(e => !/ERR_INTERNET_DISCONNECTED|502 \(Bad Gateway\)|Failed to load resource/.test(e)), []));
  await context.close();
}

async function extra() {
  let ok = 0;
  const check = async (name, fn) => { try { await fn(); ok++; } catch (e) { failures++; console.log(`FAIL ${name}: ${e.message.split('\n')[0]}`); } };
  await check('migrates v1 favourites from localStorage on first start', async () => {
    const { context, page } = await newPage(360, 800, { serviceWorkers: 'block' }), x = oldData.items[1];
    await page.addInitScript(([id]) => { if (!localStorage.getItem('boligjagt.v2')) localStorage.setItem('taulovhuse.user.v1', JSON.stringify({ [id]: { fav: true, note: '' } })); }, [x.id]);
    await page.goto(base + '#gemte');
    await page.waitForSelector('#saved li.card h2');
    assert.equal(await page.textContent('#saved li.card h2'), x.address);
    assert.match(await page.textContent('#toast'), /1 tidligere favoritter/);
    await context.close();
  });
  await check('Web Share API shares the backup file', async () => {
    const { context, page } = await newPage(412, 915, { serviceWorkers: 'block' });
    await page.addInitScript(() => { navigator.canShare = d => !!d.files?.length; navigator.share = async d => { window.__shared = [d.files[0].name, d.files[0].type, await d.files[0].text()]; }; });
    await page.goto(base + '#gemte'); await page.click('#share');
    await page.waitForFunction(() => window.__shared);
    const [name, type, text] = await page.evaluate(() => window.__shared);
    assert.match(name, /^boligjagt-backup-/); assert.equal(type, 'application/json'); assert.equal(JSON.parse(text).version, 2);
    await context.close();
  });
  passed += ok;
}

try {
  await waitForServer();
  try { browser = await chromium.launch(); }
  catch (e) { console.log('SKIPPED: Chromium could not start: ' + e.message.split('\n')[0]); process.exitCode = 2; }
  if (browser) {
    await run(360, 800);
    await run(412, 915);
    await extra();
    console.log(failures ? `${failures} e2e check(s) failed, ${passed} passed` : `All ${passed} e2e checks passed (360px, 412px)`);
    process.exitCode = failures ? 1 : 0;
  }
} catch (e) { console.error(e); process.exitCode = 1; }
finally { await browser?.close(); server.kill(); await rm(tmp, { recursive: true, force: true }); }
