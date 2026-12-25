// Clients : demandes variées et toujours possibles, client fidèle qui fait évoluer son PC, soin du montage, écran de test
import test from 'node:test'; import assert from 'node:assert/strict';
import * as O from '../js/shop/orders.js'; import * as R from '../js/assembly/rules.js';
import { CATALOG, idsFor } from '../js/data/catalog.js'; import { TEMPLATES } from '../js/data/people.js'; import { newState, migrate, valid } from '../js/core/state.js';
const rng = (n=1) => () => (n = (n*48271)%2147483647)/2147483647, copy = x => JSON.parse(JSON.stringify(x)), ref = id => TEMPLATES.find(t => t.id===id).ref;
const swap = (b, id) => { const k = CATALOG[id].slot; b.panel = false; assert.ok(R.remove(b,k).ok); const r = R.install(b,id); assert.ok(r.ok,r.reason); b.parts[k].secured = true; for (const c of R.availableCables(b)) R.plug(b,c); };

test('chaque demande tirée est faisable avec le montage de référence, et rapporte', () => {
  const r = rng(7), s = newState(); s.stats.orders = 1; s.money = 1e6; s.rep = 500; s.up.luxe = 1; const seen = new Set();
  for (let i=0;i<4000;i++) { const o = O.newOrder(s,r), b = O.makeBuild(ref(o.tpl)); assert.ok(O.meets(o.need,b), `${o.tpl} ${JSON.stringify(o.need)}`); assert.ok(o.price > O.buyCost(b)+100); for (const x of O.checkNeeds(o.need)) assert.ok(x.text && !/undefined/.test(x.text)); seen.add(o.tpl+JSON.stringify(o.need)); }
  assert.ok(seen.size >= 35, `${seen.size} demandes différentes`);
});
test('jamais deux fois la même commande de suite, même livrée entre-temps ; ni la même panne', () => {
  const s = newState(), r = rng(3); let a, b; for (let i=0;i<200;i++) { const o = O.newOrder(s,r); assert.notEqual(o.tpl,a); a = o.tpl; const p = O.newRepair(s,r); assert.notEqual(p.fault,b); b = p.fault; }
});
test('une commande ne dépasse pas la caisse ; à sec, il reste la moins chère', () => {
  const r = rng(11), s = newState(); s.rep = 500; s.stock = {}; s.cases = [];
  for (const money of [1000,1500,3000]) { s.money = money; for (let i=0;i<200;i++) assert.ok(O.buyCost(O.makeBuild(ref(O.newOrder(s,r).tpl))) <= money); }
  s.money = -200; assert.ok(['student','office'].includes(O.newOrder(s,r).tpl));
  s.money = O.FLOOR+1; for (let i=0;i<200;i++) assert.ok(!/^bad|weakpsu/.test(O.newRepair(s,r).fault), 'panne impossible à payer');
});
test('garantie : jamais une pièce chère à tes frais, même sur un PC de luxe', () => {
  const r = rng(5), s = newState(); s.rep = 500; s.money = 1e6; const old = { name:'Inès', look:1, build:O.makeBuild(ref('lingot')) };
  for (let i=0;i<400;i++) { const o = O.newRepair(s,r,null,old), k = o.fault.startsWith('bad') && o.fault.slice(3); assert.ok(!k || CATALOG[o.build.parts[k].id].buy <= 110, o.fault); }
});
test('client fidèle : chaque amélioration proposée est possible, tient dans le budget et rapporte', () => {
  for (const t of TEMPLATES) for (const e of O.evolutions(O.makeBuild(t.ref))) {
    const s = newState(), b0 = O.makeBuild(t.ref); s.money = 1e6; let o; for (let i=1;i<60 && !o;i++) { s.sold = [{ name:'Léa', look:1, build:copy(b0) }]; const q = O.newRepair(s,rng(i*97),'upgrade'); if (JSON.stringify(q.build.want)===JSON.stringify(e.want)) o = q; }
    assert.ok(o, `${t.id} ${JSON.stringify(e.want)}`); const b = o.build; b.order = o.id; assert.equal(s.sold.length,0); assert.equal(o.name,'Léa'); assert.equal(R.diagnose(b).code,'want'); assert.match(o.say,/€ pour les pièces/);
    assert.deepEqual(O.wanted(b),e.ids); for (const id of e.ids) swap(b,id); const d = R.diagnose(b); assert.ok(d.ok, `${t.id} ${JSON.stringify(e)} → ${d.code}`); b.tested = true; assert.ok(O.ready(o,b));
    const x = O.bill(o,b); assert.equal(x.total, o.price+e.ids.reduce((n,id) => n+CATALOG[id].sell,0)); assert.ok(x.total-x.cost > o.price);
  }
});
test('client fidèle : au-delà de son budget, le reste est pour toi ; une pièce qui ne sert pas est au prix coûtant', () => {
  const s = newState(); s.money = 1e6; const mk = () => { let o; for (let i=1;!o;i++) { s.sold = [{ name:'Léa', look:1, build:O.makeBuild(ref('brand')) }]; const q = O.newUpgrade(s,rng(i*31)); if (q.build.want.fps) o = q; } return o; };
  const cher = mk(); swap(cher.build,'nvidor_80'); assert.ok(O.billed(cher.build) <= cher.build.budget);
  const o = mk(), g = O.evolutions(O.makeBuild(ref('brand'))).find(e => e.want.fps===o.build.want.fps).ids[0]; swap(o.build,g); const n = O.billed(o.build); swap(o.build,'sumsang_2t'); assert.equal(O.billed(o.build), Math.min(o.build.budget, n+CATALOG.sumsang_2t.buy));
  const seul = newState(); assert.equal(O.newUpgrade(seul),null); assert.notEqual(O.newRepair(seul,rng(2),'upgrade').fault,'upgrade'); // personne à faire revenir : une réparation normale
});
test('ce que le client emporte est propre : ni propriétaire, ni demande', () => {
  const b = O.makeBuild(ref('brand')); Object.assign(b,{ order:3, asked:3, want:{ fps:130 }, budget:600, aside:{ gpu:{ id:'nvidor_60', own:true } }, counted:1 }); b.parts.cpu.own = true; const x = O.souvenir(b,{ name:'Léa', look:1 });
  assert.ok(R.diagnose(x.build).ok); assert.ok(!/order|asked|want|budget|aside|own|counted/.test(JSON.stringify(x.build))); assert.equal(b.order,3);
});
test('le soin compte : plus de réputation, et pas de retour sous garantie', () => {
  const s = newState(), o = { kind:'build', price:900 }, bas = O.makeBuild(ref('student')), bon = O.makeBuild(ref('gamer')); assert.deepEqual(R.care(bas),{ cool:false, spare:true, clean:true }); assert.equal(O.bill(o,bon).rep-O.bill(o,bas).rep,2);
  const sale = { ...bon, dust:.4 }; assert.equal(O.bill({ kind:'repair', price:55 },bon).rep-O.bill({ kind:'repair', price:55 },sale).rep,2);
  s.goals = { sell:1, fix:1 }; s.day = 5; s.sold = [{ build:bon },{ build:bon },{ build:bas }]; const r = rng(9); let n = 0; for (let i=0;i<300;i++) for (const v of O.planDay(s,r)) if (v.t==='return') { n++; assert.equal(v.i,2); } assert.ok(n > 20);
  s.sold.pop(); for (let i=0;i<300;i++) assert.ok(!O.planDay(s,r).some(v => v.t==='return'));
});
test('exposer des PC et la devanture de luxe amènent du monde', () => {
  const mean = f => { const s = newState(), r = rng(21); s.goals = { sell:1, fix:1 }; f(s); let n = 0; for (let i=0;i<400;i++) n += O.planDay(s,r).filter(v => v.t==='buypc').length; return n/400; }, pc = () => ({ ...O.makeBuild(ref('gamer')), tested:true });
  const a = mean(() => {}), b = mean(s => s.win = [pc(),null]), c = mean(s => { s.win = [pc(),pc()]; s.deco = [1,2].map(uid => ({ uid, id:'table_pc', pc:pc() })); }); assert.ok(b > a+.8 && c > b+.8, `${a} ${b} ${c}`);
});
test('écran de test : les mesures suivent les pièces et trahissent la panne', () => {
  const b = O.makeBuild(ref('gamer')), S = R.sensors(b); assert.ok(S.gpu < 80 && S.watts===R.power(b).total && S.watts < S.safe); assert.ok(R.sensors(b,0).gpu < 45);
  const air = copy(b); delete air.cables.sysfan; assert.ok(R.sensors(air).gpu > S.gpu+25); const sale = copy(b); sale.dust = 1; assert.ok(R.sensors(sale).gpu > S.gpu+15);
  const juste = copy(b); juste.parts.psu.id = 'calme_450'; juste.parts.gpu.id = 'nvidor_80'; assert.ok(R.sensors(juste,.32).watts > R.sensors(juste).safe, 'la consommation passe la limite avant la coupure');
  for (const gpu of idsFor('gpu')) { const c = copy(b); c.parts.gpu.id = gpu; const g = R.sensors(c).gpu; assert.ok(g > 45 && g < 88, `${gpu} ${g}`); } assert.equal(R.sensors(R.newBuild()),null);
});
test('une ancienne partie gagne la mémoire des demandes sans rien perdre', () => {
  const s = newState(); delete s.recent; const lost = [], m = migrate(copy(s),lost); assert.deepEqual(m.recent,[]); assert.ok(valid(m)); assert.equal(lost.length,0);
  const t = newState(); t.shelf[0] = { ...O.makeBuild(ref('gamer')), want:'x', budget:3 }; assert.equal(migrate(t).shelf[0].want,undefined);
});
test('un PC mis en vitrine en pleine journée fait venir son acheteur le jour même, sans abus', () => {
  const s = newState(), pc = () => ({ ...O.makeBuild(ref('gamer')), tested:true }), n = () => s.today.list.filter(v => v.t==='buypc').length; s.today = { list:[], n:3 }; s.win = [pc(),pc()];
  O.lure(s); assert.equal(n(),0,'pas pendant les premières quêtes'); s.goals = { sell:1, fix:1 }; O.lure(s); assert.equal(n(),2); O.lure(s); assert.equal(n(),2);
  for (let i=0;i<9;i++) { s.today.list = []; O.lure(s); } assert.equal(s.today.lured,3); s.today = null; O.lure(s); assert.equal(s.today,null);
});
