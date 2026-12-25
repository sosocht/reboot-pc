import test from 'node:test'; import assert from 'node:assert/strict';
import { CATALOG } from '../js/data/catalog.js'; import { showcase } from '../js/shop/showcase.js'; import * as R from '../js/assembly/rules.js';
test('chaque pièce a un PC complet et qui marche où la montrer', () => {
  for (const id in CATALOG) { const b = showcase(id); assert.ok(b, id); assert.ok(b.caseId === id || Object.values(b.parts).some(p => p.id === id), id); assert.ok(R.diagnose(b).ok, id); assert.equal(R.partsOf(b).every(s => b.parts[s]), true, id); }
});
