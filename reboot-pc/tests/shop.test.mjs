import test from 'node:test'; import assert from 'node:assert/strict';
import * as O from '../js/shop/orders.js'; import * as R from '../js/assembly/rules.js';
import { newState, migrate, valid } from '../js/core/state.js'; import { TEMPLATES, FAULTS } from '../js/data/people.js'; import { CATALOG } from '../js/data/catalog.js';
const seq = (x=.37) => () => (x = (x*9301+.49297)%1);
test('chaque commande est faisable, rentable et jugée correctement', () => { const s = newState(); for (const t of TEMPLATES) { const o = O.newOrder(s,seq(),t.id), b = O.makeBuild(t.ref), d = R.diagnose(b); assert.ok(d.ok, `${t.id} : ${d.code}`); assert.ok(O.meets(o.need,b), `${t.id} : ${JSON.stringify(O.checkNeeds(o.need,b))}`); const x = O.bill(o,b); assert.ok(x.total > x.cost+60, `${t.id} : ${x.total} / ${x.cost}`); } });
test('chaque panne se voit au test et se répare', () => { for (const f of FAULTS) { const s = newState(); s.rep = 500; const o = O.newRepair(s,seq(),f.id); const b = o.build; delete b.x; const d = R.diagnose(b); assert.equal(d.ok,false,f.id); b.panel = false;
  for (let i=0;i<9;i++) { const d = R.diagnose(b); if (d.ok) break; if (d.code==='ramloose') R.reseat(b,'ram'); else if (d.code==='gpuloose') R.reseat(b,'gpu'); else if (d.code==='dust') R.blow(b,1); else if (d.code==='os') b.osBad = false; else if (d.code==='rgb') b.rgbOff = false; else if (d.code==='paste') { const id = R.remove(b,'cooler').id; R.applyPaste(b); assert.ok(R.install(b,id,true).ok); b.parts.cooler.secured = true; } else if (d.code==='watts') { R.remove(b,'psu'); R.install(b,'corsaro_750'); b.parts.psu.secured = true; } else if (d.code.startsWith('bad')) { const k = d.code.slice(3), id = b.parts[k].id; assert.ok(R.remove(b,k).own); R.install(b,id); b.parts[k].secured = true; } for (const c of R.availableCables(b)) R.plug(b,c); }
  assert.ok(R.diagnose(b).ok, `${f.id} → ${R.diagnose(b).code}`); const x = O.bill(o,b); assert.ok(x.total > x.cost, f.id); } });
