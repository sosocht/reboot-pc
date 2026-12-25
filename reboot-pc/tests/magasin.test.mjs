// Magasin : quitter ou recharger au milieu d'une animation ne doit rien perdre ni doubler.
// shop.js est chargé sans navigateur : le décor, les personnages et le son sont remplacés par des doublures.
import test from 'node:test'; import assert from 'node:assert/strict'; import { registerHooks } from 'node:module';
import { newState } from '../js/core/state.js'; import * as O from '../js/shop/orders.js'; import { TEMPLATES } from '../js/data/people.js';

const nope = 'const f = () => new Proxy(function(){}, { get:(t,k) => k==="then" ? undefined : k===Symbol.toPrimitive ? () => 0 : f(), apply:() => f(), construct:() => f() });';
const STUBS = {
  'three':'export class Vector3 { constructor(x=0,y=0,z=0){ this.x=x; this.y=y; this.z=z; } clone(){ return new Vector3(this.x,this.y,this.z); } setY(y){ this.y=y; return this; } applyQuaternion(){ return this; } dot(v){ return this.x*v.x+this.y*v.y+this.z*v.z; } set(x,y,z){ this.x=x; this.y=y; this.z=z; return this; } }; export class Quaternion { setFromAxisAngle() { return this; } }; export class Group { constructor(){ this.position={ set(){} }; this.rotation={}; } add(){} }',
  '../world/tag.js':'export const TAG_AT = null;',
  '../world/npc.js':'export const Person = f(), drop = () => {};',
  '../world/street.js':'export const Street = f();',
  '../world/nav.js':'export const Nav = f();',
  '../world/garage.js':'const p = () => ({ clone:() => ({ setY:() => ({}) }) }); const wip = [p(),p(),p(),p()]; export const COUNTER = { x:2.2, z:1.3, y:.98, client:[1.42,1.3,1.57], pc:p(), till:{ x:2.2, z:1.78, clone:() => ({ setY:() => ({}) }) } }, SPOTS = { wip, cases:[0,{}], box:{} }, BENCH = { screen:p() };',
  '../assembly/pcview.js':'export const PCView = f();',
  '../world/batch.js':'export const bake = f();',
  '../world/decor3d.js':'export const slotsOf = () => [[0,.9,0]]; export const goodsBox = () => ({ scale:{ setScalar(){} }, userData:{ size:[.2,.2,.1] }, position:{ set(){} } });',
  '../player/looks.js':'export const randomLook = () => ({}), warm = () => {};',
  '../core/assets.js':'export const personTextures = f(), everyone = () => true, here = () => true;',
  '../core/audio.js':'export const sfx = new Proxy({}, { get:() => () => {} });',
  '../core/tween.js':'export const tween = () => Promise.resolve(), ease = {};',
  '../world/moves.js':'export const putPath = () => {}; export const takePath = () => {};',
  './team.js':'export const Team = f(); export const ROLES = {};',
};
registerHooks({
  resolve(spec, ctx, next) { return ctx.parentURL?.endsWith('/js/shop/shop.js') && STUBS[spec] ? { url:'stub:'+spec, shortCircuit:true } : next(spec,ctx); },
  load(url, ctx, next) { return url.startsWith('stub:') ? { format:'module', shortCircuit:true, source:nope+STUBS[url.slice(5)] } : next(url,ctx); },
});
const { Shop } = await import('../js/shop/shop.js');

