// Parties jouées avec les vraies règles : les 29 quêtes à la suite (rechargées à chaque étape), dans le désordre, 40 jours de magasin, meubles.
import test from 'node:test'; import assert from 'node:assert/strict'; import { registerHooks } from 'node:module'; import { readFileSync } from 'node:fs';
import { GOALS, early } from '../js/data/goals.js'; import { newState, migrate } from '../js/core/state.js';
import * as R from '../js/assembly/rules.js'; import * as O from '../js/shop/orders.js';
import { CATALOG, isCase } from '../js/data/catalog.js'; import { UPGRADES } from '../js/data/upgrades.js'; import { DECOR } from '../js/data/decor.js'; import { TEMPLATES, QUESTS } from '../js/data/people.js';

let seed = 7; const rnd = () => (seed = (seed*48271)%2147483647)/2147483647;
// Même règle que main.js (goals) : early, puis on avance tant que l'étape courante est faite
const current = s => { early(s,R); for (const g of GOALS) if (!s.goals[g.id]) { if (!g.done(s,R)) return g.id; s.goals[g.id] = 1; } return null; };
const reload = s => { const lost = [], n = migrate(JSON.parse(JSON.stringify(s)),lost); assert.deepEqual(lost,[],'rien de perdu au rechargement'); return n; };
const get = (s, ids) => { for (const id of ids) { const have = isCase(id) ? s.cases.filter(x => x===id).length : s.stock[id]||0, need = ids.filter(x => x===id).length; if (have < need) O.addCart(s,id,need-have-(s.cart[id]||0)); } if (O.cartCount(s)) { const r = O.buyCart(s); assert.ok(r.ok,r.reason); O.unpack(s); } };
const build = (s, ref) => { get(s,ref); const b = O.makeBuild(ref); s.cases.splice(s.cases.indexOf(ref[0]),1); for (const id of ref.slice(1)) s.stock[id]--; return b; };
const buy = (s, id) => { const U = UPGRADES[id]; assert.ok(O.level(s) >= U.lvl, id+' : étoiles'); assert.ok((U.need||[]).every(n => s.up[n]), id+' : préalable'); assert.ok(s.money >= U.price, id+' : argent'); O.pay(s,U.price,U.name,'work'); s.up[id] = 1; s.use[U.group] = id; };
// Une réparation : le PC du client arrive, on change ce que le test annonce, on le rend
function repair(s, force) {
  const o = O.newRepair(s,rnd,force), b = o.build; o.build = null; o.state = 'drop'; b.order = o.id; s.orders.push(o); s.counter = b;
  return { o, b };
}
const give = (s, o) => { const b = s.shelf.find(x => x?.order===o.id); s.shelf[s.shelf.indexOf(b)] = null; const x = O.bill(o,b); s.orders = s.orders.filter(q => q!==o); s.rep += x.rep; if (x.total) O.earn(s,x.total,o.name); if (o.kind==='build') { s.stats.orders++; s.stats.sold++; s.sold = [...s.sold,O.souvenir(b,o)].slice(-5); } else { s.stats.fixed++; for (const q of QUESTS) if (O.questFits(s,q.id,o)) s.stats[q.id] = (s.stats[q.id]||0)+1; } };
const REF = ['zenix_h3','azuro_b660','intrel_i5','calme_slim','kingstar_d4','kingstar_500','calme_450','amdor_76','zenix_f120'];
const LUXE = ['zenix_pano_w','azuro_x870','amdor_r7x3d','glacia_ice','corsaro_d5x','sumsang_2t','corsaro_1000','nvidor_80i','glacia_halo'];
const table = (s, x) => s.deco.push({ uid:s.nid++, id:'table_pc', x, z:0, r:0 });
// Ce que le joueur fait pour chaque quête. Les clients et l'argent viennent des vraies règles.
const PLAY = {
  power: s => { s.power = true; }, door: s => { s.door = true; },
  case: s => { s.build = R.newBuild(s.cases.pop()); },
  build: s => { s.cases.push(s.build.caseId); s.build = build(s,REF); },
  test: s => { s.build.panel = true; assert.ok(R.diagnose(s.build).ok,R.diagnose(s.build).code); s.build.tested = true; s.stats.tests++; },
  shelf: s => { s.shelf[0] = s.build; s.build = null; s.stats.built++; },
  sell: s => { assert.equal(O.planDay(s,rnd)[0].first,true); const b = s.shelf[0]; s.shelf[0] = null; O.earn(s,O.priceOf(b),'PC vendu'); s.stats.sold++; s.rep += 10; s.sold.push({ name:'Inès', build:b }); },
  fix: s => { const v = O.planDay(s,rnd)[0]; assert.equal(v.fault,'ramloose'); const { o, b } = repair(s,v.fault); s.counter = null; R.reseat(b,'ram'); b.panel = true; assert.ok(R.diagnose(b).ok); b.tested = true; s.shelf[0] = b; o.state = 'ready'; give(s,o); },
  clean: s => buy(s,'clean'), vitrine: s => { s.money = Math.max(s.money,2000); buy(s,'vitrine'); },
  order: s => { assert.ok(O.planDay(s,rnd).some(v => v.t==='order'),'une commande proposée chaque jour'); const o = O.newOrder(s,rnd); o.state = 'open'; s.orders.push(o); const t = TEMPLATES.find(t => t.id===o.tpl), b = build(s,t.ref); assert.ok(O.meets(o.need,b)); b.tested = true; b.order = o.id; s.shelf[0] = b; o.state = 'ready'; give(s,o); },
  stand: s => { s.deco.push({ uid:s.nid++, id:'stand_goods', x:-3, z:2, r:0, items:Array(6).fill(null) }); const d = s.deco.at(-1); assert.ok(O.buyPart(s,GOOD,3).ok); O.unpack(s); assert.ok(O.restock(s,d,6) > 0); assert.ok(O.planDay(s,rnd).some(v => v.t==='goods')); s.stats.goods += 3; },
  paint: s => buy(s,'wall_white'),
  expo: s => { s.win[0] = build(s,REF); s.win[0].tested = true; },
  stars: s => { s.rep = Math.max(s.rep,O.STARS[2]); }, hire: s => { assert.ok(O.level(s) >= 2); s.team.push({ role:'stock', wage:60, name:'Jonas' }); },
  showroom: s => { s.money = Math.max(s.money,6000); buy(s,'showroom'); },
  salle: s => { s.money = 9000; table(s,-8); table(s,-6); s.win[1] = build(s,REF); for (const d of s.deco) if (d.id==='table_pc') { d.pc = build(s,REF); d.pc.tested = true; } s.win[1].tested = true; },
  bijou: s => { s.money = 20000; const b = build(s,LUXE); assert.ok(R.cost(b) >= 3000); O.earn(s,O.priceOf(b),'PC vendu'); s.stats.sold++; s.sold = [...s.sold,{ name:'Noé', build:b }].slice(-5); },
  luxe: s => { s.rep = Math.max(s.rep,O.STARS[3]); s.money = 12000; buy(s,'luxe'); },
  crown: s => { s.rep = Math.max(s.rep,O.STARS[4]); },
  legend: () => {},
};
const GOOD = (await import('../js/data/goods.js').then(m => Object.keys(m.GOODS)))[0];
// Quêtes de portables et de PC abîmés : le client vient par planDay ; la réparation elle-même est jouée dans quetes-*.test.mjs
for (const q of QUESTS) PLAY[q.id] = s => {
  s.money = Math.max(s.money,9000);
  for (let day=0; day<6 && (s.stats[q.id]||0) < q.n; day++) {
    const L = O.planDay(s,rnd), visits = L.filter(v => q.id==='laphot' ? v.fault==='laphot' : v.fault===q.id); assert.ok(visits.length, q.id+' : son client vient dans la journée');
    for (const v of visits) { if ((s.stats[q.id]||0) >= q.n) break; const o = O.newRepair(s,rnd,v.fault); assert.ok(O.questFits(s,q.id,o), q.id+' : le bon PC'); o.build.order = o.id; o.build.tested = true; s.shelf[1] = o.build; o.build = null; o.state = 'ready'; s.orders.push(o); give(s,o); }
    O.endDay(s);
  }
};