test('remettre la pièce défectueuse du client ne répare rien', () => { const s = newState(), b = O.newRepair(s,seq(),'badram').build; b.panel = false; const id = R.remove(b,'ram').id; R.install(b,id,true); for (const c of R.availableCables(b)) R.plug(b,c); assert.equal(R.diagnose(b).ok,false); });
test('acheter, déballer, refuser un achat trop cher', () => { const s = newState(); assert.ok(O.buyPart(s,'nvidor_60').ok); assert.equal(s.money,2000-CATALOG.nvidor_60.buy); s.money = 700; assert.equal(O.buyPart(s,'nvidor_90').ok,false); O.buyPart(s,'zenix_h3'); O.unpack(s); assert.equal(s.stock.nvidor_60,2); assert.equal(s.cases.length,3); assert.equal(s.box.length,0); });
test('une ancienne partie reste jouable', () => { const old = { v:1, savedAt:5, money:2000, power:true, door:true, stock:{ nvidor_60:2 }, cases:1, build:null, at:null, shelf:[{ caseId:'zenix_h5', parts:{}, cables:{} },null,null], tips:{}, goals:{ shelf:1 }, stats:{ tests:3, built:1 }, player:{ x:0, z:6, yaw:0 }, view:'tp' }; assert.ok(valid(old)); const s = migrate(old); assert.deepEqual(s.cases,['zenix_h5']); assert.equal(s.stats.tests,3); assert.ok(s.player.z<3.5); assert.ok(s.skin.hair); assert.ok(valid(s)); });
test('journée : visites, loyer, jour suivant', () => { const s = newState(); assert.equal(O.planDay(s)[0].t,'buypc'); s.goals.sell = s.goals.fix = 1; assert.ok(O.planDay(s).length>=3); s.up.vitrine = 1; const m = s.money, r = O.endDay(s); assert.equal(s.money,m-r.rent); assert.equal(s.day,2); });
test('avis de compatibilité', () => { const b = R.newBuild('zenix_h3'); assert.equal(R.advise(b,'amdor_78').level,'bad'); assert.equal(R.advise(b,'nvidor_60').level,'ok'); assert.equal(R.advise(b,'corsaro_h240').level,'bad'); b.panel = false; R.install(b,'azuro_b650'); assert.equal(R.advise(b,'intrel_i5').level,'bad'); assert.equal(R.advise(b,'corsaro_d5').level,'ok'); });
test('prénoms et visages vont ensemble, et les anciens clients gardent leur prénom', async () => {
  const { NAMES, isWoman, castOf, LOOKS_N, CAST } = await import('../js/data/people.js');
  const s = newState(); let last = []; for (let i=0;i<40;i++) { const o = O.newOrder(s,seq(.01+i*.021)); assert.ok(NAMES[isWoman(o.look)?'f':'m'].includes(o.name), `${o.name} / ${castOf(o.look)}`); assert.ok(!last.includes(castOf(o.look)), 'même visage deux fois de suite'); s.orders.push(o); last = [...last,castOf(o.look)].slice(-2); }
  assert.ok(CAST.every(w => [...Array(LOOKS_N).keys()].some(i => castOf(i)===w)));
  const old = newState(); delete old.skin.who; old.orders = [...Array(LOOKS_N).keys()].map(look => ({ ...O.newOrder(old,seq(.3)), name:'Karim', look })); const m = migrate(JSON.parse(JSON.stringify(old)));
  assert.ok(valid(m)); assert.equal(m.skin.who,'m04'); assert.ok(m.orders.every(o => o.name==='Karim' && !isWoman(o.look)));
});
test('estimation : les pièces plus une petite marge', () => { for (const t of TEMPLATES) { const b = O.makeBuild(t.ref), c = O.buyCost(b), n = O.sellPrice(b); assert.ok(n > c*1.1 && n < c*1.4, `${t.id} ${c} ${n}`); } });
test('prix libre : un client accepte l’estimation, refuse un prix fou', () => { const s = newState(), b = O.makeBuild(TEMPLATES[0].ref), x = O.sellPrice(b); assert.equal(O.priceOf(b),x);
  for (let i=0;i<40;i++) { const k = O.purse(s,() => i/40); b.price = x; assert.equal(O.tooDear(b,k),false); b.price = Math.round(x*1.04); assert.equal(O.tooDear(b,k),false); b.price = Math.round(x*1.5); assert.equal(O.tooDear(b,k),true); }
  assert.match(O.dearSay(b),/€/); assert.equal(O.onSale(b),false); b.tested = true; assert.equal(O.onSale(b),true); b.order = 3; assert.equal(O.onSale(b),false); assert.equal(O.onSale(null),false); });
test('panier : rien n’est payé avant la commande', () => { const s = newState(); s.goals.shelf = 1; O.addCart(s,'nvidor_60'); O.addCart(s,'nvidor_60'); O.addCart(s,'zenix_h3'); const t = CATALOG.nvidor_60.buy*2+CATALOG.zenix_h3.buy; assert.equal(s.money,2000); assert.equal(s.box.length,0); assert.equal(O.cartTotal(s),t); assert.equal(O.cartCount(s),3);
  O.addCart(s,'zenix_h3',-1); assert.equal('zenix_h3' in s.cart,false); O.addCart(s,'zenix_h3'); const r = O.buyCart(s); assert.ok(r.ok); assert.equal(s.money,2000-t); assert.equal(s.box.length,3); assert.deepEqual(s.cart,{}); assert.equal(O.buyCart(s).ok,false);
  for (let i=0;i<9;i++) O.addCart(s,'nvidor_90'); const m = s.money; assert.equal(O.buyCart(s).ok,false); assert.equal(s.money,m); assert.equal(s.box.length,3); });
