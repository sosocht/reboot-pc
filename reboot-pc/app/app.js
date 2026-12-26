// Seulement sur le site GitHub (jamais dans l'artifact) : accueil « Installer », téléchargement avec sa progression, démarrage du jeu, mises à jour.
const $ = id => document.getElementById(id), el = (t,c,x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k,v) => { try { v==null ? localStorage.removeItem(k) : localStorage.setItem(k,v); } catch {} };
const UA = navigator.userAgent, phone = document.documentElement.classList.contains('tactile'), app = navigator.standalone === true || matchMedia('(display-mode: fullscreen),(display-mode: standalone)').matches && !document.fullscreenElement;
const ios = /iPhone|iPad|iPod/.test(UA) || /Macintosh/.test(UA) && navigator.maxTouchPoints > 1, inside = /FBAN|FBAV|Instagram|Snapchat|musical_ly|TikTok/i.test(UA) || ios && !app && !/Safari\//.test(UA); // ouvert dans une autre appli : elle ne sait pas installer (la fenêtre web d’une appli iPhone ne se dit pas « Safari »)
const FILES = window.FICHIERS || {}, LATER = /^assets\/packs\/(p_|tex|corps|photos)/, ROOT = new URL('./',location.href.split(/[?#]/)[0]).href, key = f => `${ROOT}${f}?h=${FILES[f][0]}`;
navigator.storage?.persist?.().catch(() => {}); // demande au téléphone de ne pas effacer la partie

// ---------- La partie, gardée deux fois
// Le navigateur garde localStorage quelques secondes en mémoire avant de l'écrire : une appli fermée d'un coup perdait tout. Chaque écriture du jeu part donc aussi, tout de suite, dans IndexedDB.
// Un compteur dit laquelle des deux est la plus récente ; au lancement, la plus récente gagne.
const NOUS = k => k.startsWith('reboot-pc.'), NUM = 'reboot-app.n'; let base = null, prevu = 0, vu = false, ratee = false, avait = false;
const ouvre = () => base ??= new Promise((ok,no) => { const q = indexedDB.open('reboot-garde',1); q.onupgradeneeded = () => q.result.createObjectStore('g'); q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('base bloquée')); });
const tout = () => { const d = {}; for (let i=0;i<localStorage.length;i++) { const k = localStorage.key(i); if (NOUS(k)) d[k] = localStorage.getItem(k); } return d; };
async function garder() { clearTimeout(prevu); prevu = 0; try { const n = +get(NUM)||0, data = tout(), b = await ouvre(), t = b.transaction('g','readwrite',{ durability:'strict' }), S = t.objectStore('g');
  if (vu) S.put({ n, data },'partie'); else { const q = S.get('partie'); q.onsuccess = () => { const v = q.result; // la garde n'a pas pu être lue au lancement
    if (!(v?.n > n && v.data['reboot-pc.save'])) S.put({ n, data },'partie');
    else if (avait) { set(NUM,v.n+1); S.put(v,'avant'); S.put({ n:v.n+1, data },'partie'); vu = true; carnet(`garde plus avancée mise de côté (${n} → ${v.n})`); } /* on joue sur la partie de cet appareil : c'est elle qui compte désormais, sinon la session serait remplacée au prochain lancement */
    else S.put({ n, data },'avant'); /* mémoire vidée : la vraie partie est dans la garde, elle revient au prochain lancement */ }; }
  await new Promise((ok,no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); } catch (e) { if (!ratee) carnet('garde ratée '+(e?.message||e)); ratee = true; /* une fois : la même ligne chassait tout le reste du carnet */ } }
async function rendre() { // avant que le jeu ne lise quoi que ce soit
  avait = !!get('reboot-pc.save');
  try { const lu = async () => { const b = await ouvre(); return new Promise((ok,no) => { const q = b.transaction('g').objectStore('g').get('partie'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); }, v = await Promise.race([lu(), new Promise((_,no) => setTimeout(() => no(new Error('trop long')),5000))]) /* une base qui ne répond pas ne doit pas empêcher de jouer */, ici = +get(NUM)||0;
    if (v?.n > ici && v.data['reboot-pc.save']) { for (const k in v.data) localStorage.setItem(k,v.data[k]); for (const k in tout()) if (!(k in v.data)) localStorage.removeItem(k); /* on écrit avant d’enlever : un refus en route ne laisse jamais sans partie */ set(NUM,v.n); carnet(`partie rendue (${ici} → ${v.n})`); } vu = true; if (!v && get('reboot-pc.save')) garder(); } catch (e) { carnet('lecture de la garde ratée '+(e?.message||e)); }
  try { const L = localStorage /* interdit : on s’arrête ici, sinon sessionStorage ne s’écrivait plus et la remise à neuf bouclait */, P = Storage.prototype, S = P.setItem, D = P.removeItem, suite = () => { S.call(L,NUM,(+get(NUM)||0)+1); if (!prevu) prevu = setTimeout(garder,60); }; P.setItem = function(k,v) { S.call(this,k,v); if (this===L && NOUS(k)) suite(); }; P.removeItem = function(k) { D.call(this,k); if (this===L && NOUS(k)) suite(); }; } catch {}
  document.addEventListener('visibilitychange', () => { if (document.hidden) setTimeout(garder); }); addEventListener('pagehide', garder);
  setInterval(() => { const g = window.game; if (!document.hidden && g && !g.lock && ['world','bench'].includes(g.mode)) g.saveNow(); },20000); // même sans rien faire : ta place et ton travail en cours
}

// ---------- Carnet de bord : de quoi comprendre un souci sur un téléphone qu'on n'a pas sous la main. Rien ne part tout seul : le joueur le copie s'il veut
const CARNET = 'reboot-app.carnet'; const lignes = () => { try { return JSON.parse(get(CARNET)) || []; } catch { return []; } };
function carnet(t) { const d = new Date(); set(CARNET,JSON.stringify([...lignes(),`${d.toLocaleDateString('fr',{ day:'2-digit', month:'2-digit' })} ${d.toLocaleTimeString('fr')} ${t}`].slice(-40))); }
const puce = () => { try { const g = window.game?.renderer?.getContext(), x = g?.getExtension('WEBGL_debug_renderer_info'); return g ? g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) : '?'; } catch { return '?'; } };
const rapport = () => [`REBOOT PC ${window.RELEASE_APP||''}`, UA, `écran ${innerWidth}×${innerHeight} ×${devicePixelRatio}, mémoire ${navigator.deviceMemory||'?'} Go, cœurs ${navigator.hardwareConcurrency||'?'}, ${app ? 'appli' : 'navigateur'}`, `carte graphique ${puce()}`, `graphismes ${window.game?.prefs?.quality||'?'} cran ${window.game?.aq?.lvl ?? 0}, ${Math.round(window.game?.fps||0) || '?'} images/s`, `partie ${get('reboot-pc.save')?.length||0} caractères, n° ${get(NUM)||0}`, '', ...lignes()].join('\n');
async function envoyer(b) { const t = rapport(); try { if (navigator.share && phone) return await navigator.share({ title:'REBOOT PC', text:t }); } catch (e) { if (e?.name==='AbortError') return; } try { await navigator.clipboard.writeText(t); b.textContent = 'Copié'; setTimeout(() => b.textContent = 'Signaler un problème',2500); } catch { $('howto')?.remove(); const d = el('div'), p = el('div','glass'), x = el('textarea'); d.id = 'howto'; x.value = t; x.readOnly = true; p.append(el('h2','','Copie ce texte'), x, button('Fermer','main big',() => d.remove())); d.append(p); document.body.append(d); x.select(); } }

// ---------- Installer
let ask = null, asked = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; asked?.(); });
const draw = d => { const s = document.createElementNS('http://www.w3.org/2000/svg','svg'), p = document.createElementNS('http://www.w3.org/2000/svg','path'); s.setAttribute('viewBox','0 0 24 24'); s.setAttribute('aria-hidden','true'); p.setAttribute('d',d); s.append(p); return s; };
const SHARE = 'M12 15V3M8 6.5 12 3l4 3.5M8 10H5.5v11h13V10H16', PLUS = 'M5 4h14v16H5zM12 8.5v7M8.5 12h7', HOME = 'M4 11 12 4l8 7M6 9.5V20h12V9.5', DOTS = 'M12 5v.1M12 12v.1M12 19v.1';
const autre = /CriOS|FxiOS|EdgiOS/.test(UA); // Chrome, Firefox ou Edge sur iPhone : le bouton Partager n’est pas au même endroit
const STEPS = ios ? [[SHARE,'Touche Partager',autre ? 'En haut à droite, à côté de l’adresse.' : 'En bas de Safari. Tu ne le vois pas ? Touche d’abord les trois points « ••• ».'],[PLUS,'Choisis « Sur l’écran d’accueil »','Tu ne le vois pas ? Descends dans la liste, ou touche « Voir plus ».'],[HOME,'Touche « Ajouter », puis ouvre l’icône','La première fois, elle télécharge le jeu (6 Mo).']]
  : [[DOTS,'Touche les trois points','En haut à droite de Chrome.'],[PLUS,'Choisis « Installer »','Ou « Ajouter à l’écran d’accueil ».'],[HOME,'Ouvre l’icône REBOOT PC','Le jeu est rangé avec tes applis.']];
function help() {
  $('howto')?.remove(); const d = el('div'), p = el('div','glass'), L = el('ol'), x = el('button','main big','Compris'); d.id = 'howto'; d.setAttribute('role','dialog'); d.setAttribute('aria-label','Installer le jeu'); x.type = 'button';
  p.append(el('h2','',ios ? 'Installer sur ton iPhone' : 'Installer sur ton téléphone'));
  if (inside) { p.append(el('p','','Ici, le téléphone ne sait pas installer. Copie le lien et ouvre-le dans '+(ios ? 'Safari.' : 'Chrome.'))); const c = el('button','','Copier le lien'); c.type = 'button'; c.onclick = () => (navigator.clipboard?.writeText(ROOT) || Promise.reject()).then(() => c.textContent = 'Copié',() => { c.textContent = ROOT; c.style.cssText = 'user-select:text;-webkit-user-select:text'; }); /* certaines fenêtres web n’ont pas de presse-papiers */ p.append(c); }
  else { if (ios) p.append(el('p','','3 gestes, une seule fois.')); for (const [g,a,b] of STEPS) { const li = el('li'), t = el('div'); t.append(el('b','',a), el('span','',b)); li.append(draw(g),t); L.append(li); } p.append(L); }
  const close = () => d.remove(); x.onclick = close; d.onclick = e => { if (e.target===d) close(); }; d.onkeydown = e => { if (e.key==='Escape') { e.stopPropagation(); close(); } }; p.append(x); d.append(p); document.body.append(d); x.focus({ preventScroll:true });
}
async function install(b) {
  if (ios || inside) return help(); const t = b.textContent;
  if (!ask) { b.disabled = true; b.textContent = 'Un instant…'; await Promise.race([new Promise(f => asked = f), new Promise(f => setTimeout(f,3500))]); b.disabled = false; b.textContent = t; } if (!ask) return help();
  const a = ask; ask = null; a.prompt(); await a.userChoice;
}
const button = (t,c,f) => { const b = el('button',c,t); b.type = 'button'; b.onclick = () => f(b); return b; };
// Premier passage sur téléphone : rien de lourd n'est chargé tant qu'on n'a pas choisi (l'appli installée d'un iPhone ne partage rien avec Safari : le jeu y serait téléchargé deux fois)
function welcome() {
  return new Promise(ok => {
    const w = el('main'); w.id = 'accueil'; const box = el('div','box'), ic = el('img'); ic.src = 'icone-192.png'; ic.alt = ''; const row = el('div','row');
    row.append(button(ios ? 'Voir comment installer' : 'Installer le jeu','main big',install), button('Jouer ici, sans installer','',() => { set('reboot-app.ici','1'); w.remove(); ok(); }));
    const note = el('p','note',ios ? 'Gratuit, sans compte, sans App Store. 6 Mo.' : 'Gratuit, sans compte. 6 Mo pour commencer.'); box.append(ic, el('h1','','REBOOT PC'), el('p','','Un garage rouillé, des pièces détachées. Monte, répare et vends des PC en 3D.'), row, note); w.append(box); document.body.append(w);
    addEventListener('appinstalled', () => { row.replaceChildren(el('b','fini','C’est installé !')); note.textContent = 'Ouvre l’icône REBOOT PC sur ton écran d’accueil.'; });
  });
}

// Repartir du neuf : GitHub sert l'ancienne page jusqu'à dix minutes après une mise en ligne ; avec les nouveaux fichiers, le jeu ne démarrait pas. On jette les fichiers du jeu (jamais la partie) et on redemande la page à une adresse que rien n'a gardée. Une seule fois d'elle-même par ouverture
const deja = () => { try { return sessionStorage.getItem('reboot-app.neuf'); } catch { return '1'; } };
async function neuf(pourquoi) {
  if (!navigator.onLine) return location.reload(); try { sessionStorage.setItem('reboot-app.neuf','1'); } catch {} carnet('remise à neuf : '+pourquoi); await garder();
  try { await Promise.race([(async () => { for (const r of await navigator.serviceWorker?.getRegistrations?.() || []) await r.unregister(); await caches.delete('reboot-jeu'); })(), new Promise(f => setTimeout(f,3000))]); } catch {}
  location.replace(`${ROOT}?v=${Date.now()}`); return new Promise(() => {});
}
// ---------- Télécharger l'essentiel une seule fois, en montrant où on en est
const say = t => { const m = $('loadMsg'); if (m) m.textContent = t; }, bar = k => { const b = $('loadBar'); if (b) b.style.width = `${Math.round(k*100)}%`; };
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,'0')).join('').slice(0,16);
let melange = ''; // un fichier d'une autre version que la page
async function fill() {
  const box = await caches.open('reboot-jeu'), have = new Set((await box.keys()).map(q => q.url)), L = Object.keys(FILES).filter(f => !LATER.test(f) && !have.has(key(f))).sort((a,b) => FILES[b][1]-FILES[a][1]); if (!L.length) return;
  const all = L.reduce((n,f) => n+FILES[f][1],0); let got = 0; const show = () => { if (stage!=='téléchargement') return; /* un retardataire ne doit plus toucher à l’écran */ seen = performance.now(); $('souci')?.remove(); bar(got/all); say(`Téléchargement ${Math.min(100,Math.round(got/all*100))} %`); }; show();
  const one = async f => { for (let n=0;;n++) { let mine = 0, idle; const stop = new AbortController(), wait = () => { clearTimeout(idle); idle = setTimeout(() => stop.abort(),20000); }; try { wait(); // plus rien depuis 20 s : on coupe et on redemande
    const r = await fetch(key(f),{ signal:stop.signal }); if (!r.ok) throw new Error(`${r.status} ${f}`); const type = r.headers.get('content-type') || 'application/octet-stream', parts = [];
    if (r.body?.getReader) { const R = r.body.getReader(); for (;;) { const { done, value } = await R.read(); if (done) break; wait(); parts.push(value); mine += value.length; got += value.length; show(); } } else { const b = await r.arrayBuffer(); parts.push(b); mine = b.byteLength; got += mine; show(); }
    const blob = new Blob(parts,{ type }); if (hex(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())) !== FILES[f][0]) melange = f; else await box.put(key(f), new Response(blob,{ headers:{ 'content-type':type } })).catch(() => {}); /* plus de place : le jeu le redemandera, inutile de le retélécharger 4 fois */ clearTimeout(idle); return;
  } catch (e) { clearTimeout(idle); got -= mine; if (n > 2) throw e; await new Promise(s => setTimeout(s,700*(n+1))); } } };
  await Promise.all([...Array(6)].map(async () => { while (L.length) await one(L.shift()); }));
}

