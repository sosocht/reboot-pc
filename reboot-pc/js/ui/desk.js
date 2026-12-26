// L'ordinateur du magasin : un écran de gestion plein écran (pièces, commandes, travaux, meubles, équipe, comptes).
import { de, petit } from '../data/people.js';
import { CATALOG, SLOT_INFO, idsFor, isCase, forLap, LAPITEMS } from '../data/catalog.js';
import { GOODS, ACC } from '../data/goods.js';
import { UPGRADES, UP_GROUPS, RENT } from '../data/upgrades.js';
import { DECOR, DECOR_CATS } from '../data/decor.js';
import { ROLES } from '../shop/team.js';
import { questNo } from '../data/goals.js';
import * as O from '../shop/orders.js';
import * as R from '../assembly/rules.js';
import * as THREE from 'three';
import { PCView } from '../assembly/pcview.js';
import { scrap } from '../core/assets.js';
import { el, eur, fr, focusMark, refocus } from './dom.js';
import { cmpPanel } from './list.js';
import { cartBar, cartView, info, nItems, label, calm, calmDoigt } from './cart.js';
import { planBuild } from './pcinfo.js';
import { Avatar } from '../player/avatar.js';
import { dress } from '../player/looks.js';

const TABS = [['parts','Pièces'],['orders','Commandes'],['works','Travaux'],['furniture','Meubles'],['team','Équipe'],['books','Comptes']];
const CATS = [['elite','Élite'],['case','Boîtiers'],['motherboard','Cartes mères'],['cpu','Processeurs'],['cooler','Refroidissement'],['ram','Mémoire'],['ssd','Stockage'],['psu','Alimentations'],['gpu','Cartes graphiques'],['fan','Ventilateurs'],['lap','Portables'],['acc','Accessoires']], MINE = ['mine','Mes pièces'];
// Les pièces de portable, et le rayon où chacune se montre aussi, tout en bas
const LAPSLOTS = R.LAPONLY, LAPIN = { lmb:['motherboard','cpu'], lbat:['psu'], lfan:['cooler','fan'], lgpu:['gpu'], lram:['ram'], laptop:['case'], ssd:['ssd'] };
const plural = (n, a, b=a+'s') => `${n} ${n>1?b:a}`;
// Les rayons que touche chaque demande de client, et l'état d'une pièce du montage conseillé
const NEED_SLOTS = { fps:['gpu','cpu'], gb:['ram'], ssd:['ssd'], cores:['cpu'], gpuBrand:['gpu'], liquid:['cooler'], loop:['cooler'], coolant:['cooler'], case:['case'] };
const BIT = { in:'Déjà dans le PC', have:'En stock', way:'Dans le carton', cart:'Au panier', buy:'À acheter' };
const DUTIES = { seller:['Encaisse les clients','Remet les PC prêts'], stock:['Ouvre les cartons','Remplit les présentoirs'], tech:['Monte les commandes','Répare les PC'] };
// Icônes de la barre latérale
const ICON = {
  parts:'M12 3 20 7.5v9L12 21l-8-4.5v-9zM4.3 7.6 12 12l7.7-4.4M12 12v9',
  orders:'M8 4h8v3H8zM8 5.5H5.5V21h13V5.5H16M9 12h6M9 16h4',
  works:'M14.5 6.5a4 4 0 0 0 4.9 4.9L11 19.8a2.1 2.1 0 0 1-3-3zM14.5 6.5A4 4 0 0 1 19 4l-2.4 2.6 1.3 1.8 1.9.6L22 6.6',
  furniture:'M5 11V6h14v5M3 11h3v4h12v-4h3v7H3zM6 18v2M18 18v2',
  team:'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20a6 6 0 0 1 12 0M16 5a3.3 3.3 0 0 1 0 6.3M17.5 14.6A6 6 0 0 1 21 20',
  books:'M4 20h16M7 17v-5M12 17V5M17 17V9',
};
const icon = d => { const s = svg(d,'ico'); s.setAttribute('viewBox','0 0 24 24'); return s; };
// Petits dessins des travaux (quand il n'y a pas de couleur à montrer)
const DRAW = {
  front:'M4 42V10h40v32M4 18h40M12 42V24h10v18M28 24h10v11H28z', clean:'M30 6 20 26M13 24l16 8-6 12-16-8zM14 36l8 4M36 34h.1M41 27h.1M42 40h.1',
  light:'M24 4v10M10 26a14 12 0 0 1 28 0zM14 33l-4 7M24 34v9M34 33l4 7', desk:'M4 20h40M8 20v22h32V20M24 20v22M30 14h10v6',
  bench:'M4 18h40v5H4zM9 23v19M39 23v19M9 34h30M13 18v-6h9v6', store:'M8 6v36M40 6v36M8 16h32M8 29h32M8 42h32M14 9h8v7M26 22h9v7', wip:'M6 14v28M42 14v28M6 22h36M6 38h36M12 22v-12h9v12M27 38v-12h9v12', room:'M4 42V16h22v26M26 24h18v18H4M34 6v12M28 12h12',
  luxe:'M4 42V14h40v28M4 21h40M10 42V26h12v16M22 26h12v16M34 26v16M24 3l1.8 3.4 3.7.5-2.7 2.6.6 3.7-3.4-1.8-3.4 1.8.6-3.7-2.7-2.6 3.7-.5z',
  light_led:'M8 10h32v10H8zM18.7 10v10M29.3 10v10M12 27l-3 9M24 27v11M36 27l3 9', light_rail:'M5 9h38M13 9v5M24 9v5M35 9v5M9 14h8l2 8H7zM20 14h8l2 8H18zM31 14h8l2 8H29zM13 28v8M24 28v8M35 28v8',
  desk_luxe:'M4 18h40v6H4zM8 24v18h32V24M8 36h32M30 4l5 5-5 6-5-6zM14 30h12',
};
// Échantillons dessinés une fois : lames, veines, lattes ; une couleur seule ne disait pas « parquet » ou « marbre »
const SWATCH = {
  wall_dark(x,W,H) { for (let i=0;i<9;i++) { const X = i*W/9, g = x.createLinearGradient(X,0,X+W/9,0); g.addColorStop(0,'#0b0c0e'); g.addColorStop(.16,'#4a4038'); g.addColorStop(.8,'#382f29'); g.addColorStop(1,'#0b0c0e'); x.fillStyle = g; x.fillRect(X,0,W/9+1,H); } },
  floor_smooth(x,W,H,r) { for (let i=0;i<70;i++) { x.fillStyle = `rgba(${r()<.5?'70,72,76':'235,235,232'},.07)`; x.beginPath(); x.ellipse(r()*W,r()*H,20+r()*50,10+r()*22,r()*3,0,7); x.fill(); } x.fillStyle = 'rgba(58,60,64,.6)'; x.fillRect(0,H*.62,W,2); x.fillRect(W*.38,0,2,H); },
  floor_oak(x,W,H,r) { for (let i=0;i<5;i++) { let Y = -r()*90; while (Y<H) { const L = 90+r()*60; x.fillStyle = ['#b88c5b','#c19766','#ad8050','#a67a4c'][r()*4|0]; x.fillRect(i*W/5,Y,W/5,L); x.strokeStyle = 'rgba(80,46,18,.22)'; for (let k=0;k<6;k++) { const X = i*W/5+r()*W/5; x.beginPath(); x.moveTo(X,Y); x.lineTo(X+r()*4-2,Y+L); x.stroke(); } x.fillStyle = 'rgba(40,22,8,.6)'; x.fillRect(i*W/5,Y,W/5,1.5); Y += L; } x.fillRect(i*W/5,0,1.5,H); } },
  floor_marble(x,W,H,r) { for (let i=0;i<9;i++) { let X = r()*W, Y = -10, a = .7+r()*.6; x.strokeStyle = `rgba(110,106,102,${.15+r()*.4})`; x.lineWidth = .6+r()*2.4; x.beginPath(); x.moveTo(X,Y); while (Y<H+10) { a += (r()-.5)*.7; X += Math.cos(a)*11; Y += Math.abs(Math.sin(a))*11+1; x.lineTo(X,Y); } x.stroke(); } x.fillStyle = 'rgba(90,88,84,.55)'; x.fillRect(W/2,0,1.5,H); x.fillRect(0,H/2,W,1.5); },
  ceil_stars(x,W,H,r) { for (let i=0;i<70;i++) { x.fillStyle = `rgba(${['255,255,255','205,222,255','255,236,205'][r()*3|0]},${.4+r()*.6})`; x.beginPath(); x.arc(r()*W,r()*H,.6+r()*1.6,0,7); x.fill(); } },
};
SWATCH.ceil_oak = SWATCH.floor_oak;
const swatch = (id, base) => SWATCH[id] && (SWATCH[id].url ??= (() => { const c = document.createElement('canvas'), x = c.getContext('2d'); let n = 7; c.width = c.height = 200; x.fillStyle = base; x.fillRect(0,0,200,200); SWATCH[id](x,200,200,() => (n = n*16807%2147483647)/2147483647); return `url(${c.toDataURL('image/webp',.9)}) center/cover`; })());
const svg = (d, cls) => { const s = document.createElementNS('http://www.w3.org/2000/svg','svg'), p = document.createElementNS(s.namespaceURI,'path'); s.setAttribute('viewBox','0 0 48 48'); s.setAttribute('class',cls); s.setAttribute('aria-hidden','true'); p.setAttribute('d',d); s.append(p); return s; };
// Une épreuve de la photo, à mettre dans la page (la même photo peut servir à deux endroits)
const tirage = (cv, alt='') => { const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv,0,0); if (alt) { c.setAttribute('role','img'); c.setAttribute('aria-label',alt); } else c.setAttribute('aria-hidden','true'); return c; };
const shotKey = pc => JSON.stringify([pc.caseId, pc.parts, pc.cables, pc.paste]);
const btn = (label, run, o={}) => { const b = el('button',o.cls||(o.main?'main':''),label); b.type = 'button'; b.disabled = !!o.off; b.onclick = run; return b; };

