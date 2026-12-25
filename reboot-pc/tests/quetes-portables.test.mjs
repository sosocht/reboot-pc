// Dix étoiles et les cinq quêtes de portables : arrivée des clients, difficulté, réussite, sauvegarde.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../js/assembly/rules.js'; import * as O from '../js/shop/orders.js';
import { newState, migrate } from '../js/core/state.js'; import { QUESTS, LAPHARD } from '../js/data/people.js'; import { CATALOG } from '../js/data/catalog.js'; import { GOALS } from '../js/data/goals.js';
const rng = n => () => (n = (n*16807)%2147483647)/2147483647, Q = QUESTS.map(q => q.id);
const pro = (done=0) => { const s = newState(); s.rep = 430; s.day = 12; s.money = 5000; for (const g of GOALS) if (g.id!=='legend' && Q.indexOf(g.id) < done) s.goals[g.id] = 1; return s; };
// Répare comme un joueur : lit le test, change la pièce, remet de la pâte, visse
const swap = (b, k, id, own) => { const old = R.remove(b,k); assert.ok(old.ok,k); if (k==='lfan') assert.ok(R.applyPaste(b).ok); assert.ok(R.install(b,id||old.id,own).ok); b.parts[k].secured = true; };
function soigne(b) { const codes = []; for (let i=0;i<12;i++) { b.panel = true; const d = R.diagnose(b); if (d.ok) { b.tested = true; return codes; } codes.push(d.code); b.panel = false; const c = d.code;
  if (c==='badlbat') swap(b,'lbat'); else if (c==='lramloose') R.reseat(b,'lram'); else if (c==='badlram') swap(b,'lram'); else if (c==='badssd') swap(b,'ssd'); else if (c==='badlfan') swap(b,'lfan'); else if (c==='lpaste') swap(b,'lfan',null,true); else if (c==='dust') { b.dust = 0; b.dusty = false; } else if (c==='want') swap(b, R.lacks(b)==='gb' ? 'lram' : 'ssd', R.lacks(b)==='gb' ? 'cors_so32' : 'sumsang_2t'); else assert.fail(c); } assert.fail('pas réparé'); }
test('dix étoiles, chacune plus haute que la précédente ; une vieille partie garde les siennes', () => {
  assert.equal(O.MAX,10); for (let i=1;i<O.MAX;i++) assert.ok(O.STARS[i]>O.STARS[i-1]); for (const [rep,n] of [[0,1],[230,4],[420,5],[619,5],[620,6],[1620,10],[9999,10]]) assert.equal(O.level({ rep }),n);
});
test('chaque quête amène son client dès le lendemain, jamais plus que demandé', () => {
  Q.forEach((id,i) => { for (let k=1;k<60;k++) { const s = pro(i), L = O.planDay(s,rng(k*31)), n = L.filter(v => v.fault===id).length; assert.equal(O.quest(s).id,id); assert.equal(n,Math.min(2,QUESTS[i].n),id); assert.ok(L.filter(v => v.t!=='goods' && v.t!=='look').findIndex(v => v.fault===id) <= 3,`${id} passe tôt`); } });
  const s = pro(2); s.orders.push({ id:1, kind:'repair', fault:'lapmax', state:'open' }); assert.ok(!O.planDay(s,rng(5)).some(v => v.fault==='lapmax'),'déjà en cours');
  const p = pro(2); p.money = -900; assert.ok(!O.planDay(p,rng(5)).some(v => v.fault==='lapmax'),'pas assez d’argent'); assert.ok(O.questShort(p,'lapmax')>0);
  assert.equal(O.quest(pro(7)),null); assert.ok(!O.planDay(pro(7),rng(4)).some(v => Q.includes(v.fault)));
});
test('les portables difficiles : vraies pannes, réparables, bien payés, gardés dans la sauvegarde', () => {
  for (const F of LAPHARD) for (let k=1;k<40;k++) {
    const s = pro(Q.indexOf(F.id)), o = O.newRepair(s,rng(k*77),F.id), b = o.build; assert.equal(o.fault,F.id); assert.ok(O.questFits(s,F.id,o)); assert.ok(!/undefined|NaN/.test(JSON.stringify(o))); assert.equal(o.urgent,!!F.urgent);
    b.order = o.id; o.state = 'open'; o.build = null; s.orders.push(o); s.build = b; const lost = [], m = migrate(JSON.parse(JSON.stringify(s)),lost), c = m.build; assert.deepEqual(lost,[]); assert.deepEqual([c.want,c.keep,c.budget],[b.want,b.keep,b.budget]);
    const codes = soigne(c); assert.ok(codes.length >= (F.id==='lapruin' ? 4 : 2),`${F.id} : ${codes}`); const x = O.bill(o,c); assert.ok(x.total-x.cost >= 150,`${F.id} gagne ${x.total-x.cost}`); assert.ok(R.asks(c).every(a => a.ok===true)); if (F.want) assert.ok(O.billed(c) <= c.budget);
  }
});
test('le disque du chantier doit rester : un neuf est refusé, l’ancien se remet', () => {
  const s = pro(3), b = O.newRepair(s,rng(9),'lapruin').build; soigne(b); b.panel = false; swap(b,'ssd','sumsang_2t'); b.panel = true; const d = R.diagnose(b); assert.equal(d.code,'keep'); assert.ok(!b.tested); assert.equal(R.asks(b)[0].ok,false); b.panel = false; swap(b,'ssd','sumsang_1t',true); b.panel = true; assert.ok(R.diagnose(b).ok);
});
test('urgent : seul un portable rendu à temps compte', () => {
  const s = pro(1), o = O.newRepair(s,rng(3),'laphot'); assert.ok(o.urgent && o.fault.startsWith('lap') && O.questFits(s,'laphot',o)); o.state = 'open'; o.day = s.day; s.orders.push(o); O.endDay(s); assert.ok(o.late && !O.questFits(s,'laphot',o));
});
test('conseils : clairs à chaque moment', () => {
  const s = pro(2), g = GOALS.find(x => x.id==='lapmax'); g.done(s,R); assert.match(g.hint,/demain/); s.today = { list:[{ t:'repair', fault:'lapmax' }] }; assert.match(g.hint,/aujourd’hui/); s.orders.push({ id:4, name:'Lina', fault:'lapmax', state:'ready' }); assert.match(g.hint,/Lina/); s.orders = []; s.today = null; s.money = -900; assert.match(g.hint,/manque/);
});
