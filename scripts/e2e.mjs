// Browser end-to-end test of the Taulov house app in Chromium at 360x800 and 412x915.
// Uses a locally available Playwright (no npm dependency). Exits 2 with "SKIPPED"
// when Playwright/Chromium is missing, so a skip is never reported as a pass.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { writeFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
let axePath = null; // axe-core (devDependency) for automated WCAG checks
try { axePath = require.resolve('axe-core/axe.min.js'); } catch {}

let chromium;
try { ({ chromium } = require('playwright')); }
catch { console.log('SKIPPED: playwright not available (npm i -D playwright to enable)'); process.exit(2); }

const port = 4300 + Math.floor(Math.random() * 500);
const base = `http://localhost:${port}/`;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
const tmp = await mkdtemp(join(tmpdir(), 'appfactory-e2e-'));
let browser, failures = 0, passed = 0;
const verbose = process.env.E2E_VERBOSE === '1'; // passing checks are counted, failures always printed

async function waitForServer() {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) return; } catch {} await new Promise(r => setTimeout(r, 100)); }
  throw Error('server did not start');
}

async function run(width, height) {
  const context = await browser.newContext({ viewport: { width, height }, acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => d.accept());
  await context.route('https://images.boligsiden.dk/**', r => r.fulfill({ path: 'public/icon-192.png', contentType: 'image/png' })); // no external network in tests
  const step = async (name, fn) => {
    try { await fn(); passed++; if (verbose) console.log(`ok   ${width}px ${name}`); }
    catch (e) { failures++; console.log(`FAIL ${width}px ${name}: ${e.message}`); }
  };
  const titles = () => page.locator('#items li.card h2').allTextContents();
  const prices = () => page.locator('#items .price').evaluateAll(n => n.map(e => +e.textContent.replace(/\D/g, '')));
  const kms = () => page.locator('#items .card .muted:first-of-type').evaluateAll(n => n.map(e => +e.textContent.match(/([\d,]+) km/)[1].replace(',', '.')));

  await page.goto(base);
  await page.waitForSelector('#items li.card');
  const total = (await titles()).length;
  await step('listings load within brief', async () => {
    assert.ok(total > 0);
    assert.equal(await page.textContent('#count'), String(total));
    for (const p of await prices()) assert.ok(p > 0 && p <= 1_000_000, p);
    const k = await kms(); for (const v of k) assert.ok(v <= 10, v);
    assert.deepEqual(k, [...k].sort((a, b) => a - b));
    assert.match(await page.getAttribute('#items li.card a', 'href'), /^https:\/\/www\.boligsiden\.dk\/adresse\//);
  });
  await step('filter price + sort', async () => {
    await page.selectOption('#maxPrice', '700000');
    for (const p of await prices()) assert.ok(p <= 700000);
    await page.selectOption('#sort', 'price');
    const p = await prices(); assert.deepEqual(p, [...p].sort((a, b) => a - b));
    await page.selectOption('#maxPrice', '1000000'); await page.selectOption('#sort', 'km');
  });
  await step('radius filter', async () => {
    await page.fill('#maxKm', '3');
    assert.equal(await page.textContent('#kmOut'), '3 km');
    for (const v of await kms()) assert.ok(v <= 3);
    await page.fill('#maxKm', '10');
  });
  await step('empty state', async () => {
    await page.fill('#search', 'findes-ikke-xyz');
    assert.match(await page.locator('#items').innerText(), /Ingen huse matcher/);
    await page.fill('#search', '');
  });
  const first = (await titles())[0];
  await step('favourite + note', async () => {
    const card = page.locator('li.card').first();
    await card.getByRole('button', { name: /Favorit/ }).click();
    await page.locator('li.card').first().locator('summary').click();
    await page.locator('li.card').first().locator('textarea').fill('Ring til mægler');
    await page.locator('li.card').first().getByRole('button', { name: 'Gem note' }).click();
    assert.match(await page.textContent('#status'), /Note gemt/);
    await page.check('#favOnly');
    assert.deepEqual(await titles(), [first]);
    await page.uncheck('#favOnly');
  });
  await step('reload persistence', async () => {
    await page.reload(); await page.waitForSelector('#items li.card');
    if (await page.isChecked('#favOnly')) await page.uncheck('#favOnly');
    assert.equal(await page.locator('li.card[data-fav=true]').count(), 1);
    assert.equal(await page.locator('li.card .note').first().textContent(), 'Ring til mægler');
  });
  let backup;
  await step('export', async () => {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#export')]);
    backup = join(tmp, `backup-${width}.json`); await dl.saveAs(backup);
    const data = JSON.parse(await readFile(backup, 'utf8'));
    assert.equal(data.version, 1); assert.equal(Object.keys(data.user).length, 1);
  });
  await step('remove favourite', async () => {
    await page.locator('li.card').first().getByRole('button', { name: /Favorit/ }).click();
    assert.equal(await page.locator('li.card[data-fav=true]').count(), 0);
  });
  await step('import restores backup', async () => {
    await page.setInputFiles('#file', backup);
    await page.waitForFunction(() => document.getElementById('status').textContent.includes('importeret'));
    assert.equal(await page.locator('li.card[data-fav=true]').count(), 1);
  });
  await step('import rejects malformed file', async () => {
    const bad = join(tmp, 'bad.json'); await writeFile(bad, '{"version":1,"user":{"x":{"fav":"ja"}}}');
    await page.setInputFiles('#file', bad);
    await page.waitForFunction(() => document.getElementById('status').textContent.includes('afvist'));
    assert.equal(await page.locator('li.card[data-fav=true]').count(), 1);
  });
  await step('accessibility (axe-core WCAG 2.1 AA)', async () => {
    assert.ok(axePath, 'axe-core missing: run npm ci');
    await page.addScriptTag({ path: axePath });
    const v = await page.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations
      .map(x => `${x.id} (${x.impact}): ${x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`));
    assert.deepEqual(v, []);
  });
  await step('no horizontal overflow', async () => {
    const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    assert.ok(sw <= cw, `scrollWidth ${sw} > ${cw}`);
  });
  await step('touch targets >= 44px', async () => {
    const small = await page.evaluate(() => [...document.querySelectorAll('button:not([hidden]),input:not([type=file]):not([type=checkbox]),select,a.button,summary')]
      .map(e => e.getBoundingClientRect()).filter(r => r.width && (r.height < 44 || r.width < 44)).length);
    assert.equal(small, 0);
  });
  await step('offline reload', async () => {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); // let the active worker control the page
    await context.setOffline(true);
    await page.reload();
    assert.equal(await page.textContent('h1'), 'Huse ved Taulov');
    await page.waitForSelector('#items li.card');
    assert.equal((await titles()).length, total);
    await context.setOffline(false);
  });
  await step('no console errors', async () => assert.deepEqual(errors.filter(e => !/ERR_INTERNET_DISCONNECTED/.test(e)), []));
  await context.close();
}