test('les 29 quêtes à la suite, avec rechargement après chaque étape : aucune ne bloque', () => {
  assert.equal(GOALS.length,29); let s = newState(); const vu = [];
  for (const g of GOALS) {
    assert.equal(current(s),g.id,'quête attendue'); vu.push(g.id);
    s = reload(s); assert.equal(current(s),g.id,g.id+' : la même après rechargement');
    assert.ok(g.hint.length > 10); const at = g.at({ state:s, player:{ pos:{ constructor:class { constructor(x,y,z) { Object.assign(this,{ x,y,z }); } } } }, garage:{ fusePos:{} } }); assert.ok(at===null || typeof at==='object', g.id+' : repère');
    if (g.id==='legend') break;
    PLAY[g.id](s); s = reload(s); assert.notEqual(current(s),g.id,g.id+' : terminée');
  }
  assert.equal(vu.length,29);
});

test('tout fait dans le désordre avant son tour : la suite des quêtes passe quand même', () => {
  const s = newState(); s.rep = O.STARS[4]; s.up = { wall_white:1, clean:1, vitrine:1, showroom:1, luxe:1 }; s.use.front = 'luxe';
  Object.assign(s.stats,{ sold:1, fixed:1, orders:1, goods:3, built:1 }); for (const q of QUESTS) s.stats[q.id] = q.n;
  s.deco.push({ uid:1, id:'stand_goods', x:0, z:0, r:0, items:[] }); s.win = [{},{}]; s.deco.push({ uid:2, id:'table_pc', x:0, z:0, r:0, pc:{} },{ uid:3, id:'table_pc', x:1, z:0, r:0, pc:{} }); s.team.push({ role:'stock', wage:60 }); s.sold.push({ name:'Noé', build:O.makeBuild(LUXE) });
  early(s,R); // puis le joueur revend, renvoie, vend ses PC exposés et perd ses étoiles avant d'avoir ouvert le magasin
  s.deco = []; s.win = [null,null]; s.team = []; s.sold = []; s.rep = 0;
  assert.equal(current(s),'power'); s.power = true; assert.equal(current(s),'legend');
});

