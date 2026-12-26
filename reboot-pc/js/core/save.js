// Sauvegarde : copie immédiate dans le navigateur + copie sur le compte Claude (retrouvée sur tous les appareils).
// Un seul joueur, une seule partie, sur tous ses appareils. Trois règles : on n'écrit jamais sur le compte avant de l'avoir lu ;
// un appareil resté en retard reprend la partie du compte tout seul, sans question ; une partie remplacée est gardée de côté.
import { valid, progressOf, VERSION } from './state.js';
const TQ = new URLSearchParams(location.search).get('test'), TEST = TQ !== null, TN = TQ ? '.'+TQ : ''; // mode test : clé séparée, la vraie partie n’est jamais touchée
const KEY = TEST ? 'reboot-pc.test'+TN : 'reboot-pc.save', PREF = TEST ? 'reboot-pc.test-prefs'+TN : 'reboot-pc.prefs', KEPT = KEY+'.kept', ORIG = KEY+'.original', DEV = 'reboot-pc.device', MAX = 8, GONE = KEY+'.gone';
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, typeof v==='string' ? v : JSON.stringify(v)); return true; } catch { return false; } };
const bound = (p, ms) => { let t; return Promise.race([p, new Promise((_, r) => { t = setTimeout(() => r(new Error('timeout')), ms); })]).finally(() => clearTimeout(t)); };
const parse = j => { try { const s = JSON.parse(j); return valid(s) ? s : null; } catch { return null; } };
const pause = ms => new Promise(f => setTimeout(f, ms));
const newer = j => { try { return JSON.parse(j)?.v > VERSION; } catch { return false; } }; // écrite par un jeu plus récent : on n'y touche pas
const content = j => j.replace(/"savedAt":\d+/, ''); // la partie sans son heure : la même deux fois ne se renvoie pas
// Un document du compte est limité à 256 Ko. La liste gardée là-bas s'allège avant (la copie d'ici ne change pas) : les doublons d'abord, puis la moins avancée
export const DOC_MAX = 240*1024, bytes = x => new TextEncoder().encode(JSON.stringify(x)).length;
export function fit(L, rest = {}, max = DOC_MAX) {
  L = [...L]; const only = k => !L.some(o => o!==k && same(o,k)) ? 1 : 0;
  while (L.length && bytes({ ...rest, list:JSON.stringify(L) }) > max) L.splice(L.reduce((m,k,i) => only(k) < only(L[m]) || only(k)===only(L[m]) && progressOf(k) <= progressOf(L[m]) ? i : m, 0), 1);
  return L;
}

