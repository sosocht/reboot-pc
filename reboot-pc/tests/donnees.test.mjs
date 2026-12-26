// Données : parties abîmées, synchronisation avec une fausse base en mémoire. Rien ne touche la vraie.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const mem = {}; globalThis.localStorage = { getItem:k => mem[k] ?? null, setItem:(k,v) => { mem[k] = String(v); } }; globalThis.location = { search:'' };
const base = {}, log = []; let slow = 0, fail = null, cache = false;
const doc = p => ({ get:async () => { if (slow) await new Promise(f => setTimeout(f,slow)); return { exists:p in base, data:() => base[p], metadata:{ fromCache:cache } }; },
  set:async v => { log.push(p); if (fail) throw fail; if (JSON.stringify(v).length > 256*1024) throw Object.assign(Error('trop gros'),{ code:'invalid_argument' }); base[p] = structuredClone(v); } });
globalThis.window = { claude:{ use:async n => n==='db' ? { doc } : { id:async () => 'u1' } } };
const P = 'data/users/u1/save', K = 'data/users/u1/kept';
const { SaveStore, follows, games, keep, fit, bytes, DOC_MAX } = await import('../js/core/save.js'), { newState, migrate } = await import('../js/core/state.js');
const { WAGES } = await import('../js/core/repair.js'), O = await import('../js/shop/orders.js'), R = await import('../js/assembly/rules.js');
const real = () => JSON.parse(readFileSync(new URL('./partie-avancee.json',import.meta.url),'utf8')), copy = s => JSON.parse(JSON.stringify(s));
const wipe = () => { for (const k in mem) delete mem[k]; for (const k in base) delete base[k]; log.length = 0; slow = 0; fail = null; cache = false; };
const tick = (ms=5) => new Promise(f => setTimeout(f,ms)), account = (s, at=1) => { base[P] = { json:JSON.stringify(s), savedAt:at, dev:'autre' }; };
const open = async () => { const a = new SaveStore(); a.onOther = () => {}; const s = await a.cloud(); await tick(); return [a,s]; };
const stop = a => clearTimeout(a.timer);
const fixed = change => { const s = real(); change(s); const lost = []; return [migrate(s,lost), lost]; };