test('conseils : étoiles perdues avant d’embaucher, PC à soi resté sur l’établi', () => {
  const g = id => GOALS.find(q => q.id===id), s = newState(); g('hire').done(s,R); assert.match(g('hire').hint,/2 étoiles/); s.rep = 500; assert.match(g('hire').hint,/salaires/);
  s.build = O.makeBuild(REF); s.build.tested = true; g('expo').done(s,R); assert.match(g('expo').hint,/établi/);
});

test('40 jours de magasin avec toute l’équipe : argent entier, loyer et salaires dus, faillite seulement sous le plancher', () => {
  for (let game=0; game<40; game++) {
    seed = 31+game*977; let s = newState(); s.goals = { sell:1, fix:1 }; s.stats.sold = 1; s.rep = 500; s.up = { clean:1, vitrine:1 }; s.use.front = 'vitrine'; s.team = [{ role:'seller', wage:70 },{ role:'tech', wage:120 }]; s.money = game%2 ? 3000 : 0;
    for (let day=1; day<=40 && !s.broke; day++) {
      const L = O.planDay(s,rnd); assert.ok(L.length >= 2 && L.length <= 20, 'visites '+L.length);
      for (const v of L) { if (v.t==='order' && rnd() < .5) { const o = O.newOrder(s,rnd); o.state = 'open'; s.orders.push(o); } if (v.t==='repair') { const o = O.newRepair(s,rnd,v.fault); assert.ok(o.price >= 0 && Number.isInteger(o.price)); if (rnd() < .5) O.earn(s,o.price,o.name); } }
      for (const o of [...s.orders]) if (rnd() < .2) O.cancel(s,o);
      const before = s.money, due = O.dueTonight(s); O.endDay(s); assert.equal(s.money,before-due); assert.equal(due,45+190); assert.equal(!!s.broke, s.money <= O.FLOOR); assert.ok(Number.isInteger(s.money) && s.hist.length <= 14);
      if (day%7===0) s = reload(s);
    }
    if (!s.broke) assert.equal(s.day,41);
  }
});

test('chaque meuble : acheté, rempli, gardé au rechargement, rien ne disparaît', () => {
  const s = newState(); s.money = 50000;
  Object.entries(DECOR).forEach(([id,D],i) => s.deco.push({ uid:s.nid++, id, x:i*.1, z:0, r:i%4, charm:D.charm||0, ...(D.slots ? { items:Array(D.slots).fill(null) } : {}), ...(D.pc ? { pc:O.makeBuild(REF) } : {}) }));
  s.goods[GOOD] = 40; for (const d of s.deco) if (d.items) assert.equal(O.restock(s,d,DECOR[d.id].slots),DECOR[d.id].slots);
  const n = reload(s); assert.deepEqual(n.deco,s.deco); assert.equal(n.goods[GOOD],40-16);
});