export const begun = s => !!s && (progressOf(s) > 0 || !!s.build || !!s.held);
// Trois parties au plus. Chacune a son identité (gid) : deux parties commencées par le joueur ne se remplacent jamais, même au jour 1
export const SLOTS = 3, gidOf = s => typeof s.gid==='string' && s.gid || 'g'+(Number(s.chosen)||0);
const born = s => s.gid?.[0]==='n', apart = (a, b) => (born(a) || born(b)) && a.gid !== b.gid;
export const same = (a, b) => !apart(a,b) && (gidOf(a)===gidOf(b) || follows(a,b) || follows(b,a));
// Les autres parties à montrer : une ligne par partie, la copie la plus avancée. Une partie en faillite ne prend pas de place
export function others(list, s) { const L = []; for (const k of [...list].sort((a,b) => progressOf(b)-progressOf(a))) if (!k.broke && !same(k,s) && !L.some(o => same(o,k))) L.push(k); return L; }
// Toutes les parties, de la plus ancienne à la plus récente : l'ordre ne bouge pas quand on passe de l'une à l'autre
export const games = (list, s) => [...others(list, s), ...(begun(s) ? [s] : [])].sort((a,b) => gidOf(a).slice(1)-gidOf(b).slice(1));
export const roomFor = (list, s) => begun(s) && games(list, s).length < SLOTS;
// b est-elle la suite de a ? (mêmes journées en commun, rien qui recule)
export function follows(b, a) {
  if (!a || !b || apart(a,b) || (b.chosen||0) < (a.chosen||0)) return false; // a a été recommencée ou reprise exprès depuis
  const list = x => Array.isArray(x) ? x.filter(Boolean) : [], days = new Map(list(a.hist).map(h => [h.day,JSON.stringify(h)])), both = list(b.hist).filter(h => days.has(h.day)); // une case vide ou des journées en texte, dans une partie abîmée, ne doivent pas tout arrêter (plus rien n'était enregistré)
  if (both.some(h => days.get(h.day) !== JSON.stringify(h)) || days.size && !both.length) return false;
  return (b.day||1) >= (a.day||1) && Object.keys(a.goals||{}).every(k => b.goals?.[k]) && Object.keys(a.up||{}).every(k => b.up?.[k]) && Object.keys(a.stats||{}).every(k => (b.stats?.[k]||0) >= a.stats[k]);
}
// Partie de cet appareil ou partie du compte ? On ne demande jamais. known : savedAt de la partie du compte que cet appareil connaissait
export function choose(mine, theirs, known) {
  if (!theirs) return 'mine'; if (!mine) return 'theirs';
  const x = mine.chosen||0, y = theirs.chosen||0; if (x !== y) return x > y ? 'mine' : 'theirs'; // « Nouvelle partie » ou « Revenir à ma partie » : la dernière décision du joueur gagne
  if (!begun(theirs)) return 'mine'; if (!begun(mine)) return 'theirs';
  const a = mine.savedAt||0, b = theirs.savedAt||0; if (a === b || known && b === known) return 'mine'; // le compte n'a pas bougé
  const m = follows(mine, theirs), t = follows(theirs, mine); if (m !== t) return m ? 'mine' : 'theirs'; // l'une est la suite de l'autre, quelle que soit l'heure
  if (known && a === known) return 'theirs'; // rien de neuf ici, l'autre appareil a joué
  const d = (mine.day||1)-(theirs.day||1); return (d || a-b) > 0 ? 'mine' : 'theirs';
}
// La partie mise de côté à proposer : la plus avancée, si ce n'est ni celle en cours ni une partie en faillite
export const former = (list, s) => list.filter(k => !k.broke && !follows(s, k) && progressOf(k) > progressOf(s)).sort((a,b) => progressOf(b)-progressOf(a))[0] || null;
// Range une partie parmi celles gardées de côté : sa propre suite la remplace, sinon elle s'ajoute
export function keep(list, s, max = MAX) {
  if (!begun(s) || list.some(k => k.savedAt === s.savedAt || follows(k, s))) return list;
  const L = [...list.filter(k => !follows(s, k)), s].sort((x,y) => (y.savedAt||0)-(x.savedAt||0));
  const only = k => !L.some(o => o!==k && same(o,k)) ? 1 : 0; // seule copie d'une partie : elle part en dernier
  while (L.length > max) L.splice(L.reduce((m,k,i) => k !== s && (L[m] === s || only(k) < only(L[m]) || only(k)===only(L[m]) && progressOf(k) <= progressOf(L[m])) ? i : m, 0), 1); // jamais celle qu’on met de côté à l’instant
  return L;
}

