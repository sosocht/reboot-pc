// Partie abîmée : elle se charge, seul l'illisible part. Partie saine : rien ne bouge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newState, migrate, valid, progressOf } from '../js/core/state.js';
import { TEAM } from '../js/core/repair.js';

const advanced = () => JSON.parse(readFileSync(new URL('./partie-avancee.json', import.meta.url)));
const load = s => { const lost = []; return { s:migrate(s, lost), lost }; };

test('la partie avancée et une partie neuve ne perdent rien', () => {
  for (const before of [advanced(), newState()]) {
    const { s, lost } = load(structuredClone(before));
    assert.deepEqual(lost, []);
    for (const k of ['money','stock','cases','build','held','counter','shelf','win','sold','orders','deco','goods','up','use','hist','today','goals','stats','day','rep'])
      assert.deepEqual(s[k], before[k], k);
  }
});

test('pièce inconnue, null dans les listes : la partie se charge et garde le reste', () => {
  const b = advanced();
  b.stock.inconnue_x = 2; b.cases.push(null, 'boite_perdue'); b.box = [null, 'nvidor_60'];
  b.build.parts.gpu = { id:'gpu_du_futur', secured:true }; b.build.cables = { pcie:true };
  b.shelf = [null, 'texte', { caseId:'inconnu', parts:{ cpu:null, ram:{ id:'corsaro_d5', secured:true } } }];
  b.sold.push(null, { name:'X' }); b.orders.push(null, { id:99, kind:'build', tpl:'disparu' });
  b.deco.push(null, { uid:50, id:'meuble_perdu', x:0, z:0, r:0 }); b.deco[0].items[0] = 'objet_perdu';
  b.hist.push(null); b.book.list.push(null); b.today.list.push(null, { t:'?' }, { t:'pickup', id:99 }); b.team = [null, { role:'pirate' }];
  const { s, lost } = load(b);
  assert.ok(lost.length >= 15, lost.join());
  assert.equal(s.money, 3150); assert.equal(s.day, 4); assert.equal(s.stock.nvidor_80, 3);
  assert.deepEqual(s.cases, ['zenix_x9']); assert.deepEqual(s.box, ['nvidor_60']);
  assert.equal(s.build.parts.gpu, undefined); assert.equal(s.build.cables.pcie, undefined); assert.equal(s.build.parts.cpu.id, 'intrel_i5');
  assert.equal(s.shelf.length, 3); assert.equal(s.shelf[1], null); assert.equal(s.shelf[2].caseId, 'zenix_h5'); assert.deepEqual(Object.keys(s.shelf[2].parts), ['ram']);
  assert.equal(s.sold.length, 5); assert.equal(s.orders.length, advanced().orders.length); assert.equal(s.deco.length, 1); assert.equal(s.deco[0].items[0], null); assert.equal(s.deco[0].items[2], 'casque_g');
  assert.ok(valid(s)); assert.ok(progressOf(s) > 0);
  assert.deepEqual(load(structuredClone(s)).lost, [], 'une fois réparée, plus rien à retirer');
});

test('les rôles connus sont ceux de l’équipe', () => {
  const src = readFileSync(new URL('../js/shop/team.js', import.meta.url), 'utf8');
  const roles = [...src.slice(src.indexOf('export const ROLES'), src.indexOf('export class Team')).matchAll(/^ {2}(\w+):\{ label:/gm)].map(m => m[1]);
  assert.deepEqual(roles, TEAM);
});

test('copie intacte : gardée telle quelle, la première jamais jetée ; refusée, plus rien ne s’écrit par-dessus', async () => {
  const box = new Map(); let full = false;
  globalThis.location = { search:'' };
  globalThis.localStorage = { getItem:k => box.get(k) ?? null, setItem:(k,v) => { if (full) throw new Error('plein'); box.set(k, String(v)); }, removeItem:k => box.delete(k) };
  const { SaveStore } = await import('../js/core/save.js');
  const st = new SaveStore();
  for (const j of ['{"a":1}','{"a":2}','{"a":3}','{"a":4}','{"a":4}']) assert.ok(st.original(j));
  assert.deepEqual(JSON.parse(box.get('reboot-pc.save.original')), ['{"a":1}','{"a":3}','{"a":4}']);
  full = true; assert.equal(st.original('{"a":5}'), false); full = false;
  box.set('reboot-pc.save', 'original'); st.save(newState()); clearTimeout(st.timer);
  assert.equal(box.get('reboot-pc.save'), 'original'); assert.equal(st.safe, false);
});
