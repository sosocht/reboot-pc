// Fabriqué par tools/site.py. Garde le jeu dans le téléphone : il s'ouvre vite, même sans réseau.
// Chaque fichier est rangé avec son empreinte : une mise à jour ne retélécharge que ce qui a changé, et le jeu n'est jamais à moitié à jour.
const FILES = /*LISTE*/{}/*FIN*/, BOX = 'reboot-jeu', FONTS = 'reboot-polices', ROOT = new URL('./',self.location).href, key = f => `${ROOT}${f}?h=${FILES[f]}`;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join('').slice(0,16);
async function one(box, f) {
  if (await box.match(key(f))) return;
  const r = await fetch(key(f)); if (!r.ok) throw new Error(f); const b = await r.arrayBuffer();
  if (hex(await crypto.subtle.digest('SHA-256',b)) !== FILES[f]) throw new Error('empreinte '+f); // mise en ligne en cours : on réessaiera
  await box.put(key(f), new Response(b,{ headers:{ 'content-type':r.headers.get('content-type') || 'application/octet-stream' } }));
}
self.addEventListener('install', e => e.waitUntil((async () => { const box = await caches.open(BOX), L = Object.keys(FILES); await Promise.all([...Array(6)].map(async () => { while (L.length) await one(box,L.shift()); })); })()));
self.addEventListener('activate', e => e.waitUntil((async () => { const box = await caches.open(BOX), good = new Set(Object.keys(FILES).map(key)); for (const q of await box.keys()) if (!good.has(q.url)) await box.delete(q); })()));
self.addEventListener('message', e => { if (e.data==='go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method!=='GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return e.respondWith(caches.open(FONTS).then(async c => (await c.match(q)) || fetch(q).then(r => { if (r.ok) c.put(q,r.clone()); return r; })));
  if (!q.url.startsWith(ROOT)) return; const f = u.pathname.slice(new URL(ROOT).pathname.length) || 'index.html'; if (!FILES[f]) return;
  e.respondWith(caches.open(BOX).then(c => c.match(key(f))).then(r => r || fetch(q)));
});
