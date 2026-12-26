// Panier de pièces : la même liste sur l'ordinateur et à l'établi.
import { CATALOG } from '../data/catalog.js';
import { GOODS } from '../data/goods.js';
import * as O from '../shop/orders.js';
import { el, eur } from './dom.js';
export const info = id => CATALOG[id] || GOODS[id];
// Deux mémoires portent le même nom : on écrit DDR4 ou DDR5 partout où la carte n'est pas montrée
export const label = p => p.slot==='ram' ? `${p.name} ${p.spec[0].split(' ')[0]}` : p.name;
// Après « Commander », le second clic d'un double clic ne doit rien déclencher sur l'écran qui suit
export const calm = () => { const stop = e => { if (e.isTrusted && e.detail) { e.stopPropagation(); e.preventDefault(); } }; addEventListener('click',stop,true); setTimeout(() => removeEventListener('click',stop,true),450); };
// Au doigt seulement : « Ajouter » devient « − 1 + » à la même place, le second toucher d'un double toucher en mettait deux au panier
export const calmDoigt = () => { if (globalThis.document?.documentElement.classList.contains('tactile')) calm(); };
// « Vider » se rattrape : le panier retiré est gardé le temps d’un clic
let kept = null;
export const nItems = n => `${n} article${n>1?'s':''}`;
// − 2 +
export function stepper(s, id, change) {
  const w = el('span','step'), n = s.cart[id]||0, p = info(id), b = (t,l,d) => { const x = el('button','',t); x.type = 'button'; x.setAttribute('aria-label',`${l} : ${label(p)}`); x.onclick = () => { O.addCart(s,id,d); change(); }; return x; };
  const plus = b('+','En ajouter un',1); if (n>=20) { plus.disabled = true; plus.title = '20 au maximum'; }
  w.append(b('−','En retirer un',-1), el('b','',String(n)), plus); return w;
}
// Barre « Panier » toujours visible sous la liste de pièces : le total est lisible d'un coup d'œil
export function cartBar(s, open) { const n = O.cartCount(s), b = el('button',`cartBar${n?' full':''}`); b.type = 'button'; b.append(el('span','','Panier'), el('small','',n ? nItems(n) : 'Vide')); if (n) b.append(el('b','price',eur(O.cartTotal(s))), el('em','','Voir')); b.onclick = open; return b; }
// Contenu du panier + total + commander. o : { thumb(id), change(), back(), done() }
export function cartView(s, o) {
  const total = O.cartTotal(s), box = el('div','cart'), ids = Object.keys(s.cart), miss = total-O.room(s), after = s.money-total; // le total d'abord : il écarte les articles disparus
  if (!ids.length) { box.classList.add('void'); const x = el('button','main','Voir les pièces'); x.type = 'button'; x.onclick = o.back; box.append(el('p','empty','Ton panier est vide.'), x); if (kept?.s===s) { const z = el('button','quiet','Remettre les articles'); z.type = 'button'; z.onclick = () => { calm(); for (const id in kept.cart) O.addCart(s,id,kept.cart[id]); kept = null; o.change(); }; box.append(z); } return box; }
  kept = null;
  const list = el('div','cartList');
  for (const id of ids) { const p = info(id), r = el('div','cartRow'), im = new Image(); r.dataset.id = id; im.src = o.thumb(id); im.alt = ''; const t = el('div','cartTx'); t.append(el('b','',p.name), el('small','',`${p.brand} · ${p.slot==='ram' ? `${p.spec[0].split(' ')[0]} · ` : ''}${eur(p.buy)}`)); const off = el('button','x drop'); off.type = 'button'; off.setAttribute('aria-label',`Retirer ${label(p)} du panier`); off.title = 'Retirer du panier'; off.onclick = () => { O.addCart(s,id,-s.cart[id]); o.change(); };
    r.append(im, t, stepper(s,id,o.change), el('strong','price',eur(p.buy*s.cart[id])), off); list.append(r); }
  const end = el('div','cartEnd'), sum = el('div','cartSum'), rest = el('p',miss>0||after<0?'rest no':'rest');
  sum.append(el('span','',`Total, ${nItems(O.cartCount(s))}`), el('strong','price xl',eur(total)));
  rest.append(el('span','',miss>0?'Il te manque':after<0?'Tu seras à découvert':'Il te restera'), el('b','',eur(miss>0?miss:after)));
  const row = el('div','cartGo'), go = el('button','main big','Commander'), bk = el('button','','Ajouter d’autres pièces'); go.type = bk.type = 'button'; go.disabled = miss>0; const soir = O.tonight(s)-total, risk = miss<=0 && O.risk(s,total), warn = risk && el('p','cartRisk',`Attention : ce soir, loyer et salaires payés, tu seras à ${eur(soir)}. Sous ${eur(O.FLOOR)}, c’est la faillite.`); if (warn) warn.setAttribute('role','alert'); let sure = !risk; /* achat qui mène à la faillite : il faut le confirmer */ go.onclick = () => { calm(); if (sure) return o.done(); sure = true; go.textContent = 'Commander quand même'; go.classList.add('danger'); }; bk.onclick = o.back; row.append(go,bk); if (ids.length>1) { const z = el('button','quiet','Vider le panier'); z.type = 'button'; z.onclick = () => { calm(); kept = { s, cart:{ ...s.cart } }; for (const id of ids) O.addCart(s,id,-s.cart[id]); o.change(); }; row.append(z); } end.append(sum,rest,warn || el('p','cartNote',miss>0||after<0 ? `Faillite à ${eur(O.FLOOR)}.` : 'Livraison immédiate, près de la porte.'),row); box.append(list,end); return box;
}