try {
  await waitForServer();
  try { browser = await chromium.launch(); }
  catch (e) { console.log('SKIPPED: Chromium could not start: ' + e.message.split('\n')[0]); process.exitCode = 2; }
  if (browser) {
    await run(360, 800);
    await run(412, 915);
    // "Ny" badge for a listing first seen after the first fetch
    const ctx = await browser.newContext({ serviceWorkers: 'block' }), page = await ctx.newPage();
    await ctx.route('https://images.boligsiden.dk/**', r => r.abort());
    await ctx.route('**/data/listings.json', async r => {
      const d = await (await r.fetch()).json(); d.since = '2026-01-01T00:00:00Z';
      d.items.forEach((x, i) => { x.firstSeen = i ? d.since : new Date().toISOString(); });
      await r.fulfill({ json: d });
    });
    await page.goto(base); await page.waitForSelector('#items li.card');
    try { assert.equal(await page.locator('.badge').count(), 1); assert.match(await page.textContent('#meta'), /1 nye den seneste uge/); passed++; }
    catch (e) { failures++; console.log('FAIL new badge: ' + e.message); }
    await ctx.close();
    console.log(failures ? `${failures} e2e check(s) failed, ${passed} passed` : `All ${passed} e2e checks passed (360px, 412px)`);
    process.exitCode = failures ? 1 : 0;
  }
} catch (e) { console.error(e); process.exitCode = 1; }
finally { await browser?.close(); server.kill(); await rm(tmp, { recursive: true, force: true }); }