const never = () => new Promise(() => {}), tick = () => new Promise(r => setImmediate(r)), copy = x => JSON.parse(JSON.stringify(x));
const state = () => { const s = newState(); s.goals = { shelf:1, sell:1, fix:1 }; s.door = true; s.power = true; return s; };
// Un magasin sans décor : le personnage arrive tout de suite, son geste de paiement ne finit jamais (la partie est quittée là)
function shop(s, answer) {
  const p = { pos:{ x:0, z:0 }, look() {}, say() {}, take() {}, slide() {}, bend() {}, hug() {}, settled:() => true, t0:null, reach:() => p.reaches?.() || never(), qh:null };
  const g = { state:s, order:b => s.orders.find(o => o.id===b?.order), goals() {}, saveNow() {}, gain() {}, receipt() {}, showItems() {}, goodsPic() {}, garage:{ shelfSpots:[0,1,2,3,4,5], colliders:[] }, scene:{ add() {} }, pcs:{}, ui:{ say(t) { g.said = t; } }, dayEnd() {}, useDoor:never };
  const sh = Object.create(Shop.prototype); Object.assign(sh, { g, people:[], props:new Set(), team:{ people:[], put:async () => {} }, eye:new Set(), tk:1, person:() => p, enter:async () => {}, toCounter:async () => {}, turnAt:async () => {}, wait:async () => {}, until:async f => f() ? undefined : never(), leave:never, need:async () => answer(), handOver:never, someone:() => 1 });
  return { sh, g, p };
}

test('retrait : la commande est finie et payée avant l’animation', async () => {
  const s = state(), t = TEMPLATES[0], b = O.makeBuild(t.ref); b.order = 1; b.tested = true; const o = { id:1, kind:'build', tpl:t.id, name:'Léa', look:3, price:900, state:'ready', need:t.need||{} }; s.orders = [o]; s.counter = b;
  const before = s.money, { sh } = shop(s, () => { s.counter = null; return [b,{}]; }); sh.v_pickup({ t:'pickup', id:1 }, () => true); await tick();
  assert.equal(s.orders.length, 0); assert.ok(s.money > before); assert.equal(s.stats.orders, 1); assert.equal(s.counter, null);
});

test('rayon : rechargé pendant que le client porte l’article, puis pendant le paiement', async () => {
  const s = state(); s.deco = [{ uid:1, id:'stand_goods', x:0, z:0, r:0, items:['souris_g'] }]; s.goods = {};
  const count = x => (x.goods.souris_g||0) + x.deco[0].items.filter(Boolean).length;
  const v = { t:'goods' }, a = shop(s, never); a.p.reaches = async () => {}; a.sh.v_goods(v, () => true); await tick();
  assert.equal(s.deco[0].items[0], null); assert.equal(v.took, 'souris_g');
  // recharge : l'article revient en réserve, rien de perdu ni doublé
  const s2 = copy(s), v2 = copy(v); shop(s2, never).sh.v_goods(v2, () => true); await tick(); assert.equal(count(s2), 1);
  // il paie, et on quitte pendant le geste de carte
  const s3 = state(); s3.deco = [{ uid:1, id:'stand_goods', x:0, z:0, r:0, items:['souris_g'] }]; s3.goods = {};
  const v3 = { t:'goods' }, c = shop(s3, () => [true]); c.p.reaches = never; /* le seul bras tendu est celui de la carte */ const before = s3.money; c.sh.v_goods(v3, () => true); await tick();
  assert.ok(s3.money > before); assert.ok(v3.done); assert.equal(count(s3), 0);
  const money = s3.money, s4 = copy(s3); await shop(s4, () => [true]).sh.visit(copy(v3), () => true); assert.equal(s4.money, money); assert.equal(count(s4), 0);
});

test('indice : PC pas testé et établi pris', () => {
  const s = state(), b = O.makeBuild(TEMPLATES[0].ref); b.tested = false; s.held = b; s.build = O.makeBuild(TEMPLATES[0].ref);
  const hint = () => shop(s).sh.hint();
  assert.equal(hint().text, 'Échange-le avec celui de l’établi');
  s.orders = [{ id:1, kind:'repair', name:'Léa' }]; b.order = 1; assert.equal(hint().text, 'Range ce PC, l’établi est pris');
  s.shelf = s.shelf.map(() => ({ parts:{}, tested:true })); assert.equal(hint().text, 'Échange-le avec celui de l’établi');
});

