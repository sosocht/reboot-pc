// Seulement sur le site GitHub (jamais dans l'artifact) : bouton « Installer », jeu gardé dans le téléphone, mises à jour.
const $ = id => document.getElementById(id), el = (t,c,x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
const app = matchMedia('(display-mode: fullscreen),(display-mode: standalone)').matches && !document.fullscreenElement || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
navigator.storage?.persist?.().catch(() => {}); // demande au téléphone de ne pas effacer la partie

// ---------- Installer
let ask = null; const b = el('button','','Installer le jeu'); b.id = 'bInstall'; b.type = 'button';
const steps = () => ios ? ['Appuie sur Partager, le carré avec une flèche vers le haut.','Choisis « Sur l’écran d’accueil », puis « Ajouter ».','Ouvre le jeu avec sa nouvelle icône : ta partie sera gardée là.']
  : ['Ouvre ce lien dans Chrome.','Appuie sur les trois points, en haut à droite.','Choisis « Installer l’application » ou « Ajouter à l’écran d’accueil ».'];
function help() {
  $('howto')?.remove(); const d = el('div'), p = el('div','glass'), t = el('h2','','Installer le jeu'), L = el('ol'), x = el('button','main big','Compris'); d.id = 'howto'; d.setAttribute('role','dialog'); d.setAttribute('aria-label','Installer le jeu'); x.type = 'button';
  for (const s of steps()) L.append(el('li','',s)); const close = () => d.remove(); x.onclick = close; d.onclick = e => { if (e.target===d) close(); }; d.onkeydown = e => { if (e.key==='Escape') { e.stopPropagation(); close(); } }; p.append(t,L,x); d.append(p); document.body.append(d); x.focus();
}
b.onclick = async () => { if (!ask) return help(); const a = ask; ask = null; a.prompt(); const r = await a.userChoice; if (r.outcome==='accepted') b.remove(); };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; }); addEventListener('appinstalled', () => b.remove());
if (!app) $('mView')?.after(b);

// ---------- Mises à jour : posées à l'écran titre, jamais pendant une partie
const free = () => !window.game?.mode || window.game.mode==='menu' && !$('menu').classList.contains('pause');
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller; let done = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done) { done = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js',{ updateViaCache:'none' }).then(r => {
    const go = () => { if (r.waiting && had && free()) r.waiting.postMessage('go'); }; go();
    r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', go)); addEventListener('visibilitychange', () => { if (!document.hidden) { r.update().catch(() => {}); go(); } });
  }).catch(() => {});
}