export class Desk {
  constructor(g) {
    this.g = g; this.faces = {}; this.tab = 'parts'; this.opened = false; this.ask = null; this.scroll = {}; this.cmp = [];
    const root = this.root = el('div'), win = this.win = el('div','dWin glass'); root.id = 'desk'; root.hidden = true; root.setAttribute('role','dialog'); root.setAttribute('aria-modal','true'); root.setAttribute('aria-labelledby','deskName');
    const head = el('header','dHead'), name = this.name = el('h1'); name.id = 'deskName';
    const st = this.stats = el('div','dStats'); this.money = el('b','dMoney'); this.delta = el('i','dDelta'); const cash = el('div','dCash'); cash.append(this.money, this.delta);
    this.stars = el('div','dStars'); this.day = el('div','dDay'); st.append(cash, this.stars, this.day);
    const x = btn('Fermer', () => this.close(), { cls:'x dClose' }); x.setAttribute('aria-label','Fermer'); this.foot = el('div','dFoot'); head.append(name, this.foot, st, x);
    const nav = this.nav = el('nav','dNav'); nav.setAttribute('aria-label','Rubriques');
    this.tabBtns = Object.fromEntries(TABS.map(([k,l]) => { const b = btn('', () => this.go(k)); b.append(icon(ICON[k]), el('span','',l), el('i')); nav.append(b); return [k,b]; }));
    this.body = el('main','dBody'); this.note = el('p','dNote'); this.note.setAttribute('role','status');
    this.tools = el('div','dTools tools'); this.tools.hidden = true; this.pick2 = el('div','dPick'); this.pick2.hidden = true; const veil = this.veil = el('div','dCmp'); veil.hidden = true; veil.onclick = e => { if (e.target===veil) this.closeCmp(); };
    win.append(head, nav, this.tools, this.body, this.pick2, this.note, veil); root.append(win); document.body.append(root);
    // Un clic dans la marge, à côté de la fenêtre, la ferme (pas un glisser parti de l'intérieur)
    let out = false; root.addEventListener('pointerdown', e => out = e.target===root); root.addEventListener('click', e => { if (out && e.target===root) this.close(); });
    // La molette fait défiler la page où que soit la souris : entête, rubriques et marge comprises
    root.addEventListener('wheel', e => { if (e.ctrlKey || e.target.closest?.('.dBody,.dCmp,.dPick,.chips') || !this.veil.hidden) return; for (let n = e.target; n && n!==root; n = n.parentElement) if (n.scrollHeight > n.clientHeight+1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return; /* une liste qui défile elle-même */ this.body.scrollTop += e.deltaY*(e.deltaMode===1 ? 32 : e.deltaMode===2 ? this.body.clientHeight : 1); }, { passive:true });
    // La liste se redessine seule après un filtre ou un tri : on repart du haut
    this.tools.addEventListener('click', e => { if (e.target.closest('.chips')) this.body.scrollTop = 0; }); this.tools.addEventListener('change', () => this.body.scrollTop = 0);
    // Échap ferme ; les autres touches ne doivent pas atteindre le jeu derrière l'écran
    // Pas de rafraîchissement entre l'appui et le relâchement : le clic serait perdu
    root.addEventListener('pointerdown', () => this.down = true); for (const t of ['pointerup','pointercancel']) addEventListener(t, () => this.down = false, true);
    addEventListener('keydown', e => { if (!this.opened || root.hidden) return; e.stopPropagation(); if (e.code==='Escape') { e.preventDefault(); const f = document.activeElement; if (!this.veil.hidden) this.closeCmp(); else if (f?.value && f.closest?.('.find')) f.parentNode.querySelector('.x').click(); else if (this.cmp.length) { this.cmp = []; this.refresh(); } else if (this.ask) { this.ask = null; this.refresh(); } else if (this.basket) this.cart(false); else this.close(); } }, true);
  }
  get isOpen() { return this.opened; }
  get s() { return this.g.state; }
  open(tab='parts', opt={}) {
    this.g.panel(); this.g.ui.hush?.(); this.opened = true; this.tab = TABS.some(t => t[0]===tab) ? tab : 'parts'; this.cat = opt.cat; this.need = null; this.ask = null; this.basket = false; this.cmp = []; this.veil.hidden = true; this.bumped = undefined; this.scroll = {}; this.note.classList.remove('on'); if (this.g.ui.lists?.desk) this.g.ui.lists.desk.q = ''; this.delta.textContent = ''; this.delta.className = 'dDelta'; this.last = undefined; this.down = false; clearInterval(this.watch); this.watch = setInterval(() => this.sync(), 500);
    this.root.hidden = false; this.win.classList.remove('pop'); void this.win.offsetWidth; this.win.classList.add('pop'); this.body.replaceChildren(); this.shown = null; this.refresh(); this.tabBtns[this.tab].focus({ preventScroll:true }); setTimeout(() => this.prepare(),250); /* prêtes avant qu'on ouvre Commandes */
  }
  close() { if (!this.opened) return; this.opened = false; clearInterval(this.watch); this.root.hidden = true; this.ask = null; this.g.closePanel(); }
  go(tab) { this.note.classList.remove('on'); if (tab===this.tab) { if (this.basket) this.cart(false); return; } /* « Pièces » sort aussi du panier */ this.scroll[this.tab] = this.body.scrollTop; this.tab = tab; this.cmp = []; this.veil.hidden = true; this.ask = null; this.basket = false; this.refresh(); }
  say(text, bad) { const n = this.note; n.textContent = text; n.style.cssText = ''; delete n.dataset.over; if (innerWidth>=1100) { /* entre le nom du magasin et le panier : un nom long était recouvert */ const r = document.createRange(), w = this.win.getBoundingClientRect().left; r.selectNodeContents(this.name); const a = Math.min(r.getBoundingClientRect().right, this.name.getBoundingClientRect().right)-w+16, z = (this.foot.childElementCount ? this.foot : this.stats).getBoundingClientRect().left-w-16; if (z-a>200) { n.style.left = `${a}px`; n.style.maxWidth = `${z-a}px`; } else { /* plus de place à côté du nom : le message prend sa place le temps de le lire (en bas, il couvrait une carte) */ n.dataset.over = 1; n.style.left = '1rem'; n.style.maxWidth = `${Math.max(z,200)}px`; } } n.className = `dNote on${bad?' bad':''}`; clearTimeout(this.nt); this.nt = setTimeout(() => n.classList.remove('on'), 3200); }
  // Le magasin continue de tourner : on suit l'argent, les commandes, le carton et le technicien
  sig() { const s = this.s; return [s.money, s.rep, s.day, s.box.length, s.team.length, s.orders.map(o => o.id+o.state+(o.job?'j':'')), this.tab==='orders' && this.g.onSale().length].join('|'); }
  busy(o) { return `${ROLES.tech.name} s’en occupe (${Math.min(99,Math.round(o.job/76*100))}\u00a0%)`; }
  sync() {
    if (!this.opened || this.root.hidden || this.down) return; const v = this.sig();
    if (v!==this.seen) { if (document.activeElement?.matches('#desk input')) { this.seen = v; this.header(); } else this.refresh(); return; }
    const o = this.tab==='orders' && this.s.orders.find(o => o.job), t = o && this.body.querySelector(`[data-id="o${o.id}"] .state`); if (t) t.textContent = this.busy(o);
  }
  // Redessine en gardant l'onglet, le défilement et le bouton qui avait le focus
  refresh() {
    if (!this.opened) return; const b = this.body, same = this.shown===this.tab, top = same ? b.scrollTop : this.scroll[this.tab]||0, mark = same && focusMark(b);
    this.seen = this.sig(); this.header(); for (const [k,x] of Object.entries(this.tabBtns)) { if (k===this.tab) x.setAttribute('aria-current','page'); else x.removeAttribute('aria-current'); }
    const open = this.s.orders.length; this.tabBtns.orders.lastChild.textContent = open || '';
    this.foot.replaceChildren(); if (!this.basket && (this.tab==='parts' || O.cartCount(this.s))) { const bar = cartBar(this.s, () => this.cart(true)), n = O.cartCount(this.s); if (this.bumped!==undefined && n>this.bumped) bar.classList.add('bump'); this.bumped = n; this.foot.append(bar); }
    this.win.classList.toggle('side', this.tab==='parts' && !this.basket); this.pickLine();
    this.tools.hidden = true; this.tools.replaceChildren(); b.replaceChildren(); b.className = `dBody scroll t-${this.tab}${this.basket?' basket':''}${same?'':' come'}`; this.shown = this.tab; this[this.tab](b); b.scrollTop = top; if (mark) refocus(b,mark);
  }
  header() {
    const s = this.s, lv = O.level(s), money = eur(s.money);
    this.name.textContent = this.name.title = s.shop || 'REBOOT';
    if (this.last !== undefined && this.last !== s.money) { const d = s.money-this.last, x = this.delta; x.textContent = `${d>0?'+':'−'}${eur(Math.abs(d))}`; x.className = 'dDelta'; void x.offsetWidth; x.className = `dDelta run ${d>0?'up':'down'}`; }
    this.last = s.money; this.money.textContent = money;
    const row = el('span','row5'); row.setAttribute('role','img'); row.setAttribute('aria-label',`${plural(lv,'étoile')} sur ${O.MAX}`);
    for (let i=0;i<O.MAX;i++) row.append(svg('M24 3l6.3 13.3 14.2 1.8-10.4 10 2.7 14.4L24 35.4 11.2 42.5l2.7-14.4-10.4-10 14.2-1.8z', i<lv?'star on':'star'));
    const next = lv<O.MAX ? `Encore ${plural(O.STARS[lv]-s.rep,'point')} pour la ${lv+1}e étoile` : `${O.MAX} étoiles, le maximum`; this.stars.title = next;
    this.stars.replaceChildren(row, el('small','', lv<O.MAX ? `Encore ${plural(O.STARS[lv]-s.rep,'point')}` : 'Maximum'));
    this.day.textContent = `Jour ${s.day}`;
  }
  intro(box, title, text) { const h = el('div','dIntro'); h.append(el('h2','',title)); if (text) h.append(el('p','',text)); box.append(h); return h; }

  // ---------- Pièces
  // Le panier remplace la liste, puis on y revient au même endroit
  cart(on) { this.note.classList.remove('on'); /* « 1 article au panier » restait à côté d’un total de 4 */ if (on) this.partsTop = this.tab==='parts' ? this.body.scrollTop : this.scroll.parts||0; if (this.tab!=='parts') { this.scroll[this.tab] = this.body.scrollTop; this.tab = 'parts'; this.cmp = []; this.ask = null; } this.basket = on; this.shown = null; this.scroll.parts = on ? 0 : this.partsTop||0; this.refresh(); (on ? this.body.querySelector('.cart button.main:not(:disabled), .cart.void button, .cartGo button:not(:disabled)') : this.foot.firstChild)?.focus({ preventScroll:true }); }
  basketView(box) { const s = this.s; this.intro(box,'Panier'); box.append(cartView(s, { thumb:id => this.g.item(id).thumb, change:() => { this.g.saveNow(); this.refresh(); }, back:() => this.cart(false), done:() => { const r = O.buyCart(s); if (!r.ok) return this.say(r.reason,true); this.g.bought(); this.cart(false); this.say(`Commandé : ${nItems(r.n)}, près de la porte.`); } })); }
  parts(box) {
    if (this.basket) return this.basketView(box);
    const s = this.s, g = this.g, lv = O.level(s), b = s.build || s.held;
    const head = el('div','dHint'), hint = el('p'), miss = this.missing(), bench = miss ? 'Il manque à ton montage' : s.build ? `Comparé à ton établi : boîtier ${info(s.build.caseId).name}.` : b ? 'Pose ton PC sur l’établi pour voir ce qui rentre.' : 'Pose un boîtier sur l’établi pour voir ce qui rentre.'; head.append(hint); if (miss) head.append(miss);
    if (s.box.length) { const n = {}; for (const id of s.box) n[id] = (n[id]||0)+1; const c = el('p','dBox'); c.title = Object.entries(n).map(([id,q]) => `${q>1?`${q} × `:''}${info(id).brand} ${label(info(id))}`).join(', '); c.append(el('b','','Carton près de la porte'), el('span','',` : ${plural(s.box.length,'article')} à déballer`)); head.append(c); }
    box.append(head);
    const ids = [...CATS.flatMap(([k]) => k==='acc' ? [] : k==='lap' ? LAPITEMS : idsFor(k)), ...Object.keys(GOODS).filter(id => GOODS[id].lvl<=lv || s.goods[id]>0)];
    const items = ids.map(id => {
      const p = info(id), part = !!CATALOG[id], it = g.item(id), qty = part ? (isCase(id) ? s.cases.filter(x => x===id).length : s.stock[id]||0) : s.goods[id]||0;
      const way = s.box.filter(x => x===id).length, shut = O.locked(s,id), fit = part && !shut && s.build ? g.adviseFor(id) : null;
      const notes = []; if (!part) notes.push(`Revente ${eur(p.sell)}`); if (way) notes.push(`${way} dans le carton`);
      const buttons = shut || !part && p.lvl>lv ? [] : [s.cart[id] ? { step:id, run:() => { this.g.saveNow(); this.refresh(); } } : { label:'Mettre dans le panier', run:() => this.add(id) }];
      return { ...it, id, cat:!part ? 'acc' : forLap(id) ? 'lap' : p.slot, price:p.buy, qty, fit, note:notes.join(' · ')||null, see:() => this.examine(id), buttons, lock:shut ? `Disponible à la quête ${questNo('crown')}` : null };
    });
    const list = el('div','dGrid'); box.append(list);
    // « Pour Léa » : les pièces qui répondent à sa demande
    const o = this.need && s.orders.find(o => o.id===this.need && o.kind==='build' && o.state!=='ready' && !o.job), RAYONS = CATS, cats = o ? [['need',`Pour ${o.name}`], ...RAYONS, MINE] : [...RAYONS, MINE], own = new Set(items.filter(i => i.qty>0).map(i => i.id));
    const locked = Object.values(GOODS).filter(x => x.lvl>lv).length, more = locked && el('p','dMore',`${plural(locked,'autre accessoire','autres accessoires')} avec plus d’étoiles.`);
    // « Pour Léa » ne compare pas à l'établi : l'avis parlerait d'un autre PC
    const same = !!o && s.build?.order===o.id, onDraw = c => { const her = c==='need', mine = c==='mine'; list.classList.toggle('forNeed', her && !same); if (miss) miss.hidden = her || mine || c==='acc'; hint.hidden = c==='acc'; /* un écran ne se compare pas à l’établi */ hint.textContent = her ? `Ce qui répond à la demande ${de(o.name)}.` : mine ? 'Tout ce que tu as en réserve.' : bench; if (more) more.hidden = c!=='all' && c!=='acc'; };
    g.ui.list(this.tools, list, items, null, null, { key:'desk', cats, counts:true, compare:{ has:id => this.cmp.includes(id), run:id => this.compare(id) }, sets:{ mine:own, ...Object.fromEntries(CATS.map(([k]) => [k,new Set(LAPITEMS.filter(id => LAPIN[CATALOG[id].slot].includes(k)))])), ...Object.fromEntries(ACC.map(([k]) => ['r_'+k,new Set(Object.keys(GOODS).filter(id => GOODS[id].rayon===k))])), ...(o && { need:this.needSet(o) }) }, sub:{ mine:RAYONS, acc:ACC.map(([k,l]) => ['r_'+k,l]) }, empties:{ mine:'Tu n’as encore aucune pièce en réserve.' }, solo:c => c==='need' && !same, search:true, pick:false, cat:this.cat, empty:'Rien dans ce rayon pour l’instant.', onDraw }); this.cat = undefined;
    if (more) box.append(more);
  }
  // Une pastille par emplacement vide. Le titre au-dessus dit où est la pièce : la couleur seule ne se devinait pas
  piles(C) { return [['have','Dans ton stock'],['way','Dans le carton'],['cart','Au panier'],['buy','À acheter']].map(([k,t]) => [t, C.filter(x => x.dataset.st===k)]).filter(x => x[1].length); }
  chip(slot, b, o, text, state) {
    const s = this.s, goes = idsFor(slot).filter(id => (!b || R.advise(b,id).level==='ok') && (!o || O.checkNeeds(o.need, { caseId:b?.caseId, parts:{ ...b?.parts, [slot]:{ id } } }).every(n => n.ok!==false || !NEED_SLOTS[n.key].includes(slot))));
    const st = state || (goes.some(id => s.stock[id]>0 || s.cases.includes(id)) ? 'have' : goes.some(id => s.box.includes(id)) ? 'way' : goes.some(id => s.cart[id]>0) ? 'cart' : 'buy');
    const x = btn(text || SLOT_INFO[slot].label, () => { this.cat = LAPSLOTS.includes(slot) ? 'lap' : slot; this.need = o?.id ?? null; this.scroll.parts = 0; if (this.tab==='parts') { this.body.scrollTop = 0; this.refresh(); this.tools.querySelector('.chips .on')?.focus({ preventScroll:true }); } else this.go('parts'); }, { cls:`need n-${st}` }); x.dataset.st = st; x.title = st==='buy' ? 'Voir ce rayon' : `${BIT[st]} : voir ce rayon`; return x;
  }
  missing() { const b = this.s.build, L = b ? R.partsOf(b).filter(x => !b.parts[x]) : []; if (!L.length || this.s.orders.some(o => o.id===b.order && o.kind!=='build')) return null; /* une réparation garde ses pièces à côté */ const box = el('div','dMiss'), o = this.s.orders.find(o => o.id===b.order && o.kind==='build'); for (const [t,C] of this.piles(L.map(x => this.chip(x,b,o)))) { const p = el('div','pile'); p.append(el('b','',t), ...C); box.append(p); } return box; }
  add(id) { calmDoigt(); O.addCart(this.s,id); this.g.saveNow(); this.refresh(); }
  // ---------- Comparer deux pièces du même rayon. Avec une pièce déjà sur l'établi, un seul clic suffit
  compare(id) {
    const slot = CATALOG[id].slot, b = this.s.build, cur = b && (isCase(id) ? b.caseId : b.parts[slot]?.id);
    if (this.cmp.includes(id)) this.cmp = this.cmp.filter(x => x!==id); else this.cmp = CATALOG[this.cmp[0]]?.slot===slot ? [this.cmp[0], id] : [id];
    this.refresh();
    if (this.cmp.length===1 && this.cmp[0]===id && cur && cur!==id && CATALOG[cur]) this.showCmp([cur,id], cur, id); else if (this.cmp.length===2) this.showCmp(this.cmp, cur, id);
  }
  // Pendant qu'on cherche la seconde pièce
  pickLine() {
    const b = this.pick2, id = this.cmp[0]; b.hidden = !(this.tab==='parts' && !this.basket && this.cmp.length===1 && this.veil.hidden); if (b.hidden) return b.replaceChildren();
    const x = btn('Annuler', () => { this.cmp = []; this.refresh(); }, { cls:'x' }); x.setAttribute('aria-label','Ne plus comparer'); const t = el('p'); t.append(el('b','',label(CATALOG[id])), el('span','',' : choisis une 2e pièce du même rayon')); b.replaceChildren(t, x);
  }
  showCmp(ids, cur, from) {
    this.cmpFrom = from; const panel = cmpPanel(this.s, ids, cur, { thumb:id => this.g.item(id).thumb, advise:id => this.s.build && this.g.adviseFor(id), close:() => this.closeCmp(), changed:() => { this.g.saveNow(); this.refresh(); } });
    this.veil.replaceChildren(panel); this.veil.hidden = false; this.pickLine(); panel.querySelector('header .x').focus({ preventScroll:true });
  }
  closeCmp() { if (this.veil.hidden) return; this.veil.hidden = true; this.veil.replaceChildren(); this.cmp = []; this.refresh(); this.body.querySelector(`[data-id="${this.cmpFrom}"] .cmp`)?.focus({ preventScroll:true }); }
  // La fiche 3D prend tout l'écran : on se cache, puis on revient au même endroit
  examine(id) { const top = this.body.scrollTop, mark = focusMark(this.body); this.win.classList.remove('pop'); /* sinon, au retour, la fenêtre rejoue son arrivée et on voit le magasin à travers */ this.root.hidden = true; this.g.inspect.show(id, null, () => { this.delta.className = 'dDelta'; this.root.hidden = false; this.refresh(); this.body.scrollTop = top; if (mark) refocus(this.body,mark); else this.tabBtns[this.tab].focus({ preventScroll:true }); }); }

  // ---------- Commandes
  orders(box) {
    const s = this.s, team = this.g.shop.team, tech = s.team.some(t => t.role==='tech'), busy = s.orders.find(o => o.job);
    this.intro(box,'Commandes', s.orders.length ? s.orders.length>1 ? `${s.orders.length} clients attendent.` : `${s.orders[0].name} attend.` : null);
    if (!s.orders.length) { const e = el('div','dEmpty'); e.append(el('h3','','Aucune commande'), el('p','',s.door ? s.today && !s.today.fresh && !s.today.list.length && !this.g.shop.people.some(p => !p.gone) ? 'Plus de clients aujourd’hui.' : 'Les clients passent te voir au comptoir.' : 'Ouvre le magasin pour recevoir des clients.'), btn('Regarder les pièces', () => this.go('parts'), { main:true })); box.append(e); this.sales(box); return; }
    const list = el('div','dList orders'); box.append(list);
    const pcOf = o => [s.build,s.held,s.counter,...s.shelf,...s.wip].find(b => b?.order===o.id) || null /* chez Bruno, son montage n'est pas encore fait : tout s'affichait « Fait » à 1 % */, plans = (o, pc) => o.kind==='build' && !o.job && o.state!=='ready' && !(pc?.tested && O.meets(o.need,pc));
    // une pièce ne sert qu'à un client : le PC commencé se sert d'abord, puis chacun dans l'ordre
    const used = {}; this.plans = new Map(); for (const o of [...s.orders].sort((a,b) => !!pcOf(b)-!!pcOf(a))) if (this.ideas?.has(o.id) && plans(o,pcOf(o))) this.plans.set(o.id, this.plan(o, pcOf(o), used));
    this.left = { have:[...s.cases], way:[...s.box], cart:Object.entries(s.cart).flatMap(([id,n]) => Array(n).fill(id)), own:new Set(s.orders.filter(o => o.need?.case && !pcOf(o)).map(o => o.need.case)) }; for (const [c] of [...this.plans.values()].filter(Boolean)) { const i = this.left[c.st]?.indexOf(c.id) ?? -1; if (i>=0) this.left[c.st].splice(i,1); }
    for (const o of s.orders) {
      const build = o.kind==='build', pc = pcOf(o), it = el('article','item order'); it.dataset.id = 'o'+o.id;
      const top = el('div','iTop'); top.append(el('i','face',o.name[0]), el('h3','',o.name), el('span','kind',build ? 'PC à monter' : o.kind==='return' ? 'Retour' : R.isLap(pc) ? 'Portable' : 'Réparation')); if (o.urgent) top.append(el('span','kind urgent','Urgent : prêt ce soir')); if (o.late) top.append(el('span','kind','Trop tard pour le supplément'));
      const [state, cls] = o.job ? [this.busy(o),'']
        : o.state==='ready' ? [`Prêt. ${o.name} va passer.`,'ok'] : o.state==='drop' ? ['À récupérer au comptoir','todo']
        : pc && s.build===pc ? ['En cours sur ton établi',''] : pc && s.held===pc ? ['Dans tes mains',''] : pc && s.counter===pc ? ['Au comptoir','todo'] : pc && s.wip.includes(pc) ? ['Sur l’étagère des PC à finir','todo']
        : pc ? [pc.tested ? 'Sur l’étagère' : 'Sur l’étagère, pas encore testé',''] : [build ? 'À monter' : 'À réparer','todo dit'];
      // le prix en tête de carte : lisible sans faire défiler
      const cost = el('span','cash'); cost.append(el('small','',o.kind==='return' ? 'Sous garantie' : o.kind==='repair' ? 'Hors pièces neuves' : 'Prix convenu'), el('b','price',o.kind==='return' ? 'Gratuit' : eur(o.price)));
      top.append(cost, el('span',`state ${cls}`,state));
      const mid = el('div','oMid'), foot = el('div','oBar planActs'); mid.dataset.o = o.id; /* la carte se montre entière : c'est toute la page qui défile, les boutons restent en bas */
      it.append(top, this.steps(o, pc), mid, foot); mid.append(el('p','say',fr(`« ${o.say} »`).replace(/(\p{L})-(?=\p{L})/gu,'$1-\u2060'))); // « au-dessus » ne se coupe pas en fin de ligne
      if (build) { const ul = el('ul','needs'); for (const n of O.checkNeeds(o.need, pc)) { const prevu = n.ok===true && !pc?.tested, li = el('li',prevu?'':n.ok===true?'ok':n.ok===false?'no':''); /* « Fait » seulement une fois le test réussi */ li.append(el('i'), el('span','',n.text), el('em','',prevu||o.job?'Prévu':n.ok===true?'Fait':n.ok===false?'Pas bon':'À faire')); ul.append(li); } mid.append(ul); }
      const plus = build ? [] : R.asks(pc); if (plus.length) { const ul = el('ul','needs'); for (const n of plus) { const li = el('li',n.ok ? 'ok' : n.ok===false ? 'no' : ''); li.append(el('i'), el('span','',n.text), el('em','',n.ok ? 'Fait' : n.ok===false ? 'Pas bon' : 'À faire')); ul.append(li); } mid.append(ul); }
      mid.append(this.workView(o, pc)); if (build && pc && mid.querySelector('.n-buy')) it.querySelector('.steps li').className = 'wait'; // « Pièces » n'est pas fini tant qu'il en reste à acheter
      if (plans(o,pc)) this.planView(mid, foot, o, pc);
      const mine = build ? (!pc || s.wip.includes(pc)) && o.state==='open' : o.state!=='ready' && !!team.find(o) && !R.isLap(team.find(o)) /* les portables, c'est ton travail */;
      if (tech && !o.job && mine) { const cost = O.master(o) ? 0 : team.quote(o), rate = cost===null, miss = cost ? cost-O.room(s) : 0, why = O.master(o) ? `Trop compliqué pour ${ROLES.tech.name} : ce PC est pour toi.` : rate ? `${ROLES.tech.name} ne peut pas : ces pièces ne vont pas avec sa demande.` : busy ? `${ROLES.tech.name} a déjà un PC en cours.` : miss>0 ? `Il te manque ${eur(miss)} pour les pièces.` : null;
        foot.append(btn(cost ? `Confier à ${ROLES.tech.name}, ${eur(cost)} de pièces` : `Confier à ${ROLES.tech.name}`, () => { team.give(o); if (o.job) this.say(`${ROLES.tech.name} s’occupe du PC ${de(o.name)}.`); this.refresh(); }, { main:true, off:!!why })); if (why) foot.append(el('small','dWhy',why)); }
      const spare = build && !pc && !o.job && o.state==='open' ? s.shelf.findIndex((b,i) => b && !b.order && O.ready(o,b) && !this.g.shop.eye.has('s'+i)) : -1;
      if (spare>=0) foot.append(btn('Lui donner ton PC prêt', () => this.give(o,spare), { main:true }));
      if (O.cancellable(s,o) && this.g.shop.ask?.pick!==o.id && !(this.g.shop.now?.t==='pickup' && this.g.shop.now.id===o.id)) { const k = 'o'+o.id;
        if (this.ask===k) { const two = el('div'); two.style.cssText = 'display:flex;gap:.5rem;margin-left:auto'; two.append(btn('Oui, annuler', () => { this.ask = null; const sold = s.shelf.find(b => b?.order===o.id && b.tested); if (O.cancel(s,o)) { this.g.syncPCs(); this.g.saveNow(); this.g.goals(true); this.say(`Commande ${de(o.name)} annulée.${sold ? ` Son PC est en vente à ${eur(O.priceOf(sold))}.` : ''}`); } this.refresh(); }, { cls:'danger' }), btn('Non', () => { this.ask = null; this.refresh(); })); foot.classList.add('sure'); foot.replaceChildren(el('small','dWhy',`Annuler la commande ${de(o.name)} ? Ta réputation baisse un peu. Les pièces restent à toi.`), two); }
        else mid.append(btn('Annuler la commande', () => { this.ask = k; this.refresh(); }, { cls:'quiet drop' })); }
      list.append(it);
    }
    this.sales(box); // après les clients : les PC en vente ne les repoussent pas hors de l'écran
    this.loadShots();
  }
  // Un PC fini de l'étagère part à une commande, seulement si tu le décides
  give(o, i) { const s = this.s; if (!O.reserve(s,o,i)) return this.say('Ce PC n’est plus disponible.',true); this.g.syncPCs(); if (!s.today?.list.some(v => v.t==='pickup' && v.id===o.id)) this.g.shop.pickup(o); this.g.saveNow(); this.g.goals(true); this.say(`Ce PC est maintenant celui ${de(o.name)}.`); this.refresh(); }

  // Le PC du client tel qu'il est : photo, ce qui est posé et ce que ça coûte, ce qui reste à faire. Jamais la solution
  workView(o, pc) {
    const build = o.kind==='build', box = el('div','work'), shot = el('div','shot'), side = el('div','wInfo'); box.append(shot, side);
    const todo = (title, L) => { const d = el('div','wTodo'), ul = el('ul'); d.append(el('h4','',title)); for (const t of L) { if (typeof t==='string') ul.append(el('li','',t)); else { const li = el('li','go'); li.append(t); ul.append(li); } } d.append(ul); side.append(d); };
    if (!pc) { shot.classList.add('void'); shot.classList.toggle('job',!!o.job); const im = new Image(); im.alt = ''; const s = this.s, bon = id => o.need?.case ? id===o.need.case : CATALOG[id]?.slot==='case', prend = L => { const i = L.findIndex(id => bon(id) && (o.need?.case || !this.left.own.has(id))); if (i>=0) L.splice(i,1); return i>=0; } /* un boîtier par client */, plan = this.plans.get(o.id)?.[0].st, la = plan ? plan==='have' : prend(this.left.have), way = plan ? plan==='way' : !la && prend(this.left.way), pris = plan ? plan==='cart' : !la && !way && prend(this.left.cart); /* déjà acheté : on ne le redemande pas */ im.src = this.g.item(o.need?.case || o.jobB?.caseId || 'zenix_h5').thumb; shot.append(im, el('span','', o.job ? 'Sur l’établi du technicien' : la ? 'Le boîtier est dans ton stock' : way ? 'Le boîtier est dans le carton' : 'Pas encore de boîtier')); if (!o.job) todo('Reste à faire', [la ? 'Prendre le boîtier' : way ? 'Ouvrir le carton' : pris ? 'Commander ton panier' : this.chip('case',null,o,'Acheter un boîtier','buy'),'Le poser sur l’établi']); return box; }
    const key = shotKey(pc); shot.dataset.key = key; 
    const have = this.shots?.[key], im = have ? tirage(have,`PC ${de(o.name)}`) : new Image(); if (!have) { im.src = this.g.item(pc.caseId).thumb; im.alt = `PC ${de(o.name)}`; im.className = 'wait'; } shot.append(im); // son boîtier vide, le temps de la photo
    // en réparation, seules les pièces neuves sont listées : le reste dirait où chercher
    const slots = R.partsOf(pc).filter(x => pc.parts[x] && (build || !pc.parts[x].own));
    const ul = el('ul','wParts'), row = (a,b,c) => { const li = el('li',c); li.append(el('span','',a), el('b','',b)); ul.append(li); };
    if (build) row(`Boîtier ${CATALOG[pc.caseId].name}`, eur(CATALOG[pc.caseId].buy));
    for (const x of slots) row(`${SLOT_INFO[x].label} : ${label(CATALOG[pc.parts[x].id])}`, eur(CATALOG[pc.parts[x].id].buy));
    if (build) row('Total des pièces', eur(O.buyCost(pc)), 'sum'); else if (slots.length) row('Pièces facturées', eur(O.billed(pc)), 'sum');
    if (ul.children.length) side.append(ul);
    const L = [], miss = [], swap = [];
    if (build) {
      for (const x of R.PARTS) if (!pc.parts[x]) miss.push(this.chip(x,pc,o));
      // une pièce posée qui ne répond pas à la demande : le rayon où la changer
      for (const x of new Set(O.checkNeeds(o.need,pc).filter(n => n.ok===false && n.key!=='case').map(n => NEED_SLOTS[n.key][0]))) swap.push(this.chip(x,pc,o));
      if (pc.parts.cpu && !pc.paste) L.push('Pâte thermique');
      const screws = R.NEEDS_SCREWS.filter(x => pc.parts[x] && !pc.parts[x].secured).length, wires = R.availableCables(pc).length;
      if (screws) L.push(plural(screws,'pièce à visser','pièces à visser')); if (wires) L.push(plural(wires,'câble à brancher','câbles à brancher'));
    }
    else { const off = R.partsOf(pc).filter(x => !pc.parts[x]); if (off.length) todo('Retiré du PC', off.map(x => this.chip(x,pc,null))); } // le rayon de la pièce qu'on a soi-même enlevée : ça ne dit pas où est la panne
    if (!pc.tested) L.push(build ? 'Test à l’écran' : 'Trouver la panne, puis tester');
    else if (o.state!=='ready') L.push(build && !O.meets(o.need,pc) ? 'Répondre à toute sa demande' : 'Le ranger sur l’étagère');
    for (const [t,C] of this.piles(miss)) todo(t,C); if (swap.length) todo(`À changer pour ${o.name}`,swap); if (L.length) todo('Reste à faire', L);
    return box;
  }
  // Les photos des PC en cours, une à une, sans figer la fiche. Celles des montages dépassés sont jetées
  get posing() { return this.opened || this.g.mode==='menu' && !this.g.paused && !document.hidden; }
  async prepare() { if (this.posing) await this.loadShots(); if (this.posing) await this.loadFaces(); } // dès l’écran titre, sinon à la première ouverture
  async loadShots() {
    if (this.shooting) return; this.shooting = true; this.shots ??= {}; const s = this.s, L = [...[s.build,s.held,s.counter,...s.shelf,...s.wip].filter(b => b && s.orders.some(o => o.id===b.order)), ...this.g.onSale().map(e => e.get())], keep = new Set(L.map(shotKey));
    for (const k in this.shots) if (!keep.has(k)) delete this.shots[k];
    for (const pc of L) {
      const key = shotKey(pc); if (!this.shots[key]) { await new Promise(f => setTimeout(f,30)); if (!this.posing) break; const cv = await this.pcShot(pc, s.orders.some(o => o.id===pc.order) ? 640 : 320 /* petite case */); if (!cv) continue; this.shots[key] = cv; }
      for (const d of this.body.querySelectorAll('[data-key]')) if (d.dataset.key===key && d.querySelector('.wait')) { const im = tirage(this.shots[key],'PC en cours'); im.className = 'in'; d.replaceChildren(im); }
    }
    this.shooting = false;
  }
  async pcShot(b, max=640) {
    const big = Math.min(max,this.g.w,this.g.h), W = big, H = big; let v;
    try {
      const scene = this.g.studio(); scene.environmentIntensity = 1.8; v = new PCView({ ...b, panel:false }); if (v.lap) v.display(false); v.traverse(m => { if (m.material?.blending===THREE.AdditiveBlending) m.visible = false; }); /* noir sur fond transparent */ scene.add(v); v.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(v), mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length(), cam = new this.g.camera.constructor(22,W/H,.05,10);
      cam.position.set(1,.42,.86).normalize().multiplyScalar(size*2.55).add(mid); cam.lookAt(mid);
      return await this.snap(scene, cam, W, H);
    } catch (e) { console.error(e); return null; }
    finally { if (v) scrap(v); }
  }
  // Dessine une petite scène dans un coin du canvas et la recopie ; le magasin reprend sa place dans la même image
  async snap(scene, cam, W, H) {
    const g = this.g, r = g.renderer; if (!(g.w>=W && g.h>=H)) return null;
    try {
      await r.compileAsync(scene, cam); const pr = r.getPixelRatio(), cv = document.createElement('canvas'); cv.width = W*Math.min(2,pr); cv.height = H*Math.min(2,pr);
      await g.photo(() => {
      r.setViewport(0,0,W,H); r.setScissor(0,0,W,H); r.setScissorTest(true); r.setClearColor(0,0); r.clear(); r.render(scene,cam);
      cv.getContext('2d').drawImage(r.domElement, 0, r.domElement.height-H*pr, W*pr, H*pr, 0, 0, cv.width, cv.height);
      r.setScissorTest(false); r.setViewport(0,0,g.w,g.h); });
      return cv;
    } catch (e) { console.error(e); r.setScissorTest(false); r.setViewport(0,0,g.w,g.h); return null; }
  }

  // Où en est la commande : quatre étapes, la courante en clair
  steps(o, pc) {
    const build = o.kind==='build', L = build ? ['Pièces','Montage','Test','Remise'] : ['Récupérer','Réparer','Tester','Rendre'];
    const at = o.state==='ready' || pc?.tested && (!build || O.meets(o.need,pc)) ? 3 : o.job ? 1 : o.state==='drop' ? 0 : !build ? 1 : !pc ? 0 : Object.keys(pc.parts).length>=8 && !pc.tested ? 2 : 1;
    const ol = el('ol','steps'); L.forEach((t,i) => { const li = el('li',i<at?'past':i===at?'now':'',t); if (i===at) li.setAttribute('aria-current','step'); ol.append(li); }); return ol;
  }

  // Ce que le joueur a déjà (stock, boîtiers, carton, panier)
  have() { const s = this.s; return id => s.stock[id]>0 || s.cases.includes(id) || s.box.includes(id) || s.cart[id]>0; }
  // Le montage conseillé d'un coup d'œil : neuf vignettes, le coût, la marge, ce qui manque
  planView(card, foot, o, pc) {
    if (!(this.ideas ??= new Set()).has(o.id)) { // la solution reste cachée : choisir ses pièces, c'est le jeu
      foot.append(btn('Voir les pièces', () => this.seeNeed(o)), btn('Une idée de montage', () => { calm(); this.ideas.add(o.id); this.refresh(); const m = this.body.querySelector(`.oMid[data-o="${o.id}"]`), p = m?.querySelector('.plan'); if (p) this.body.scrollTop += Math.max(0, Math.min(p.getBoundingClientRect().bottom-this.body.getBoundingClientRect().bottom+110, m.getBoundingClientRect().top-this.body.getBoundingClientRect().top)); /* la fin du plan, sans perdre le haut de la carte */ }, { cls:'quiet' })); return;
    }
    const s = this.s, L = this.plans.get(o.id); if (!L) return;
    const cost = L.reduce((n,x) => n+CATALOG[x.id].buy,0), margin = o.price-cost, buy = L.filter(x => x.st==='buy'), pay = buy.reduce((n,x) => n+CATALOG[x.id].buy,0), ready = L.filter(x => x.st==='in' || x.st==='have').length;
    const box = el('div','plan'), bits = el('div','bits'), sum = el('p','planSum');
    for (const x of L) { const b = btn('', () => this.examine(x.id), { cls:`bit b-${x.st}` }), im = new Image(), t = `${SLOT_INFO[x.slot].label} : ${label(CATALOG[x.id])}, ${BIT[x.st].toLowerCase()}`; im.src = this.g.item(x.id).thumb; im.alt = ''; b.title = t; b.setAttribute('aria-label',`Examiner. ${t}`); b.append(im, el('span','',CATALOG[x.id].name)); bits.append(b); }
    sum.append(el('span','',`${ready}/${L.length} déjà là`), el('span','',`Pièces ${eur(cost)}`), el('b',margin<0?'no':'',`Marge ${margin<0?'−':'+'}${eur(Math.abs(margin))}`));
    const miss = el('p','planMiss', buy.length ? `En orange : ${buy.length>1 ? `les ${buy.length} pièces` : 'la pièce'} à acheter.` : L.some(x => x.st==='cart') ? 'Le reste est dans ton panier : il faut le commander.' : L.some(x => x.st==='way') ? 'Tout est acheté : ouvre le carton près de la porte.' : 'Tu as toutes les pièces.');
    if (buy.length) foot.append(btn(`Au panier, ${eur(pay)}`, () => { calm(); for (const x of buy) O.addCart(s,x.id); this.g.saveNow(); this.say(`${nItems(buy.length)} au panier.`); this.refresh(); }, { cls:'add' }));
    foot.append(btn('Voir les pièces', () => this.seeNeed(o)));
    box.append(el('h4','','Montage conseillé'), bits, sum, miss); card.append(box);
  }
  // used : ce que les clients d'avant ont déjà pris dans le stock, le carton et le panier
  plan(o, pc, used) {
    const s = this.s, of = id => [isCase(id) ? s.cases.filter(x => x===id).length : s.stock[id]||0, s.box.filter(x => x===id).length, s.cart[id]||0], free = id => of(id).reduce((n,x) => n+x,0) > (used[id]||0);
    const fixed = pc ? { case:pc.caseId, ...Object.fromEntries(Object.entries(pc.parts).map(([k,v]) => [k,v.id])) } : {}, cout = p => Object.entries(p).reduce((n,[k,id]) => n+(fixed[k]===id || free(id) ? 0 : CATALOG[id].buy),0), idee = f => { const p = planBuild(o.need, f, free), q = p && cout(p) > O.room(s) && planBuild(o.need, f, free, false); return q && cout(q) <= O.room(s) ? q : p; } /* trop juste en caisse : le montage le moins cher */, p = idee(fixed) || pc && idee({}); if (!p) return null;
    return ['case',...Object.keys(SLOT_INFO).filter(k => p[k] && k!=='case')].map(slot => { const id = p[slot]; if (fixed[slot]===id) return { slot, id, st:'in' }; const n = used[id] = (used[id]||0)+1, [a,b,c] = of(id); return { slot, id, st:n<=a ? 'have' : n<=a+b ? 'way' : n<=a+b+c ? 'cart' : 'buy' }; });
  }
  seeNeed(o) { this.need = o.id; this.cat = 'need'; this.scroll.parts = 0; this.go('parts'); }
  needSet(o) {
    const have = this.have(), set = new Set(Object.values(planBuild(o.need, {}, have) || {}));
    for (const slot of new Set(Object.keys(o.need).flatMap(k => NEED_SLOTS[k] || []))) for (const id of idsFor(slot)) if (planBuild(o.need, { [slot]:id }, have)) set.add(id);
    return set;
  }

  // PC posés en rayon avec un post-it
  sales(box) {
    const L = this.g.onSale(); if (!L.length) return; const list = el('div','dList'); box.append(el('h2','dSub','PC en vente'), list);
    for (const e of L) { const b = e.get(), n = O.priceOf(b), x = O.sellPrice(b), art = el('div','art photo'), k = art.dataset.key = shotKey(b), ok = this.shots?.[k], im = ok ? tirage(ok) : new Image(); if (!ok) { im.alt = ''; im.src = this.g.item(b.caseId).thumb; im.className = 'wait'; } /* le vrai PC, pas un boîtier vide */ art.append(im); const { it, tx } = this.item(`${CATALOG[b.parts.gpu.id].name}, ${CATALOG[b.parts.cpu.id].name}`, `Prix affiché : ${eur(n)}. Estimation\u00a0:\u00a0${eur(x)}.`, art), act = el('div','iAct'); it.dataset.id = e.key; act.append(btn('Changer le prix', () => { this.close(); this.g.pricing(e); })); tx.append(act); list.append(it); }
  }
  // ---------- Travaux
  item(title, text, art) { const it = el('article','item'), tx = el('div','iTx'); it.dataset.id = title; tx.append(el('h3','',title)); if (text) tx.append(el('p','',text)); it.append(art, tx); return { it, tx }; }
  works(box) {
    const s = this.s, lv = O.level(s);
    const all = Object.keys(UPGRADES), mine = all.filter(id => s.up[id]).length, head = this.intro(box,'Travaux','Revenir à une ancienne option est gratuit.'), gauge = el('div','dGauge'), fill = el('i'); fill.style.width = `${mine/all.length*100}%`; gauge.append(fill); head.append(el('b','dCount',`${mine} sur ${all.length}`), gauge);
    for (const [group,label] of [...UP_GROUPS].sort((a,b) => (b[0]==='clean')-(a[0]==='clean'))) { // le grand nettoyage ouvre tout le reste
      const ids = Object.keys(UPGRADES).filter(id => UPGRADES[id].group===group); if (!ids.length) continue;
      const list = el('div','dList'); box.append(el('h2','dSub',label), list);
      for (const id of ids) {
        const u = UPGRADES[id], has = !!s.up[id], on = has && (s.use[group]===id || ids.length===1);
        const art = el('div','art'); if (u.sw) { art.classList.add('swatch'); art.style.background = swatch(id,u.sw) || u.sw; } else art.append(svg(DRAW[id]||DRAW[group],'draw'));
        const { it, tx } = this.item(u.name, u.text, art), act = el('div','iAct'), need = (u.need||[]).filter(n => !s.up[n]);
        const rent = RENT({ up:{ ...s.up, [id]:1 } }); if (!has && rent > RENT(s)) tx.append(el('p','own',`Le loyer passe à ${eur(rent)} par jour.`)); // le vrai prix : dit avant d'acheter
        if (on) act.append(el('b','done','En place'));
        else if (has) act.append(btn('Remettre', () => this.work('useUpgrade',id,`C’est remis : ${u.name.toLowerCase()}.`)));
        else {
          const why = []; if (lv<u.lvl) why.push(`Demande ${plural(u.lvl,'étoile')}.`); if (need.length) why.push(`D’abord : ${need.map(n => petit(UPGRADES[n].name)).join(', ')}.`); if (!why.length && u.price && s.money<u.price) why.push(`Il te manque ${eur(u.price-s.money)}.`);
          act.append(this.buyBtn(id==='clean' ? 'Nettoyer' : 'Installer', u.name, u.price, () => this.work('buyUpgrade',id,`C’est installé : ${petit(u.name)}.`), why.length>0)); if (why.length) act.append(el('small','dWhy',why.join(' ')));
        }
        tx.append(act); list.append(it);
      }
    }
  }
  buyBtn(verb, name, price, run, off) { const f = document.createDocumentFragment(), b = btn(verb, () => { calm(); run(); }, { main:true, off }); b.setAttribute('aria-label',`${verb} : ${name}, ${price ? eur(price) : 'gratuit'}`); f.append(el('b','price',price ? eur(price) : 'Gratuit'), b); return f; }
  work(fn, id, ok) { const r = this.g[fn](id); if (r && r.ok===false) this.say(r.reason || 'Impossible pour l’instant.',true); else if (id==='clean' && fn==='buyUpgrade') { this.close(); this.g.cleanUp(); return; } else this.say(ok); this.refresh(); }

  // ---------- Meubles
  furniture(box) {
    const s = this.s, lv = O.level(s);
    this.intro(box,'Meubles','Tu paies au moment de poser.');
    for (const [cat,label] of DECOR_CATS) {
      const list = el('div','dList'); box.append(el('h2','dSub',label), list);
      for (const [id,d] of Object.entries(DECOR).filter(([,d]) => d.cat===cat)) {
        const n = s.deco.filter(x => x.id===id).length, art = el('div','art photo'), im = new Image(); im.alt = ''; im.src = this.g.thumb(id); art.append(im);
        const { it, tx } = this.item(d.name, d.text, art), act = el('div','iAct'), why = lv<d.lvl ? `Demande ${plural(d.lvl,'étoile')}.` : s.money<d.price ? `Il te manque ${eur(d.price-s.money)}.` : this.g.bench.active ? 'Quitte l’établi pour placer un meuble.' : null;
        if (n) tx.append(el('p','own',`Tu en as ${n}`));
        act.append(this.buyBtn('Placer', d.name, d.price, () => { this.close(); this.g.placer.start(id); }, !!why)); if (why) act.append(el('small','dWhy',why)); tx.append(act); list.append(it);
      }
    }
  }

  // ---------- Équipe
  team(box) {
    const s = this.s, lv = O.level(s), team = this.g.shop.team, pay = s.team.reduce((n,t) => n+t.wage,0), soir = O.wagesDue(s);
    this.intro(box,'Équipe', soir>pay ? `Ce soir : ${eur(soir)}, avec la journée entamée. Ensuite : ${pay ? `${eur(pay)} par jour` : 'plus rien'}.` : s.team.length ? `Salaires : ${eur(pay)} par jour, à la fermeture.` : 'Salaire payé chaque soir, à la fermeture.');
    const list = el('div','dList'); box.append(list);
    for (const [role,r] of Object.entries(ROLES)) {
      const me = s.team.find(t => t.role===role), art = el('div',`art who${me?' on':''}`), face = this.faces[role]; art.dataset.role = role;
      if (face) art.append(tirage(face)); else art.append(el('b','',r.name[0]));
      const { it, tx } = this.item(`${r.name}, ${r.label.toLowerCase()}`, '', art), act /* les tâches en pastilles disent tout */ = el('div','iAct');
      const does = el('ul','duties'); for (const d of DUTIES[role]) does.append(el('li','',d)); const wage = el('p','wage'); wage.append(el('b','price',eur(me?.wage ?? r.wage)), el('span','','par jour')); if (me) wage.append(el('b','done','Dans l’équipe')); tx.append(does, wage); it.classList.add('mate'); it.classList.toggle('on',!!me);
      if (!me) { const why = lv<r.lvl ? `Demande ${plural(r.lvl,'étoile')}.` : null; act.append(btn(`Embaucher ${r.name}`, () => { calm(); /* le bouton devient « Se séparer » sous la souris */ team.hire(role); this.g.goals(); this.g.saveNow(); this.say(`${r.name} rejoint l’équipe.`); this.refresh(); }, { main:true, off:!!why })); if (why) act.append(el('small','dWhy',why)); }
      else {
        const job = role==='tech' && s.orders.find(o => o.job);
        if (this.ask===role) { act.classList.add('sure'); act.append(el('small','',`Se séparer ${de(r.name)} ? ${s.today || s.worked?.[role] ? 'Sa journée entamée sera payée ce soir.' : 'Tu ne paieras plus son salaire.'}`),
          btn('Oui, il part', () => { this.ask = null; if (team.fire(role) !== false) O.parted(s,role,me.wage); this.g.saveNow(); this.say(`${r.name} a quitté l’équipe.`); this.refresh(); }, { cls:'danger' }),
          btn('Le garder', () => { this.ask = null; this.refresh(); })); }
        else { act.append(btn('Se séparer', () => { calm(); this.ask = role; this.refresh(); this.body.querySelector('.sure button:last-child')?.focus(); }, { off:!!job })); if (job) act.append(el('small','dWhy',`${r.name} finit d’abord le PC ${de(job.name)}.`)); }
      }
      tx.append(act); list.append(it);
    }
    this.loadFaces();
  }

  // Photo d'identité : le même personnage que dans le magasin, dessiné une fois dans un coin du canvas puis recopié.
  // Sans figer l'écran : la fiche s'ouvre d'abord, les visages arrivent l'un après l'autre
  async loadFaces() {
    if (this.facing) return; this.facing = true;
    for (const role of Object.keys(ROLES)) {
      if (this.faces[role]) continue; await new Promise(f => setTimeout(f,60)); if (!this.posing) break;
      if (await this.portrait(role)) this.showFace(role);
    }
    this.facing = false;
  }
  showFace(role) { const art = this.body.querySelector(`.art[data-role="${role}"]`); if (art) art.replaceChildren(tirage(this.faces[role])); }
  async portrait(role) {
    const g = this.g, k = Math.min(1.8,g.w/300,g.h/350), W = Math.floor(300*k), H = Math.floor(350*k); let a;
    try {
      const look = ROLES[role].skin, scene = g.studio(); a = new Avatar(look.who||'m04'); dress(a, look, { lod:1 }); a.rotation.y = -.25; scene.add(a); a.update(.016,0); a.updateMatrixWorld(true);
      const head = a.bones.Bip01_Head.getWorldPosition(a.position.clone()), c = new a.holdAt.constructor(head.x, head.y-.015, head.z), cam = new g.camera.constructor(19,W/H,.05,10); cam.position.set(c.x, c.y+.04, c.z+1.55); cam.lookAt(c);
      const cv = await this.snap(scene, cam, W, H); if (cv) this.faces[role] = cv; return cv;
    } catch (e) { console.error(e); return null; }
    finally { a?.mesh.skeleton.dispose(); a?.mats?.forEach(m => m.dispose()); }
  }

  // ---------- Comptes
  books(box) {
    const s = this.s, k = s.book, net = k.in-k.out, sign = n => n>0?'+':n<0?'−':'', rent = RENT(s), wages = O.wagesDue(s);
    this.intro(box,'Comptes',`Jour ${s.day}`);
    const kpis = el('div','kpis'), kpi = (name,value,cls,note) => { const d = el('div',`tile ${cls||''}`); d.append(el('span','',name), el('b','',value)); if (note) d.append(el('small','',note)); kpis.append(d); };
    kpi('Entrées du jour',`${k.in?'+':''}${eur(k.in)}`,k.in?'in':''); kpi('Sorties du jour',`${k.out?'−':''}${eur(k.out)}`,'out'); kpi('Reste du jour',`${sign(net)}${eur(Math.abs(net))}`,net<0?'neg':'');
    kpi('À payer ce soir',eur(rent+wages),'',rent && wages ? `Loyer ${eur(rent)}, salaires ${eur(wages)}` : rent ? 'Le loyer' : wages ? `Salaires ${eur(wages)}, pas de loyer` : 'Pas de loyer dans le garage'); box.append(kpis);
    box.append(this.chart());
    const cols = el('div','dCols'), sec = (title) => { const d = el('section','dSec'); d.append(el('h2','dSub',title)); cols.append(d); return d; }; box.append(cols);
    const today = sec('Mouvements du jour'), first = el('div','dStack'); first.append(today); cols.append(first); // le nom du magasin sous les mouvements : pas de colonne orpheline
   
    if (k.list.length) { const ul = el('ul','moves scroll'); ul.tabIndex = 0; ul.setAttribute('aria-label','Mouvements du jour'); for (const m of k.list) { const li = el('li'); li.append(el('span','',m.l), el('b',m.n<0?'out':'in',`${m.n<0?'−':'+'}${eur(Math.abs(m.n))}`)); ul.append(li); } today.append(ul); }
    else today.append(el('p','empty','Pas encore de mouvement aujourd’hui.'));
    const t = s.stats, stats = sec('Depuis le début'); stats.append(this.facts([['Argent gagné',eur(t.earned||0)],['PC montés',t.built||0],['PC vendus',t.sold||0],['Réparations',t.fixed||0],['Commandes livrées',t.orders||0],['Accessoires vendus',t.goods||0],['Tests lancés',t.tests||0],['Points de réputation',s.rep]]));
    this.medals(sec('Succès'));
    const shop = sec('Nom du magasin'); first.append(shop); const f = el('form','rename'), lab = el('label','','Écrit sur l’enseigne (16 lettres maximum)'), inp = el('input'); inp.type = 'text'; inp.maxLength = 16; inp.value = s.shop; inp.id = lab.htmlFor = 'dShopName'; inp.autocomplete = 'off';
    const ok = el('button','main','Changer le nom'); ok.type = 'submit'; f.append(lab, inp, ok); shop.append(f);
    f.onsubmit = e => { e.preventDefault(); const v = inp.value.trim().slice(0,16); if (!v) return this.say('Écris un nom d’abord.',true); this.s.shop = v; this.g.garage.renovate(this.s); this.g.saveNow(); this.say(`Ton magasin s’appelle ${v}.`); this.refresh(); };
  }
  // 14 jours en colonnes (entrées, sorties), graduées ; le détail d'un jour au survol ou au clavier
  chart() {
    const H = this.s.hist, box = el('section','dSec chart'), head = el('header'), leg = el('p','legend'); leg.append(el('span','in','Entrées'), el('span','out','Sorties')); head.append(el('h2','dSub','Les 14 derniers jours'), leg); box.append(head);
    const top = Math.max(100,...H.flatMap(h => [h.in,h.out])), mag = 10**Math.floor(Math.log10(top/4)), step = [1,1.25,1.5,2,2.5,3,4,5,6,8,10].map(x => x*mag).find(x => x*4>=top), max = step*4;
    const plot = el('div','plot'), axis = el('div','yaxis'), area = el('div','area'), tip = el('p','tip'); tip.hidden = true;
    for (let i=4;i>=0;i--) { const y = el('span','',eur(step*i)); y.style.bottom = `${i*25}%`; axis.append(y); const l = el('i','grid'); l.style.bottom = `${i*25}%`; area.append(l); }
    const first = H[0]?.day ?? this.s.day;
    for (let n=0;n<14;n++) {
      const h = H[n], col = el('div','col'); area.append(col); col.append(el('small','',`J${h ? h.day : first+n}`)); if (!h) { col.classList.add('future'); continue; }
      for (const [c,v] of [['in',h.in],['out',h.out]]) { const bar = el('i',`cbar ${c}`); bar.style.height = `${v/max*100}%`; if (!v) bar.style.minHeight = 0; col.append(bar); }
      const d = h.in-h.out, text = `Jour ${h.day} : entrées ${eur(h.in)}, sorties ${eur(h.out)}, reste ${d<0?'−':'+'}${eur(Math.abs(d))}`; col.tabIndex = 0; col.setAttribute('role','img'); col.setAttribute('aria-label',text);
      col.onpointerenter = col.onfocus = () => { const row = (a,b,c) => { const r = el('span',c); r.append(el('em','',a), el('b','',b)); return r; }; tip.replaceChildren(el('strong','',`Jour ${h.day}`), row('Entrées',eur(h.in),'in'), row('Sorties',eur(h.out),'out'), row('Reste',`${d<0?'−':'+'}${eur(Math.abs(d))}`,'')); tip.hidden = false; tip.style.left = `${(n+.5)/14*100}%`; tip.classList.toggle('flip', n>8); };
      col.onpointerleave = col.onblur = () => tip.hidden = true;
    }
    plot.append(axis, area); area.append(tip); box.append(plot);
    if (!H.length) { const e = el('p','chartEmpty','Ferme le magasin à la fin d’une journée pour voir ton premier bilan.'); area.append(e); }
    else { const sum = H.reduce((n,h) => n+h.in-h.out,0); box.append(el('p','chartSum',`Sur ${plural(H.length,'jour')} : ${sum<0?'−':'+'}${eur(Math.abs(sum))}, soit ${sum<0?'−':'+'}${eur(Math.abs(sum/H.length))} par jour.`)); }
    return box;
  }
  facts(rows) { const d = el('dl','facts'); for (const [a,b] of rows) { const r = el('div'); r.append(el('dt','',a), el('dd','',String(b))); d.append(r); } return d; }
  medals(sec) {
    if (this.medalList===undefined) { this.medalList = null; import('../data/medals.js').then(m => m.MEDALS || m.default || null).catch(() => null).then(m => { this.medalList = m && (Array.isArray(m) ? m : Object.entries(m).map(([id,x]) => ({ id, ...x }))); if (this.medalList && this.tab==='books') this.refresh(); }); }
    const got = this.s.medals || {}, all = this.medalList, keys = Object.keys(got).filter(k => got[k]);
    if (!all) { sec.append(el('p','empty', keys.length ? `${plural(keys.length,'succès','succès')} obtenu${keys.length>1?'s':''}.` : 'Aucun succès pour l’instant.')); return; }
    sec.append(el('p','',`${all.filter(m => got[m.id]).length} sur ${all.length}`)); const ul = el('ul','medals');
    for (const m of [...all].sort((a,b) => !!got[b.id]-!!got[a.id])) { const li = el('li',got[m.id]?'on':''); li.append(el('i'), el('b','',m.name||m.title||m.label||m.id), el('span','',m.text||m.desc||m.goal||''), el('em','',got[m.id] ? got[m.id]>0 && got[m.id]!==true ? `Jour ${got[m.id]}` : 'Obtenu' : '')); ul.append(li); } sec.append(ul);
  }
}
