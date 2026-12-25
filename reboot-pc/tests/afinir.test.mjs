// Étagère des PC à finir et alerte de faillite.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../js/assembly/rules.js'; import * as O from '../js/shop/orders.js';
import { newState, migrate, WIP } from '../js/core/state.js'; import { UPGRADES } from '../js/data/upgrades.js'; import { TEMPLATES } from '../js/data/people.js';
const T = id => TEMPLATES.find(t => t.id===id), copy = x => JSON.parse(JSON.stringify(x)), begun = () => { const b = R.newBuild('zenix_h5'); b.panel = false; b.parts.motherboard = { id:'azuro_b650', secured:true }; return b; };
test('étagère : 690 €, à 3 étoiles ; on y pose un PC commencé, pas un boîtier vide ni un PC fini', () => {
  const U = UPGRADES.shelf_wip; assert.equal(U.price,690); assert.equal(U.lvl,3);
  const s = newState(), b = begun(); assert.ok(!O.canPark(s,b)); s.up.shelf_wip = 1; assert.ok(O.canPark(s,b)); assert.ok(!O.canPark(s,R.newBuild('zenix_h5')));
  const fini = O.makeBuild(T('student').ref); fini.tested = true; assert.ok(!O.canPark(s,fini));
  const o = { ...O.newOrder(s,Math.random), id:9, kind:'build', tpl:'gamer', need:T('gamer').need, name:'Léa', state:'open' }; s.orders.push(o); fini.order = fini.asked = 9; assert.equal(O.canPark(s,fini),O.canStore(s,fini)==='other');
});
test('un PC posé là garde son client et ses pièces, et une ancienne partie gagne les places vides', () => {
  const s = newState(); s.up.shelf_wip = 1; const o = { ...O.newOrder(s,Math.random), id:7, state:'open' }; s.orders.push(o); const b = begun(); b.order = b.asked = 7; s.wip[2] = b; b.aside = { ram:{ id:'corsaro_d5', own:true } };
  const lost = [], m = migrate(copy(s),lost); assert.deepEqual(lost,[]); assert.deepEqual(m.wip,copy(s.wip)); O.tidyOwners(m); assert.equal(m.wip[2].order,7); assert.ok(O.allPCs(m).includes(m.wip[2])); assert.ok(!O.waiting(m,begun()).some(x => x.id===7),'sa commande est déjà commencée');
  assert.ok(O.cancel(m,m.orders[0])); assert.equal(m.wip[2].order,undefined);
  const old = newState(); delete old.wip; const l2 = [], n = migrate(old,l2); assert.deepEqual(n.wip,Array(WIP).fill(null)); assert.deepEqual(l2,[]);
});
test('alerte : l’achat qui mène à la faillite du soir est annoncé avant, et seulement lui', () => {
  const s = newState(); s.up.vitrine = 1; s.team = [{ role:'tech', wage:120 }]; const soir = O.dueTonight(s); assert.ok(soir > 120);
  s.money = 300; const juste = 300-soir-O.FLOOR; assert.ok(O.risk(s,juste)); assert.ok(!O.risk(s,juste-1)); assert.ok(!O.risk(s)); s.money = O.FLOOR+soir; assert.ok(O.risk(s)); s.money++; assert.ok(!O.risk(s));
  s.money = O.FLOOR+soir; O.endDay(s); assert.ok(s.broke);
});