// ---------- Si ça coince, on le dit, avec de quoi comprendre
const log = []; let t0 = performance.now(), seen = t0, stage = 'accueil', over = false; // t0 : début du chargement, pas l’arrivée sur l’accueil
const info = () => `${window.RELEASE_APP||''} · ${/OS (\d+[_\d]*)/.exec(UA)?.[1]?.replace(/_/g,'.') || /Android [\d.]+/.exec(UA)?.[0] || ''} · ${app ? 'appli' : 'navigateur'} · ${innerWidth}×${innerHeight} · ${Math.round((performance.now()-t0)/1000)} s · ${stage}`;
function stuck(t) { if (!stuck.dit) { stuck.dit = 1; carnet(`bloqué (${stage}) ${t}`); } const l = $('loading'); if (over || !l || l.classList.contains('gone')) return; say(t); let d = $('souci'); if (!d) { d = el('div'); d.id = 'souci'; d.append(button('Réessayer','main',() => neuf('à la main')), el('small')); l.append(d); d.lastChild.before(button('Signaler un problème','',envoyer)); } d.lastChild.textContent = [info(),...log.slice(-2)].join('\n'); }
const note = e => { log.push(String(e?.message || e).slice(0,160)); carnet(`${stage} : ${String(e?.stack || e?.message || e).slice(0,300)}`); if (stage==='démarrage' && !over) { if (!deja()) neuf('démarrage raté'); else stuck('Le jeu n’a pas pu démarrer.'); } }; addEventListener('error', e => { if (e.message) note(e.error || e.message); }); addEventListener('unhandledrejection', e => note(e.reason));

