// Partie abîmée : on retire seulement ce qui ne peut pas être lu (pièce ou meuble inconnu, case vide dans une liste),
// pour que le reste se charge. Une partie saine n'est pas touchée. Aucun nom de champ ni format ne change.
import { CATALOG, CABLES, isCase } from '../data/catalog.js';
import { GOODS } from '../data/goods.js';
import { DECOR } from '../data/decor.js';
import { TEMPLATES } from '../data/people.js';
import { partsOf, isLap } from '../assembly/rules.js';

export const TEAM = ['seller','stock','tech']; // les rôles de shop/team.js (vérifié par un test)
const VISITS = ['order','repair','buypc','return','goods','look','pickup'];
const obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const has = (table, id) => typeof id === 'string' && Object.hasOwn(table, id);
const item = id => has(CATALOG,id) || has(GOODS,id);

// lost : reçoit le nom de chaque chose retirée ou remplacée
export function repair(s, lost=[]) {
  const drop = what => { lost.push(what); return false; };
  const list = (L, ok, what) => L.filter(x => ok(x) || drop(what));
  const table = (T, ok, what) => { for (const [k,v] of Object.entries(T)) if (!ok(k,v)) { delete T[k]; if (v !== 0) lost.push(what); } };
  // un PC : null s'il n'en reste rien de lisible
  const pc = b => {
    if (b === null || b === undefined) return null;
    if (!obj(b)) { drop('PC'); return null; }
    if (CATALOG[b.caseId]?.slot !== 'case' && !isLap(b)) { drop('boîtier'); b.caseId = 'zenix_h5'; }
    if (!obj(b.parts)) { if (b.parts !== undefined) drop('PC'); b.parts = {}; }
    if (!obj(b.cables)) b.cables = {};
    let gone = false;
    for (const [k,p] of Object.entries(b.parts)) if (!partsOf(b).includes(k) || !has(CATALOG,p?.id) || CATALOG[p.id].slot !== k) { delete b.parts[k]; gone = true; drop('pièce'); }
    if (b.aside !== undefined) { if (obj(b.aside)) table(b.aside, (k,p) => has(CATALOG,p?.id) && CATALOG[p.id].slot === k, 'pièce'); else { delete b.aside; drop('pièce'); } }
    for (const c of Object.keys(b.cables)) if (!has(CABLES,c) || gone && !CABLES[c].needs.every(n => b.parts[n])) delete b.cables[c];
    // portable d'un client d'avant la carte mère, puis d'avant la carte graphique qui se changent : elles sont déjà dedans (ou à côté, s'il est démonté). Celui que le joueur monte lui-même n'a aucune pièce à lui : on n'y ajoute rien
    if (isLap(b) && (b.order || b.want || Object.values(b.parts).some(p => p.own) || Object.keys(b.aside||{}).length)) {
      if (!b.parts.lmb && !b.aside?.lmb) b.parts.lmb = { id:'azuro_lmb', secured:true, own:true };
      if (!b.parts.lgpu && !b.aside?.lgpu) { if (b.parts.lmb) b.parts.lgpu = { id:'amdor_lg66', secured:true, own:true }; else (b.aside ??= {}).lgpu = { id:'amdor_lg66', secured:false, loose:false, own:true }; }
    }
    if (gone) b.tested = false;
    if (b.want !== undefined && !(obj(b.want) && Object.values(b.want).every(Number.isFinite))) { delete b.want; delete b.budget; drop('demande'); }
    if (b.keep !== undefined && !partsOf(b).includes(b.keep)) { delete b.keep; drop('demande'); }
    return b;
  };
  const order = o => obj(o) && (o.kind !== 'build' || TEMPLATES.some(t => t.id === o.tpl));
  const job = o => { if (o.build) o.build = pc(o.build); if (o.jobB) o.jobB = pc(o.jobB); if (o.job !== undefined && o.kind === 'build' && !o.jobB) delete o.job; return o; };

  table(s.stock, (k,n) => has(CATALOG,k) && Number.isFinite(n), 'pièce en stock');
  table(s.goods, (k,n) => has(GOODS,k) && Number.isFinite(n), 'accessoire');
  table(s.cart, (k,n) => item(k) && Number.isFinite(n), 'article du panier'); // travaux ou repères d'achat inconnus : sans effet, on les laisse
  s.cases = list(s.cases, isCase, 'boîtier');
  s.box = list(s.box, item, 'article livré');
  for (const k of ['build','held','counter']) s[k] = pc(s[k]);
  s.shelf = s.shelf.map(pc); s.win = s.win.map(pc); s.wip = s.wip.map(pc); // les places restent à leur rang
  s.sold = list(s.sold, x => obj(x) && obj(x.build), 'PC vendu'); for (const x of s.sold) x.build = pc(x.build);
  s.orders = list(s.orders, order, 'commande').map(job);
  s.team = list(s.team, t => obj(t) && TEAM.includes(t.role), 'employé');
  s.deco = list(s.deco, d => obj(d) && has(DECOR,d.id) && [d.x,d.z,d.r].every(Number.isFinite), 'meuble');
  for (const d of s.deco) {
    if (d.items !== undefined && !Array.isArray(d.items)) { delete d.items; drop('présentoir'); }
    d.items?.forEach((id,i) => { if (id !== null && !has(GOODS,id)) { d.items[i] = null; drop('accessoire'); } });
    if (d.pc) d.pc = pc(d.pc);
  }
  s.recent = list(s.recent, n => typeof n === 'string', 'souvenir'); s.hist = list(s.hist, obj, 'journée passée'); s.seen !== undefined && (s.seen = Array.isArray(s.seen) ? list(s.seen, n => typeof n === 'string', 'prénom') : []);
  if (s.book.list !== undefined && !Array.isArray(s.book.list)) drop('comptes du jour'); if (!Array.isArray(s.book.list)) s.book.list = [];
  s.book.list = list(s.book.list, obj, 'ligne de compte');
  if (s.today) {
    if (s.today.list !== undefined && !Array.isArray(s.today.list)) drop('visites du jour'); if (!Array.isArray(s.today.list)) s.today.list = [];
    s.today.list = list(s.today.list, v => obj(v) && VISITS.includes(v.t) && (v.o === undefined || order(v.o)) && (v.t !== 'pickup' || s.orders.some(o => o.id === v.id)), 'visite');
    for (const v of s.today.list) if (v.o) job(v.o);
  }
  for (const [k,n] of Object.entries(s.stats)) if (!Number.isFinite(n)) { delete s.stats[k]; drop('compteur'); }
  if (s.radio.st !== undefined && ![0,1,2,3].includes(s.radio.st)) s.radio.st = 0;
  return lost;
}
