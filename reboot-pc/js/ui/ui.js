// Interface : n'affiche que ce qu'on lui donne, ne contient aucune règle du jeu.
import { $, show, el, eur, typo, rem, gameSelect } from './dom.js';
import { listUI } from './list.js';
import { trayUI } from './tray.js';
import { MAX } from '../shop/orders.js';
// Joué en entier, un bandeau ne revient plus : sans ça, fermer une boîte (qui l'avait coupé) relançait le dernier
const once = (e, then) => { e.onanimationend ??= () => { e.classList.remove('on'); then?.(); }; };
// ni « ? » ni « € » seuls à la ligne
// Les touches de marche telles qu'elles sont gravées sur ce clavier (ZQSD, WASD…) ; ZQSD si le navigateur ne sait pas le dire
const calm = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches;
let walk = 'ZQSD';
const layout = () => globalThis.navigator?.keyboard?.getLayoutMap?.().then(m => { const k = ['KeyW','KeyA','KeyS','KeyD'].map(c => m.get(c)); if (k.every(x => x?.length === 1)) walk = k.join('').toUpperCase(); const e = document.querySelector('#help [data-k="hMove"] kbd'); if (e) e.textContent = walk; }).catch(() => {});
export class UI {
  constructor() {
    this.spotEls = new Map(); this.cur = [];
    layout();
    for (const s of $('menu').querySelectorAll('select')) gameSelect(s);
    // Le jeu n'écoute pas le clavier des champs : après un réglage de la pause, Échap doit encore reprendre
    for (const f of $('menu').querySelectorAll('input')) f.addEventListener('keydown', e => { if (e.key==='Escape' && !$('bCloseMenu').hidden) $('bCloseMenu').click(); });
  }
  // Étape réussie (won) : la carte le montre un instant, coche verte et barre pleine, puis passe à la suite
  goal(txt, k, n, won) {
    this.gn = [txt,k,n]; const c = document.querySelector('.goal'), put = () => { const [t,k,n] = this.gn; $('goalText').textContent = t; $('goalBar').style.width = `${k*100}%`; $('goalNum').textContent = n; this.hint(...(this.gh||[''])); };
    if (won && !$('hud').hidden) { clearTimeout(this.gt); c.classList.remove('next'); c.classList.add('won'); $('goalBar').style.width = '100%'; this.gt = setTimeout(() => { this.gt = 0; put(); c.classList.remove('won'); c.classList.add('next'); }, 1600); }
    else if (!this.gt) put();
  }
  // Le conseil sous l'objectif. Pendant la coche verte, celui de l'étape suivante attend avec elle
  hint(txt, cls='') { this.gh = [txt,cls]; if (this.gt) return; const e = $('now'); if (e.textContent !== txt) { e.textContent = txt; this.tell(); } e.className = cls; show(e, !!txt); document.body.style.setProperty('--gh',`${document.querySelector('.goal').offsetHeight+8}px`); }
  // Téléphone : le conseil se montre quelques secondes, puis laisse la place au jeu ; un doigt sur l'objectif le remontre
  // Les premières quêtes gardent leur conseil à l'écran ; ensuite il s'efface après 7 s et revient d'un toucher
  tell() { const g = document.querySelector('.goal'); g.onclick ??= () => this.tell(); g.classList.add('dit'); clearTimeout(this.tellT); if (Object.keys(this.state?.()?.goals||{}).length >= 7) this.tellT = setTimeout(() => g.classList.remove('dit'), 7000); }
  // L'argent compte jusqu'à sa nouvelle valeur : on voit ce qui rentre et ce qui sort. Caché (établi, menu), il change d'un coup
  money(n) {
    if (n === this.mTo) return; const e = $('money'), from = this.mNow, put = v => { this.mNow = v; e.textContent = eur(v); e.classList.toggle('neg',v<0); }; this.mTo = n; cancelAnimationFrame(this.mRaf);
    if (from === undefined || $('hud').hidden || document.hidden || calm) return put(n);
    if (n < from) { e.classList.remove('up','down'); void e.offsetWidth; e.classList.add('down'); }
    const t0 = performance.now(), f = t => { const k = Math.max(0,Math.min(1,(t-t0)/700)); put(k<1 ? Math.round(from+(n-from)*(1-Math.pow(1-k,3))) : n); if (k<1) this.mRaf = requestAnimationFrame(f); }; this.mRaf = requestAnimationFrame(f);
  }
  stars(n) { const e = $('stars'); if (n === this.sn) return; const up = n > this.sn && !$('hud').hidden; this.sn = n; e.dataset.n = n; e.textContent = '★'.repeat(n)+'☆'.repeat(Math.max(0,MAX-n)); e.setAttribute('aria-label',`${n} étoile${n>1?'s':''} sur ${MAX}`); e.classList.remove('up'); if (up) { void e.offsetWidth; e.classList.add('up'); } }
  // Deuxième choix sur le même objet (touche R), affiché au-dessus du premier
  prompt2(txt, touch) { if (this.pt2 !== txt) { this.pt2 = txt; $('promptText2').textContent = $('actText2').textContent = txt || ''; } show($('prompt2'), !!txt && !touch); show($('act2'), !!txt && touch); }
  // doux : juste pour le plaisir (un PC de rêve, la radio). Au doigt, son bouton reste sombre : le blanc est gardé pour ce qui fait avancer
  prompt(txt, touch, alt=null, doux=false) { this.prompt2(alt,touch); if (this.dx!==!!doux) $('act').classList.toggle('doux',this.dx = !!doux); const p = $('prompt'); if (this.pt !== txt) { this.pt = txt; $('promptText').textContent = txt || ''; $('actText').textContent = txt || ''; } show(p, !!txt && !touch); show($('act'), !!txt && touch); }
  say(txt, kind='') { const s = $('say'); s.textContent = typo(txt); s.className = `glass s ${kind}`; s.classList.add('on'); $('banner').style.setProperty('--say',s.offsetHeight+'px'); /* le bandeau se range sous un message de 2 à 4 lignes */ clearTimeout(this.st); this.st = setTimeout(() => s.classList.remove('on'), Math.max(kind==='bad' ? 4600 : 4200, txt.length*65)); /* une longue phrase reste le temps d’être lue */ }
  hush() { $('say').classList.remove('on'); clearTimeout(this.st); }
  // Aide de départ : chaque ligne part au premier usage de sa touche. `tips` (state.tips) retient ce qui est appris ; null la retire
  help(tips, save) {
    this.aide?.stop(); this.aide = null; if (!tips) return;
    const L = [['hMove',walk,'marcher'],['hLook','Souris','regarder'],['hUse','E','agir'],['hRun','Maj','courir']].filter(([k]) => !tips[k]); if (!L.length) return;
    const card = el('div','glass s'); card.id = 'help'; card.setAttribute('role','note'); const lines = {};
    for (const [k,touche,texte] of L) { const p = lines[k] = el('p'); p.dataset.k = k; p.append(el('kbd','',touche), el('span','',texte)); card.append(p); }
    let parcours = 0; const actif = () => !$('hud').hidden && !document.body.classList.contains('talking');
    const use = k => { const p = lines[k]; if (!p || !actif()) return; delete lines[k]; tips[k] = 1; p.classList.add('gone'); setTimeout(() => { p.remove(); if (!card.childElementCount) card.remove(); }, 260); save?.(); if (!Object.keys(lines).length) stop(); };
    const key = e => { if (/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)) use('hMove'); else if (e.code==='KeyE') use('hUse'); else if (/^Shift/.test(e.code)) use('hRun'); };
    const mouse = e => { if (document.pointerLockElement && actif() && (parcours += Math.abs(e.movementX)+Math.abs(e.movementY)) > 240) use('hLook'); };
    const stop = () => { removeEventListener('keydown',key,true); removeEventListener('mousemove',mouse); };
    addEventListener('keydown',key,true); addEventListener('mousemove',mouse);
    $('hud').append(card); this.aide = { stop:() => { stop(); card.remove(); } };
  }
  result(r) {
    const p = $('result'); if (!r) { show(p,false); return; } p.className = `glass pop ${r.ok ? 'ok' : 'ko'}`; $('resTitle').textContent = r.title; const s = $('resStats'); s.replaceChildren(...(r.stats||[]).map(([a,b]) => { const d = el('div'); d.append(el('b','',a), el('span','',b)); return d; })); show(s, !!r.stats); $('resText').textContent = r.text || ''; show($('resText'), !!r.text);
    // Indice replié : on l'ouvre seulement si on le demande
    const h = $('resHint'), t = $('resHintText'), fold = open => { show(t,open); h.setAttribute('aria-expanded',open); h.textContent = open ? 'Masquer l’indice' : 'Voir un indice'; }; show(h, !!r.hint); t.textContent = r.hint || ''; fold(false); h.onclick = () => fold(t.hidden);
    for (const [id,a] of [['resMain',r.main],['resAlt',r.alt]]) { $(id).textContent = a[0]; $(id).onclick = a[1]; }
    // La croix revient au montage, comme Échap
    $('resX').onclick = (r.ok ? r.alt : r.main)[1]; show(p,true);
  }
  // Cadres fixes du haut (argent, objectif, menu), relus deux fois par seconde
  hud() { const T = performance.now(); if (!this.hudR || T-this.hudT > 500) { this.hudT = T; this.hudR = ['.goal','.purse','.corner','#say','#medal'].map(k => document.querySelector(k)).filter(e => e && (!e.id || e.classList.contains('on'))).map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => ({ x:r.x+r.width/2, y:r.bottom, w:r.width, h:r.top < innerHeight/2 ? r.bottom : r.height, bas:r.top >= innerHeight/2, t:r.top })); } return this.hudR; }
  way(p) { const w = $('way'); if (!p) { show(w,false); this.wayDy = undefined; return; } show(w,true); $('wayD').textContent = p.d; w.dataset.side = p.side || ''; w.style.opacity = p.cache ? 0 : 1; const m = rem(), x = Math.max(m*2,Math.min(innerWidth-m*2,p.x)), y = Math.max(m,Math.min(innerHeight-m*2.6,p.y)); this.hud(); /* ni sur l'argent, l'objectif ou le menu */
    let to = 0; for (const q of [...this.hudR,...this.puts||[]]) if (Math.abs(q.x-x) < q.w/2+m*1.8 && y+to+m*2.4 > q.y-q.h && y+to-m*.8 < q.y+m*.5) to = q.bas ? q.t-m*2.6-y : q.y+m*1.5-y; /* argent en bas : le repère reste au-dessus */ /* le repère passe sous la réplique au lieu de s'écrire dessus */
    this.wayDy = this.wayDy===undefined || Math.abs(to-this.wayDy) < 1 ? to : this.wayDy+(to-this.wayDy)*.25; w.style.transform = `translate(${x.toFixed(1)}px,${Math.min(innerHeight-m*2.6,y+this.wayDy).toFixed(1)}px)`; }
  dot(p) { const d = $('dot'), m = innerHeight*.02; if (p && (p.x < m || p.x > innerWidth-m || p.y < m || p.y > innerHeight-m)) p = null; /* au bord, il n'en restait qu'un demi-rond coupé */ if (p && this.hud().some(q => Math.abs(q.x-p.x) < q.w/2+m && p.y > q.t-m && p.y < q.y+m)) p = null; /* ni dessiné sur l'argent ou l'objectif */ show(d, !!p); if (p) d.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; }
  // Bulles au-dessus des personnes : entières à l’écran, sous l’argent et l’objectif, jamais l’une sur l’autre
  bubbles(list, faces=[]) {
    const m = this.bub ??= new Map(), keep = new Set(list.map(b => b.id)); for (const [id,e] of m) if (!keep.has(id)) { e.remove(); m.delete(id); }
    this.puts = []; if (!list.length) return; const W = innerWidth, P = document.querySelector('.purse').getBoundingClientRect(), G = document.querySelector('.goal').getBoundingClientRect(), put = this.puts, S = $('say').classList.contains('on') ? $('say').getBoundingClientRect() : null, M = $('medal')?.classList.contains('on') ? $('medal').getBoundingClientRect() : null; // le message du haut ne s'écrit pas sur une réplique
    for (const b of list) { if (b.y > innerHeight+4) b.ok = false; /* sa tête est sous l'écran : la bulle y restait coupée en deux */
      let e = m.get(b.id); if (!e) { m.set(b.id, e = el('div','bubble')); $('bubbles').append(e); }
      const text = typo(b.text); if (e.dataset.t !== text) { e.dataset.t = text; e.textContent = text; e.size = null; }
      e.style.visibility = b.ok ? '' : 'hidden';
      if (!e.size || e.size.W !== W) { const s = getComputedStyle(e,'::before'), f = k => parseFloat(s[k])||0; e.size = { W, w:f('width')+f('paddingLeft')+f('paddingRight'), h:f('height')+f('paddingTop')+f('paddingBottom')+f('bottom') }; }
      const { w, h } = e.size; let bx = b.x; for (const f of faces) if (b.ok && f.id!==b.id && f.d < b.d-.25 && Math.abs(f.x-bx) < w/2+f.r && b.y-h < f.y+f.r && b.y > f.y-f.r) { bx = f.x+(b.x<f.x?-1:1)*(f.r+w/2+4); if (Math.abs(bx-b.x) > w*.6) { b.ok = false; e.style.visibility = 'hidden'; } } /* il parle derrière quelqu'un : sa bulle se décale, ou se tait s'il est caché */
      let x = Math.max(w/2+8, Math.min(W-w/2-8, bx)); const min = Math.max(P.top < innerHeight/2 ? P.bottom : 0 /* fenêtre étroite : l'argent est en bas, toutes les bulles partaient sous l'écran */, x-w/2 < G.right+8 ? G.bottom : 0, S && x+w/2 > S.left && x-w/2 < S.right ? S.bottom : 0, M && x+w/2 > M.left-8 ? M.bottom : 0 /* le succès débloqué cachait la réplique */) + 8 + h;
      let y = Math.max(min, Math.min(b.y,innerHeight-14));
      // poussée vers le bas (argent, message, tête en haut de l'image), elle se range à côté du visage au lieu de le couvrir
      const F = b.ok && faces.find(f => f.id===b.id), over = F && y > F.y-F.r*.55 && y-h < F.y+F.r, to = over ? F.r*1.05+w/2 : 0; if (over && !e.sx) e.sd = F.x+to+w/2+8 < W ? 1 : -1; e.sx = !e.dataset.vu || Math.abs(to-(e.sx||0)) < 1 ? to : e.sx+(to-e.sx)*.2; e.dataset.vu = 1; e.classList.toggle('cote',e.sx > 8); if (e.sx) x = Math.max(w/2+8, Math.min(W-w/2-8, x+e.sd*e.sx));
      if (b.ok) { for (const q of put) if (Math.abs(q.x-x) < (q.w+w)/2 && y > q.y-q.h && y-h < q.y) y = q.y-q.h-6 >= min ? q.y-q.h-6 : q.y+h+6; put.push({ x, y, w, h }); }
      e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
  }
  medal(a, b) { let e = $('medal'); if (!e) { e = el('div'); e.id = 'medal'; e.className = 'glass s'; e.setAttribute('role','status'); document.body.append(e); once(e); } e.replaceChildren(el('i'),el('b','',typo(a)),el('span','',typo(b))); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  // Un bandeau en cours n'est pas écrasé : le suivant (nouvelle étoile après une vente) attend son tour
  banner(a, b) { const e = $('banner'); once(e, () => { const n = this.later; this.later = null; if (n) this.banner(...n); }); if (e.classList.contains('on') && e.getAnimations().length) { this.later = [a,b]; return; } if (!$('say').classList.contains('on')) e.style.removeProperty('--say'); $('banA').textContent = typo(a); $('banB').textContent = typo(b); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
}
Object.assign(UI.prototype, listUI, trayUI);
export { $, show, el };
