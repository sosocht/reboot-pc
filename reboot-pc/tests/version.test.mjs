import test from 'node:test'; import assert from 'node:assert/strict'; import { UPDATES, RELEASE } from '../js/data/version.js';
test('la version affichée suit la liste des grosses mises à jour', () => { assert.equal(RELEASE, `L${UPDATES.length}`); assert.equal(new Set(UPDATES).size, UPDATES.length); });
