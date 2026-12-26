// Établi : barre des pièces et repères cliquables. Méthodes ajoutées à UI par ui.js.
import { $, show, el, rem } from './dom.js';
// Noms courts pour les tuiles (le nom complet reste dans aria-label et au survol)
const SHORT = { case:'Boîtier', motherboard:'Carte mère', cpu:'Processeur', paste:'Pâte', cooler:'Ventirad', ram:'RAM', ssd:'SSD', psu:'Alim', gpu:'Graphique', fan:'Ventilo', cables:'Câbles', laptop:'Portable', lmb:'Carte mère', lbat:'Batterie', lfan:'Ventilo', lgpu:'Graphique', lram:'Mémoire' };
export const trayUI = {
  bench(on) { this.hush(); show($('bench'), on); show($('hud'), !on); document.body.classList.toggle('benching', on); if (!on) this.picker(null); },
  tray(items, st) {
    const box = $('tray'), kind = items.map(i => i.slot).join(); if (box.dataset.kind!==kind) { box.dataset.kind = kind; box.replaceChildren(); } /* un portable n'a pas les mêmes cases */ if (!box.children.length) items.forEach(it => { const b = el('button','part'); b.id = 'part-'+it.slot; b.append(el('span','pic'), el('span','name',SHORT[it.slot] || it.label), el('i')); b.querySelector('.pic').append(new Image()); b.title = it.label; b.onclick = () => this.onPick(it.slot); box.append(b); });
    items.forEach((it,i) => { const b = box.children[i], im = b.querySelector('img'); if (it.thumb && im.getAttribute('src') !== it.thumb) im.src = it.thumb; im.alt = ''; b.className = `part${it.done?' done':''}${it.warn?' warn':''}${it.active?' active':''}${it.locked?' locked':''}`; b.querySelector('i').textContent = it.badge || ''; b.setAttribute('aria-label', `${it.label}${it.done?', en place':it.warn?', à visser':it.locked?', pas encore':''}`); });
    // la liste ouverte réduit la barre : la case dont on choisit la pièce reste visible
    const open = $('picker').hidden ? -1 : items.findIndex(i => i.label===$('pickTitle').textContent), next = open>=0 ? open : items.findIndex(i => i.active || i.warn), aim = next>=0 ? next : items.findIndex(i => !i.done && !i.locked), where = `${aim}/${box.clientWidth}`; if (aim>=0 && where!==this.aim) { this.aim = where; const b = box.children[aim]; box.scrollTo({ left:b.offsetLeft-box.clientWidth/2+b.offsetWidth/2, behavior:'smooth' }); }
    const t = st.phase==='test'; show($('tray'), !t); show($('bCount'), !t); show($('bExit'), !t); document.body.classList.toggle('testing', t); show($('bRemove'), !t && !st.empty); $('bTest').textContent = items[0]?.slot==='laptop' ? 'Tester le portable' : 'Tester le PC'; $('bPack').textContent = items[0]?.slot==='laptop' ? 'Porter le portable' : 'Porter le PC'; show($('bTest'), !t && !st.tested && !st.empty); if (st.empty) show($('bCount'),false); $('bTest').classList.toggle('main', st.done >= st.total); /* blanc seulement quand il ne manque plus rien */ show($('bPack'), st.tested && !t); show($('bBack'), t); $('bBack').disabled = $('bTest').disabled = st.busy; $('bExit').disabled = !!st.out; $('bRemove').classList.toggle('on', !!st.remove); $('bRemove').setAttribute('aria-pressed', !!st.remove); $('bRemove').disabled = st.panel;
    const c = $('bCount'); c.textContent = `${st.done ?? 0}/${st.total ?? 0}`; c.style.setProperty('--p', st.total ? st.done/st.total : 0);
  },
  spots(list) {
    this.cur = list; const keep = new Set(list.map(s => s.id)); for (const [id,e] of this.spotEls) if (!keep.has(id)) { e.remove(); this.spotEls.delete(id); }
    list.forEach((s,i) => { let e = this.spotEls.get(s.id); if (!e) { e = el('button','spot'); e.style.visibility = 'hidden'; /* placeSpots le montre à sa place : sinon il passait une image dans le coin de l'écran */ e.append(el('span','ring'), el('span','lab')); $('spots').append(e); this.spotEls.set(s.id,e); }
      const lab = e.querySelector('.lab'); if (lab.textContent !== s.label) { lab.textContent = s.label; e.w = 0; } e.classList.toggle('hold', !!s.hold); e.classList.toggle('minus', !!s.minus); e.classList.toggle('first', i===0); e.setAttribute('aria-label', s.hold ? `${s.label}, maintenir` : s.label);
      const up = () => { if (s.down) { s.down = false; s.idle?.(); } }; e.onpointerdown = ev => { ev.preventDefault(); if (s.hold) { try { e.setPointerCapture(ev.pointerId); } catch {} s.down = true; }
        /* la vue peut glisser sous la souris entre l'appui et le relâché : le clic reste au repère pressé */
        else if (!ev.button) { /* ce doigt-là seulement ; appui annulé par le téléphone (appel, geste du bord) : rien ne part à l'appui suivant */
          const fin = x => { if (x.pointerId!==ev.pointerId) return; for (const t of ['pointerup','pointercancel']) removeEventListener(t,fin,true); if (x.type!=='pointerup') return; e.did = true; setTimeout(() => e.did = false, 60); if (e.isConnected) this.cur.find(x => x.id===s.id)?.run(); }; for (const t of ['pointerup','pointercancel']) addEventListener(t,fin,true); } }; e.onpointerup = e.onpointercancel = e.onlostpointercapture = up; e.onclick = () => { if (!s.hold && !e.did) s.run(); }; e.oncontextmenu = ev => ev.preventDefault(); });
  },
  // Chaque étiquette cherche une place libre : à droite, à gauche, puis un peu plus haut ou plus bas
  placeSpots(project) {
    const L = [];
    for (const s of this.cur) { const e = this.spotEls.get(s.id); if (!e) continue; const p = project(s.pos()); e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; e.style.setProperty('--k', s.k||0); e.style.visibility = p.ok ? '' : 'hidden'; if (p.ok) L.push({ e, p }); }
    if (!L.length) return;
    const m = rem(), gap = 1.8*m, r = 1.3*m;
    const doigt = document.documentElement.classList.contains('tactile'), used = L.map(({ p }) => [p.x-r, p.y-r, p.x+r, p.y+r]), area = (a,b) => Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]));
    // les panneaux de l'établi recouvrent les repères : aucune étiquette ne doit passer dessous
    const walls = [...document.querySelectorAll('#pcinfo,#bench .dock,#bench .top .grp,#bench .top>button,#bTools,#picker')].map(e => e.getBoundingClientRect()).filter(q => q.width).map(q => [q.left, q.top, q.right, q.bottom]);
    for (const { e, p } of L) {
      const lab = e.lastChild; if (!e.w) { e.w = lab.offsetWidth; e.h = lab.offsetHeight; }
      const h = e.h+3, box = (left,d) => { const x = left ? p.x-gap-e.w : p.x+gap; return [x, p.y+d-h/2, x+e.w, p.y+d+h/2]; };
      // on garde la place d'avant tant qu'elle reste libre, pour que rien ne saute pendant qu'on tourne
      const tries = [[e.left,e.d||0],[false,0],[true,0],[false,-h],[false,h],[true,-h],[true,h],[false,-2*h],[false,2*h],[true,-2*h],[true,2*h]];
      let best, cost = Infinity; for (const [left,d] of tries) { const b = box(left,d), c = used.reduce((n,u,i) => n+area(b,u)*(doigt && i<L.length ? 8 : 1) /* au doigt, une étiquette posée sur un autre rond prenait son appui : on démontait la mauvaise pièce */,0) + 4*walls.reduce((n,u) => n+area(b,u),0) + (b[2] > innerWidth || b[0] < 0 || b[1] < 0 || b[3] > innerHeight ? 1e6 : 0); if (c < cost) { best = [left,d,b]; cost = c; if (!c) break; } }
      const [left,d,b] = best; used.push(b); if (e.left !== !!left) { e.left = !!left; e.classList.toggle('l', !!left); } if (e.d !== d) { e.d = d; e.style.setProperty('--d', `${d}px`); }
    }
  },
};
