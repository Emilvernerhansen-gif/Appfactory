// Bygger én selvstændig HTML-fil (JS og CSS indlejret) til fx en Android-WebView: node scripts/single-html.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
let html = readFileSync('dist/index.html', 'utf8');
html = html.replace(/<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/, (_, f) =>
  // "<\/script" i koden ville lukke script-tagget for tidligt
  `<script type="module">${readFileSync(`dist/${f}`, 'utf8').replace(/<\/script/gi, '<\\/script')}</script>`);
html = html.replace(/<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+\.css)">/, (_, f) =>
  `<style>${readFileSync(`dist/${f}`, 'utf8')}</style>`);
if (/(src|href)="\.\/assets\//.test(html)) throw new Error('Ikke alle filer blev indlejret');
mkdirSync('release', { recursive: true });
writeFileSync('release/privatokonomi.html', html);
console.log(`release/privatokonomi.html: ${(html.length / 1024).toFixed(0)} kB`);
