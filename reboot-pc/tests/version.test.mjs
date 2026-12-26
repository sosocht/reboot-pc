import test from 'node:test'; import assert from 'node:assert/strict'; import { UPDATES, RELEASE } from '../js/data/version.js';
test('la version affichée suit la liste des grosses mises à jour', () => { assert.equal(RELEASE, `L${UPDATES.length}`); assert.equal(new Set(UPDATES).size, UPDATES.length); });
import { CATALOG } from '../js/data/catalog.js'; import { showcase } from '../js/shop/showcase.js'; import * as R from '../js/assembly/rules.js';
test('pièces de luxe : deux par rayon, plus chères que tout le reste, chacune dans un PC qui marche', () => {
  for (const slot of ['case','motherboard','cpu','cooler','ram','ssd','psu','gpu','fan']) { const L = Object.entries(CATALOG).filter(([,p]) => p.slot===slot), lux = L.filter(([,p]) => p.lux); assert.equal(lux.length,2,slot);
    const top = Math.max(...L.filter(([,p]) => !p.lux).map(([,p]) => p.buy)); for (const [id,p] of lux) { assert.ok(p.buy > top,`${id} ${p.buy} > ${top}`); const b = showcase(id); assert.ok(b && R.diagnose(b).ok,id); } }
  assert.ok(Object.values(CATALOG).some(p => p.slot==='gpu' && p.buy >= 5000 && p.buy <= 6000));
});
