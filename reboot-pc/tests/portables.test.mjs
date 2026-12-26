// PC portables : déblocage par les quêtes, pannes, réparation avec les vraies règles, argent.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../js/assembly/rules.js'; import * as O from '../js/shop/orders.js';
import { newState, migrate } from '../js/core/state.js'; import { LAPFAULTS } from '../js/data/people.js'; import { CATALOG, idsFor, LAPTOP } from '../js/data/catalog.js'; import { GOALS, questNo } from '../js/data/goals.js';
const rng = n => () => (n = (n*16807)%2147483647)/2147483647, PIECE = { lapbadram:'lram', lapbat:'lbat', lapssd:'ssd', lapfan:'lfan', lapgpu:'lgpu' };
const pro = () => { const s = newState(); s.rep = 500; s.day = 9; s.money = 5000; for (const g of GOALS) if (g.id!=='legend') s.goals[g.id] = 1; return s; };
// La carte mère : tout sort d'abord, et tout revient
const carte = b => { assert.match(R.remove(b,'lmb').reason,/batterie.*ventilateur.*mémoire.*SSD/); for (const x of ['lbat','lfan','lgpu','lram','ssd']) assert.ok(R.remove(b,x).ok,x); assert.ok(R.remove(b,'lmb').ok); assert.match(R.slotReady(b,'lram').reason,/carte mère/); assert.match(R.applyPaste(b).reason,/carte mère/); assert.ok(R.install(b,'azuro_lmb').ok); for (const x of ['ssd','lram','lgpu','lfan','lbat']) { if (x==='lfan') assert.ok(R.applyPaste(b).ok); assert.ok(R.install(b,b.aside[x].id,true).ok,x); } for (const x of R.screwsOf(b)) b.parts[x].secured = true; };
test('un portable d’avant la carte mère la retrouve au chargement ; retirée exprès, elle ne revient pas', () => {
  const s = pro(), o = O.newLaptop(s,rng(3),'lapbat'), b = o.build; o.state = 'open'; b.order = o.id; o.build = null; s.orders.push(o); s.build = b; delete b.parts.lmb; const lost = [], m = migrate(JSON.parse(JSON.stringify(s)),lost); assert.deepEqual(lost,[]); assert.deepEqual(m.build.parts.lmb,{ id:'azuro_lmb', secured:true, own:true });
  const c = m.build; c.panel = false; for (const x of ['lbat','lfan','lgpu','lram','ssd','lmb']) assert.ok(R.remove(c,x).ok); const n = migrate(JSON.parse(JSON.stringify(m)),lost); assert.ok(!n.build.parts.lmb && n.build.aside.lmb); assert.deepEqual(lost,[]);
});
test('les pièces de portable restent sous cadenas jusqu’à la quête des 5 étoiles', () => {
  const s = pro(); delete s.goals.crown; for (const x of ['lmb','lbat','lfan','lgpu','lram','laptop']) for (const id of idsFor(x)) assert.ok(O.locked(s,id)); for (const id of ['kingstar_lap1','sumsang_lap2']) assert.ok(O.locked(s,id)); for (const id of [...idsFor('ssd'),...idsFor('motherboard')]) assert.ok(!O.locked(s,id)); assert.equal(questNo('crown'),21); s.goals.crown = 1; assert.ok(!O.locked(s,'azuro_lmb'));
});
test('aucun portable avant la dernière quête, même à 5 étoiles ; ensuite pour toujours', () => {
  const s = pro(), r = rng(7); delete s.goals.crown; assert.ok(!O.laps(s)); for (let i=0;i<300;i++) assert.ok(!O.planDay(s,r).some(v => v.fault==='lap')); assert.ok(!O.newRepair(s,r,'lap').fault.startsWith('lap'));
  s.goals.crown = 1; assert.ok(O.planDay(s,r).some(v => v.fault==='lap'),'le premier arrive dès le jour suivant'); s.rep = 0; assert.ok(O.laps(s)); assert.ok(O.newRepair(s,r,'lap').fault.startsWith('lap'));
});
test('chaque panne échoue au test, se répare, et rapporte', () => {
  for (const F of LAPFAULTS) for (let n=1;n<12;n++) {
    const s = pro(), o = O.newLaptop(s,rng(n*97),F.id), b = o.build; assert.equal(o.fault,F.id); assert.ok(R.isLap(b)); const d = R.diagnose(b); assert.equal(d.ok,false,F.id); assert.ok(d.symptom && d.hint && !/undefined/.test(d.symptom+d.hint),F.id);
    assert.ok(!R.remove(b,'lram').ok,'capot fermé'); b.panel = false; const k = PIECE[F.id]; if (F.id==='lapmb') { carte(b); b.panel = true; assert.ok(R.diagnose(b).ok); const x = O.bill(o,b); assert.ok(x.total-x.cost > 100); continue; }
    if (k) { const id = R.remove(b,k).id; assert.ok(R.install(b,id).ok); if (R.screwsOf(b).includes(k)) R.secure ? R.secure(b,k) : b.parts[k].secured = true; b.parts[k].secured = true; if (k==='lfan' && !b.paste) { R.remove(b,k); assert.ok(R.applyPaste(b).ok); R.install(b,id); b.parts[k].secured = true; } }
    else if (F.id==='lapram') R.reseat(b,'lram'); else if (F.id==='lapdust') { b.dust = 0; b.dusty = false; } else { const x = R.remove(b,'lfan'); assert.ok(R.applyPaste(b).ok); assert.ok(R.install(b,x.id,true).ok); b.parts.lfan.secured = true; }
    b.panel = true; const fin = R.diagnose(b); assert.ok(fin.ok,`${F.id} → ${fin.code}`); b.tested = true; const p = R.progress(b); assert.equal(p.done,p.total);
    const x = O.bill(o,b); assert.ok(x.total > x.cost && Number.isInteger(x.total),F.id);
  }
});
test('ses pièces ne vont que dans un portable, et il traverse la sauvegarde', () => {
  const s = pro(), o = O.newLaptop(s,rng(3)), b = o.build; b.panel = false; const gros = R.newBuild('zenix_h5');
  for (const x of ['lmb','lbat','lfan','lgpu','lram']) { assert.ok(idsFor(x).length); assert.equal(R.advise(gros,idsFor(x)[0]).level,'bad'); assert.equal(R.advise(b,idsFor(x)[0]).level,'ok'); }
  assert.equal(R.advise(b,idsFor('gpu')[0]).level,'bad'); assert.equal(R.advise(b,idsFor('ssd')[0]).level,'ok');
  o.state = 'open'; b.order = o.id; o.build = null; s.orders.push(o); s.build = b; const lost = [], m = migrate(JSON.parse(JSON.stringify(s)),lost); assert.deepEqual(lost,[]); assert.deepEqual(m.build,JSON.parse(JSON.stringify(b))); O.tidyOwners(m); assert.equal(m.build.order,o.id); assert.ok(!O.canAssign(m,m.build)); assert.ok(!O.onSale({ ...b, tested:true }));
  assert.ok(LAPTOP.every(x => b.parts[x]) && CATALOG[b.caseId].slot==='laptop');
});
// ---------- Portables montés par le joueur, et leur carte graphique
const { LAPITEMS, lapFor } = await import('../js/data/catalog.js'), { mille } = await import('../js/data/money.js');
const monte = (id, P) => { const b = R.newBuild(id); b.panel = false; for (const x of ['lmb','lgpu','lram','ssd']) { const r = R.install(b,P?.[x] || idsFor(x)[0]); assert.ok(r.ok,`${x} ${r.reason}`); } assert.ok(R.applyPaste(b).ok); for (const x of ['lfan','lbat']) assert.ok(R.install(b,idsFor(x)[0]).ok); for (const x of R.screwsOf(b)) b.parts[x].secured = true; b.panel = true; return b; };
test('chaque rayon a de quoi monter un portable : boîtiers, stockage, cartes graphiques', () => {
  const n = f => LAPITEMS.filter(f).length; assert.ok(n(id => CATALOG[id].slot==='laptop') >= 3); assert.ok(n(id => CATALOG[id].slot==='lgpu') >= 2); assert.ok(n(id => CATALOG[id].lap) >= 2); for (const id of LAPITEMS) assert.ok(CATALOG[id].sell > CATALOG[id].buy,id);
  assert.ok(!idsFor('ssd').some(id => CATALOG[id].lap)); assert.ok(lapFor('ssd').some(id => CATALOG[id].lap) && lapFor('ssd').includes('sumsang_1t'),'le portable prend les deux');
});
test('acheter un boîtier de portable, le monter, le vendre avec un bénéfice', () => {
  for (const id of idsFor('laptop')) { const s = pro(); s.money = 9000; assert.ok(O.buyPart(s,id).ok); O.unpack(s); assert.ok(s.cases.includes(id)); assert.ok(!s.stock[id]);
    const b = monte(id,{ lgpu:'nvidor_lg50', ssd:'sumsang_lap2' }), d = R.diagnose(b), p = R.progress(b); assert.ok(d.ok,d.code); assert.equal(d.fps,236); assert.equal(p.done,p.total); b.tested = true; assert.ok(O.onSale(b)); assert.ok(O.sellPrice(b) > O.buyCost(b)+60); assert.equal(O.canStore(s,b),'ok'); assert.ok(O.canExpose(s,b)); }
});
test('un portable monté ne prend jamais une commande de gros PC, et vide il retourne sur la palette', () => {
  const s = pro(), r = rng(5); let o; do o = O.newOrder(s,r); while (!o); o.state = 'open'; s.orders.push(o); const b = R.newBuild('lap_night'); assert.ok(!O.undecided(s,b) && !O.canAssign(s,b) && !O.assign(s,b,o.id)); assert.ok(!b.order); assert.ok(O.canPutCase(s,b)); assert.equal(O.canStore(s,b),'blank');
});
test('sans carte graphique : écran noir ; morte : des carrés à l’écran ; mal vissée : ça bouge', () => {
  const b = monte('lap_black'); b.parts.lgpu.secured = false; assert.equal(R.diagnose(b).code,'loose'); b.parts.lgpu = { id:'amdor_lg66', secured:true, bad:true }; assert.equal(R.diagnose(b).code,'badlgpu'); delete b.parts.lgpu; assert.equal(R.diagnose(b).code,'lgpu');
});
test('partie d’avant : le portable d’un client garde sa carte graphique, celui du joueur reste comme il l’a laissé', () => {
  const s = pro(), o = O.newLaptop(s,rng(3),'lapbat'), b = o.build; o.state = 'open'; b.order = o.id; o.build = null; s.orders.push(o); s.build = b; delete b.parts.lgpu; const vide = JSON.parse(JSON.stringify(b)); s.shelf[0] = null;
  const A = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(A.build.parts.lgpu,{ id:'amdor_lg66', secured:true, own:true }); A.build.parts.lbat = { id:'azuro_bat', secured:true }; A.build.dust = 0; A.build.dusty = false; assert.ok(R.diagnose(A.build).ok,'réparé, il redémarre');
  // démonté sur l'établi au moment de la mise à jour : elle attend à côté, avec ses autres pièces
  vide.panel = false; for (const x of ['lbat','lfan','lram','ssd','lmb']) assert.ok(R.remove(vide,x).ok,x); const D = migrate(JSON.parse(JSON.stringify({ ...s, build:vide }))); assert.ok(!D.build.parts.lgpu && D.build.aside.lgpu.own); assert.ok(R.install(D.build,D.build.aside.lmb.id,true).ok); assert.ok(R.install(D.build,'amdor_lg66',true).ok && D.build.parts.lgpu.own);
  const m = pro(); m.cases = ['zenix_h5','lap_silver']; m.build = R.newBuild('lap_silver'); const lost = [], M = migrate(JSON.parse(JSON.stringify(m)),lost); assert.deepEqual(lost,[]); assert.deepEqual(M.build.parts,{}); assert.deepEqual(M.cases,['zenix_h5','lap_silver']);
});
test('un portable vendu ne fait planter aucune journée : ni garantie, ni amélioration', () => {
  for (let n=1;n<200;n++) { const s = pro(), r = rng(n*31); s.sold = [O.souvenir(monte('lap_night'),{ name:'Zoé', look:0 })]; assert.ok(!O.planDay(s,r).some(v => v.t==='return')); const o = O.newRepair(s,r,null,s.sold[0]); assert.ok(o.kind==='repair' && !R.isLap(o.build)); assert.deepEqual(O.evolutions(s.sold[0].build),[]); assert.deepEqual(migrate(JSON.parse(JSON.stringify(s))).sold[0].build.parts,s.sold[0].build.parts); }
});
