// Sauvegarde sur le compte, avec une base simulée. Rien ne doit jamais effacer une partie avancée.
import test from 'node:test'; import assert from 'node:assert'; import { readFileSync } from 'node:fs';
const mem = {}; globalThis.localStorage = { getItem:k => mem[k] ?? null, setItem:(k,v) => { mem[k] = v; } }; globalThis.location = { search:'' };
const base = {}; let down = 0; const doc = p => ({ get:async () => { if (down-- > 0) throw Error('réseau'); return { exists:p in base, data:() => base[p], metadata:{} }; }, set:async v => { base[p] = structuredClone(v); } });
globalThis.window = { claude:{ use:async n => n==='db' ? { doc } : { id:async () => 'u1' } } };
const P = 'data/users/u1/save', K = 'data/users/u1/kept';
const { SaveStore, choose, follows, former, keep, begun } = await import('../js/core/save.js'), { newState, migrate, progressOf, valid } = await import('../js/core/state.js');
const real = () => JSON.parse(readFileSync(new URL('./partie-avancee.json',import.meta.url),'utf8')), copy = s => JSON.parse(JSON.stringify(s)), wipe = () => { for (const k in mem) delete mem[k]; for (const k in base) delete base[k]; };
const tick = () => new Promise(f => setTimeout(f,5)), account = s => { base[P] = { json:JSON.stringify(s), savedAt:s.savedAt }; }, kept = () => JSON.parse(base[K]?.list || '[]');
const played = (s, days=1) => { s = copy(s); for (let i=0;i<days;i++) { s.hist.push({ day:s.day, in:100+i, out:20 }); s.day++; } s.stats.tests++; s.savedAt += 1000; return s; };