test('ancienne partie : panier vide et prix d’estimation', () => { const s = newState(); delete s.cart; const m = migrate(JSON.parse(JSON.stringify(s))); assert.deepEqual(m.cart,{}); });
test('tri « Récent » : le dernier modèle acheté a le plus grand rang, et l\'ordre survit à la sauvegarde', () => {
  const s = newState(), top = x => Object.entries(x.bought).sort((a,b) => b[1]-a[1]).map(e => e[0]); s.money = 9e4; assert.deepEqual(top(s),[]);
  O.buyPart(s,'nvidor_60'); O.addCart(s,'corsaro_d5'); O.addCart(s,'zenix_h3'); O.buyCart(s); assert.deepEqual(top(s),['zenix_h3','corsaro_d5','nvidor_60']);
  O.addCart(s,'nvidor_60'); assert.equal(top(s)[0],'zenix_h3','au panier, ce n\'est pas encore acheté'); O.buyCart(s); assert.deepEqual(top(migrate(JSON.parse(JSON.stringify(s)))),['nvidor_60','zenix_h3','corsaro_d5']);
  const past = () => { const o = newState(); delete o.ranked; return o; }, old = past(); delete old.bought; old.box = ['corsaro_d5','nvidor_60']; assert.deepEqual(top(migrate(old)),['nvidor_60','corsaro_d5']);
  // achats d'avant la mise à jour : retrouvés, même la pièce déjà montée, et le vieux stock du garage n'en fait pas partie
  const before = past(); Object.assign(before.stock,{ corsaro_h240:0, nvidor_80:1 }); before.build = { caseId:'zenix_x9', parts:{} }; before.shelf[0] = { caseId:'zenix_h3', parts:{ gpu:{ id:'nvidor_60', own:true } } };
  const m = migrate(before); assert.deepEqual(top(m),['zenix_x9','nvidor_80','corsaro_h240']); m.money = 9e4; O.buyPart(m,'calme_slim'); assert.equal(top(migrate(JSON.parse(JSON.stringify(m))))[0],'calme_slim');
});
test('panier : un article inconnu en sort au lieu de tout bloquer', () => { const s = newState(); s.cart = { piece_disparue:2, nvidor_60:1 }; assert.equal(O.cartCount(s),1); assert.equal(O.cartTotal(s),CATALOG.nvidor_60.buy); assert.deepEqual(Object.keys(s.cart),['nvidor_60']); s.cart.autre = 1; assert.ok(O.buyCart(s).ok); assert.deepEqual(s.box,['nvidor_60']); });
test('réparation : marge sur une pièce en panne, prix coûtant sur une pièce saine remplacée sans raison', () => {
  const swap = (b, slot, id) => { b.aside = { ...b.aside, [slot]:b.parts[slot] }; b.parts[slot] = { id, secured:true }; };
  for (const [fault,slot,id,key] of [['badram','ram','corsaro_d5','sell'],['paste','ram','corsaro_d5','buy'],['badgpu','gpu','nvidor_60','sell'],['ramloose','gpu','nvidor_60','buy'],['weakpsu','psu','corsaro_750','sell']]) {
    const s = newState(); s.rep = 500; const o = O.newRepair(s,() => .37,fault), b = o.build; for (const x of Object.values(b.parts)) if (x.bad && fault!=='badram' && fault!=='badgpu') delete x.bad; swap(b,slot,id);
    assert.equal(O.billed(b), CATALOG[id][key], `${fault} ${slot}`); assert.ok(O.bill(o,b).total >= O.bill(o,b).cost); }
});