test('un visage, une demande ou un personnage abîmés ne font plus planter le chargement', () => {
  const s0 = real(); s0.orders = [O.newOrder(s0)];
  for (const change of [s => { s.orders = copy(s0.orders); s.orders[0].look = 'toString'; s.orders[0].name = 'Karim'; }, s => { s.orders = copy(s0.orders); s.orders[0].need = [{}]; }, s => { s.orders = copy(s0.orders); delete s.orders[0].need; },
    s => { s.orders = copy(s0.orders); s.orders[0].need = { case:'inconnu' }; }, s => { s.skin = { who:'xx', size:'x' }; }]) {
    const [m,lost] = fixed(change); for (const o of m.orders) O.checkNeeds(o.need, null); assert.ok(lost.length, 'ce qui est retiré est dit'); assert.equal(m.skin.who, 'm04');
  }
});
test('la caisse reste un nombre : salaire, comptes et panier abîmés', () => {
  const [m,lost] = fixed(s => { s.team = [{ role:'seller', wage:'cle_usb' },{ role:'seller', wage:70 },{ role:'tech' }]; s.book = { in:'x', out:0, list:[], gone:{ stock:{} } }; s.cart = { cle_usb:-3, amdor_r5:1.5 }; s.stock.amdor_r5 = -2; });
  assert.deepEqual(m.team.map(t => t.role), ['seller','tech']); assert.equal(m.team[1].wage, WAGES.tech); assert.ok(lost.includes('salaire'));
  assert.equal(m.cart.cle_usb, undefined); assert.equal(m.cart.amdor_r5, 2); assert.equal(m.stock.amdor_r5, undefined);
  const before = m.money; assert.ok(O.buyCart(m).ok); assert.ok(m.money < before, 'un panier ne rapporte jamais d’argent'); O.endDay(m); assert.ok(Number.isFinite(m.money));
});
test('salaires de secours : les mêmes que dans shop/team.js', () => {
  const src = readFileSync(new URL('../js/shop/team.js',import.meta.url),'utf8'); for (const [role,w] of Object.entries(WAGES)) assert.match(src, new RegExp(`${role}:\\{[^\\n]*wage:${w}\\b`));
});
test('commandes en double, numéro suivant, position hors des murs', () => {
  const [m] = fixed(s => { const o = O.newOrder(s); o.id = 40; s.orders = [o,copy(o)]; s.nid = 2; s.player.x = 1e9; s.player.z = -1e9; });
  assert.equal(m.orders.length, 1); assert.ok(m.nid > 40); assert.equal(m.player.x, 4.8); assert.equal(m.player.z, -3.6);
});
test('une partie saine n’est pas touchée', () => { const lost = [], a = real(), b = migrate(real(), lost); assert.deepEqual(lost, []); for (const k in a) assert.deepEqual(b[k], a[k], k); });
test('journées abîmées : l’enregistrement continue et « Mes parties » s’ouvre', () => {
  wipe(); const bad = { ...real(), hist:1e9, gid:7 }; assert.equal(follows(real(), bad), follows(real(), bad)); games([bad], real());
  mem['reboot-pc.save'] = JSON.stringify(bad); const a = new SaveStore(), s = real(); a.save(s); stop(a); assert.ok(a.safe);
});
test('2000 parties abîmées au hasard : jamais d’exception', () => {
  let seed = 5; const rnd = () => (seed = (seed*48271)%2147483647)/2147483647, pick = l => l[rnd()*l.length|0], random = Math.random; Math.random = rnd;
  try {
    const s0 = migrate(real()); s0.orders = [O.newOrder(s0)]; s0.counter = O.newRepair(s0).build; s0.sold = [{ name:'Léa', look:1, build:copy(s0.counter) }]; s0.team = [{ role:'tech', wage:120 }]; s0.deco = [{ uid:1, id:'table_pc', x:0, z:0, r:0, pc:copy(s0.counter) }]; s0.today = { n:0, list:[{ t:'order', o:O.newOrder(s0) }] };
    const walk = (o, out=[]) => { if (o && typeof o==='object') for (const k of Object.keys(o)) { out.push([o,k]); walk(o[k],out); } return out; };
    const BAD = () => copy({ v:pick([null,0,-1,1e308,1.5,'x','',true,[],{},[null],{ a:1 },'__proto__','toString',{ id:'inconnu' },99999999999,'cle_usb',[{}]]) }).v;
    for (let i=0;i<2000;i++) {
      const s = copy(s0); for (let n=1+(rnd()*4|0); n>0; n--) { const P = walk(s), [o,k] = pick(P); if (rnd()<.2) delete o[k]; else o[k] = BAD(); }
      const t = copy(s); if (!(t.v===2 && t.stock && Array.isArray(t.shelf) && t.player)) continue;
      follows(s0,t); games(keep([],t), s0); const m = migrate(t); O.tidyOwners(m); for (const b of O.allPCs(m)) { R.diagnose(b); R.care(b); O.sellPrice(b); } for (const o of m.orders) if (o.kind==='build') O.checkNeeds(o.need, null);
      O.planDay(m,rnd); O.buyCart(m); O.unpack(m); O.endDay(m); assert.ok(Number.isFinite(m.money), `argent ${m.money} (essai ${i})`);
    }
  } finally { Math.random = random; }
});