test('écrit sur le compte puis relit la même partie', async () => {
  wipe(); const a = new SaveStore(), st = newState(); st.power = true;
  a.save(st); await a.push(); assert.equal(base[P], undefined, 'rien écrit avant lecture');
  assert.equal(await a.cloud(), null); a.save(st); await a.push(); clearTimeout(a.timer);
  assert.ok(base[P]); assert.equal((await new SaveStore().cloud()).power, true);
});
test('une partie avancée traverse la mise à jour sans rien perdre', () => {
  const a = real(), b = migrate(real()); for (const k of Object.keys(a)) assert.deepEqual(b[k], a[k], k); assert.ok(begun(b));
});
test('un champ abîmé ne bloque pas la partie et ne touche pas aux autres', () => {
  for (const k of Object.keys(real())) for (const v of [undefined,null,'x',NaN,-1,[],{}]) { const s = real(); if (v === undefined) delete s[k]; else s[k] = v; if (!valid(s)) continue; const m = migrate(s); progressOf(m); for (const j of ['money','day','stock','goals']) if (j !== k) assert.deepEqual(m[j], real()[j], `${k} → ${j}`); }
});
test('partie neuve lancée avant la réponse du compte : la vraie partie revient', () => {
  const s = real(), neuf = newState(); neuf.goals.power = 1; neuf.savedAt = s.savedAt+5000;
  assert.equal(choose(neuf, s, 0), 'theirs'); assert.equal(choose(newState(), s, 0), 'theirs'); assert.equal(choose(null, s, 0), 'theirs'); assert.equal(choose(s, null, 0), 'mine'); assert.equal(choose(s, newState(), 0), 'mine');
});
test('une seule partie : la plus avancée gagne sans question, quelle que soit l’heure', () => {
  const s = real(), n = played(s), autre = played(s,2); autre.hist[s.hist.length].in = 999; autre.savedAt = n.savedAt+9;
  assert.equal(choose(s, n, s.savedAt), 'theirs'); assert.equal(choose(n, s, 0), 'mine'); assert.equal(choose(n, s, s.savedAt), 'mine'); assert.equal(choose(n, autre, s.savedAt), 'theirs', 'séparées : le jour le plus loin');
  const vieille = copy(s); vieille.savedAt = n.savedAt+9e6; assert.equal(choose(vieille, n, 0), 'theirs', 'ancienne copie réenregistrée plus tard'); assert.equal(choose(n, vieille, n.savedAt), 'mine'); assert.equal(choose(vieille, n, vieille.savedAt), 'theirs');
  assert.ok(follows(n,s)); assert.ok(!follows(s,n)); assert.ok(!follows(autre,n));
});
test('embauche ou achat sur l’autre appareil : suivi, même sans vente', () => {
  const s = real(), n = copy(s); n.team = [{ role:'seller' }]; n.money -= 500; n.savedAt = s.savedAt+1000;
  assert.equal(choose(s, n, s.savedAt), 'theirs'); assert.equal(choose(n, s, s.savedAt), 'mine'); n.savedAt = s.savedAt-5000; assert.equal(choose(s, n, s.savedAt), 'theirs', 'horloge en retard sur l’autre appareil');
});
test('nouvelle partie et retour : la dernière décision gagne partout', () => {
  const s = real(), neuf = { ...newState(), chosen:5, savedAt:9 }; assert.equal(choose(s, neuf, s.savedAt), 'theirs'); assert.equal(choose(neuf, s, 0), 'mine');
  const retour = { ...copy(s), chosen:6 }; assert.equal(choose(neuf, retour, 9), 'theirs'); assert.equal(former([s], neuf).day, s.day); assert.equal(former([s], retour), null, 'déjà en cours'); assert.equal(former([{ ...s, broke:3 }], neuf), null);
  const L = keep([], s); assert.equal(L.length, 1); const debut = { ...neuf, goals:{ power:1 } }; assert.equal(keep(L, debut).length, 2, 'la partie neuve ne passe pas pour l’ancienne');
});
// Trois appareils, un compte : chacun a sa propre mémoire, le compte prévient les autres
const appareil = async (nom, monde) => {
  const m = monde.mem[nom] ??= {}, avec = async f => { const o = globalThis.localStorage; globalThis.localStorage = { getItem:k => m[k] ?? null, setItem:(k,v) => { m[k] = String(v); } }; try { return await f(); } finally { globalThis.localStorage = o; } };
  const doc = p => ({ get:async () => ({ exists:p in monde.base, data:() => monde.base[p], metadata:{} }), set:async v => { monde.base[p] = structuredClone(v); monde.vus.push([p,v]); }, onSnapshot:f => { (monde.ecoute[p] ??= new Set()).add(f); return () => monde.ecoute[p].delete(f); } });
  const w = globalThis.window; globalThis.window = { claude:{ use:async n => n==='db' ? { doc } : { id:async () => 'u1' } } };
  const A = await avec(async () => { const st = new SaveStore(), A = { st, suivis:0, state:st.local() || newState() };
    A.other = (s, at) => { if (s && choose(A.state, s, st.known)==='theirs') { if (!follows(s,A.state)) st.keep(A.state); st.adopt(s, at); A.state = copy(s); A.suivis++; return; } if (s && !follows(A.state,s)) st.keep(s); if (at) st.seen = at; if (begun(A.state) && s?.savedAt !== A.state.savedAt) st.send(A.state); };
    st.onOther = (s, at) => { const o = globalThis.localStorage; globalThis.localStorage = { getItem:k => m[k] ?? null, setItem:(k,v) => { m[k] = String(v); } }; try { A.other(s, at); } finally { globalThis.localStorage = o; } }; A.other(await st.cloud()); return A; });
  globalThis.window = w; A.avec = avec; A.joue = async f => avec(async () => { f(A.state); A.st.save(A.state); await A.st.push(); clearTimeout(A.st.timer); await tick(); }); A.envoie = () => avec(async () => { await A.st.push(); clearTimeout(A.st.timer); await tick(); }); A.ferme = () => { clearTimeout(A.st.timer); A.st.off?.(); A.st.onOther = () => {}; }; A.nom = nom; monde.ici.push(A); return A;
};
const monde = () => ({ mem:{}, base:{}, ecoute:{}, vus:[], ici:[] });
const previent = async M => { for (let n=0; M.vus.length; n++) { assert.ok(n < 20, 'les pages se répondent sans fin'); const [p,v] = M.vus.shift(); for (const f of [...(M.ecoute[p]||[])]) f({ exists:true, data:() => structuredClone(v), metadata:{ fromCache:false, hasPendingWrites:false } }); await tick(); for (const A of M.ici) if (A.st.next) await A.envoie(); } };
test('le cas du 25 décembre : Mac au jour 8, compte et Windows revenus au jour 5', async () => {
  const M = monde(), cinq = real(), huit = played(cinq,3); huit.team = [{ role:'seller' },{ role:'tech' }]; const remis = { ...copy(cinq), savedAt:huit.savedAt+9e6 };
  M.mem.mac = { 'reboot-pc.save':JSON.stringify(huit), 'reboot-pc.save.known':String(huit.savedAt) }; M.mem.win = { 'reboot-pc.save':JSON.stringify(remis), 'reboot-pc.save.known':String(remis.savedAt) }; M.base[P] = { json:JSON.stringify(remis), savedAt:77, dev:'win' };
  const mac = await appareil('mac', M); assert.equal(mac.state.day, huit.day); await mac.envoie(); assert.equal(JSON.parse(M.base[P].json).day, huit.day, 'le compte retrouve la vraie partie');
  const win = await appareil('win', M); assert.equal(win.state.day, huit.day); assert.equal(win.state.team.length, 2, 'les employés sont là'); const salon = await appareil('salon', M); assert.equal(salon.state.day, huit.day); M.ici.forEach(A => A.ferme());
});
test('Windows ouvert d’abord, puis le Mac : même résultat, en direct', async () => {
  const M = monde(), cinq = real(), huit = played(cinq,3), remis = { ...copy(cinq), savedAt:huit.savedAt+9e6 }; M.mem.mac = { 'reboot-pc.save':JSON.stringify(huit), 'reboot-pc.save.known':String(huit.savedAt) }; M.mem.win = { 'reboot-pc.save':JSON.stringify(remis), 'reboot-pc.save.known':String(remis.savedAt) }; M.base[P] = { json:JSON.stringify(remis), savedAt:77, dev:'win' };
  const win = await appareil('win', M); assert.equal(win.state.day, cinq.day); await appareil('mac', M); await M.ici[1].envoie(); await previent(M); assert.equal(win.state.day, huit.day); M.ici.forEach(A => A.ferme());
});
test('il passe d’un appareil à l’autre : toujours là où il s’est arrêté', async () => {
  const M = monde(); M.base[P] = { json:JSON.stringify(real()), savedAt:1, dev:'x' }; const mac = await appareil('mac', M), win = await appareil('win', M), d0 = real().day;
  await mac.joue(s => { s.money = 1234; s.team = [{ role:'seller' }]; }); await previent(M); assert.equal(win.state.money, 1234); assert.equal(win.state.team.length, 1);
  await win.joue(s => { s.money = 900; }); await previent(M); assert.equal(mac.state.money, 900, 'dépense seule, sans vente'); await mac.joue(s => { s.hist.push({ day:s.day, in:1, out:1 }); s.day++; }); await previent(M);
  const salon = await appareil('salon', M); assert.equal(salon.state.day, d0+1); assert.equal(salon.state.money, 900); assert.equal(win.state.day, d0+1);
  await salon.joue(s => { s.money = 50; }); await previent(M); for (const A of M.ici) assert.equal(A.state.money, 50, A.nom); assert.equal(mac.st.kept().length, 0); M.ici.forEach(A => A.ferme());
});
test('nouvelle partie sur un appareil, puis retour : les autres suivent, rien n’est perdu', async () => {
  const M = monde(), s0 = real(); M.base[P] = { json:JSON.stringify(s0), savedAt:1, dev:'x' }; const mac = await appareil('mac', M), win = await appareil('win', M);
  await win.avec(async () => { win.st.keep(win.state); win.state = { ...newState(), chosen:100 }; }); await win.joue(s => { s.goals.power = 1; }); await previent(M); assert.equal(mac.state.day, 1); 
  const gardee = await mac.avec(async () => former(mac.st.kept(), mac.state)); assert.equal(gardee.day, s0.day); assert.equal(gardee.money, s0.money);
  await mac.avec(async () => { mac.st.keep(mac.state); mac.state = { ...copy(gardee), chosen:101 }; }); await mac.joue(() => {}); await previent(M); assert.equal(win.state.day, s0.day); assert.equal(win.state.money, s0.money); M.ici.forEach(A => A.ferme());
});
test('page fermée pendant un envoi : la dernière action part quand même', async () => {
  wipe(); account(real()); const a = new SaveStore(); a.onOther = () => {}; const s = await a.cloud(); s.money = 4321; a.save(s); const lent = a.push(); await a.push(true); assert.equal(JSON.parse(base[P].json).money, 4321); await lent; clearTimeout(a.timer);
});
test('deux appareils en même temps, parties séparées : l’autre est gardée de côté', async () => {
  wipe(); const s = real(); account(s); const a = new SaveStore(); await a.cloud(); await tick();
  const autre = played(s,1); autre.hist[s.hist.length].in = 7; base[P] = { json:JSON.stringify(autre), savedAt:123, dev:'autre' };
  const moi = played(s,3); a.save(moi); await a.push(); await tick(); clearTimeout(a.timer);
  assert.equal(JSON.parse(base[P].json).day, moi.day); assert.deepEqual(a.kept().map(k => k.day), [autre.day]); assert.deepEqual(kept().map(k => k.day), [autre.day]);
  const b = new SaveStore(); delete mem['reboot-pc.save.kept']; await b.cloud(); await tick(); assert.equal(b.kept().length, 1, 'retrouvée sur un autre appareil');
});
test('parties gardées : pas de doublon, la suite remplace, la moins avancée part en premier', () => {
  const s = real(), n = played(s); let L = keep([], s); assert.equal(keep(L, copy(s)), L); L = keep(L, n); assert.equal(L.length, 1); assert.equal(L[0].day, n.day); assert.equal(keep(L, s), L); assert.equal(keep(L, newState()), L);
  for (let i=0;i<12;i++) { const z = newState(); z.goals.power = 1; z.hist = [{ day:1, in:i, out:0 }]; z.day = 2; z.savedAt = 9e12+i; L = keep(L, z); } assert.equal(L.length, 8); assert.ok(L.some(k => progressOf(k) === progressOf(n)));
});
test('compte illisible : l’original est mis de côté avant toute écriture', async () => {
  wipe(); base[P] = { json:'{"v":9,"argent":1}', savedAt:5 }; const a = new SaveStore(); assert.equal(await a.cloud(), null); assert.equal(base[K].unread, '{"v":9,"argent":1}');
});
test('partie de l’appareil illisible : on le dit, l’original reste intact', async () => {
  const lire = raw => { wipe(); if (raw !== undefined) mem['reboot-pc.save'] = raw; const a = new SaveStore(); return [a, a.local()]; }, bonne = JSON.stringify(real());
  for (const raw of [bonne.slice(0,900), '{"v":2,"money":12', '{"score":12,"niveau":3}']) { // texte coupé, JSON d’un autre jeu
    const [a, s] = lire(raw); assert.equal(s, null); assert.match(a.lostText(), /original est gardé/); assert.equal(mem['reboot-pc.save.unread'], raw); assert.equal(mem['reboot-pc.save'], raw, 'rien d’écrit tant qu’on n’a pas joué');
    a.save(newState()); clearTimeout(a.timer); assert.equal(mem['reboot-pc.save.unread'], raw, 'l’original survit à la nouvelle partie');
  }
  for (const raw of [undefined, '', 'null', bonne]) assert.equal(lire(raw)[0].lostText(), '', String(raw).slice(0,9)); // rien, vide ou partie saine : pas de message
  { wipe(); mem['reboot-pc.save'] = '{"v":2'; mem['reboot-pc.save.kept'] = JSON.stringify([real()]); const a = new SaveStore(); a.local(); assert.match(a.lostText(), /original est gardé/); }
  { wipe(); mem['reboot-pc.save'] = '{"v":2'; account(real()); const a = new SaveStore(); a.local(); assert.equal((await a.cloud()).day, real().day); await tick(); assert.equal(a.lostText(), '', 'le compte a la partie : pas de message'); }
  { wipe(); mem['reboot-pc.save'] = '{"v":2'; const a = new SaveStore(); a.local(); assert.equal(await a.cloud(), null); await tick(); assert.match(a.lostText(), /original/, 'compte vide : on le dit'); }
  { wipe(); mem['reboot-pc.save'] = '{"v":2'; const f = localStorage.setItem; localStorage.setItem = () => { throw Error('plein'); }; const a = new SaveStore(); a.local(); localStorage.setItem = f; a.save(newState()); clearTimeout(a.timer); assert.equal(mem['reboot-pc.save'], '{"v":2', 'pas de copie possible : on n’écrit pas par-dessus'); }
});
test('réseau coupé : on réessaie sans rien écrire', async () => {
  wipe(); account(real()); down = 1; const a = new SaveStore(); const s = await a.cloud(); assert.equal(s.day, real().day); await tick();
});
test('deux onglets : l’ancien n’efface pas la partie de l’autre', () => {
  wipe(); const s = real(); mem['reboot-pc.save'] = JSON.stringify(s); const a = new SaveStore(); const vieux = a.local(); const n = played(s,2); mem['reboot-pc.save'] = JSON.stringify(n);
  a.save(vieux); clearTimeout(a.timer); assert.deepEqual(a.kept().map(k => k.day), [n.day]);
});
// ---------- Trois parties au plus
const { games, others, roomFor, same, gidOf, SLOTS } = await import('../js/core/save.js');
const neuve = (t, d=1) => { const s = { ...newState(), chosen:t, gid:`n${t}`, savedAt:t+1 }; s.goals.power = 1; for (let i=1;i<d;i++) { s.hist.push({ day:s.day, in:i, out:1 }); s.day++; } return s; };
test('trois parties : aucune ne remplace l’autre, même au premier jour, et la quatrième est refusée', () => {
  const vraie = { ...real(), gid:gidOf(real()) }, a = neuve(1000), b = neuve(2000); assert.equal(SLOTS,3); assert.ok(roomFor([],vraie)); assert.ok(!roomFor([],newState()));
  let L = keep([],vraie); assert.ok(roomFor(L,a)); L = keep(L,a); assert.equal(L.length,2); assert.equal(games(L,b).length,3); assert.ok(!roomFor(L,b)); assert.deepEqual(games(L,b).map(gidOf),['g'+(vraie.chosen||0),'n1000','n2000']);
  assert.ok(!follows(b,a) && !same(a,b)); L = keep(L,b); assert.equal(L.length,3); assert.deepEqual(games(L,a).map(gidOf),games(L,b).map(gidOf),'l’ordre ne bouge pas'); assert.equal(games(L,vraie).find(k => gidOf(k)==='g'+(vraie.chosen||0)).money,real().money);
});
test('copie de secours de la même partie : elle ne prend pas de place ; partie en faillite non plus', () => {
  const s = real(), autre = played(s); autre.hist.at(-1).in = 777; const moi = played(s,2), L = keep([],autre); assert.equal(others(L,moi).length,0); assert.ok(roomFor(L,moi)); assert.equal(others([{ ...neuve(5,3), broke:3 }],moi).length,0);
});
test('huit copies au plus : la seule copie d’une partie ne part jamais avant un doublon', () => {
  const a = neuve(1000); let L = keep([],a); for (let i=0;i<12;i++) { const z = neuve(2000,3); z.hist[0].in = 50+i; z.savedAt = 9e12+i; L = keep(L,z); } assert.equal(L.length,8); assert.ok(L.some(k => k.gid==='n1000'));
});
test('changer de partie puis revenir : chacune reprend où elle en était', () => {
  wipe(); const st = new SaveStore(), vraie = { ...real(), gid:gidOf(real()) }; st.keep(vraie); let cur = neuve(1000,2); cur.money = 77; st.keep(cur); cur = { ...copy(st.kept().find(k => k.gid===vraie.gid)), chosen:3000 }; assert.equal(cur.money,real().money); cur = played(cur); st.keep(cur);
  assert.deepEqual(st.kept().map(gidOf).sort(),[vraie.gid,'n1000'].sort()); assert.equal(st.kept().find(k => k.gid===vraie.gid).day,real().day+1); assert.equal(st.kept().find(k => k.gid==='n1000').money,77);
});
test('partie supprimée : elle ne revient pas par un autre appareil, les autres restent', async () => {
  const M = monde(), s0 = real(); M.base[P] = { json:JSON.stringify(s0), savedAt:1, dev:'x' }; const mac = await appareil('mac',M), win = await appareil('win',M), a = neuve(1000,3), b = neuve(2000,2);
  await mac.avec(async () => { mac.st.keep(a); mac.st.keep(b); await tick(); }); await win.avec(async () => { await win.st.pullKept(); assert.deepEqual(win.st.kept().map(gidOf).sort(),['n1000','n2000']); });
  await mac.avec(async () => { assert.ok(mac.st.drop(a)); await tick(); assert.deepEqual(mac.st.kept().map(gidOf),['n2000']); });
  await win.avec(async () => { await win.st.pushKept(); await tick(); assert.deepEqual(win.st.kept().map(gidOf),['n2000']); }); await mac.avec(async () => { await mac.st.pullKept(); assert.deepEqual(mac.st.kept().map(gidOf),['n2000']); });
  assert.equal(JSON.parse(M.base[P].json).money,s0.money,'la partie en cours n’est pas touchée'); M.ici.forEach(A => A.ferme());
});
