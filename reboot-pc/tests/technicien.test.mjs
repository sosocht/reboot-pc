// Technicien : il finit aussi les PC posés sur l'étagère des PC à finir. team.js est chargé sans navigateur, le décor est remplacé par des doublures.
import test from 'node:test'; import assert from 'node:assert/strict'; import { registerHooks } from 'node:module';
import * as R from '../js/assembly/rules.js'; import * as O from '../js/shop/orders.js'; import { newState, migrate } from '../js/core/state.js'; import { TEMPLATES } from '../js/data/people.js'; import { CATALOG } from '../js/data/catalog.js';
const nope = 'const f = () => new Proxy(function(){}, { get:(t,k) => k==="then" ? undefined : k===Symbol.toPrimitive ? () => 0 : f(), apply:() => f(), construct:() => f() });';
const NOMS = { 'three':['Vector3','Quaternion','MeshStandardMaterial','Mesh','Group','Box3','Matrix4'], '../world/npc.js':['Person','drop'], '../world/garage.js':['COUNTER','SPOTS'], '../world/batch.js':['Batch','G','bake'], '../core/audio.js':['sfx'], '../core/assets.js':['here'], '../core/tween.js':['tween','ease'], '../world/moves.js':['putPath'], '../world/decor3d.js':['goodsBox','slotsOf'], '../assembly/pcview.js':['PCView'], '../assembly/models.js':['screwdriver'] };
registerHooks({
  resolve(spec, ctx, next) { return ctx.parentURL?.endsWith('/js/shop/team.js') && NOMS[spec] ? { url:'stub:'+spec, shortCircuit:true } : next(spec,ctx); },
  load(url, ctx, next) { return url.startsWith('stub:') ? { format:'module', shortCircuit:true, source:nope+NOMS[url.slice(5)].map(n => `export const ${n} = f();`).join('') } : next(url,ctx); },
});
const { Team } = await import('../js/shop/team.js');
const T = id => TEMPLATES.find(t => t.id===id), copy = x => JSON.parse(JSON.stringify(x));
const monde = () => { const s = newState(), dit = [], pcs = {}, eye = new Set(), g = { state:s, pcs, ui:{ say:t => dit.push(t) }, syncPCs(){}, pallet(){}, saveNow(){}, goals(){} }; s.up.shelf_wip = 1; s.money = 5000; s.team = [{ role:'tech', wage:120 }]; const t = Object.create(Team.prototype); t.shop = { g, eye }; if (!t.s) Object.defineProperty(t,'s',{ value:s }); return { s, g, t, dit, eye, pcs }; };
const commande = (s, id, tpl) => { const p = T(tpl), o = { ...O.newOrder(s,Math.random), id, kind:'build', tpl, need:p.need, name:'Léa', state:'open', price:2000 }; delete o.build; s.orders.push(o); return o; };
const debut = (tpl, n) => { const ref = T(tpl).ref, b = R.newBuild(ref[0]); b.panel = false; for (const id of ref.slice(1,n)) { const k = CATALOG[id].slot; if (k==='cooler') R.applyPaste(b); assert.ok(R.install(b,id).ok); b.parts[k].secured = true; } return b; };

test('réparation posée sur l’étagère à finir : le technicien la prend, la place se libère, le PC est réparé', () => {
  for (let i=0;i<4;i++) for (const tpl of ['ramloose','paste','badssd','badpsu','weakpsu','os']) {
    const { s, t, eye, pcs } = monde(), o = O.newRepair(s,Math.random,tpl); assert.equal(o.kind,'repair'); o.state = 'open'; const b = o.build; delete o.build; b.order = o.id; s.orders.push(o); s.wip[i] = b; pcs['r'+i] = { v:1 };
    const prix = t.quote(o), avant = s.money; assert.ok(Number.isFinite(prix)); t.give(o);
    assert.equal(s.wip[i],null); assert.ok(o.job && o.jobB===b && b.tested,tpl); assert.equal(s.money,avant-prix); assert.ok(eye.has('r'+i),'la place reste réservée tant qu’il n’a pas pris le PC'); assert.equal(t.src.k,'r'+i); assert.ok(!t.comptoir); assert.equal(O.allPCs(s).filter(x => x===b).length,1);
    const m = migrate(copy(s),[]); assert.ok(m.orders[0].jobB,'recharger pendant le travail ne perd rien');
  }
});
test('montage commencé : il garde les pièces posées, n’achète que le reste, et ne reprend pas un boîtier', () => {
  for (const tpl of ['student','gamer','office','streamer','creator']) for (const n of [2,4,6]) {
    const { s, t, pcs } = monde(), o = commande(s,9,tpl), ref = T(tpl).ref, b = debut(tpl,n); b.order = b.asked = 9; s.wip[1] = b; pcs.r1 = {}; s.cases = [ref[0]]; s.stock = {}; const fin = ref.at(-1); s.stock[fin] = 1;
    const reste = ref.slice(n).filter(id => id!==fin).reduce((x,id) => x+CATALOG[id].buy,0), avant = s.money, posees = Object.keys(b.parts);
    assert.equal(t.quote(o),reste,`${tpl} ${n}`); assert.deepEqual(Object.keys(b.parts),posees,'demander le prix ne change rien'); assert.equal(s.stock[fin],1); t.give(o);
    assert.ok(O.ready(o,o.jobB)); assert.equal(o.jobB,b); assert.equal(s.money,avant-reste); assert.equal(s.cases.length,1); assert.ok(!s.stock[fin]); assert.equal(s.wip[1],null); assert.deepEqual(b.deja.filter(k => b.parts[k]),posees);
  }
});
test('pièces qui ne vont pas avec la demande : il le dit, rien n’est payé ni pris', () => {
  const { s, t, dit } = monde(), o = commande(s,9,'elite'), b = debut('office',6); b.order = b.asked = 9; s.wip[0] = b; const avant = copy(b), m = s.money;
  assert.equal(t.quote(o),null); t.give(o); assert.ok(!o.job); assert.equal(s.money,m); assert.deepEqual(copy(s.wip[0]),avant); assert.equal(dit.length,1);
});
