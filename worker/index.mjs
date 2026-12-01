// Cloudflare Worker: serves public/ as static assets and /api/listings as a live, filtered Boligsiden search.
import { UPSTREAM, MAX_PAGES, queryToFilter, filterToQuery, upstreamUrls, normalize, matches, sortCards } from '../public/search.mjs';

const TTL = 600; // seconds; repeated searches within 10 min are served from the Cache API
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': status === 200 ? `public, max-age=${TTL}` : 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra },
});

async function fetchPage(url, fetchImpl) {
  let res;
  try { res = await fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) }); }
  catch (e) { throw Error(e?.name === 'TimeoutError' ? 'Boligsiden svarede ikke inden for 8 sekunder' : 'Kunne ikke forbinde til Boligsiden'); }
  if (!res.ok) throw Error(`Boligsiden svarede med fejl ${res.status}`);
  let d; try { d = await res.json(); } catch { throw Error('Boligsiden sendte et ugyldigt svar'); }
  if (!d || typeof d.totalHits !== 'number' || !(d.cases === null || Array.isArray(d.cases))) throw Error('Boligsiden har ændret deres dataformat');
  return d;
}

export async function searchListings(filter, { fetchImpl = fetch, base = UPSTREAM } = {}) {
  const urls = upstreamUrls(filter, base), cards = new Map();
  let budget = Math.max(MAX_PAGES, urls.length), total = 0, truncated = false;
  for (const [i, url] of urls.entries()) {
    let got = 0;
    for (let page = 1; budget > 0; page++) {
      url.searchParams.set('page', page); budget--;
      const d = await fetchPage(url, fetchImpl), cases = d.cases || [];
      if (page === 1) total += d.totalHits;
      got += cases.length;
      for (const c of cases) { const x = normalize(c); if (x && !cards.has(x.id)) cards.set(x.id, x); }
      const lastDays = cases.at(-1)?.daysOnMarket;
      // Sorted newest first: stop once listings are older than the "nye" window
      const pastWindow = ['7', '30'].includes(filter.days) && typeof lastDays === 'number' && lastDays > +filter.days;
      if (!cases.length || got >= d.totalHits || pastWindow) break;
      if (budget === 0 || (i < urls.length - 1 && budget <= urls.length - 1 - i)) { truncated = true; break; }
    }
  }
  const items = sortCards([...cards.values()].filter(x => matches(x, filter)), filter.sort);
  return { source: 'Boligsiden.dk', fetchedAt: new Date().toISOString(), total, truncated, items };
}

export async function handleListings(request, { fetchImpl = fetch, base = UPSTREAM, cache = globalThis.caches?.default, waitUntil = p => p } = {}) {
  if (request.method !== 'GET') return json({ error: 'Kun GET er tilladt' }, 405, { Allow: 'GET' });
  const url = new URL(request.url);
  let filter;
  try { filter = queryToFilter(url.searchParams); upstreamUrls(filter, base); }
  catch (e) { return json({ error: e.message }, 400); }
  const key = new Request(`${url.origin}/api/listings?${filterToQuery(filter)}`);
  const hit = cache && await cache.match(key);
  if (hit) { const r = new Response(hit.body, hit); r.headers.set('X-Cache', 'HIT'); return r; }
  try {
    const res = json(await searchListings(filter, { fetchImpl, base }), 200, { 'X-Cache': 'MISS' });
    if (cache) waitUntil(cache.put(key, res.clone()));
    return res;
  } catch (e) {
    return json({ error: `${e.message}. Prøv igen om lidt – eller tilføj boligen manuelt under "Gemte".` }, 502);
  }
}

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname === '/api/listings') return handleListings(request, { base: env.BOLIG_UPSTREAM || UPSTREAM, waitUntil: p => ctx.waitUntil(p) });
    return env.ASSETS.fetch(request);
  },
};
