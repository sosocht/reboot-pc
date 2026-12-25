// Règles d'argent, de compatibilité et de commandes, vérifiées sur toutes les pièces
import test from 'node:test'; import assert from 'node:assert/strict';
import * as O from '../js/shop/orders.js'; import * as R from '../js/assembly/rules.js';
import { CATALOG, idsFor } from '../js/data/catalog.js'; import { GOODS } from '../js/data/goods.js'; import { TEMPLATES } from '../js/data/people.js';
import { newState, migrate } from '../js/core/state.js'; import { GOALS } from '../js/data/goals.js';
const open = (s, id) => { const o = O.newOrder(s,() => .3,id); o.state = 'open'; s.orders.push(o); return o; };

test('toutes les commandes en attente sont proposées au boîtier posé', () => {
  const s = newState(), style = open(s,'style'), student = open(s,'student');
  assert.deepEqual(O.waiting(s,R.newBuild('zenix_h5')), s.orders.filter(o => o===student || o===style)); // le jeu propose tout, le joueur choisit
  const seul = newState(), o = open(seul,'style'); assert.deepEqual(O.waiting(seul,R.newBuild('zenix_h5')), [o]); // rien d'autre : elle reste visible, avec « Il faut un autre boîtier »
});
test('conseil avant achat et test à l’écran disent la même chose sur l’alimentation et le refroidissement', () => {
  for (const cpu of idsFor('cpu')) for (const gpu of idsFor('gpu')) for (const psu of idsFor('psu')) {
    const am5 = CATALOG[cpu].socket==='AM5', b = O.makeBuild(['vertex_prisme', am5?'azuro_x870':'azuro_z890', cpu, 'glacia_violet', 'corsaro_d5x', 'sumsang_1t', 'corsaro_1600', 'amdor_76', 'zenix_f120']);
    const conseil = R.advise({ ...b, parts:{ ...b.parts, psu:{ id:psu }, gpu:undefined } }, gpu).level==='warn'; b.parts.psu = { id:psu, secured:true }; b.parts.gpu = { id:gpu, secured:true };
    assert.equal(R.diagnose(b).code==='watts', conseil, `${cpu} ${gpu} ${psu}`); assert.equal(R.power(b).total > R.power(b).safe, conseil);
  }
  for (const cpu of idsFor('cpu')) for (const c of idsFor('cooler')) assert.equal(CATALOG[c].cools < CATALOG[cpu].tdp*.75, Math.round(42+CATALOG[cpu].tdp/CATALOG[c].cools*38) > 95, `${cpu} ${c}`);
});
test('chaque article se revend plus cher qu’il ne coûte', () => { for (const [id,p] of Object.entries({ ...CATALOG, ...GOODS })) assert.ok(p.sell > p.buy, id); });
test('achats, loyer et salaires : la caisse suit exactement les Comptes', () => {
  const s = newState(); s.up.vitrine = 1; s.team = [{ role:'tech', wage:120 }]; O.addCart(s,'amdor_78',2); assert.ok(O.buyCart(s).ok); assert.equal(O.buyCart(s).ok,false); /* pas de double paiement */
  O.earn(s,930,'PC'); const rec = O.endDay(s); assert.equal(rec.out, 2*CATALOG.amdor_78.buy+45+120); assert.equal(s.money, 2000+rec.in-rec.out);
  s.money = 10; assert.ok(O.buyPart(s,'zenix_h3').ok); assert.ok(s.money<0,'un achat passe à découvert'); assert.ok(!s.broke);
  s.money = O.FLOOR+CATALOG.zenix_h3.buy; assert.equal(O.buyPart(s,'zenix_h3').ok,false,'un achat ne touche jamais le plafond'); s.money++; assert.ok(O.buyPart(s,'zenix_h3').ok); assert.equal(s.money,O.FLOOR+1); O.endDay(s); assert.ok(s.broke,'le loyer, si');
  s.broke = 0; s.money = O.FLOOR+1; assert.equal(O.buyPart(s,'zenix_h3').ok,false); O.addCart(s,'zenix_h3'); assert.equal(O.buyCart(s).ok,false); assert.equal(s.money,O.FLOOR+1);
});
test('chaque commande demande au moins une chose et ses pièces de référence laissent une marge', () => {
  for (const t of TEMPLATES) { const b = O.makeBuild(t.ref); assert.ok(Object.keys(t.need).length); assert.ok(O.meets(t.need,b), t.id); assert.ok(O.newOrder(newState(),() => .5,t.id).price >= O.buyCost(b)+150, t.id); }
});
test('PC prêt sur l’étagère : le conseil ne dit plus d’aller tester', () => {
  const g = GOALS.find(g => g.id==='fix'), s = newState(); g.done(s); assert.match(g.hint,/Teste d’abord/);
  s.orders.push({ name:'Rayan', state:'ready' }); g.done(s); assert.match(g.hint,/Rayan va repasser/);
});
test('étiquette de prix : « cher » puis « personne » suivent ce que les clients paient vraiment', () => {
  const s = newState(), b = O.makeBuild(TEMPLATES[0].ref), x = O.sellPrice(b); b.tested = true;
  for (let n=x; n<x*1.6; n+=5) { b.price = n; const m = O.priceMood(s,b,n), bas = O.tooDear(b,O.purse(s,() => 0)), haut = O.tooDear(b,O.purse(s,() => 1)); assert.equal(m, haut ? 2 : bas ? 1 : 0, `${n}`); }
});
test('ce qu’il faudra payer ce soir : loyer et salaires, renvoyés du jour compris', () => {
  const s = newState(); s.up.showroom = 1; s.team = [{ role:'seller', wage:70 }]; s.today = { list:[] }; O.parted(s,'tech',120); assert.equal(O.dueTonight(s),110+70+120); assert.equal(O.endDay(s).out,300);
});
test('annuler un montage accepté : le PC reste au joueur, un peu de réputation en moins, pas la réparation d’un client', () => {
  const s = newState(); s.rep = 40; const b = O.makeBuild(TEMPLATES[0].ref); b.order = 7; s.shelf[0] = b; const o = { id:7, kind:'build', state:'open', need:{} }, r = { id:8, kind:'repair' }; s.orders = [o,r]; s.today = { list:[{ t:'pickup', id:7 }] };
  assert.equal(O.cancel(s,r),false); assert.equal(O.cancel(s,o),true); assert.equal(s.shelf[0],b); assert.ok(!b.order); assert.deepEqual(s.orders,[r]); assert.equal(s.today.list.length,0); assert.equal(s.rep,40-O.CANCEL_REP); assert.equal(O.cancel(s,o),false);
});
test('renvoyé avant l’ouverture après avoir travaillé : sa journée est due ; sans avoir rien fait : non', () => {
  const s = newState(); O.parted(s,'tech',120); assert.equal(O.wagesDue(s),0); O.worked(s,'tech'); O.parted(s,'tech',120); assert.equal(O.wagesDue(s),120); O.endDay(s); assert.equal(O.wagesDue(s),0);
  const old = newState(); delete old.worked; assert.deepEqual(migrate(old).worked,{});
});
