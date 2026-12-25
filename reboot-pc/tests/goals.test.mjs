import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs'; import { GOALS, early } from '../js/data/goals.js'; import { MEDALS } from '../js/data/medals.js';
import { newState, migrate } from '../js/core/state.js'; import * as R from '../js/assembly/rules.js'; import * as O from '../js/shop/orders.js';

// Même règle que main.js : on avance tant que l'étape courante est faite
const run = s => { for (const g of GOALS) { if (!s.goals[g.id]) { if (!g.done(s,R)) return g.id; s.goals[g.id] = 1; } } return null; };
const REF = ['zenix_h3','azuro_b660','intrel_i5','calme_slim','kingstar_d4','kingstar_500','calme_450','amdor_76','zenix_f120'];

test('une partie neuve se déroule étape par étape, sans en sauter', () => {
  const s = newState(), seen = [run(s)];
  const step = (f) => { f(); seen.push(run(s)); };
  step(() => s.power = true);
  step(() => s.door = true);
  step(() => s.build = R.newBuild('zenix_h3'));
  step(() => s.build = O.makeBuild(REF));
  step(() => s.build.tested = true);
  step(() => { s.shelf[0] = s.build; s.build = null; s.stats.built = 1; });
  step(() => { s.shelf[0] = null; s.stats.sold = 1; });
  step(() => s.stats.fixed = 1);
  step(() => s.up.clean = 1);
  step(() => { s.up.vitrine = 1; s.use.front = 'vitrine'; });
  step(() => s.stats.orders = 1);
  step(() => { s.deco.push({ uid:1, id:'stand_goods', x:0, z:0, r:0, items:[] }); s.stats.goods = 3; });
  step(() => s.up.wall_white = 1);
  step(() => s.win[0] = { tested:true });
  step(() => s.rep = O.STARS[2]);
  step(() => s.team.push({ role:'stock', wage:60 }));
  step(() => s.up.showroom = 1);
  step(() => s.deco.push(...[2,3,4].map(uid => ({ uid, id:'table_pc', x:0, z:0, r:0, pc:{ tested:true } }))));
  step(() => s.sold.push({ name:'Inès', build:O.makeBuild(['zenix_pano_w','azuro_x870','amdor_r7x3d','glacia_ice','corsaro_d5x','sumsang_2t','corsaro_1000','nvidor_80i','glacia_halo']) }));
  step(() => s.up.luxe = 1);
  step(() => s.rep = O.STARS[4]);
  for (const [id,n] of [['lapduo',2],['laphot',3],['lapmax',1],['lapruin',1],['lapchamp',1],['pcmess',1],['pclast',1]]) step(() => s.stats[id] = n);
  assert.deepEqual(seen, ['power','door','case','build','test','shelf','sell','fix','clean','vitrine','order','stand','paint','expo','stars','hire','showroom','salle','bijou','luxe','crown','lapduo','laphot','lapmax','lapruin','lapchamp','pcmess','pclast','legend']);
});

test('ancienne partie sans « deja » : elle se charge, aucun objectif perdu', () => {
  const old = JSON.parse(readFileSync(new URL('./partie-avancee.json', import.meta.url))), src = old.state || old, avant = Object.keys(src.goals); assert.equal(src.deja, undefined);
  const lost = [], s = migrate(JSON.parse(JSON.stringify(src)), lost); assert.deepEqual(lost, []); assert.deepEqual(s.deja, {});
  assert.deepEqual(Object.keys(s.goals), avant); assert.equal(run(s), run(JSON.parse(JSON.stringify(src))));
  for (const mal of [null, [], 'x', 3]) { const q = migrate({ ...JSON.parse(JSON.stringify(src)), deja:mal }); assert.doesNotThrow(() => early(q,R)); assert.deepEqual(Object.keys(q.goals), avant); }
});

test('réussi avant son tour : reste acquis', () => {
  const s = newState(); s.goals = { power:1, door:1, case:1, build:1, test:1, shelf:1, sell:1 }; s.win[0] = { tested:true }; early(s,R); s.win[0] = null;
  assert.equal(run(s), 'fix'); assert.ok(GOALS.find(g => g.id==='expo').done(s,R)); assert.ok(!GOALS.find(g => g.id==='salle').done(s,R));
});

test('un seul PC à monter avant de passer à autre chose', () => {
  const ids = GOALS.map(g => g.id);
  assert.equal(ids.indexOf('sell'), ids.indexOf('shelf')+1);
  assert.ok(!ids.slice(ids.indexOf('shelf')+1).some(id => ['case','build','test'].includes(id)));
});

test('une étape passée reste faite, et une ancienne partie ne recule pas', () => {
  const s = newState(); s.goals = { power:1, door:1, case:1, build:1, test:1, shelf:1 };
  for (const g of GOALS.slice(0,6)) assert.ok(g.done(s,R), g.id);
  assert.equal(run(s), 'sell');
  const old = newState(); old.power = true; old.stats.built = 2; assert.equal(run(old), 'sell');
});

test('textes courts, indices, avancement et repères', () => {
  class V3 { constructor(x,y,z) { this.x = x; this.y = y; this.z = z; } }
  const g = { state:newState(), player:{ pos:new V3(0,0,0) }, garage:{ fusePos:new V3(4.3,1.5,1.9) } };
  assert.equal(new Set(GOALS.map(o => o.id)).size, GOALS.length);
  for (const o of GOALS) {
    assert.ok(o.text.length <= 48, `${o.id} : texte trop long`); assert.ok(o.hint.length > 10, o.id);
    assert.ok(!/[—–]/.test(o.text+o.hint), o.id);
    const p = o.at(g); assert.ok(p === null || Number.isFinite(p.x+p.y+p.z), o.id);
    const sub = o.sub(g.state,R); assert.ok(sub === null || (sub.total > 0 && sub.done >= 0), o.id);
  }
});

test('succès : aucun au départ, chacun atteignable', () => {
  assert.ok(MEDALS.length >= 12 && MEDALS.length <= 20);
  assert.equal(new Set(MEDALS.map(m => m.id)).size, MEDALS.length);
  const fresh = newState(); for (const m of MEDALS) assert.equal(m.test(fresh), false, m.id);
  const s = newState(); Object.assign(s.stats, { built:10, fixed:20, orders:5, sold:25, goods:20, earned:50000, laps:5 }); s.goals.crown = s.goals.lapchamp = s.goals.pclast = 1;
  s.money = 10000; s.day = 8; s.rep = 1620; s.up.luxe = 1; s.team = [1,2,3]; s.win = [{},{}];
  s.deco = ['plant','cactus','rug','sofa','lamp','table_pc'].map((id,i) => ({ uid:i+1, id, x:0, z:0, r:0 })); s.deco[5].pc = {};
  for (const m of MEDALS) assert.equal(m.test(s), true, m.id);
});
