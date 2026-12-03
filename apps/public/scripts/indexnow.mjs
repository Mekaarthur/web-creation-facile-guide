import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const origin = 'https://bikawo.com';
const key = '9dbd4703b56c4c2497251bdf35602f42';
const statePath = '.indexnow-state/manifest.json';
const safe = value => {
  const u = new URL(value);
  if (u.origin !== origin || u.username || u.password || u.search || u.hash) throw new Error('Unexpected sitemap URL: ' + value);
  return u.href;
};
async function get(url) {
  const r = await fetch(safe(url), { redirect: 'error', signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(url + ': HTTP ' + r.status);
  return { body: await r.text(), type: r.headers.get('content-type') || '' };
}
function locs(xml) {
  return [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g)].map(m => safe(m[1].trim().replaceAll('&amp;', '&')));
}
const proof = await get(origin + '/' + key + '.txt');
if (proof.body.trim() !== key) throw new Error('Production key not deployed; no notification sent.');
const index = await get(origin + '/sitemap-index.xml');
if (!index.type.includes('xml') || !/<sitemapindex\b/.test(index.body)) throw new Error('Invalid sitemap index');
const maps = locs(index.body);
if (!maps.length) throw new Error('Empty sitemap index');
const urls = new Set();
for (const url of maps) {
  const map = await get(url);
  if (!map.type.includes('xml') || !/<urlset\b/.test(map.body)) throw new Error('Invalid sitemap: ' + url);
  for (const page of locs(map.body)) urls.add(page);
}
if (!urls.size || urls.size > 1000) throw new Error('Unexpected sitemap size');
let previous = {};
try { previous = JSON.parse(await readFile(statePath, 'utf8')); }
catch (e) { if (e.code !== 'ENOENT') throw e; }
const current = {};
const pages = [...urls].sort();
for (let i = 0; i < pages.length; i += 5) {
  await Promise.all(pages.slice(i, i + 5).map(async url => {
    const page = await get(url);
    if (!page.type.includes('text/html') || !/<title[\s>]/i.test(page.body)) throw new Error('Unexpected page: ' + url);
    current[url] = createHash('sha256').update(page.body).digest('hex');
  }));
}
const changed = Object.keys(current).filter(url => current[url] !== previous[url]);
const removed = Object.keys(previous).filter(url => !urls.has(url)).map(safe);
const notify = [...changed, ...removed];
console.log('Production pages:', urls.size, 'new/changed:', changed.length, 'removed:', removed.length);
if (notify.length) {
  const r = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: 'bikawo.com', key, urlList: notify }),
    signal: AbortSignal.timeout(20000)
  });
  console.log('IndexNow HTTP', r.status);
  if (![200, 202].includes(r.status)) throw new Error('IndexNow rejected submission: ' + r.status);
  for (const url of notify) console.log(url);
}
await mkdir('.indexnow-state', { recursive: true });
await writeFile(statePath, JSON.stringify(current, null, 2));