// acts.js sans navigateur : ses imports qui dessinent sont remplacés par des doublures
const src = readFileSync(new URL('../js/world/acts.js', import.meta.url),'utf8'), STUB = {};
for (const [,names,from] of src.matchAll(/^import (?:\{ ([^}]+) \}|\* as \w+) from '([^']+)';/gm)) if (names && !from.includes('/data/') && !from.includes('/shop/')) STUB[from] = names.split(', ').map(n => `export const ${n} = F;`).join('');
registerHooks({
  resolve(spec, ctx, next) { return ctx.parentURL?.endsWith('/js/world/acts.js') && (spec in STUB || spec==='three' || spec.includes('BufferGeometry') || spec.includes('/assembly/')) ? { url:'doublure:'+spec, shortCircuit:true } : next(spec,ctx); },
  load(url, ctx, next) { if (!url.startsWith('doublure:')) return next(url,ctx); const spec = url.slice(9), body = spec==='three' ? 'export const MeshStandardMaterial = F, Vector3 = F;' : spec.includes('rules') ? 'export const PARTS = [];' : STUB[spec]; return { format:'module', shortCircuit:true, source:'const F = function(){ return new Proxy({}, { get:() => F }); };'+body }; },
});
const { Acts } = await import('../js/world/acts.js');

test('autre partie chargée en plein geste : les drapeaux retombent, le disjoncteur revient', () => {
  const g = { state:{}, player:{ avatar:{} } }; Acts.forget.call(g); Object.assign(g,{ fusing:true, cadre:true, stocking:{}, keepAsk:{} }); g.player.cine = true; Acts.forget.call(g); assert.ok(g.fusing,'même partie : rien ne change');
  g.state = {}; Acts.forget.call(g); assert.ok(!g.fusing && !g.cadre && !g.stocking && !g.keepAsk && !g.player.cine);
});

test('toucher la scène : l’objet sous le doigt agit, pas un meuble perdu ni un toucher loin', () => {
  let done = []; const A = (label,x,low=0) => ({ label, pos:{ x, z:0 }, r:2, low, run:() => done.push(label) });
  const L = [A('Utiliser l’ordinateur',300), A('Allumer la radio',400), A('Déplacer : cactus',500,1)];
  const g = { mode:'world', h:393, player:{ pos:{ x:0, z:0 } }, near:null, placer:{ cloison:() => null }, actions:() => L, project:p => ({ x:p.x, y:200, ok:true }), act() { this.near.run(); } };
  L.forEach(a => { a.pos.x /= 1000; }); g.project = p => ({ x:p.x*1000, y:200, ok:true });
  const tap = x => Acts.tapScene.call(g,{ clientX:x, clientY:205 });
  tap(310); tap(392); tap(505); tap(800); assert.deepEqual(done,['Utiliser l’ordinateur','Allumer la radio']);
  g.near = L[2]; tap(505); assert.equal(done.at(-1),'Déplacer : cactus'); g.lock = true; tap(300); assert.equal(done.length,3);
});

test('premier présentoir rempli en cours de journée : ses clients viennent le jour même, une seule fois', async () => {
  const s = newState(); s.goods[GOOD] = 12; s.today = { list:[{ t:'order' },{ t:'repair' }], n:1 }; const d = { uid:1, id:'stand_goods', x:0, z:0, r:0 };
  const g = { state:s, decoViews:{ 1:{} }, gesture:async () => {}, saveNow() {}, goals() {}, ui:{ say() {} } };
  await Acts.stockStand.call(g,d); assert.equal(s.today.list.filter(v => v.t==='goods').length,3); assert.equal(s.today.list[0].t,'order','la visite en cours reste devant');
  s.today.list = []; d.items = null; await Acts.stockStand.call(g,d); assert.equal(s.today.list.length,0);
  const later = newState(); later.goods[GOOD] = 6; later.goals.stand = 1; later.today = { list:[], n:2 }; g.state = later; await Acts.stockStand.call(g,{ ...d, items:null }); assert.equal(later.today.list.length,0,'après la quête, la journée ne change pas');
});
