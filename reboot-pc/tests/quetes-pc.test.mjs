// Les deux dernières quêtes : des PC fixes avec beaucoup de problèmes à la fois, dont des pièces qui ne vont pas ensemble.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../js/assembly/rules.js'; import * as O from '../js/shop/orders.js';
import { newState, migrate } from '../js/core/state.js'; import { QUESTS, PCHARD } from '../js/data/people.js'; import { CATALOG, idsFor } from '../js/data/catalog.js'; import { GOALS } from '../js/data/goals.js';
const rng = n => () => (n = (n*16807)%2147483647)/2147483647, Q = QUESTS.map(q => q.id);
const pro = id => { const s = newState(); s.rep = 1100; s.day = 20; s.money = 9000; for (const g of GOALS) if (g.id!=='legend' && Q.indexOf(g.id) < Q.indexOf(id)) s.goals[g.id] = 1; return s; };
const plugAll = b => { for (const c of R.availableCables(b)) R.plug(b,c); };
// Change une pièce comme au jeu : ce qui est posé dessus sort d'abord, puis revient
const swap = (b, k, id) => { const top = k==='cpu' ? ['cooler'] : [], old = b.parts[k].id; for (const x of [...top,k]) assert.ok(R.remove(b,x).ok,x); const r = R.install(b,id||old); assert.ok(r.ok,r.reason); b.parts[k].secured = true; if (k==='cooler' || top.length) b.paste || (k==='cooler' && (R.remove(b,'cooler'),0)); if (!b.paste) { if (b.parts.cooler) R.remove(b,'cooler'); assert.ok(R.applyPaste(b).ok); const c = k==='cooler' ? id : b.aside.cooler.id; assert.ok(R.install(b,c,k!=='cooler').ok); b.parts.cooler.secured = true; } plugAll(b); };
function soigne(b, plan) { const codes = []; for (let i=0;i<20;i++) { b.panel = true; const d = R.diagnose(b); assert.ok(d.ok || d.symptom && d.hint && !/undefined|NaN/.test(d.symptom+d.hint)); if (d.ok) { b.tested = true; return codes; } codes.push(d.code); b.panel = false; const c = d.code;
  if (['front','cpu','cpufan','airflow','power','gpu'].includes(c)) plugAll(b); else if (c==='ramloose') assert.ok(R.reseat(b,'ram').ok); else if (c==='gpuloose') assert.ok(R.reseat(b,'gpu').ok); else if (c==='loose') for (const x of R.NEEDS_SCREWS) b.parts[x].secured = true; else if (plan[c]) swap(b,...plan[c]); else assert.fail(c); } assert.fail(codes.join()); }
const PLAN = { pcmess:{ badpsu:['psu','calme_450'], paste:['cooler','calme_slim'], weakcooler:['cpu','intrel_i5'] }, pclast:{ ramtype:['ram','corsaro_d4'], paste:['cooler','calme_tower'], badssd:['ssd'], weakcooler:['cooler','calme_tower'], watts:['psu','corsaro_750'], want:['gpu','nvidor_80'] } };
test('sept quêtes après 5 étoiles, les deux dernières sur des PC fixes', () => { assert.deepEqual(Q,['lapduo','laphot','lapmax','lapruin','lapchamp','pcmess','pclast']); assert.deepEqual(GOALS.map(g => g.id).slice(21,28),Q); assert.equal(GOALS.length,29); });
test('beaucoup de pannes sur le même PC, toutes réparables, bien payées, gardées dans la sauvegarde', () => {
  for (const F of PCHARD) for (let k=1;k<30;k++) { const s = pro(F.id); assert.ok(O.planDay(s,rng(k*31)).some(v => v.fault===F.id)); const o = O.newRepair(s,rng(k*77),F.id), b = o.build; assert.equal(o.fault,F.id); assert.ok(!R.isLap(b) && O.master(o) && O.questFits(s,F.id,o)); assert.ok(!/undefined|NaN/.test(JSON.stringify(o)));
    b.order = o.id; o.state = 'open'; o.build = null; s.orders.push(o); s.build = b; const lost = [], m = migrate(JSON.parse(JSON.stringify(s)),lost), c = m.build; assert.deepEqual(lost,[]); assert.deepEqual(c,JSON.parse(JSON.stringify(b)));
    const codes = soigne(c,PLAN[F.id]); assert.ok(new Set(codes).size >= 5 && F.bad.length+F.off.length >= 7,`${F.id} : ${codes}`); const x = O.bill(o,c); assert.ok(x.total-x.cost >= 350,`${F.id} gagne ${x.total-x.cost}`); assert.ok(R.asks(c).every(a => a.ok)); if (F.want) assert.ok(O.billed(c) <= c.budget); if (k===1) console.log(F.id,codes.join(' '),x); }
});
test('petit boîtier : aucun ventirad ne suffit, il faut un autre processeur', () => {
  const b = O.newRepair(pro('pcmess'),rng(5),'pcmess').build; b.panel = false; const strong = idsFor('cooler').filter(id => CATALOG[id].cools >= 125*.75); assert.ok(strong.every(id => R.advise(b,id).level==='bad')); assert.equal(R.advise(b,'intrel_i5').level,'ok');
});
test('barrettes du mauvais type : elles refusent de s’enfoncer ; une autre carte mère marche aussi', () => {
  const b = O.newRepair(pro('pclast'),rng(5),'pclast').build; b.panel = false; assert.equal(R.asks(b)[0].ok,null,'32 Go, mais pas du bon type'); assert.match(R.reseat(b,'ram').reason,/DDR5, carte mère DDR4/); assert.ok(b.parts.ram.loose); R.remove(b,'ram'); assert.match(R.canInstall(b,'corsaro_d5').reason,/encoche/);
  for (const id of ['nvidor_90','nvidor_80i','amdor_98']) assert.match(R.advise(b,id).text,/Trop longue/);
  const c = O.newRepair(pro('pclast'),rng(5),'pclast').build; soigne(c,{ ...PLAN.pclast, ramtype:['ram','corsaro_d4'] }); assert.ok(R.works(c,'ram',{ id:'corsaro_d4' }) && !R.works(c,'ram',{ id:'corsaro_d5' }) && !R.works(c,'psu',{ id:'calme_450' }) && !R.works(c,'cooler',{ id:'calme_slim' }));
});
test('pas assez d’argent pour les pièces : le client attend', () => { const s = pro('pclast'); s.money = -500; assert.ok(O.questShort(s,'pclast') > 0); assert.ok(!O.planDay(s,rng(3)).some(v => v.fault==='pclast')); assert.notEqual(O.newRepair(s,rng(3),'pclast').fault,'pclast'); });
