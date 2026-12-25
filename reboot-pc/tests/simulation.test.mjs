// Des centaines de parties jouées au hasard avec les seules règles (sans 3D), les invariants vérifiés à chaque pas.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as O from '../js/shop/orders.js'; import * as R from '../js/assembly/rules.js'; import { newState, migrate, valid } from '../js/core/state.js';
import { CATALOG, CABLES } from '../js/data/catalog.js'; import { UPGRADES, RENT } from '../js/data/upgrades.js'; import { TEMPLATES, FAULTS } from '../js/data/people.js';

let seed = 1; const rnd = () => (seed = (seed*48271)%2147483647)/2147483647, pick = l => l[rnd()*l.length|0], ids = slot => Object.keys(CATALOG).filter(i => CATALOG[i].slot===slot);
const money = s => { assert.ok(Number.isInteger(s.money), `argent ${s.money}`); for (const n of [...Object.values(s.stock), ...Object.values(s.goods)]) assert.ok(Number.isInteger(n) && n >= 0, 'stock'); assert.ok(Number.isInteger(s.rep) && s.rep >= 0, 'réputation'); };
// Achète au panier ce qui manque, puis ouvre le carton
const need = (s, list) => { const want = {}; for (const id of list) want[id] = (want[id]||0)+1; for (const [id,n] of Object.entries(want)) { const have = CATALOG[id].slot==='case' ? s.cases.filter(x => x===id).length : s.stock[id]||0; if (have < n) O.addCart(s,id,n-have); } if (!O.cartCount(s)) return; const t = O.cartTotal(s), m = s.money; if (O.room(s) < t) { assert.equal(O.buyCart(s).ok,false); assert.equal(s.money,m); s.money = Math.max(0,s.money)+t; } const before = s.money; assert.ok(O.buyCart(s).ok); assert.equal(s.money,before-t); O.unpack(s); assert.equal(s.box.length,0); };
const cables = b => { for (const c of R.availableCables(b)) R.plug(b,c); };
// Gestes au hasard sur l'établi : rien ne doit se retrouver dans un état impossible
function fiddle(s, b, n) {
  for (let i=0;i<n;i++) {
    const x = rnd(), slot = pick(R.PARTS), id = pick(ids(slot)), c = b.parts.cpu, mb = b.parts.motherboard;
    if (x < .35) { need(s,[id]); const can = R.canInstall(b,id).ok; assert.equal(R.install(b,id).ok, can); if (can) s.stock[id]--; }
    else if (x < .55) { const own = !!b.parts[slot]?.own, r = R.remove(b,slot); if (r.ok) { assert.equal(r.own,own); if (!r.own) s.stock[r.id] = (s.stock[r.id]||0)+1; } }
    else if (x < .65 && b.aside?.[slot]) { const was = b.aside[slot]; if (R.install(b,was.id,true).ok) assert.ok(b.parts[slot].own && !b.parts[slot].loose && !!b.parts[slot].bad===!!was.bad, 'pièce du client remise'); }
    else if (x < .7) R.applyPaste(b); else if (x < .78) R.plug(b,pick(Object.keys(CABLES))); else if (x < .86) { if (b.parts[slot]) b.parts[slot].secured = true; }
    for (const k in b.cables) assert.ok(CABLES[k].needs.every(p => b.parts[p]), `câble ${k} sur une pièce absente`);
    for (const k of ['cpu','cooler','ram','ssd','gpu']) assert.ok(!b.parts[k] || b.parts.motherboard, k+' sans carte mère');
    if (c && mb && b.parts.cpu) assert.equal(CATALOG[b.parts.cpu.id].socket, CATALOG[b.parts.motherboard.id].socket);
    assert.ok(!b.paste || b.parts.cpu, 'pâte sans processeur'); const p = R.progress(b); assert.ok(p.done >= 0 && p.done <= p.total);
    const d = R.diagnose(b); assert.ok(!/undefined|NaN/.test(JSON.stringify(d)), JSON.stringify(d));
  }
}
// Répare avec les gestes du joueur, en suivant ce que le test annonce
function fix(s, b) {
  b.panel = false;
  const put = (slot, id) => { need(s,[id]); const r = R.install(b,id); assert.ok(r.ok, r.reason); s.stock[id]--; b.parts[slot].secured = true; };
  const out = slot => { const r = R.remove(b,slot); assert.ok(r.ok, r.reason); if (!r.own) s.stock[r.id] = (s.stock[r.id]||0)+1; return r; };
  for (let i=0;i<14;i++) {
    const d = R.diagnose(b); if (d.ok) return true;
    if (d.code==='ramloose') R.reseat(b,'ram'); else if (d.code==='gpuloose') R.reseat(b,'gpu'); else if (d.code==='dust') R.blow(b,1); else if (d.code==='os') b.osBad = false; else if (d.code==='rgb') b.rgbOff = false;
    else if (d.code==='paste') { const r = out('cooler'); R.applyPaste(b); R.install(b,r.id,r.own); b.parts.cooler.secured = true; }
    else if (d.code==='watts') { out('psu'); put('psu','corsaro_750'); } else if (d.code.startsWith('bad')) { const k = d.code.slice(3), r = out(k); put(k,r.id); }
    else if (d.code==='loose') for (const k in b.parts) b.parts[k].secured = true; else if (!['power','front','cpu','gpu','cpufan','airflow'].includes(d.code)) return false;
    cables(b);
  }
  return R.diagnose(b).ok;
}

