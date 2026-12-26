// Fiche « Ton PC » de l'établi : prix, puissance, compatibilité, demande du client.
import { CATALOG, SLOT_INFO, idsFor } from '../data/catalog.js';
import { PARTS, isLap, partsOf, power, advise, radOf, calm, roomy } from '../assembly/rules.js';
import { buyCost, sellPrice, spent, checkNeeds } from '../shop/orders.js';
import { $, el, eur, fr } from './dom.js';
// Nuances d'un même bleu pour les tranches de la jauge
const BLUES = ['#7db4ff','#4f8be0','#b6d4ff','#3a6dbb','#d8e8ff','#2e598f'];
// Repliée par défaut sur petit écran (le bouton est branché par main.js)
let folded = false, detail = false;
function fold() {
  if (folded) return; folded = true;
  if (matchMedia('(max-height:600px)').matches || matchMedia('(max-width:600px)').matches && document.documentElement.classList.contains('tactile') /* téléphone debout : elle cachait le boîtier */) { $('pcinfo').classList.add('shut'); $('pcinfoTog').setAttribute('aria-expanded', false); }
}
// Ligne de contrôle : state = ok | warn | bad | wait
const check = (label, value, state='wait') => { const d = el('div','chk '+state); d.append(el('i'), el('span','',label), el('b','',value)); d.setAttribute('aria-label', `${label} : ${value}, ${({ ok:'bon', warn:'attention', bad:'ne va pas', wait:'en attente' })[state]}`); return d; };

// Le prix d'abord : estimation, ou prix convenu avec le client. order.deal : { lines, label, total }
function price(b, order) {
  const d = el('div','cost'), deal = order?.deal;
  let total, label, margin;
  if (deal) {
    total = deal.total; label = deal.label;
    const cost = order.title?.startsWith('Pour ') ? buyCost(b) : spent(b); margin = total-cost;
  } else { total = sellPrice(b); label = 'Estimation'; margin = total-buyCost(b); }
  // Commande de montage inachevée : ce n'est pas encore une marge, c'est ce qui reste à dépenser
  const building = deal && order.title?.startsWith('Pour ') && !PARTS.every(x => b.parts[x]);
  const sub = el('p'); sub.append(el('span','',label));
  // Pendant le montage, un seul « reste » : celui du plafond annoncé au client, sous les prix des pièces
  if (!(building && deal.max != null) && (margin || !deal)) sub.append(el('em', margin<0?'no':'', building && margin>0 ? `reste à dépenser ${eur(margin)}` : `${margin<0?'perte ':'marge +'}${eur(Math.abs(margin))}`));
  const prix = deal && !total ? 'Gratuit' : eur(total); // sous garantie : même mot qu'au comptoir, pas « 0 €, marge +0 € »
  d.append(el('b','price xl',prix), sub);
  $('pcinfoTog').dataset.price = prix;
  return d;
}

function gauge(b) {
  const w = power(b), d = el('div','power'), P = s => b.parts[s] && CATALOG[b.parts[s].id];
  // Le verdict suit le test et les avis des listes : une fois complet, avec 75 W pour le reste
  const full = Math.max(w.total, P('cpu') || P('gpu') ? (P('cpu')?.tdp||0)+(P('gpu')?.watts||0)+75 : 0), need = Math.ceil(full/.9/50)*50;
  const scale = Math.max(w.max || Math.max(450, full*1.2), full);
  // même seuil que la pastille et le test (90 % de l'alimentation) : pas de « Juste » quand tous disent « assez »
  const state = !w.max ? '' : full > w.safe ? 'bad' : 'ok';
  const head = el('div','ph'), t = el('p'); t.append(el('b','',`${w.total}`), el('span','', w.max ? ` / ${w.max} W` : ' W'));
  head.append(t, w.max ? el('span','fit '+(state==='ok'?'':state), { ok:'Bien', bad:'Trop' }[state]) : el('span','muted', b.parts.cpu && b.parts.gpu ? `Alim : ${need} W mini` : 'Alim à choisir'));
  const bar = el('div','gbar'); bar.setAttribute('role','img'); bar.setAttribute('aria-label', `Consommation ${w.total} watts${w.max?` sur ${w.max}`:''}`);
  w.list.forEach((x,i) => { const s = el('i'); s.style.width = `${x.w/scale*100}%`; s.style.background = BLUES[i%BLUES.length]; s.title = `${SLOT_INFO[x.slot].label} : ${x.w} W`; bar.append(s); });
  if (w.max) { const m = el('em'); m.style.left = `${w.safe/scale*100}%`; m.title = `Limite conseillée : ${w.safe} W`; bar.append(m); }
  d.append(head, bar);
  if (full > w.total && state==='bad') d.append(el('p','muted full',`${full}\u00a0W une fois complet`));
  if (w.list.length) {
    const list = el('ul'); list.hidden = !detail;
    w.list.forEach((x,i) => { const li = el('li'), sw = el('i'); sw.style.background = BLUES[i%BLUES.length]; li.append(sw, el('span','',SLOT_INFO[x.slot].label), el('b','',`${x.w} W`)); list.append(li); });
    const more = el('button','more','Détail'); more.setAttribute('aria-expanded', detail);
    more.onclick = () => { detail = !detail; list.hidden = !detail; more.setAttribute('aria-expanded', detail); };
    d.append(more, list);
  }
  return d;
}

