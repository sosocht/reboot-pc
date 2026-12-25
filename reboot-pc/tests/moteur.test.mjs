// Moteur : parties gardées et navigateur qui refuse d'écrire.
import test from 'node:test'; import assert from 'node:assert';
const mem = {}; let full = false; globalThis.localStorage = { getItem:k => mem[k] ?? null, setItem:(k,v) => { if (full) throw Error('QuotaExceededError'); mem[k] = v; } }; globalThis.location = { search:'' }; globalThis.window = {};
const { SaveStore, keep } = await import('../js/core/save.js'), { newState } = await import('../js/core/state.js');
const game = (i, steps) => { const s = newState(); s.goals.power = 1; s.hist = [{ day:1, in:i, out:0 }]; s.day = 2; s.stats.tests = steps; s.savedAt = 1000+i; return s; };

test('huit parties déjà gardées, plus avancées : celle qu’on met de côté reste', () => {
  let L = []; for (let i=0;i<8;i++) L = keep(L, game(i, 50)); const mine = game(20, 1); L = keep(L, mine);
  assert.equal(L.length, 8); assert.ok(L.includes(mine));
});
test('stockage plein : keep le dit, pour que rien ne soit remplacé', () => {
  const a = new SaveStore(); assert.equal(a.keep(game(1, 1)), true); full = true;
  assert.equal(a.keep(game(2, 1)), false); assert.equal(a.keep(newState()), true, 'rien à garder');
  a.save(game(3, 1)); clearTimeout(a.timer); assert.equal(a.safe, false); full = false;
});
test('partie locale au texte abîmé : gardée telle quelle avant d’être remplacée', () => {
  mem['reboot-pc.save'] = '{"v":2,"money":12'; assert.equal(new SaveStore().local(), null); assert.equal(mem['reboot-pc.save.unread'], '{"v":2,"money":12');
});
