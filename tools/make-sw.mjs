// Writes dist/sw.js with a content-hashed precache list, and adds a strict Content-Security-Policy to dist/index.html.
import { createHash } from 'node:crypto'; import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'; import { join, relative } from 'node:path';
const D = new URL('../dist', import.meta.url).pathname;
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; form-action 'none'; base-uri 'none'";
const idx = join(D, 'index.html'); let html = readFileSync(idx, 'utf8');
if (!html.includes('Content-Security-Policy')) writeFileSync(idx, html.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${CSP}">`));
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(D).map((p) => relative(D, p)).filter((f) => !['sw.js', '_headers', '.htaccess'].includes(f) && !f.endsWith('.map')).sort();
const h = createHash('sha256'); files.forEach((f) => h.update(f).update(readFileSync(join(D, f))));
const v = h.digest('hex').slice(0, 12);
writeFileSync(join(D, 'sw.js'), `// Generated. Caches application files only. Clinical inputs and reports never pass through this worker.
const CACHE = 'oncosafety-${v}';
const FILES = ${JSON.stringify(files.map((f) => './' + f))};
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('oncosafety-') && x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', (e) => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './index.html' : e.request;
  e.respondWith(caches.open(CACHE).then((c) => c.match(key, { ignoreSearch: true, ignoreVary: true })).then((r) => r || fetch(e.request)));
});
`);
console.log(`service worker: ${files.length} files, version ${v}`);