// Ce que coûte chaque pièce, boîtier compris, et le total. Avec un client, le maximum à ne pas dépasser
function prices(b, deal, repair) {
  const d = el('div','prices'), list = el('ul'), add = (k,v) => { const li = el('li'); li.append(el('span','',k), el('b','',v)); list.append(li); };
  if (!repair) add('Boîtier', eur(CATALOG[b.caseId].buy));
  for (const s of isLap(b) ? partsOf(b) : ['motherboard','cpu','cooler','ram','ssd','psu','gpu','fan']) { const p = b.parts[s]; if (p && !(repair && p.own)) add(SLOT_INFO[s].label, eur(CATALOG[p.id].buy)); }
  if (!list.children.length) add('Pièces neuves','aucune');
  const sum = repair ? spent(b) : buyCost(b), over = deal?.max != null && sum > deal.max, t = el('p','sum'+(over?' bad':'')); t.append(el('span','','Total'), el('b','',eur(sum)));
  d.append(el('h4','','Prix des pièces'), list, t);
  if (deal?.max != null) { const m = el('p','max'); m.append(el('span','',over ? `Trop cher de ${eur(sum-deal.max)}` : `Il te reste ${eur(deal.max-sum)}`), el('b','',`max ${eur(deal.max)}`)); if (over) m.classList.add('bad'); d.append(m); }
  return d;
}

// Un portable : ce qu'il y a dedans. Rien ne dit ici où est la panne
function inside(b) {
  const P = s => b.parts[s] && CATALOG[b.parts[s].id], d = el('div','checks'), row = (label, p, write) => check(label, p ? write(p) : b.order ? 'retiré' : 'à choisir', p || !b.order ? 'wait' : 'warn'), go = p => p.gb>=1000 ? `${p.gb/1000} To` : `${p.gb} Go`;
  d.append(row('Carte mère',P('lmb'),p => p.brand), row('Batterie',P('lbat'),p => `${p.wh} Wh`), row('Carte graphique',P('lgpu'),p => p.name), row('Mémoire',P('lram'),go), row('SSD',P('ssd'),go), row('Ventilateur',P('lfan'),p => p.brand)); return d;
}

// Quatre lignes : carte graphique, processeur, mémoire, refroidissement
function compat(b) {
  const P = s => b.parts[s] && CATALOG[b.parts[s].id], c = CATALOG[b.caseId] || {}, mb = P('motherboard'), cpu = P('cpu'), ram = P('ram'), gpu = P('gpu'), cool = P('cooler'), d = el('div','checks');
  const match = (a, b2, both, one, none) => a && b2 ? check(both, a===b2 ? a : `${a} ≠ ${b2}`, a===b2?'ok':'bad') : check(both, a || b2 || none);
  d.append(
    check('Carte graphique', gpu ? `${gpu.length} / ${c.maxGpu} mm` : `jusqu’à ${c.maxGpu} mm`, gpu ? (gpu.length<=c.maxGpu?'ok':'bad') : 'wait'),
    match(cpu?.socket, mb?.socket, 'Socket', null, 'à choisir'),
    match(ram?.ram, mb?.ram, 'Mémoire', null, 'à choisir'),
  );
  if (cool) {
    const a = advise(b, b.parts.cooler.id), liquid = radOf(cool);
    d.append(check('Refroidissement', a.level!=='ok' ? (a.level==='bad' ? 'ne rentre pas' : 'trop faible') : liquid ? `${liquid} mm` : `${cool.height} / ${c.maxCooler} mm`, a.level));
    d.lastChild.title = a.text;
  } else d.append(check('Refroidissement', c.maxCooler ? `jusqu’à ${c.maxCooler} mm` : 'à choisir'));
  return d;
}