test('indice : présentoir vide, avec puis sans réserve', () => {
  const s = state(), hint = () => shop(s).sh.hint(); s.today = { list:[{ t:'look' }], n:0 }; s.goods = {}; s.deco = [{ uid:1, id:'stand_goods', x:0, z:0, r:0, items:[null] }];
  assert.equal(hint().text, 'Présentoir vide'); s.goods = { souris_g:2 }; assert.equal(hint().text, 'Remplis le présentoir'); s.deco[0].items[0] = 'souris_g'; assert.equal(hint(), null);
});

test('paiement : l’argent est noté tout de suite, le compteur attend la carte', async () => {
  const s = state(), { sh, g, p } = shop(s), seen = []; let bip; sh.wait = () => new Promise(r => bip = r); p.reach = async () => {}; g.hud = () => {}; g.gain = () => seen.push(sh.enRoute); const m = s.money;
  const done = sh.cash(p,100,'PC vendu'); assert.equal(s.money,m+100); assert.equal(sh.enRoute,100); bip(); await tick(); assert.equal(sh.enRoute,100); bip(); await done; assert.deepEqual(seen,[0]);
  const parti = shop(state()); parti.p.reach = async () => {}; parti.sh.enRoute = 0; parti.p.gone = true; await parti.sh.cash(parti.p,50,'PC vendu'); assert.equal(parti.sh.enRoute,0);
});

test('fermeture : un client encore dehors est annulé, un client dedans retient le rideau', async () => {
  const person = z => ({ pos:{ x:-.6, z }, removed:false, remove() { this.gone = this.removed = true; } });
  const s = state(), a = shop(s), inside = person(2); a.sh.people = [inside]; a.g.useDoor = async () => {}; await a.sh.close(); assert.equal(s.door, true); assert.match(a.g.said, /client/);
  a.g.useDoor = never; const day = s.day, out = person(5.5); a.sh.people = [out]; a.sh.close(); await tick(); assert.ok(out.removed); assert.equal(a.sh.people.length, 0); assert.equal(s.door, false); assert.equal(s.day, day+1); // journée close avant la fin du rideau
});

test('retrait d’un PC introuvable : personne ne vient attendre pour rien', async () => {
  const s = state(); s.orders = [{ id:1, kind:'build', state:'ready', name:'Léa' }, { id:2, kind:'repair', state:'ready', name:'Hugo' }]; const { sh } = shop(s);
  await sh.v_pickup({ id:1 }, () => true); await sh.v_pickup({ id:2 }, () => true); assert.deepEqual(s.orders.map(o => [o.id,o.state]), [[1,'open']]);
});

test('porte : un client qui arrive empêche de fermer', async () => {
  const s = state(), { sh, g } = shop(s); sh.people = [{ pos:{ x:-.6, z:5 }, leaving:false }]; await sh.door(); assert.equal(s.door, true); assert.equal(g.said, 'Pas encore : un client arrive. Plus personne d’autre n’entrera.'); assert.ok(sh.lastCall);
});

test('rayon : présentoir revendu pendant que le client regarde, rien ne sort du stock', async () => {
  const s = state(); s.deco = [{ uid:1, id:'stand_goods', x:0, z:0, r:0, items:['souris_g'] }]; const a = shop(s), v = { t:'goods' }; let left = false;
  a.sh.wait = async () => { s.deco = []; }; a.sh.leave = async () => { left = true; }; await a.sh.v_goods(v, () => true); assert.ok(left); assert.equal(v.took, undefined);
});

test('indice : PC monté à tester sur l’étagère', () => {
  const s = state(), b = O.makeBuild(TEMPLATES[0].ref); b.tested = false; b.order = 1; s.shelf[0] = b; s.orders = [{ id:1, kind:'build', name:'Léa', state:'open' }];
  assert.equal(shop(s).sh.hint().text, 'Teste le PC de Léa');
});