test('réponse lente : un envoi en cours n’écrase pas la partie reprise d’un autre appareil', async () => {
  wipe(); account(real()); const [a,s] = await open(); const mine = copy(s); mine.money = 1; a.save(mine); stop(a);
  slow = 30; const sending = a.push(); await tick(1);
  const other = copy(s); other.money = 777; other.savedAt = mine.savedAt+10; account(other, 50); a.adopt(other, 50); // arrivé par le suivi en direct pendant l'envoi
  await sending; stop(a); assert.equal(JSON.parse(base[P].json).money, 777); assert.equal(a.next, null);
});
test('rien n’a changé : pas de nouvelle écriture sur le compte', async () => {
  wipe(); const [a] = await open(), s = real(); a.save(s); await a.push(); stop(a); const n = log.filter(p => p===P).length; a.save(s); await a.push(); stop(a); assert.equal(log.filter(p => p===P).length, n);
  s.money++; a.save(s); await a.push(); stop(a); assert.equal(log.filter(p => p===P).length, n+1);
});
test('refus définitif du compte : on n’insiste pas toutes les quinze secondes', async () => {
  wipe(); const [a] = await open(); const waits = []; const later = a.later.bind(a); a.later = ms => waits.push(ms); fail = Object.assign(Error('plein'),{ code:'quota_exceeded' });
  a.next = JSON.stringify(real()); await a.push(); assert.equal(waits.at(-1), 300000); fail = Error('réseau'); await a.push(); await a.push(); assert.deepEqual(waits.slice(-2), [15000,30000]); assert.equal(a.status,'local'); assert.ok(a.next, 'rien de perdu'); a.later = later; stop(a);
});
test('copie en mémoire (fromCache) : on attend le vrai compte avant d’écrire', async () => {
  wipe(); const [a] = await open(); cache = true; a.next = JSON.stringify(real()); await a.push(); stop(a); assert.equal(base[P], undefined); cache = false; await a.push(); stop(a); assert.ok(base[P]);
});
test('huit très grandes parties gardées : la liste du compte tient dans un document', async () => {
  const big = i => ({ ...real(), gid:'n'+i, savedAt:i, day:10+i, recent:Array(3000).fill('abcdefghij') }), L = Array.from({ length:8 }, (_,i) => big(i+1));
  assert.ok(bytes({ list:JSON.stringify(L) }) > 256*1024); const F = fit(L); assert.ok(bytes({ list:JSON.stringify(F) }) <= DOC_MAX); assert.ok(F.length >= 3); assert.ok(F.some(k => k.gid==='n8'), 'la plus avancée reste');
  wipe(); mem['reboot-pc.save.kept'] = JSON.stringify(L); const [a] = await open(); await a.pushKept(); assert.ok(base[K], 'acceptée par la base'); assert.equal(JSON.parse(mem['reboot-pc.save.kept']).length, 8, 'la copie d’ici garde tout');
});
test('nouvel appareil, compte illisible et liste pleine : aucune partie gardée ne disparaît', async () => {
  wipe(); const L = [...Array(7)].map((_,i) => { const s = real(); s.gid = 'n'+i; s.day = 5+i; s.savedAt = 1000+i; s.gros = 'x'.repeat(20000); return s; }); base[K] = { list:JSON.stringify(L), gone:'[]', savedAt:1 }; base[P] = { json:JSON.stringify({ v:9, x:'y'.repeat(110000) }), savedAt:5 };
  const [a] = await open(); stop(a); await tick(20); const ici = new Set(a.kept().map(k => k.gid)); for (const k of L) assert.ok(ici.has(k.gid), k.gid+' perdue'); assert.ok(base[K].unread.startsWith('{"v":9'));
});
test('liste du compte abîmée : recopiée telle quelle, jamais vidée', async () => {
  wipe(); base[K] = { list:'[{"coupée":', gone:'[]', savedAt:1 }; base[P] = { json:'{"v":9}', savedAt:5 }; const [a] = await open(); stop(a); await tick(20); assert.equal(base[K].list,'[{"coupée":');
});
test('le compte contient quelque chose d’illisible écrit pendant qu’on joue : mis de côté avant d’écrire', async () => {
  wipe(); account(real()); const [a,s] = await open(); base[P] = { json:'{"autre":1}', savedAt:99, dev:'autre' }; s.money++; a.save(s); await a.push(); await tick(); stop(a);
  assert.equal(base[K].unread, '{"autre":1}'); assert.equal(JSON.parse(base[P].json).money, s.money);
});
test('partie d’une version plus récente : jamais écrasée, ici comme sur le compte', async () => {
  wipe(); const next = JSON.stringify({ ...real(), v:3 }); mem['reboot-pc.save'] = next; base[P] = { json:next, savedAt:5 };
  const a = new SaveStore(); assert.equal(a.local(), null); assert.match(a.lostText(), /plus récente/); await a.cloud(); await tick(); a.save(newState()); await a.push(); stop(a);
  assert.equal(mem['reboot-pc.save'], next); assert.equal(base[P].json, next);
});
test('deux parties illisibles de suite : la première copie reste', () => {
  wipe(); mem['reboot-pc.save'] = 'coupée 1'; new SaveStore().local(); mem['reboot-pc.save'] = 'coupée 2'; new SaveStore().local();
  assert.equal(mem['reboot-pc.save.unread'], 'coupée 1'); assert.match(mem['reboot-pc.save.original'], /coupée 2/);
});

test('partie piégée : aucun prototype n’est pollué', () => {
  const raw = JSON.stringify(real()).replace('"stock":{','"__proto__":{"pirate":1},"constructor":{"prototype":{"pirate":1}},"stock":{"__proto__":{"pirate":1},');
  const m = migrate(JSON.parse(raw), []); assert.equal({}.pirate, undefined); assert.equal(m.stock.pirate, undefined); O.endDay(m);
});

