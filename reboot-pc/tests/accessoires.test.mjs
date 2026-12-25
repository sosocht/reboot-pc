// Accessoires : chaque fiche est complète, a sa marque, son rayon et sa boîte, et un modèle existe pour sa famille.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { GOODS, ACC } from '../js/data/goods.js'; import { BRAND } from '../js/assembly/brands.js'; import * as O from '../js/shop/orders.js'; import { newState, migrate } from '../js/core/state.js';
const src = fs.readFileSync(new URL('../js/world/gadgets.js',import.meta.url),'utf8'), base = ['monitor','keyboard','mouse','headset','pad'];
test('chaque accessoire a tout ce qu’il faut pour être affiché, rangé et vendu', () => {
  for (const [id,p] of Object.entries(GOODS)) { assert.ok(BRAND[p.brand],`${id} : marque`); assert.ok(ACC.some(([k]) => k===p.rayon),`${id} : rayon`); assert.ok(p.box?.length===3 && p.box.every(x => x>.02 && x<.8),`${id} : boîte`); assert.ok(p.sell>p.buy && p.sell<=p.buy*2,`${id} : prix`); assert.ok(p.spec.length && p.spec.length<=2 && p.name.length<=20,`${id} : textes`); assert.ok(base.includes(p.cat) || new RegExp(`\\n  ${p.cat}\\(K,b,p\\)`).test(src),`${id} : modèle`); }
  for (const [k] of ACC) assert.ok(Object.values(GOODS).some(p => p.rayon===k && p.lvl===1),`rayon ${k} vide au début`);
});
test('les nouveaux accessoires s’achètent, se déballent, se rangent et restent dans la partie', () => {
  const s = newState(); s.money = 99999; for (const id in GOODS) assert.ok(O.buyPart(s,id,2).ok); O.unpack(s); for (const id in GOODS) assert.equal(s.goods[id],2);
  const d = { id:'stand_wall', uid:1, x:0, z:0, r:0 }; s.deco.push(d); assert.equal(O.restock(s,d,10),10); assert.equal(new Set(d.items).size,10,'dix articles différents'); const lost = [], m = migrate(JSON.parse(JSON.stringify(s)),lost); assert.deepEqual(lost,[]); assert.deepEqual(m.goods,s.goods);
});