test('300 parties au hasard : argent entier, réparations possibles, commandes rentables, loyer juste', () => {
  const random = Math.random; Math.random = rnd;
  try {
    for (let game=0; game<300; game++) {
      seed = 1000+game*7919; let s = newState(); if (game%3===0) s.money = 60000;
      for (let day=0; day<12; day++) {
        for (const [id,u] of Object.entries(UPGRADES)) if (!s.up[id] && rnd() < .2 && O.level(s) >= u.lvl && !(u.need||[]).some(n => !s.up[n]) && s.money >= u.price) { O.pay(s,u.price,u.name,'work'); s.up[id] = 1; s.use[u.group] = id; }
        for (const v of O.planDay(s,rnd)) {
          if (v.t==='order' && rnd() < .7) { const o = O.newOrder(s,rnd); o.state = 'open'; assert.ok(o.price > 0 && o.price%10===0); s.orders.push(o); }
          else if (v.t==='repair' || v.t==='return') {
            const old = v.t==='return' ? s.sold[0] : null, o = O.newRepair(s,rnd,v.fault,old), b = o.build; b.order = o.id; o.build = null;
            assert.equal(R.diagnose(b).ok,false,'un PC en panne doit échouer au test');
            // un joueur qui tripote tout, puis qui remet les pièces du client : la panne reste réparable
            if (rnd() < .5) { b.panel = false; fiddle(s,b,20); b.panel = false; for (const k of ['gpu','ssd','ram','cooler','cpu','motherboard','psu','fan']) if (b.parts[k] && !b.parts[k].own) { if (k==='motherboard') for (const u of ['gpu','ssd','ram','cooler','cpu']) if (b.parts[u]) R.remove(b,u); if (k==='cpu' && b.parts.cooler) R.remove(b,'cooler'); R.remove(b,k); }
              for (const k of ['motherboard','cpu','cooler','ram','ssd','psu','gpu','fan']) if (!b.parts[k] && b.aside?.[k]) { if (k==='cooler') R.applyPaste(b); if (b.parts.motherboard) b.parts.motherboard.secured = true; assert.ok(R.install(b,b.aside[k].id,true).ok, 'pièce du client qui ne rentre plus'); b.parts[k].secured = true; } cables(b); }
            assert.ok(fix(s,b), `${o.fault} → ${R.diagnose(b).code}`); const x = O.bill(o,b); assert.ok(Number.isInteger(x.total) && x.total >= 0); if (o.kind==='repair') assert.ok(x.total > x.cost, `${o.fault} à perte`); else assert.equal(x.total,0); if (x.total) O.earn(s,x.total,'Réparation'); s.rep += x.rep; s.stats.fixed++;
          }
          money(s);
        }
        for (const o of [...s.orders]) if (o.kind==='build') {
          const t = TEMPLATES.find(x => x.id===o.tpl); need(s,t.ref); s.cases.splice(s.cases.indexOf(t.ref[0]),1); const b = O.makeBuild(t.ref); for (const id of t.ref.slice(1)) s.stock[id]--;
          assert.ok(R.diagnose(b).ok && O.meets(o.need,b), t.id); const x = O.bill(o,b); assert.ok(x.total > x.cost, `${t.id} à perte`); O.earn(s,x.total,'PC'); s.rep += x.rep; s.orders = s.orders.filter(q => q!==o); const c = JSON.parse(JSON.stringify(b)); s.sold = [...s.sold,{ name:o.name, look:o.look, build:c }].slice(-5);
        }
        const free = R.newBuild(pick(ids('case'))); free.panel = false; fiddle(s,free,40);
        const m = s.money, rent = RENT(s), r = O.endDay(s); assert.equal(s.money,m-rent); assert.equal(r.rent,rent); money(s); assert.ok(s.hist.length <= 14 && s.book.list.length <= 40);
        if (rnd() < .1) { s = migrate(JSON.parse(JSON.stringify(s))); assert.ok(valid(s)); }
      }
    }
  } finally { Math.random = random; }
  assert.equal(FAULTS.length, 14);
});