test('indice : palette vide, boîtier imposé absent, PC testé mais pas conforme', () => {
  const s = state(), t = TEMPLATES.find(t => t.id==='gamer'), hint = () => shop(s).sh.hint(); s.orders = [{ id:1, kind:'build', name:'Léa', state:'open', need:t.need }]; s.cases = [];
  assert.equal(hint().text, 'Commande de Léa : achète un boîtier'); s.cases = ['zenix_h5']; assert.equal(hint().text, 'Prends un boîtier, pour Léa ou pour toi');
  s.orders[0].need = { case:'nordik_pin' }; s.cases = []; assert.equal(hint().text, 'Commande de Léa : achète son boîtier'); s.orders[0].need = { fps:999 };
  const b = O.makeBuild(t.ref); b.tested = true; b.order = 1; s.build = b; assert.equal(hint().text, 'Pas encore ce que veut Léa'); s.build = null; s.held = b; assert.equal(hint().text, 'Pas encore ce que veut Léa');
  s.orders[0].need = t.need; assert.equal(hint().text, 'Range le PC de Léa');
});

test('contre-proposition : la réputation fait accepter plus cher, sans excès', async () => {
  const { haggle } = await import('../js/shop/shop.js'), o = () => ({ price:1000 }), one = () => 1;
  assert.deepEqual(haggle(o(),950,0,one), { ok:true, price:950 });
  assert.equal(haggle(o(),1020,0,one).ok, true); assert.equal(haggle(o(),1100,0,one).ok, false); assert.equal(haggle(o(),1100,5,one).ok, true);
  assert.deepEqual(haggle(o(),1100,0,one), { ok:false, offer:1020 }); assert.deepEqual(haggle(o(),1500,5,one), { ok:false });
  // jamais plus de 12 % au-dessus, et la limite ne se relance pas
  const x = o(); haggle(x,2000,5,one); assert.ok(x.limit <= 1120.01); const l = x.limit; haggle(x,1001,5,() => 0); assert.equal(x.limit, l);
});
test('exposer : avec cet objectif, le repère montre une place libre et non l’étagère', () => {
  const s = state(); s.held = { caseId:'x', parts:{ cpu:{} }, tested:true }; const { sh } = shop(s), P = { clone:() => ({ setY:y => ({ y, libre:true }) }) };
  sh.g.expos = () => [{ get:() => ({}), pos:null }, { get:() => null, pos:P }]; sh.g.order = () => null;
  assert.deepEqual([sh.hint('salle').text, sh.hint('salle').at.libre], ['Expose ce PC', true]);
  assert.equal(sh.hint('luxe').text, 'Range ou expose ce PC');
  sh.g.expos = () => [{ get:() => ({}) }]; assert.equal(sh.hint('salle').text, 'Range ou expose ce PC');
});
test('prise d’un PC : la hauteur des mains suit le meuble (vitrine, table, comptoir, étagère)', () => {
  const { sh } = shop(state()); for (const y of [.69,1.05,1.22,1.34,1.57]) assert.ok(y+sh.gripAt(y) > y-.17 && sh.gripAt(y) <= .12, y); assert.ok(sh.gripAt(1.05) > sh.gripAt(1.57));
});
test('PC en vitrine : il se place loin du comptoir, et ne recule qu’une fois debout', async () => {
  const { sh } = shop(state()), pos = { x:2.1, y:.69, z:3.05, clone() { return this; } }, v = { userData:{}, position:pos }, L = [], p = { av:{ crouch:.45, short:0 }, look() {}, bend() {}, hug() {}, settled:() => true, slide:(x,z) => { L.push([p.av.crouch,z]); } };
  sh.walk = async (_,x,z) => { p.z = z; }; sh.wait = async () => {}; sh.gather = async () => { setTimeout(() => p.av.crouch = .05,30); }; sh.hit = () => false; sh.until = f => new Promise(r => { const t = setInterval(() => { if (f()) { clearInterval(t); r(); } },5); });
  await sh.fetch(p,v,2.1,2.38,0); assert.ok(p.z >= 2.48, p.z); assert.equal(L.length,2); assert.equal(L[1][0],.05); assert.ok(L[1][1] > 2.42, L[1][1]);
});