// ---------- À qui est un PC ? (une seule information : b.order)
const G = () => TEMPLATES.find(t => t.id==='gamer'), shopOf = () => { const s = newState(); s.rep = 500; return s; };
const accept = (s, id) => { const o = O.newOrder(s,seq(.2),id); o.state = 'open'; s.orders.push(o); return o; };
const client = (s, fault) => { const o = O.newRepair(s,seq(.4),fault), b = o.build; o.build = null; o.state = 'open'; b.order = o.id; s.orders.push(o); return { o, b }; };
test('un PC fini ne devient pas tout seul la commande d’un client', () => {
  const s = shopOf(), mine = O.makeBuild(TEMPLATES.find(t => t.id==='student').ref); mine.tested = true; mine.counted = 1; mine.price = 900; const o = accept(s,'gamer');
  s.build = mine; assert.ok(!O.undecided(s,mine)); assert.equal(mine.order,undefined); assert.equal(mine.price,900); assert.equal(O.canStore(s,mine),'ok'); assert.ok(O.canExpose(s,mine));
  s.build = R.newBuild('zenix_h5'); assert.ok(O.undecided(s,s.build)); assert.deepEqual(O.waiting(s,s.build),[o]); assert.ok(O.assign(s,s.build,o.id)); assert.equal(s.build.order,o.id);
});
test('on choisit pour qui on monte : un client, puis soi-même, puis l’autre client', () => {
  const s = shopOf(), a = accept(s,'gamer'), c = accept(s,'student'), b = s.build = R.newBuild('zenix_h5'), autre = R.newBuild('zenix_h5');
  assert.ok(O.assign(s,b,a.id)); a.state = 'ready'; assert.deepEqual(O.waiting(s,autre),[c],'une commande déjà en cours n’est pas proposée deux fois'); assert.ok(!O.assign(s,autre,a.id));
  assert.ok(O.assign(s,b,null)); O.settle(s); assert.equal(b.order,undefined); assert.equal(a.state,'open'); assert.ok(s.orders.includes(a),'la commande attend toujours'); assert.ok(!O.undecided(s,b)); assert.ok(O.canAssign(s,b));
  b.price = 500; assert.ok(O.assign(s,b,c.id)); assert.equal(b.order,c.id); assert.equal(b.mine,undefined); assert.equal(b.price,undefined);
  const { b:rep } = client(s,'ramloose'); assert.ok(!O.canAssign(s,rep)); assert.ok(!O.assign(s,rep,a.id));
});
test('échanger ne fait jamais passer la réparation d’un client sur ton PC', () => {
  const s = shopOf(), { o, b } = client(s,'ramloose'), mine = O.makeBuild(G().ref); mine.tested = true; mine.counted = 1; b.panel = false;
  for (const x of ['gpu','ram','cooler','cpu','ssd','motherboard','psu','fan']) R.remove(b,x); assert.ok(O.blank(b)); O.passOrder(s,b,mine); assert.equal(mine.order,undefined); assert.equal(b.order,o.id); assert.ok(!O.canPutCase(s,b));
  const c = accept(s,'gamer'), box = R.newBuild('zenix_h5'); box.order = c.id; O.passOrder(s,box,mine); assert.equal(mine.order,undefined,'un PC fini ne prend pas la commande'); const wip = R.newBuild('zenix_h5'); O.passOrder(s,box,wip); assert.equal(wip.order,c.id);
});
test('une commande « prête » démontée n’attend plus son client', () => {
  const s = shopOf(), o = accept(s,'gamer'), b = O.makeBuild(G().ref); b.tested = true; b.counted = 1; b.order = o.id; o.state = 'ready'; s.shelf[0] = b; s.today = { list:[{ t:'pickup', id:o.id },{ t:'goods' }], n:0 };
  O.settle(s); assert.equal(o.state,'ready'); s.shelf[0] = null; s.build = b; b.panel = false; O.settle(s); assert.equal(o.state,'open'); assert.deepEqual(s.today.list.map(v => v.t),['goods']);
});
test('une partie abîmée par ces défauts est remise d’aplomb, sans rien perdre', () => {
  // 1) PC fini en vente devenu la commande d'un autre
  let s = shopOf(); const o = accept(s,'gamer'), weak = O.makeBuild(TEMPLATES.find(t => t.id==='student').ref); weak.tested = true; weak.counted = 1; weak.order = o.id; s.build = weak;
  O.tidyOwners(s); assert.equal(weak.order,undefined); assert.equal(s.orders.length,1); assert.equal(s.build,weak);
  // 2) réparation passée sur ton PC : le boîtier du client, encore là, la retrouve ; sinon elle s'efface
  s = shopOf(); let { o:r, b } = client(s,'ramloose'); b.panel = false; for (const x of ['gpu','ram','cooler','cpu','ssd','motherboard','psu','fan']) R.remove(b,x);
  const mine = O.makeBuild(G().ref); mine.tested = true; mine.order = r.id; delete b.order; s.shelf[0] = mine; s.build = b; O.tidyOwners(s); assert.equal(mine.order,undefined); assert.equal(b.order,r.id);
  s.build = null; mine.order = r.id; O.tidyOwners(s); assert.equal(mine.order,undefined); assert.equal(s.orders.length,0); assert.equal(s.shelf[0],mine);
  // 3) journée impossible à finir
  s = shopOf(); const c = accept(s,'gamer'), half = O.makeBuild(G().ref); delete half.parts.gpu; half.order = c.id; c.state = 'ready'; s.build = half; s.today = { list:[{ t:'pickup', id:c.id }], n:0 };
  O.tidyOwners(s); assert.equal(c.state,'open'); assert.equal(s.today.list.length,0); assert.equal(half.order,c.id);
});
test('donner un PC de l’étagère à une commande : seulement s’il convient', () => {
  const s = shopOf(), o = accept(s,'gamer'), b = O.makeBuild(G().ref); b.tested = true; b.price = 1; s.shelf[1] = b; assert.equal(O.reserve(s,o,0),false); assert.ok(O.reserve(s,o,1)); assert.equal(b.order,o.id); assert.equal(o.state,'ready'); assert.equal(b.price,undefined); assert.equal(O.reserve(s,o,1),false);
});
// Des milliers de gestes au hasard : prendre, poser, échanger, démonter, reprendre, exposer, vendre, rendre, recharger
const PARTS_ORDER = ['motherboard','cpu','cooler','ram','ssd','psu','gpu','fan'];
function play(seed, steps) {
  let x = seed; const rnd = () => (x = (x*48271)%2147483647)/2147483647, pick = l => l[rnd()*l.length|0];
  let s = shopOf(); s.money = 1e7; s.stock = {}; s.cases = ['zenix_h5','zenix_h5','zenix_h5','nordik_pin']; s.today = { list:[], n:0 };
  const pool = [...new Set(TEMPLATES.slice(0,6).flatMap(t => t.ref).filter(i => CATALOG[i].slot!=='case'))]; for (const i of pool) s.stock[i] = 40;
  s.win = [null,null]; const expo = s.win, gone = [], start = s.money; let income = 0;
  const count = () => { const n = { ...s.stock }, cases = [...s.cases]; for (const b of [...O.allPCs(s),...gone]) { for (const p of Object.values(b.parts)) if (!p.own) n[p.id] = (n[p.id]||0)+1; if (!b.client) cases.push(b.caseId); } return JSON.stringify([Object.entries(n).filter(e => e[1]).sort(), cases.sort()]); };
  const owned = b => [...Object.values(b.parts).filter(p => p.own),...Object.values(b.aside||{})].map(p => p.id).sort().join();
  const clients = new Map(), first = count(); let L = [];
  const everywhere = () => O.allPCs(s); /* la vitrine est dans s.win */
  const deliver = (o, b) => { const bill = O.bill(o,b); O.earn(s,bill.total,'x'); income += bill.total; s.orders.splice(s.orders.indexOf(o),1); gone.push(b); clients.delete(o.id); };
  const settle = () => O.settle(s), choix = b => { if (O.undecided(s,b)) O.assign(s,b,rnd() < .8 ? O.waiting(s,b)[0].id : null); else if (rnd() < .15 && O.canAssign(s,b)) O.assign(s,b,O.waiting(s,b).at(-1)?.id ?? null); }; // le joueur choisit, et change parfois d'avis
  const moves = {
    order:() => { if (s.orders.length < 5) accept(s,pick(TEMPLATES.slice(0,6)).id); },
    repair:() => { if (s.counter || s.orders.length > 5) return; const { o, b } = client(s,pick(FAULTS).id); b.client = o.id; clients.set(o.id,owned(b)); s.counter = b; },
    fromCounter:() => { if (s.held || !s.counter) return; s.held = s.counter; s.counter = null; },
    toCounter:() => { if (!s.held || s.counter || !(O.orderOf(s,s.held)?.kind==='repair')) return; s.counter = s.held; s.held = null; },
    takeCase:() => { if (s.held || !s.cases.length) return; s.held = R.newBuild(s.cases.splice(rnd()*s.cases.length|0,1)[0]); },
    putCase:() => { if (!s.held || !O.canPutCase(s,s.held)) return; s.cases.push(s.held.caseId); s.held = null; },
    toBench:() => { if (!s.held || s.build) return; s.build = s.held; s.held = null; choix(s.build); settle(); },
    takeBack:() => { if (s.held || !s.build) return; s.held = s.build; s.build = null; },
    swap:() => { if (!s.held || !s.build) return; const b = s.held, old = s.build; O.passOrder(s,old,b); s.held = old; s.build = b; choix(b); settle(); },
    remove:() => { const b = s.build; if (!b) return; b.panel = false; const slot = pick(PARTS_ORDER), r = R.remove(b,slot); if (r.ok && !r.own) s.stock[r.id] = (s.stock[r.id]||0)+1; },
    strip:() => { const b = s.build; if (!b) return; b.panel = false; for (const slot of ['gpu','ram','ssd','cooler','cpu','motherboard','psu','fan']) { const r = R.remove(b,slot); if (r.ok && !r.own) s.stock[r.id] = (s.stock[r.id]||0)+1; } },
    mount:() => { const b = s.build; if (!b) return; b.panel = false; const o = O.orderOf(s,b), ref = o?.kind==='build' ? TEMPLATES.find(t => t.id===o.tpl).ref : null;
      for (const slot of PARTS_ORDER) { if (b.parts[slot] || rnd() < .08) continue; const own = b.aside?.[slot]; if (own && !own.bad && R.install(b,own.id,true).ok) { b.parts[slot].secured = true; continue; } const id = ref && rnd() < .8 ? ref.find(i => CATALOG[i].slot===slot) : pick(pool.filter(i => CATALOG[i].slot===slot)); if (!(s.stock[id]>0)) continue; if (slot==='cooler' && !b.paste) R.applyPaste(b); if (R.install(b,id).ok) { s.stock[id]--; b.parts[slot].secured = true; } }
      for (const c of R.availableCables(b)) R.plug(b,c); },
    test:() => { const b = s.build; if (!b || O.blank(b)) return; if (rnd() < .7) b.tested = R.diagnose(b).ok || rnd() < .5; /* parfois un PC « réussi » imparfait, pour aller loin */ },
    store:() => { const b = s.held, i = s.shelf.findIndex(v => !v); if (!b || i<0) return; const c = O.canStore(s,b); if (c==='blank' || c==='untested') return; if (c==='other') delete b.order; s.shelf[i] = b; s.held = null; const o = O.orderOf(s,b); if (b.tested) { b.counted = 1; if (o && o.state!=='ready') { o.state = 'ready'; if (!s.today.list.some(v => v.id===o.id)) s.today.list.push({ t:'pickup', id:o.id }); } } },
    fromShelf:() => { const i = rnd()*s.shelf.length|0; if (s.held || !s.shelf[i]) return; s.held = s.shelf[i]; s.shelf[i] = null; },
    expose:() => { const i = expo.findIndex(v => !v); if (!s.held || i<0 || !O.canExpose(s,s.held)) return; s.held.counted = 1; expo[i] = s.held; s.held = null; },
    fromExpo:() => { const i = rnd()*2|0; if (s.held || !expo[i]) return; s.held = expo[i]; expo[i] = null; },
    reserve:() => { const o = pick(s.orders); if (o) { const i = rnd()*3|0; if (O.reserve(s,o,i)) s.today.list.push({ t:'pickup', id:o.id }); } },
    sell:() => { const i = rnd()*3|0, b = s.shelf[i]; if (!O.onSale(b)) return; O.earn(s,O.priceOf(b),'v'); income += O.priceOf(b); s.shelf[i] = null; gone.push(b); },
    pickup:() => { const v = s.today.list[0]; if (!v) return; const o = s.orders.find(q => q.id===v.id); if (!o) return void s.today.list.shift();
      const where = [...s.shelf.keys()].find(i => s.shelf[i]?.order===o.id), b = s.held?.order===o.id ? s.held : s.counter?.order===o.id ? s.counter : s.shelf[where]; assert.ok(b && b.tested, `graine ${seed} : un client attend un PC introuvable (${L.slice(-8)})`);
      if (s.held===b) s.held = null; else if (s.counter===b) s.counter = null; else s.shelf[where] = null; deliver(o,b); s.today.list.shift(); },
    reload:() => { const before = JSON.stringify([s.orders, s.build, s.held, s.counter, s.shelf, s.today, expo]); const copy = migrate(JSON.parse(JSON.stringify({ ...s, win:expo }))); O.tidyOwners(copy); assert.equal(JSON.stringify([copy.orders, copy.build, copy.held, copy.counter, copy.shelf, copy.today, copy.win]), before, `graine ${seed} : recharger une partie saine la change (${L.slice(-8)})`); s = copy; expo[0] = copy.win[0]; expo[1] = copy.win[1]; copy.win = expo; },
  };
  const names = Object.keys(moves);
  for (let i=0;i<steps;i++) {
    const m = pick(names); L.push(m); s.win = expo; moves[m](); settle(); s.win = expo;
    const where = `graine ${seed}, geste ${i} (${L.slice(-6)})`, all = everywhere(), ids = all.filter(b => b.order).map(b => b.order);
    assert.equal(new Set(ids).size, ids.length, `deux PC pour la même commande : ${where}`);
    for (const b of all) { if (b.client) { assert.equal(b.order,b.client,`le PC d’un client change de mains : ${where}`); assert.equal(owned(b),clients.get(b.client),`pièces du client : ${where}`); } else if (b.order) { assert.equal(O.orderOf(s,b)?.kind,'build',`ton PC devient une réparation : ${where}`); } }
    for (const o of s.orders) if (o.state==='ready') assert.ok([s.held,...s.shelf].some(b => b?.order===o.id && O.ready(o,b)) || s.counter?.order===o.id, `prête sans PC : ${where}`);
    assert.equal(count(), first, `pièces ou boîtiers : ${where}`); assert.equal(s.money, start+income, `argent : ${where}`);
    for (const v of s.today.list) assert.equal(s.orders.find(o => o.id===v.id)?.state ?? 'ready', 'ready', `visite pour une commande pas prête : ${where}`);
  }
  return gone.length;
}
test('gestes au hasard : chaque PC garde son propriétaire, rien ne se perd, la journée peut finir', () => { let done = 0; for (let seed=1; seed<=300; seed++) done += play(seed*7919,700); assert.ok(done > 120, `trop peu de PC livrés ou vendus : ${done}`); });
test('congédier juste avant de fermer ne fait pas sauter la journée ; « urgent » n’est payé que tenu', () => {
  const s = shopOf(); s.today = { list:[], n:0 }; s.team = [{ role:'tech', wage:120 }]; O.parted(s,'seller',70); O.parted(s,'tech',120); assert.equal(O.wagesDue(s),190); const r = O.endDay(s); assert.equal(r.wages,190); s.team = []; assert.equal(O.wagesDue(s),0);
  const t = shopOf(); t.orders = [{ id:1, kind:'repair', urgent:true, price:150, day:1, state:'open' },{ id:2, kind:'repair', urgent:true, price:150, day:1, state:'ready' }]; O.endDay(t); assert.deepEqual(t.orders.map(o => [o.price,o.urgent,!!o.late]),[[100,false,true],[150,true,false]]); O.endDay(t); assert.equal(t.orders[0].price,100);
});
test('remplir un présentoir ne remet pas toujours le même article', () => {
  const s = { goods:{ souris:20, clavier:20, casque:20 } }, d = {}; assert.equal(O.restock(s,d,6),6); for (const id of ['souris','clavier','casque']) assert.equal(d.items.filter(x => x===id).length,2);
  for (const id of ['clavier','casque','souris']) { const i = d.items.indexOf(id); d.items[i] = null; O.restock(s,d,6); assert.equal(d.items[i],id); }
});
test('les commandes d’exception paient nettement plus que leur estimation', () => {
  for (const t of TEMPLATES) { const o = O.newOrder(newState(),seq(.2),t.id), k = o.price/O.sellPrice(O.makeBuild(t.ref)); assert.ok(t.w<1 ? k>1.2 && k<1.35 : k>.93 && k<1.12, `${t.id} : ${k.toFixed(2)}`); }
});