export class SaveStore {
  constructor() { this.doc = null; this.canWrite = false; this.busy = false; this.next = null; this.known = 0; this.seen = 0; this.mineAt = 0; this.status = 'local'; this.onStatus = this.onOther = () => {}; this.gen = this.fails = this.stale = 0; this.queue = Promise.resolve(); globalThis.addEventListener?.('online', () => { if (this.next) this.later(0); }); this.me = `${this.device()}.${Math.random().toString(36).slice(2,8)}`; /* cette page-ci : deux onglets du même ordinateur comptent pour deux */ }
  device() { let d = null; try { d = localStorage.getItem(DEV); if (!d) localStorage.setItem(DEV, d = Math.random().toString(36).slice(2,10)); } catch {} return d || 'x'; }
  local() { const s = read(KEY); if (!valid(s)) { let raw = null; try { raw = localStorage.getItem(KEY); } catch {} if (raw && raw !== 'null') { this.lost = true; let first = null; try { first = localStorage.getItem(KEY+'.unread'); } catch {} if (!(!first || first===raw ? write(KEY+'.unread', raw) : this.original(raw))) this.frozen = true; /* pas de place pour la copie : on n’enregistre pas par-dessus. La première copie illisible n’est jamais remplacée */ if (newer(raw)) this.future = this.frozen = true; } /* même un texte coupé est gardé tel quel */ return null; } this.known = read(KEY+'.known') || 0; this.mineAt = s.savedAt||0; return s; }
  // Ce que l’écran titre dit quand la partie de cet appareil est illisible (rien si le compte en a une bonne)
  lostText() { return !this.lost ? '' : this.future ? 'Ta partie vient d’une version plus récente du jeu. Recharge la page\u00a0: rien n’est effacé.' : `Ta partie n’a pas pu être lue. L’original est gardé intact sur cet appareil.`; }
  prefs() { return read(PREF) || {}; }
  setPrefs(p) { write(PREF, p); }
  // Résout avec la sauvegarde du compte (ou null). Peut être long : ne bloque jamais le jeu, et réessaie si le réseau tarde.
  async cloud() {
    let db, id; try {
      if (TEST || !window.claude?.use) return null;
      const [d, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!d || !user) return null;
      db = d; id = await user.id(); if (!id) return null;
    } catch { return null; }
    this.doc = db.doc(`data/users/${id}/save`); this.keptDoc = db.doc(`data/users/${id}/kept`);
    for (let n = 0;; n++) {
      try {
        const snap = await bound(this.doc.get(), 12000);
        if (snap.metadata?.fromCache && (!snap.exists || n < 3)) throw new Error('cache');
        const d = snap.exists ? snap.data() : null, s = d?.json ? parse(d.json) : null;
        if (d?.json && !s) await this.setAside(d.json); // illisible ici : on la met de côté avant de pouvoir écrire, sans toucher aux parties déjà gardées
        this.seen = d?.savedAt || 0; this.canWrite = !newer(d?.json); if (s) this.lost = false; this.set(this.canWrite ? 'cloud' : 'local'); this.pullKept(); this.watch(); return s;
      } catch { await pause(n < 3 ? 2500 : Math.min(20000*2**Math.min(n-3,3), 120000)); }
    }
  }
  async setAside(json) { const k = await bound(this.keptDoc.get(), 12000), d = k.exists && k.data() || {}, rest = { unread:json, gone:d.gone || '[]', savedAt:Date.now() }; let list = d.list || '[]', L = null; try { L = JSON.parse(list); } catch {} // liste illisible : recopiée telle quelle
    if (Array.isArray(L)) { const M = fit(L, rest); if (M.length < L.length && !write(KEPT, this.left(L.filter(valid)).reduce((a,k) => keep(a,k), this.kept()))) throw new Error('pas de place'); /* ce qui ne tient plus sur le compte est d'abord rangé ici */ list = JSON.stringify(M); }
    await bound(this.keptDoc.set({ ...rest, list }), 12000); this.unread = json; }
  // Suit le compte en direct : ce qu'un autre appareil enregistre arrive ici
  watch() { if (this.off || typeof this.doc.onSnapshot !== 'function') return; try { this.off = this.doc.onSnapshot(s => { if (s.exists && !s.metadata?.fromCache && !s.metadata?.hasPendingWrites) this.arrive(s.data()); }, () => { this.off = null; }); } catch { this.off = null; } }
  // Au retour sur la page : une veille ou une coupure a pu faire manquer la suite
  async look() { if (!this.canWrite || this.busy) return; try { const s = await bound(this.doc.get(), 8000); if (s.exists && !s.metadata?.fromCache) this.arrive(s.data()); if (!this.off) this.watch(); } catch {} }
  arrive(d) { if (!d?.json || d.dev === this.me || d.savedAt === this.seen) return; const o = parse(d.json); if (o) { this.onOther(o, d.savedAt); } }
  // Cet appareil prend la partie du compte telle quelle : rien n'est renvoyé, sinon deux pages ouvertes se répondraient sans fin
  adopt(s, at) { clearTimeout(this.timer); this.next = null; this.hold = false; this.gen++; /* un envoi en cours porte l’ancienne partie : il s’abandonne */ if (at) this.seen = at; this.mineAt = this.known = s.savedAt||0; if (!this.frozen && write(KEY, JSON.stringify(s))) write(KEY+'.known', this.known); }
  // Envoie la partie d'ici sans changer sa date
  send(s) { this.next = JSON.stringify(s); this.later(0); }
  waits() { return !TEST && !!window.claude?.use; }
  set(s) { this.status = s; this.onStatus(s); }
  // Partie abîmée : copie intacte, avant qu'on retire ce qui est illisible. La première copie n'est jamais jetée.
  // Si le navigateur la refuse, rien ne sera écrit par-dessus l'original (frozen).
  original(json) { const a = read(ORIG), L = Array.isArray(a) ? a : []; const ok = L.includes(json) || write(ORIG, L.length < 3 ? [...L, json] : [L[0], L[2], json]); this.frozen ||= !ok; return ok; }
  // Parties gardées de côté
  kept() { const L = read(KEPT); return Array.isArray(L) ? this.left(L.filter(valid)) : []; }
  // Parties supprimées par le joueur : on retient lesquelles, sinon la copie d'un autre appareil les ferait revenir. Rejouée depuis ailleurs, une partie revient
  gone() { const L = read(GONE); return Array.isArray(L) ? L : []; }
  left(L) { const G = this.gone(); return !G.length ? L : L.filter(k => !G.some(t => t && (t.s===k.savedAt || t.g && t.g===k.gid && k.savedAt <= t.at))); }
  // Supprime une partie gardée (jamais celle en cours). Partie créée par le joueur : toutes ses copies ; plus ancienne : elle et ce dont elle est la suite
  drop(k) { const L = this.kept(), out = L.filter(x => x.savedAt===k.savedAt || (born(k) ? x.gid===k.gid : follows(k,x))); if (!out.length) return true; const at = Date.now(); if (!write(GONE, [...this.gone(), ...out.map(x => ({ g:born(x) ? x.gid : '', s:x.savedAt, at }))].slice(-60))) return false; write(KEPT, L.filter(x => !out.includes(x))); this.pushKept(); return true; }
  // rend false si le navigateur a refusé de la ranger : l’appelant ne doit alors rien remplacer
  keep(s) { if (!begun(s)) return true; const a = this.kept(), b = keep(a, JSON.parse(JSON.stringify(s))); if (b === a) return true; const ok = write(KEPT, b); this.pushKept(); return ok; }
  pushKept() { return this.queue = this.queue.then(() => this.writeKept()); } // une écriture à la fois sur ce document
  async writeKept() { if (!this.canWrite || !this.keptDoc) return; try { const L = await this.pullKept(); if (!L) return; /* liste du compte pas lue : écrire effacerait celles d’un autre appareil */ const rest = { gone:JSON.stringify(this.gone()), savedAt:Date.now(), ...(this.unread?{ unread:this.unread }:{}) }, list = JSON.stringify(fit(L, rest)); if (this.keptSent === list+rest.gone) return; await bound(this.keptDoc.set({ ...rest, list }), 12000); this.keptSent = list+rest.gone; } catch {} }
  async pullKept() { try { const s = await bound(this.keptDoc.get(), 12000), d = s.exists ? s.data() : null; if (s.metadata?.fromCache) return null; if (this.keptSent && this.keptSent !== (d?.list||'')+(d?.gone||'')) this.keptSent = ''; this.unread = d?.unread; const G = this.gone(), plus = JSON.parse(d?.gone||'[]').filter(t => t && !G.some(x => x.s===t.s && x.g===t.g)); if (plus.length) write(GONE, [...G,...plus].slice(-60)); const L = this.left(JSON.parse(d?.list||'[]').filter(valid)); const all = L.reduce((a,k) => keep(a,k), this.kept()); write(KEPT, all); this.onStatus(this.status); return all; /* la liste réunie, même si ce navigateur n’a pas pu la ranger */ } catch { return null; } }
  save(state) {
    if (this.frozen) { this.safe = false; return; }
    // un autre onglet a pu avancer dans une autre partie : on la garde avant de passer dessus
    const old = read(KEY); if (old && old.savedAt > this.mineAt && valid(old) && !follows(state, old)) this.keep(old);
    state.savedAt = Math.max(Date.now(), (state.savedAt||0)+1); this.mineAt = state.savedAt; const json = JSON.stringify(state);
    this.safe = write(KEY, json); this.next = json; this.later(1000);
  }
  later(ms) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), ms); this.timer.unref?.(); }
  // last : la page se ferme, pas le temps de vérifier
  async push(last) {
    if (!this.canWrite || this.hold || this.busy && !last) return; const json = this.next || last && this.sending; if (!json) return;
    const body = content(json); if (!last && this.sent === body && this.sentAt === this.seen) { this.next = null; return; } // rien n'a changé depuis le dernier envoi, ni ici ni là-bas
    const gen = this.gen; this.next = null; this.sending = json; this.busy = true; let ok = true, wait = 3000;
    const done = () => { this.busy = false; this.sending = null; if (this.next) this.later(wait); };
    try {
      if (!last) { // un autre appareil a écrit depuis
        const s = await bound(this.doc.get(), 8000); if (s.metadata?.fromCache && this.stale++ < 3) throw new Error('cache'); /* une copie en mémoire peut être plus vieille que le compte */ this.stale = 0;
        const d = s.exists ? s.data() : null, at = d?.savedAt || 0; if (gen !== this.gen) return done();
        if (d?.json && at !== this.seen && d.dev !== this.me) {
          const o = parse(d.json), mine = JSON.parse(json);
          if (o && choose(mine, o, this.known)==='theirs') { done(); this.onOther(o, at); return; } // cet appareil était en retard : il suit
          if (o && !follows(mine, o) && !this.keep(o)) throw new Error('pas de place'); // rien n’est écrasé sans copie
          if (!o) { await this.setAside(d.json); if (newer(d.json)) { this.canWrite = false; this.set('local'); return done(); } } // illisible ici : de côté d'abord
        }
      }
      if (gen !== this.gen) return done();
      const at = Date.now(); await bound(this.doc.set({ json, savedAt:at, dev:this.me }), 12000); this.seen = this.sentAt = at; this.sent = body; this.fails = 0; this.known = JSON.parse(json).savedAt; write(KEY+'.known', this.known); this.set('cloud');
    } catch (e) { ok = false; this.set('local'); if (gen === this.gen) this.next ??= json; wait = ['invalid_argument','quota_exceeded','revoked','not_granted'].includes(e?.code) ? 300000 /* refus qui ne passera pas en insistant */ : Math.min(15000*2**Math.min(this.fails++,5), 300000); }
    done();
  }
}