// ---------- Mises à jour : posées à l'écran titre, jamais pendant une partie
let reg = null, had = false;
const free = () => window.game?.mode==='menu' && !$('menu').classList.contains('pause') && !$('menu').hidden, swap = () => { if (reg?.waiting && had && free()) reg.waiting.postMessage('go'); };
async function worker() {
  const sw = navigator.serviceWorker; if (!sw || !window.caches) return; had = !!sw.controller; let done = false;
  // un second onglet a pu poser la mise à jour : celui où l’on joue attend l’écran titre
  const reload = () => { const g = window.game; if (g && (['world','bench','panel','place'].includes(g.mode) || g.mode==='menu' && $('menu').classList.contains('pause'))) setTimeout(reload,2500); else location.reload(); };
  sw.addEventListener('controllerchange', () => { if (!had) had = true; /* première fois : il prend juste la page en main */ else if (!done) { done = true; reload(); } });
  reg = await sw.register('sw.js',{ updateViaCache:'none' }); if (had && reg.waiting) { reg.waiting.postMessage('go'); await new Promise(f => setTimeout(f,4000)); }
  setInterval(swap,2500); addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
}
async function start() {
  const L = $('loading'); if (L) L.hidden = false; t0 = seen = performance.now(); const late = setInterval(() => { if (!$('loading') || $('loading').classList.contains('gone')) { over = true; clearInterval(late); carnet(`écran titre en ${Math.round((performance.now()-t0)/1000)} s, ${puce()}`); $('view')?.addEventListener('webglcontextlost', () => carnet('la carte graphique a coupé')); setTimeout(() => { sure = true; set('reboot-app.essais',null); },20000); /* le magasin se prépare encore derrière le titre */ } else if (performance.now()-seen > (stage==='démarrage' ? 60000 : 30000)) stuck(stage==='démarrage' ? 'C’est plus long que prévu…' : 'La connexion est très lente…'); },1000);
  // Le téléphone a fermé la page deux fois pendant le démarrage : trop lourd pour lui, on passe en graphismes légers.
  // Seul le démarrage compte (pas le téléchargement), et pas quand c’est toi qui fermes ou changes d’appli
  const n = +get('reboot-app.essais')||0; let sure = false; const count = () => { if (!sure && stage==='démarrage') set('reboot-app.essais',document.hidden ? n || null : n+1); }; addEventListener('visibilitychange',count); addEventListener('pagehide',() => { if (!sure) set('reboot-app.essais',n || null); }); if (n >= 2) { try { const p = JSON.parse(get('reboot-pc.prefs')) || {}; if (!p.quality || p.quality==='auto') set('reboot-pc.prefs',JSON.stringify({ ...p, quality:'low' })); } catch {} }
  try { stage = 'téléchargement'; const sw = navigator.serviceWorker, W = worker(), some = ms => Promise.race([W, new Promise(f => setTimeout(f,ms))]); W.catch(() => {}); if (sw?.controller) await some(5000); else say('Téléchargement…'); await fill(); if (melange && !deja()) return neuf('page plus ancienne que '+melange); await some(2500); if (sw && !sw.controller) await Promise.race([new Promise(f => sw.addEventListener('controllerchange',f,{ once:true })), new Promise(f => setTimeout(f,2500))]); } catch (e) { log.push(String(e?.message || e).slice(0,160)); if (!navigator.onLine) { stage = 'démarrage'; addEventListener('online', () => location.reload(), { once:true }); /* le réseau revient : on reprend sans rien demander */ return stuck('Pas d’internet. Il en faut pour la première fois.'); } }
  carnet(`téléchargé en ${Math.round((performance.now()-t0)/1000)} s`); stage = 'démarrage'; seen = performance.now(); $('souci')?.remove(); count(); bar(.04); say('Ouverture du garage…'); await import('./js/main.js');
}
if (app || !document.documentElement.requestFullscreen) for (const e of [$('bFull'),document.querySelector('label[for=bFull]')]) if (e) e.style.display = 'none'; // déjà en plein écran, ou l'iPhone ne sait pas
{ const b = button('Signaler un problème','',envoyer); b.id = 'bSouci'; $('mSet')?.after(b); }
if (!app) { const b = button('Installer le jeu','',install); b.id = 'bInstall'; addEventListener('appinstalled', () => b.remove()); $('mView')?.after(b); }
// Page morte sans prévenir (appli tuée par le téléphone, mémoire pleine) : on le note au lancement suivant
await rendre(); if (get('reboot-app.vivant')) carnet('la dernière fois, l’appli a été fermée d’un coup : '+get('reboot-app.vivant'));
{ const v = () => set('reboot-app.vivant',document.hidden ? null : `${stage==='démarrage' && over ? window.game?.mode||'?' : stage}, ${Math.round(performance.now()/1000)} s`); v(); setInterval(v,5000); document.addEventListener('visibilitychange',v); addEventListener('pagehide',() => set('reboot-app.vivant',null)); }
if (phone && !app && !get('reboot-pc.save') && !get('reboot-app.ici')) await welcome(); start().catch(e => { stage = 'démarrage'; note(e); });
