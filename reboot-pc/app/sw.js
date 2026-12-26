// Fabriqué par tools/site.py. Garde le jeu dans le téléphone : il s'ouvre vite, même sans réseau.
// Rien n'est téléchargé deux fois : au premier lancement c'est la page (app.js) qui range l'essentiel ici, en montrant sa progression ; le reste (clients, textures fines) est rangé quand le jeu le demande.
// Chaque fichier porte son empreinte : une mise à jour ne reprend que ce qui a changé, et le jeu n'est jamais à moitié à jour.
const FILES = /*LISTE*/{}/*FIN*/, LATER = /^assets\/packs\/(p_|tex|corps|photos)/, BOX = 'reboot-jeu', FONTS = 'reboot-polices', ROOT = new URL('./',self.location).href, key = f => `${ROOT}${f}?h=${FILES[f][0]}`;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join('').slice(0,16);
async function one(box, f) {
  if (await box.match(key(f))) return;
  const r = await fetch(key(f)); if (!r.ok) throw new Error(f); const b = await r.arrayBuffer();
  if (hex(await crypto.subtle.digest('SHA-256',b)) !== FILES[f][0]) throw new Error('empreinte '+f); // mise en ligne en cours : on réessaiera
  await box.put(key(f), new Response(b,{ headers:{ 'content-type':r.headers.get('content-type') || 'application/octet-stream' } }));
}
// Mise à jour : ce qui a changé est pris avant de remplacer l'ancienne version. Première fois : rien ici, la page s'en charge
self.addEventListener('install', e => e.waitUntil((async () => { if (!self.registration.active) return one(await caches.open(BOX),'index.html').catch(() => {}); /* la page elle-même n’était jamais gardée la première fois : pas d’ouverture sans réseau, et une page neuve sur d’anciens fichiers */ const box = await caches.open(BOX), L = Object.keys(FILES).filter(f => !/^assets\/packs\/(p_|tex)/.test(f)); /* corps et photos compris : l’ancienne version va être effacée, et sans eux on ne peut pas jouer hors connexion */ await Promise.all([...Array(4)].map(async () => { while (L.length) await one(box,L.shift()); }));
  if (await box.match(`${ROOT}index.html?h=92ac900c45cfb049`)) await self.skipWaiting(); /* la toute première appli attendait l'ouverture suivante, et se bloquait au chargement : on la remplace tout de suite */ })()));
self.addEventListener('activate', e => e.waitUntil((async () => { const box = await caches.open(BOX), good = new Set(Object.keys(FILES).map(key)); for (const q of await box.keys()) if (!good.has(q.url)) await box.delete(q); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data==='go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (q.method!=='GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return e.respondWith(caches.open(FONTS).then(async c => (await c.match(q)) || fetch(q).then(r => { if (r.ok) c.put(q,r.clone()); return r; })));
  if (!q.url.startsWith(ROOT) || u.searchParams.has('h')) return; const f = u.pathname.slice(new URL(ROOT).pathname.length) || 'index.html'; if (!FILES[f]) return;
  e.respondWith((async () => { const c = await caches.open(BOX), k = key(f), had = await c.match(k); if (had) return had; // demandé avec son empreinte : jamais une copie périmée ; et rangé seulement si c'est bien lui
    let r; try { r = await fetch(k); } catch { return fetch(q); } if (r.ok && LATER.test(f)) { const x = r.clone(); e.waitUntil(x.arrayBuffer().then(async b => { if (hex(await crypto.subtle.digest('SHA-256',b))===FILES[f][0]) await c.put(k,new Response(b,{ headers:{ 'content-type':r.headers.get('content-type') || 'application/octet-stream' } })); }).catch(() => {})); } return r; })());
});