// ---------- Montage conseillé pour une commande : la configuration valide la moins chère, ce qu'on a déjà d'abord
const OF = { gb:'ram', ssd:'ssd', cores:'cpu', gpuBrand:'gpu', liquid:'cooler', loop:'cooler', coolant:'cooler', case:'case' };
// fixed : pièces déjà dans le PC (ou imposées) ; have(id) : en stock, en livraison ou au panier
// soin : d'abord un PC frais avec du courant en réserve. Le conseil le moins cher rapportait moins de réputation, et le client revenait sous garantie
export function planBuild(need, fixed={}, have=()=>false, soin=true) {
  const P = id => CATALOG[id], score = (id, slot) => fixed[slot]===id ? 0 : P(id).buy*(have(id) ? .6 : 1);
  const fits = (slot, id) => Object.keys(need).every(k => OF[k]!==slot || checkNeeds({ [k]:need[k] }, slot==='case' ? { caseId:id, parts:{} } : { caseId:'', parts:{ [slot]:{ id } } })[0].ok);
  const C = Object.fromEntries(['case',...PARTS].map(slot => [slot, (fixed[slot] ? [fixed[slot]] : idsFor(slot)).filter(id => fits(slot,id))]));
  const S = {}, low = (slot, ok=()=>true) => (S[slot] ??= [...C[slot]].sort((a,b) => score(a,slot)-score(b,slot))).find(id => ok(P(id))); // trié une fois : la première qui va est la moins chère
  const ssd = low('ssd'), fan = low('fan'); let best = null, cost = Infinity; if (!ssd || !fan) return null;
  for (const cpu of C.cpu) for (const ram of C.ram) {
    const mb = low('motherboard', m => m.socket===P(cpu).socket && m.ram===P(ram).ram); if (!mb) continue;
    for (const gpu of C.gpu) {
      if (need.fps && !checkNeeds({ fps:need.fps }, { parts:{ cpu:{ id:cpu }, gpu:{ id:gpu }, ram:{ id:ram } } })[0].ok) continue;
      const tient = p => P(cpu).tdp+P(gpu).watts+75 <= p.watts*.9, psu = soin && low('psu', p => tient(p) && roomy(P(cpu),P(gpu),p)) || low('psu',tient); if (!psu) continue;
      for (const box of C.case) {
        if (P(gpu).length > P(box).maxGpu) continue;
        const rentre = c => c.cools >= P(cpu).tdp*.75 && !(c.height > P(box).maxCooler) && radOf(c) <= P(box).rad, cooler = soin && low('cooler', c => rentre(c) && calm(P(cpu),c)) || low('cooler',rentre); if (!cooler) continue;
        const b = { case:box, motherboard:mb, cpu, cooler, ram, ssd, psu, gpu, fan }, n = Object.entries(b).reduce((n,[k,id]) => n+score(id,k),0)+(soin ? 1e6*(!calm(P(cpu),P(cooler))+!roomy(P(cpu),P(gpu),P(psu))) : 0);
        if (n < cost) { best = b; cost = n; }
      }
    }
  }
  return best;
}

const fade = () => { const b = $('pcinfoBody'), more = b.scrollHeight-b.clientHeight-b.scrollTop > 6; b.style.maskImage = more ? 'linear-gradient(#000 calc(100% - 3rem),transparent calc(100% - .4rem))' : ''; };

// order : { title, lines:[{ text, ok }], say, deal } ou null
// who : ouvre « Ce PC est pour qui ? », ou null (PC d'un client à réparer, aucune commande)
export function pcInfo(b, order, who=null) {
  fold(); $('pcinfoTog').textContent = order?.title || 'Ton PC'; /* « Ton PC » même pour le PC d'un client */ const box = $('pcinfoBody'), top = box.scrollTop; box.replaceChildren(price(b, order));
  if (who) { const x = el('button','who', order ? 'Changer de client' : 'C’est pour qui ?'); x.type = 'button'; x.onclick = who; box.append(x); }
  // Ce que veut le client vient juste après le prix : visible sans faire défiler
  if (order && (order.say || order.lines?.length)) {
    const h = el('div','ask');
    if (order.say) h.append(el('p','say',fr(`« ${order.say} »`)));
    (order.lines||[]).forEach(l => { const x = el('div','chk '+(l.ok?'ok':l.ok===false?'bad':'wait')); x.append(el('i'), el('span','',l.text)); h.append(x); });
    box.append(h);
  }
  box.append(...(isLap(b) ? [inside(b)] : [gauge(b), compat(b)]), prices(b, order?.deal, !!order?.deal && !order.title?.startsWith('Pour '))); box.scrollTop = top;
  box.onscroll = fade; requestAnimationFrame(fade); // la suite se devine : le bas s’efface tant qu’il reste à lire
}