// La double copie du site (app/app.js), jouée avec un faux navigateur : seule la partie « gardée deux fois » est exécutée
function appli({ saved, guard, delay = 0, forbidden = false }) {
  const src = readFileSync(new URL('../app/app.js',import.meta.url),'utf8'), part = src.slice(src.indexOf('// ---------- La partie, gardée deux fois'), src.indexOf('// ---------- Carnet de bord'));
  class Storage { setItem(k,v) { this.m[k] = String(v); } removeItem(k) { delete this.m[k]; } }
  const L = Object.assign(new Storage(), { m:{ ...saved } }), session = Object.assign(new Storage(), { m:{} }); L.getItem = k => L.m[k] ?? null; L.key = i => Object.keys(L.m)[i]; Object.defineProperty(L,'length',{ get:() => Object.keys(L.m).length });
  const db = { partie:guard }, later = f => setTimeout(f,0);
  const store = { get:k => { const q = {}; later(() => { q.result = db[k]; q.onsuccess?.(); }); return q; }, put:(v,k) => { db[k] = v; } };
  const base = { transaction:() => { const t = { objectStore:() => store }; setTimeout(() => t.oncomplete?.(),10); return t; }, createObjectStore() {} };
  const indexedDB = { open:() => { const q = {}; setTimeout(() => { q.result = base; q.onsuccess?.(); }, delay); return q; } };
  const env = { Storage, indexedDB, document:{ addEventListener() {} }, addEventListener() {}, setInterval() {}, window:{}, carnet() {},
    setTimeout:(f,ms) => setTimeout(f, ms===5000 ? 20 : ms), clearTimeout, get:k => forbidden ? null : L.getItem(k), set:(k,v) => { if (!forbidden) L.m[k] = v; } };
  Object.defineProperty(env,'localStorage',{ enumerable:true, get:() => { if (forbidden) throw Error('interdit'); return L; } });
  const names = Object.keys(env).filter(k => k!=='localStorage'), run = new Function('env', `const { ${names.join(',')} } = env; with ({ get localStorage() { return env.localStorage; } }) { return (async () => { ${part}\n await rendre(); return { garder }; })(); }`);
  return { L, session, db, run:run(env) };
}
const guard = { n:500, data:{ 'reboot-pc.save':'{"money":9999}' } };
test('site : une garde trop lente au lancement n’est jamais écrasée par une partie neuve', async () => {
  const a = appli({ saved:{}, guard:copy(guard), delay:60 }); const { garder } = await a.run; a.L.setItem('reboot-pc.save','{"money":1}'); await tick(150); await garder(); assert.equal(a.db.partie.data['reboot-pc.save'], '{"money":9999}');
});
test('site : garde plus avancée mais illisible au lancement : la session jouée n’est pas remplacée ensuite, et l’ancienne est mise de côté', async () => {
  const a = appli({ saved:{ 'reboot-pc.save':'{"money":990}', 'reboot-app.n':'490' }, guard:copy(guard), delay:60 }); const { garder } = await a.run; a.L.setItem('reboot-pc.save','{"money":1200}'); await tick(150); await garder(); await tick(30);
  assert.equal(a.db.partie.data['reboot-pc.save'],'{"money":1200}'); assert.equal(a.db.avant.data['reboot-pc.save'],'{"money":9999}'); assert.ok(+a.L.m['reboot-app.n'] >= a.db.partie.n,'au prochain lancement, rien ne revient en arrière');
});
test('site : mémoire vidée, la partie est rendue ; la garde lue, elle suit ensuite le jeu', async () => {
  const a = appli({ saved:{}, guard:copy(guard) }); const { garder } = await a.run; assert.equal(a.L.m['reboot-pc.save'], '{"money":9999}'); a.L.setItem('reboot-pc.save','{"money":5}'); await garder(); assert.equal(a.db.partie.data['reboot-pc.save'], '{"money":5}'); assert.ok(a.db.partie.n > 500);
});
test('site : stockage interdit, sessionStorage s’écrit toujours (sinon la remise à neuf bouclait)', async () => {
  const a = appli({ saved:{}, guard:undefined, forbidden:true }); await a.run; a.session.setItem('reboot-app.neuf','1'); assert.equal(a.session.m['reboot-app.neuf'], '1');
});
