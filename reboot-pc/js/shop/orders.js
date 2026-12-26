// Commandes, réparations, prix, réputation, journées. Aucune 3D : testé dans tests/shop.test.mjs
import { mille } from '../data/money.js';
import { CATALOG, isCase, forLap } from '../data/catalog.js';
import { TEMPLATES, NEED_TEXT, FAULTS, LAPFAULTS, LAPHARD, PCHARD, QUESTS, NAMES, castOf, isWoman } from '../data/people.js';
import { GOODS } from '../data/goods.js';
import { RENT } from '../data/upgrades.js';
import * as R from '../assembly/rules.js';
export const STARS = [0,40,110,230,420,620,840,1080,1340,1620], MAX = STARS.length; // réputation → 1 à 10 étoiles
export const level = s => STARS.filter(x => s.rep >= x).length;
const pick = (l, r) => l[Math.floor(r()*l.length)], round = (x, k=5) => Math.round(x/k)*k;
const weighted = (l, r) => { let t = l.reduce((n,x) => n+(x.w||1),0)*r(); for (const x of l) if ((t -= x.w||1) <= 0) return x; return l.at(-1); };
export const nameFor = (s, look) => newName(s, Math.random, look);
// Un visage différent des deux derniers clients
const faces = new WeakMap(); // les deux derniers entrés, même refusés ou repartis (gardés en mémoire, pas dans la sauvegarde)
export const lastFaces = s => (faces.get(s) || s.orders.slice(-2).map(o => o.look)).map(castOf), sawFace = (s, look) => faces.set(s,[...(faces.get(s)||[]),look].slice(-2));
const newLook = (s, r) => { const last = lastFaces(s); if (s.team.some(t => t.role==='seller')) last.push('m17'); /* le visage de Malik */ let l, n = 0; do l = Math.floor(r()*1e6); while (last.includes(castOf(l)) && ++n<20); return l; };
// Un prénom qu'on n'a pas vu récemment
const newName = (s, r, look) => { const A = isWoman(look) ? NAMES.f : NAMES.m, L = A.filter(n => !(s.seen||[]).includes(n)), P = [...(s.orders||[]),...(s.sold||[])].map(o => o.name), F = L.filter(n => !P.includes(n)), n = pick(F.length?F:L.length?L:A,r); /* ni le prénom de quelqu'un qui attend son PC, ni d'un ancien acheteur : la garantie les confondait */ s.seen = [...(s.seen||[]),n].slice(-10); return n; };
export const buyCost = b => R.cost(b);
// Estimation d'un PC : les pièces au prix d'achat + une petite marge
export const sellPrice = b => round(CATALOG[b.caseId].sell + R.partsOf(b).reduce((n,s) => n+(b.parts[s] ? CATALOG[b.parts[s].id].sell : 0),0) + 60*R.partsOf(b).filter(x => b.parts[x]).length/R.partsOf(b).length); // le montage compte au fur et à mesure

export const priceOf = b => b.price ?? sellPrice(b); // prix du post-it : choisi par le joueur, sinon l'estimation
// Prix d'étiquette contre ce que les clients paient (purse) : 0 ça passe, 1 certains refusent, 2 personne
export const priceMood = (s, b, n) => { const k = n/sellPrice(b), base = .0125*(level(s)-1); return k > 1.27+base ? 2 : k > 1.05+base ? 1 : 0; };
export const onSale = b => !!b && !!b.tested && !b.order;
// Ce qu'un client accepte de payer au-dessus de l'estimation (5 à 30 %, un peu plus dans un magasin réputé)
export const purse = (s, r=Math.random) => 1.05 + r()*.22 + .0125*(level(s)-1);
export const tooDear = (b, k) => priceOf(b) > sellPrice(b)*k;
let cher = null; // dernière plainte dite : la suivante est différente
export const dearSay = (b, r=Math.random) => { const n = `${mille(priceOf(b))} €`; const L = [n => `${n} ? C’est beaucoup trop cher !`,n => `${n} ? Tu rêves !`,n => `${n} ? C’est trop cher pour moi.`,n => `${n}, c’est trop cher.`,n => `${n}… C’est au-dessus de mon budget.`], F = (priceOf(b) > sellPrice(b)*1.6 ? [0,1] : [2,3,4]).filter(i => i!==cher); return L[cher = pick(F,r)](n); };

export function makeBuild(ref) { const b = R.newBuild(ref[0]); b.panel = false; for (const id of ref.slice(1)) { const s = CATALOG[id].slot; if (s==='cooler') R.applyPaste(b); const r = R.install(b,id); if (!r.ok) throw new Error(`${id} : ${r.reason}`); b.parts[s].secured = true; } for (const c of R.availableCables(b)) R.plug(b,c); return b; }
// Pas deux fois la même histoire de suite, même quand la première est déjà livrée (s.recent : dernières commandes et pannes)
const note = (s, id) => { s.recent = [...(s.recent||[]),id].slice(-12); };
const unseen = (s, L, n) => { const R = [...(s.recent||[]),s.orders.at(-1)?.tpl,s.orders.at(-1)?.fault].filter(id => L.some(x => x.id===id)); for (let k=Math.min(n,L.length>>1);k>0;k--) { const F = L.filter(x => !R.slice(-k).includes(x.id)); if (F.length) return F; } return L; };
// Ce qu'il faut encore acheter pour avoir toutes ces pièces
const toBuy = (s, ids) => { const n = {}; return ids.reduce((t,id) => { n[id] = (n[id]||0)+1; return t+((isCase(id) ? s.cases.filter(x => x===id).length : s.stock[id]||0) >= n[id] ? 0 : CATALOG[id].buy); },0); };
// ---------- Commande de PC
// Une exigence de plus, une fois sur deux : toujours remplie par le montage de référence, donc toujours possible
const EXTRA = {
  student:[[{ case:'zenix_h3' },'Il doit être tout petit : ma chambre est minuscule.'],[{ gpuBrand:'Amdor' },'Mon frère ne jure que par Amdor. Moi aussi, du coup.'],[{ ssd:500, gb:16 },'Et mes cours doivent tenir dedans.']],
  office:[[{ case:'zenix_h3' },'Un petit boîtier : mon bureau est plein.'],[{ cores:6 },'J’ouvre vingt fichiers à la fois.'],[{ fps:75 },'Et le soir, je joue un peu.']],
  gamer:[[{ ssd:1000 },'Mes jeux prennent toute la place.'],[{ gpuBrand:'Amdor' },'Avec une Amdor, c’est ma préférée.'],[{ gb:16, cores:6 },'Et je parle avec mes amis pendant que je joue.']],
  streamer:[[{ case:'nordik_pin' },'On voit mon PC à l’image : je veux la façade en bois.'],[{ cores:8 },'La dernière fois, ça coupait tout le temps.'],[{ ssd:1000 },'Et je garde toutes mes vidéos.']],
  creator:[[{ case:'nordik_pin' },'Le boîtier en bois, pour aller avec mon studio.'],[{ cores:12 },'Chaque minute d’attente me coûte de l’argent.'],[{ fps:85 },'Et je joue entre deux montages.']],
  brand:[[{ ssd:1000 },'Et de la place pour mes jeux.'],[{ gb:16, cores:6 },'Et qu’il réponde vite.']],
  style:[[{ gb:32 },'Et il doit tout garder ouvert sans broncher.'],[{ cores:8 },'Beau, mais rapide aussi.'],[{ ssd:1000 },'Et de la place, s’il te plaît.']],
  elite:[[{ case:'zenix_x9' },'Et il doit être blanc.'],[{ liquid:true },'Refroidi par de l’eau, évidemment.'],[{ gpuBrand:'Nvidor' },'Avec une Nvidor.']],
  aquarium:[[{ gb:64 },'Et ce PC ne doit jamais ramer.']], lingot:[[{ ssd:4000 },'Et de la place pour toute ma vie.']], demon:[[{ cores:24 },'Mets-y tous les cœurs que tu trouves.']],
};
export function newOrder(s, r=Math.random, id=null) {
  // seulement ce que la caisse peut avancer : une commande qu'on ne peut pas payer bloquerait le joueur. Sinon, la moins chère
  const lv = level(s), can = TEMPLATES.filter(t => t.lvl <= lv).map(t => ({ ...t, due:toBuy(s,t.ref), w:t.w*(t.w<1 && s.up.luxe ? 3 : 1), rare:t.w<1 })).sort((a,b) => a.due-b.due), L = can.filter((t,i) => !i || t.due <= s.money);
  const t = id ? { ...TEMPLATES.find(x => x.id===id) } : weighted(unseen(s,L,2), r), cost = t.ref.reduce((n,i) => n+CATALOG[i].buy,0), plus = s.stats.orders > 0 && r() < .55 ? pick(EXTRA[t.id]||[null],r) : null; t.rare ??= t.w<1; note(s,t.id); // la toute première commande reste simple
  const face = newLook(s,r); return { id:s.nid++, kind:'build', tpl:t.id, name:newName(s,r,face), look:face, need:plus ? { ...t.need, ...plus[0] } : t.need, price:round(cost*(1+t.margin)*(t.rare?1.28:1)+(plus?90:70),10) /* les trois commandes d'exception paient une prime */, say:pick(t.say,r)+(plus?` ${plus[1]}`:''), state:'new', day:s.day };
}
// Demandes du client, cochées selon le montage (ok : true, false, ou null tant qu'on ne sait pas)
export function checkNeeds(need, b) {
  const P = x => b?.parts[x] && CATALOG[b.parts[x].id], fps = () => b ? R.speed(b) : null;
  const T = { fps:v => fps()==null ? null : fps()>=v, gb:v => P('ram') ? P('ram').gb>=v : null, ssd:v => P('ssd') ? P('ssd').gb>=v : null, cores:v => P('cpu') ? P('cpu').cores>=v : null, gpuBrand:v => P('gpu') ? P('gpu').brand===v : null, case:v => b ? b.caseId===v : null, liquid:() => P('cooler') ? R.radOf(P('cooler'))>0 : null, loop:() => P('cooler') ? P('cooler').kind==='loop' : null, coolant:v => P('cooler') ? P('cooler').color===CATALOG[v].color : null };
  return Object.keys(need).map(k => ({ key:k, text:NEED_TEXT[k](need[k]), ok:T[k](need[k]) }));
}
export const meets = (need, b) => checkNeeds(need, b).every(x => x.ok === true);
export const ready = (o, b) => !!b && b.tested && (o.kind !== 'build' || meets(o.need, b));

// ---------- À qui est un PC ? Une seule information : b.order. Absente, il est à toi ; sinon il est au client de cette commande.
export const orderOf = (s, b) => b?.order ? s.orders.find(o => o.id===b.order) || null : null;
export const blank = b => !R.partsOf(b).some(x => b.parts[x]);
export const allPCs = s => [s.build, s.held, s.counter, ...s.shelf, ...(s.wip||[]), ...(s.win||[]), ...(s.deco||[]).map(d => d.pc), ...s.orders.map(o => o.jobB)].filter(Boolean);
// Seul un montage commencé (boîtier vide, ou PC jamais fini) devient tout seul une commande : un PC fini reste à toi tant que tu ne le donnes pas
export const unfinished = b => blank(b) || !b.tested && !b.counted;
const taken = (s, o) => !!o.job || allPCs(s).some(b => b.order===o.id);
// Le joueur dit pour qui il monte : une commande acceptée, ou lui-même (b.mine). Le jeu ne choisit jamais à sa place
export const waiting = (s, b) => s.orders.filter(o => o.kind==='build' && ['open','ready'].includes(o.state) && !o.job && (b?.order===o.id || !taken(s,o)));
export const undecided = (s, b) => !!b && !R.isLap(b) /* un portable monté est pour soi : les commandes demandent un gros PC */ && !b.order && !b.mine && unfinished(b) && waiting(s,b).length > 0;
export const canAssign = (s, b) => !!b && !R.isLap(b) && (orderOf(s,b)?.kind ?? 'build')==='build' && (!!b.order || waiting(s,b).length > 0);
export function assign(s, b, id=null) { if (!canAssign(s,b) && id) return false; if (!id) { delete b.order; delete b.asked; b.mine = 1; return true; } if (!waiting(s,b).some(o => o.id===id)) return false; b.order = b.asked = id; delete b.mine; delete b.price; return true; } // asked : lien voulu (les anciens liens faits par erreur ne l'ont pas)
// Ce qu'on a le droit de faire du PC qu'on porte (le jeu et les tests posent la même question)
export const canStore = (s, b) => { const o = orderOf(s,b); if (blank(b) && (!o || o.kind==='build')) return 'blank'; if (!b.tested && !(o && o.kind!=='build')) return 'untested'; return o?.kind==='build' && !meets(o.need,b) ? 'other' : 'ok'; };
export const canExpose = (s, b) => !orderOf(s,b) && !blank(b) && !!b.tested;
// Étagère des PC à finir : un montage commencé, une réparation en cours, ou un PC qui n'est pas encore ce que son client a demandé
export const canPark = (s, b) => !!s.up.shelf_wip && !!b && !blank(b) && (!b.tested || canStore(s,b)==='other');
export const canPutCase = (s, b) => blank(b) && (orderOf(s,b)?.kind ?? 'build') === 'build';
// Échange à l'établi : un boîtier encore vide réservé à une commande la passe au montage qu'on pose. Le PC d'un client reste le sien, même vidé
export function passOrder(s, old, b) { if (R.isLap(b) || b.order || b.mine || !blank(old) || orderOf(s,old)?.kind!=='build' || !unfinished(b)) return; b.order = b.asked = old.order; delete old.order; delete b.price; }
// Donner à une commande un PC fini de l'étagère (choix du joueur, depuis l'ordinateur)
export function reserve(s, o, i) { const b = s.shelf[i]; if (o.kind!=='build' || o.state!=='open' || taken(s,o) || !b || b.order || !ready(o,b)) return false; b.order = b.asked = o.id; delete b.price; o.state = 'ready'; return true; }
// Une commande n'est « prête » que si son PC est fini, conforme et hors de l'établi. Sinon le client n'est plus attendu (now : la visite en cours)
export function settle(s, now=null) {
  for (const o of s.orders) { if (o.state!=='ready' || o.job || [s.held,s.counter,...s.shelf].some(b => b?.order===o.id && ready(o,b))) continue; o.state = 'open'; const L = s.today?.list; if (L) for (let i=L.length-1;i>=0;i--) if (L[i]!==now && L[i].t==='pickup' && L[i].id===o.id) L.splice(i,1); }
}
// Au chargement : remet d'aplomb une partie abîmée, sans rien enlever au joueur
const theirs = b => Object.values(b.parts||{}).some(p => p?.own) || Object.keys(b.aside||{}).length > 0; // des pièces du client, dedans ou mises de côté
export function tidyOwners(s) {
  const L = allPCs(s), seen = new Set();
  for (const b of L) { if (!b.order) continue; const o = orderOf(s,b);
    if (!o || o.job && o.jobB!==b) delete b.order; // commande disparue
    else if (o.kind!=='build' && !theirs(b)) delete b.order; // réparation passée sur ton PC par un échange
    else if (o.kind==='build' && !o.job && b.asked!==b.order && b.tested && b.counted && !meets(o.need,b)) delete b.order; } // PC fini devenu une commande sans que tu le veuilles
  for (const b of L) if (b.order) { if (seen.has(b.order)) delete b.order; else seen.add(b.order); }
  for (const o of [...s.orders]) { if (o.kind==='build' || o.job || seen.has(o.id)) continue; const b = L.find(b => !b.order && theirs(b)); if (b) { b.order = o.id; delete b.price; seen.add(o.id); } else s.orders.splice(s.orders.indexOf(o),1); } // le boîtier du client retrouve son nom ; introuvable, la commande s'efface
  settle(s);
}

// ---------- Réparation
const OWN = [['zenix_h5','azuro_b660','intrel_i5','calme_slim','kingstar_d4','kingstar_500','calme_450','nvidor_60','zenix_f120'],['zenix_h5','azuro_b650','amdor_r5','calme_tower','kingstar_d5','sumsang_1t','corsaro_750','amdor_78','zenix_f120'],['zenix_h3','azuro_b660','intrel_i5','calme_slim','kingstar_d4','kingstar_500','calme_450','amdor_76','zenix_f120'],['nordik_pin','azuro_b650','amdor_r7','calme_tower','corsaro_d5','sumsang_1t','corsaro_750','nvidor_80','zenix_f120']];
export function breakIt(b, id) {
  const p = b.parts, cut = c => delete b.cables[c];
  ({ ramloose:() => p.ram.loose = true, gpuloose:() => p.gpu.loose = true, eps:() => cut('eps'), pcie:() => cut('pcie'), fanoff:() => cut('sysfan'), rgb:() => b.rgbOff = true, dust:() => { b.dust = 1; b.dusty = true; }, front:() => cut('front'), paste:() => b.paste = false, badssd:() => p.ssd.bad = true, badram:() => p.ram.bad = true, badpsu:() => p.psu.bad = true, badgpu:() => p.gpu.bad = true, os:() => b.osBad = true, weakpsu:() => { p.psu.id = 'calme_450'; p.gpu.id = 'nvidor_80'; b.caseId = 'zenix_h5'; } })[id]();
  b.tested = false; return b;
}
// ---------- PC portable : débloqué par la quête « crown » (5 étoiles), pour toujours. Cinq quêtes de portables suivent, puis deux de PC fixes. Main-d'œuvre plus chère qu'un gros PC
export const laps = s => !!s.goals?.crown;
const LAPS = ['lap_silver','lap_night','lap_black'], LAPBREAK = { lapram:p => p.lram.loose = true, lapbadram:p => p.lram.bad = true, lapbat:p => p.lbat.bad = true, lapssd:p => p.ssd.bad = true, lapfan:p => p.lfan.bad = true, lapmb:p => p.lmb.bad = true, lapgpu:p => p.lgpu.bad = true, lapdust:(p,b) => { b.dust = 1; b.dusty = true; }, lappaste:(p,b) => b.paste = false };
const LAPNEED = { lapbadram:'king_so16', lapbat:'azuro_bat', lapssd:'kingstar_500', lapfan:'calme_lap', lapmb:'azuro_lmb', lapgpu:'amdor_lg66' }; // la pièce à racheter doit être à la portée de la caisse
const PAIRS = [['lapbat','lapbadram'],['lapbadram','lapssd'],['lapssd','lapfan'],['lapram','lapssd'],['lapram','lappaste'],['lappaste','lapdust']]; // la seconde ne se voit qu'une fois la première réparée
const afford = (s, ids) => toBuy(s,ids) <= room(s), hard = id => [...LAPHARD,...PCHARD].find(x => x.id===id);
// Trop dur pour le technicien : ces PC-là sont pour toi
export const master = o => PCHARD.some(x => x.id===o?.fault);
export const locked = (s, id) => !laps(s) && forLap(id) && !(s.stock[id] > 0); // pièce de portable, montrée sous cadenas
export const boost = o => o.fault==='upgrade' || o.fault==='lapmax'; // rien en panne : une amélioration
// La quête en cours après 5 étoiles, ce qui reste à faire, et s'il manque de l'argent pour ses pièces
export const quest = s => laps(s) && QUESTS.find(q => !s.goals[q.id]) || null;
export const questFits = (s, id, o) => id==='laphot' ? !!o.urgent && !!o.fault?.startsWith('lap') : o.fault===id;
export const questShort = (s, id) => { const n = toBuy(s,hard(id)?.ids||[])-room(s); return Math.max(0,n); };
function hardLaptop(s, r, F, b) {
  const p = b.parts, brk = id => LAPBREAK[id](p,b);
  if (F.id==='lapduo') { const L = PAIRS.filter(P => afford(s,P.map(x => LAPNEED[x]).filter(Boolean))); pick(L.length ? L : PAIRS.slice(4),r).forEach(brk); }
  if (F.id==='lapruin') { p.ssd.id = 'sumsang_1t'; ['lapbat','lapram','lapfan','lappaste','lapdust'].forEach(brk); }
  if (F.id==='lapchamp') ['lapbat','lapfan'].forEach(brk);
  asking(F,b); if (F.keep) b.keep = F.keep;
}
const asking = (F, b) => { if (F.want) { b.want = { ...F.want }; b.budget = Math.ceil(F.ids.reduce((n,id) => n+CATALOG[id].sell,0)*1.08/10)*10; } };
const pocket = b => b.budget ? ` J’ai ${mille(b.budget)} € pour les pièces.` : '';
// PC fixe des deux dernières quêtes
function hardPC(s, r, F) {
  const b = makeBuild(F.ref), p = b.parts, lv = level(s), face = newLook(s,r); b.panel = true; b.dust = .3+r()*.25; for (const k in p) p[k].own = true; for (const k in F.swap||{}) p[k].id = F.swap[k];
  F.bad.forEach(x => breakIt(b,x)); F.off.forEach(k => p[k].secured = false); asking(F,b); note(s,F.id);
  return { id:s.nid++, kind:'repair', fault:F.id, name:newName(s,r,face), look:face, price:round(F.labor*(1+.12*(lv-1))), urgent:false, say:F.say+pocket(b), state:'new', day:s.day, build:b };
}
export function newLaptop(s, r=Math.random, force=null) {
  const own = (id) => ({ id, secured:true, own:true }), b = { ...R.newBuild(pick(LAPS,r)), paste:true, dust:.25+r()*.2, parts:{ lmb:own('azuro_lmb'), lbat:own('azuro_bat'), lfan:own('calme_lap'), lgpu:own('amdor_lg66'), lram:own('king_so16'), ssd:own(r()<.5 ? 'kingstar_500' : 'sumsang_1t') } };
  const L = [...LAPFAULTS.filter(x => !LAPNEED[x.id] || s.stock[LAPNEED[x.id]] > 0 || CATALOG[LAPNEED[x.id]].buy <= room(s)), ...LAPHARD.filter(x => !x.urgent && s.goals[x.id] && afford(s,x.ids))] /* quête finie : ces portables-là reviennent de temps en temps */, H = hard(force), f = LAPFAULTS.find(x => x.id===force) || H && afford(s,H.ids) && H || pick(unseen(s,L,4),r); note(s,f.id); if (LAPBREAK[f.id]) LAPBREAK[f.id](b.parts,b); else hardLaptop(s,r,f,b);
  const urgent = force==='laphot' || !!f.urgent || !hard(f.id) && r()<.2, face = newLook(s,r); return { id:s.nid++, kind:'repair', fault:f.id, name:newName(s,r,face), look:face, price:round(f.labor*1.2*(1+.12*Math.max(0,level(s)-5))*(urgent?1.5:1)), urgent, say:(urgent && !f.urgent?'C’est urgent : je paie plus s’il est prêt avant la fermeture. ':'')+f.say+pocket(b), state:'new', day:s.day, build:b };
}
export function newRepair(s, r=Math.random, force=null, old=null) {
  if (old && R.isLap(old.build)) old = null; // un portable vendu ne revient pas sous garantie : les pannes d'ici sont celles des gros PC
  if (force?.startsWith('lap')) { if (laps(s)) return newLaptop(s,r,force); force = null; }
  const F = PCHARD.find(x => x.id===force); if (F) { if (laps(s) && afford(s,F.ids)) return hardPC(s,r,F); force = null; }
  if (force==='upgrade') { const o = newUpgrade(s,r); if (o) return o; force = null; }
  // Une pièce à remplacer doit pouvoir s'acheter ; sous garantie, elle est à tes frais : jamais une pièce chère
  const lv = level(s), b = old ? JSON.parse(JSON.stringify(old.build)) : makeBuild(pick(OWN.slice(0,lv>=3?4:3),r)), fair = x => { const id = x.id==='weakpsu' ? 'corsaro_750' : x.id.startsWith('bad') && b.parts[x.id.slice(3)]?.id, n = id ? CATALOG[id].buy : 0; return !id || (old ? x.id!=='weakpsu' && n <= 110 : s.stock[id] > 0 || n <= room(s)); };
  const f = force ? FAULTS.find(x => x.id===force) : pick(unseen(s,[...FAULTS.filter(x => x.lvl<=lv && fair(x)), ...(old ? [] : PCHARD.filter(x => s.goals[x.id] && afford(s,x.ids)))] /* quête finie : ces PC-là reviennent de temps en temps */,4),r); if (PCHARD.includes(f)) return hardPC(s,r,f); note(s,f.id);
  b.panel = true; for (const k in b.parts) b.parts[k].own = true; b.dust = .3+r()*.25; breakIt(b, f.id); if (lv>=2 && !old && r()<.35) { const vu = x => { const c = breakIt(JSON.parse(JSON.stringify(b)),x); c.panel = false; return R.diagnose(c).code; }, c0 = R.diagnose({ ...b, panel:false }).code, G = FAULTS.filter(x => x.lvl<=1 && x.id!==f.id && x.id!=='pcie' && vu(x.id)===c0); if (G.length) breakIt(b, pick(G,r).id); } /* la seconde panne se cache derrière la première : « il marche bien » devant un PC qui ne s'allume pas était faux */
  const urgent = lv>=2 && !old && r()<.25, face = newLook(s,r); return { id:s.nid++, kind:old?'return':'repair', fault:f.id, name:old?.name || newName(s,r,face), look:old?.look ?? face, price:old ? 0 : round(f.labor*(1+.12*(lv-1))*(urgent?1.5:1)), urgent, say:(old?'C’est toi qui l’as monté. ':urgent?'C’est urgent : je paie plus s’il est prêt avant la fermeture. ':'')+f.say, state:'new', day:s.day, build:b };
}
// ---------- Client fidèle : il revient avec le PC que tu lui as vendu, pour l'améliorer. Tout marche : à toi de choisir la pièce qui suffit, qui rentre et que l'alimentation supporte
// b.want : ce que le PC doit faire en plus (jugé par rules.js) ; b.budget : ce qu'il paie au plus pour les pièces neuves
export function evolutions(b) {
  if (!R.PARTS.every(x => b.parts?.[x] && CATALOG[b.parts[x].id]) || !CATALOG[b.caseId]) return [];
  const now = R.speed(b), P = x => CATALOG[b.parts[x].id], all = slot => Object.keys(CATALOG).filter(id => CATALOG[id].slot===slot && !CATALOG[id].lap).sort((x,y) => CATALOG[x].buy-CATALOG[y].buy), out = [];
  for (const id of all('gpu')) { const g = CATALOG[id], c = { ...b, parts:{ ...b.parts, gpu:{ id } } }, fps = Math.floor(R.speed(c)/10)*10; if (g.length > CATALOG[b.caseId].maxGpu || fps < now*1.25) continue;
    const w = R.power(c), psu = w.total > w.safe ? all('psu').find(x => w.total <= Math.round(CATALOG[x].watts*.9)) : null; if (w.total > w.safe && !psu) continue; out.push({ want:{ fps }, ids:psu ? [id,psu] : [id] }); }
  out.splice(2); /* le palier d'au-dessus, pas la plus chère du monde */
  const gb = P('ram').gb*2, ram = all('ram').find(id => CATALOG[id].ram===P('motherboard').ram && CATALOG[id].gb >= gb); if (ram) out.push({ want:{ gb }, ids:[ram] });
  const tb = P('ssd').gb*2, ssd = all('ssd').find(id => CATALOG[id].gb >= tb); if (ssd) out.push({ want:{ ssd:tb }, ids:[ssd] });
  return out;
}
const WISH = { fps:(v,a) => `Il fait ${a} images/s. J’en voudrais ${v}.`, gb:v => `J’ouvre trop de choses à la fois. Il me faudrait ${v} Go de mémoire.`, ssd:v => `Mon disque est plein. Il me faudrait ${v/1000} To.` };
const clean = b => { const c = JSON.parse(JSON.stringify(b)); for (const k of ['order','asked','aside','counted','price','want','budget','blown']) delete c[k]; for (const k in c.parts) delete c.parts[k].own; return c; };
// Le PC tel que le client l'emporte : c'est lui qui reviendra (garantie, amélioration)
export const souvenir = (b, o) => ({ name:o.name, look:o.look, build:clean(b) });
export function newUpgrade(s, r=Math.random) {
  const L = s.sold.map(x => ({ x, E:evolutions(x.build).filter(e => toBuy(s,e.ids) <= s.money) })).filter(q => q.E.length && R.diagnose({ ...clean(q.x.build), panel:false }).ok); if (!L.length) return null;
  const { x, E } = pick(L,r), e = pick(E,r), [k,v] = Object.entries(e.want)[0], b = clean(x.build), lv = level(s); s.sold.splice(s.sold.indexOf(x),1); // il a son PC avec lui
  b.panel = true; b.tested = false; for (const q in b.parts) b.parts[q].own = true; b.dust = .3+r()*.25; b.want = e.want; b.budget = Math.ceil(e.ids.reduce((n,id) => n+CATALOG[id].sell,0)*1.08/10)*10;
  return { id:s.nid++, kind:'repair', fault:'upgrade', name:x.name, look:x.look, price:round(60*(1+.12*(lv-1))), urgent:false, say:`C’est toi qui l’as monté, et il marche très bien. ${WISH[k](v,R.speed(b))} J’ai ${mille(b.budget)} € pour les pièces.`, state:'new', day:s.day, build:b };
}
// Les pièces qui répondent à sa demande (pour le technicien) : [] si le PC a trop changé
export const wanted = b => { const k = JSON.stringify(b.want||0); return evolutions(b).find(e => JSON.stringify(e.want)===k)?.ids || []; };
// Pièces neuves posées dans le PC d'un client : au prix de vente si l'ancienne était en panne, absente ou trop faible ; sinon au prix coûtant (il n'a rien demandé)
const sound = (b, x) => { const a = b.aside?.[x]; return !!a && R.works(b,x,a) && !(b.want && !R.lacks(b) && R.lacks({ ...b, parts:{ ...b.parts, [x]:a } })); };
export const billed = b => Math.min(b.budget ?? Infinity, R.partsOf(b).reduce((n,x) => n+(b.parts[x] && !b.parts[x].own ? CATALOG[b.parts[x].id][sound(b,x) ? 'buy' : 'sell'] : 0),0)); // jamais plus que le budget annoncé
export const spent = b => R.partsOf(b).reduce((n,x) => n+(b.parts[x] && !b.parts[x].own ? CATALOG[b.parts[x].id].buy : 0),0);
// Ce que rapporte une commande terminée. Le soin compte (écran de test) : un PC frais, avec du courant en réserve et sans poussière fait parler de toi
export function bill(o, b) { const c = R.care(b); if (o.kind==='build') return { total:o.price, cost:buyCost(b), rep:8+2*(c.cool+c.spare+c.clean) }; if (o.kind==='repair') return { total:o.price+billed(b), cost:spent(b), rep:(o.urgent?14:10)+2*c.clean+(hard(o.fault)?.rep||0) }; return { total:0, cost:spent(b), rep:8 }; }

// ---------- Argent
export function pay(s, n, label, kind='out') { s.money = Math.round(s.money-n); s.book.out += n; s.book.list.unshift({ l:label, n:-n, k:kind }); s.book.list.length = Math.min(s.book.list.length,40); }
export function earn(s, n, label, kind='in') { s.money = Math.round(s.money+n); s.book.in += n; s.stats.earned += n; s.book.list.unshift({ l:label, n, k:kind }); s.book.list.length = Math.min(s.book.list.length,40); }
// Rang d'achat de chaque modèle : le plus grand est le dernier acheté (tri « Récent »)
const mark = (s, id) => { s.bought[id] = 1+Math.max(0,...Object.values(s.bought)); };
// Découvert : les pièces et les accessoires s'achètent même sans argent, sans jamais toucher FLOOR. Seuls le loyer et les salaires du soir peuvent l'atteindre : faillite (s.broke = le jour)
export const FLOOR = -1000, room = s => s.money-FLOOR-1, tonight = s => s.money-dueTonight(s), risk = (s, spend=0) => tonight(s)-spend <= FLOOR; // risk : ce soir, loyer et salaires payés, c'est la faillite
export function buyPart(s, id, n=1) { const p = CATALOG[id] || GOODS[id], t = p.buy*n; if (room(s) < t) return { ok:false, reason:`Il te manque ${mille(t-room(s))} €.` }; pay(s, t, `${p.brand} ${p.name}`, 'parts'); s.box.push(...Array(n).fill(id)); mark(s,id); return { ok:true }; }
// Panier : on choisit d'abord, on paie tout d'un coup
const buyOf = id => (CATALOG[id] || GOODS[id]).buy;
export function addCart(s, id, n=1) { const q = Math.min(20,(s.cart[id]||0)+n); if (q>0) s.cart[id] = q; else delete s.cart[id]; }
// un article qui n'existe pas (ou plus) sort du panier au lieu de le bloquer
const tidy = s => { for (const id in s.cart) if (!(CATALOG[id] || GOODS[id])) delete s.cart[id]; return s.cart; };
export const cartCount = s => Object.values(tidy(s)).reduce((n,q) => n+q,0);
export const cartTotal = s => Object.entries(tidy(s)).reduce((n,[id,q]) => n+buyOf(id)*q,0);
export function buyCart(s) { const n = cartCount(s), t = cartTotal(s); if (!n) return { ok:false, reason:'Ton panier est vide.' }; if (room(s) < t) return { ok:false, reason:`Il te manque ${mille(t-room(s))} €.` }; pay(s, t, `Commande de ${n} article${n>1?'s':''}`, 'parts'); for (const [id,q] of Object.entries(s.cart)) { s.box.push(...Array(q).fill(id)); mark(s,id); } s.cart = {}; return { ok:true, n, total:t }; }
// Remplir un présentoir : à chaque place, l'article de la réserve qu'il montre le moins (sinon le même revient sans fin)
export function restock(s, d, slots) {
  d.items ??= Array(slots).fill(null); let n = 0; const on = id => d.items.filter(x => x===id).length;
  for (let i=0;i<slots;i++) { if (d.items[i]) continue; const id = Object.keys(s.goods).filter(id => s.goods[id]>0).sort((a,b) => on(a)-on(b))[0]; if (!id) break; s.goods[id]--; d.items[i] = id; n++; }
  return n;
}
export function unpack(s) { const got = s.box.splice(0); for (const id of got) { if (isCase(id)) s.cases.push(id); else if (CATALOG[id]) s.stock[id] = (s.stock[id]||0)+1; else s.goods[id] = (s.goods[id]||0)+1; } return got; }

// Chaque PC exposé (vitrine, table) attire son acheteur, trois par jour au plus
export const lures = s => Math.min(3, [...(s.win||[]),...(s.deco||[]).map(d => d.pc)].filter(onSale).length);
// Exposé en cours de journée : l'acheteur vient le jour même
export function lure(s) { const d = s.today; if (!s.goals.sell || !s.goals.fix || !d || d.fresh || !d.list) return; for (let n = d.list.filter(v => v.t==='buypc' && !v.done).length; n < lures(s) && (d.lured||0) < 3; n++) { d.lured = (d.lured||0)+1; d.list.splice(Math.min(1,d.list.length),0,{ t:'buypc' }); } }
// ---------- Journée : une liste de visites, jamais de temps qui passe tout seul
export function planDay(s, r=Math.random) {
  if (!s.goals.sell && !s.stats.sold) return [{ t:'buypc', first:true }]; if (!s.goals.fix) return [{ t:'repair', fault:'ramloose' }];
  const lv = level(s), charm = Math.min(4, s.deco.reduce((n,d) => n+(d.charm||0),0)/4|0), L = [], n = 2+Math.min(3,lv)+(s.up.vitrine?1:0)+(s.up.luxe?1:0); const open = s.orders.filter(o => o.kind==='build' && o.state==='open').length;
  const back = i => ({ t:'return', i, n:s.sold[i].name }); // le nom : la liste des PC vendus bouge pendant la journée
  // Seul un PC vendu trop chaud ou à l'alimentation trop juste revient sous garantie : un montage soigné ne revient pas
  const weak = s.day>2 ? s.sold.map((x,i) => ({ i, c:R.care(x.build) })).filter(q => !q.c.cool || !q.c.spare) : [];
  for (let i=0;i<n;i++) { const x = r(); L.push(i===0 && !open ? { t:'order' } : x<.36 ? { t:'order' } : x<.72 ? { t:'repair' } : x<.86 ? { t:'buypc' } : weak.length ? back(pick(weak,r).i) : { t:'repair' }); }
  // Un client fidèle remplace une réparation
  if (s.day>3 && r()<.3 && s.sold.some(x => evolutions(x.build).length)) { const v = L.find(v => v.t==='repair'); if (v) v.fault = 'upgrade'; else L.push({ t:'repair', fault:'upgrade' }); }
  // Quêtes finies : une réparation sur deux est un portable ; la première arrive dès le premier jour
  if (laps(s)) { const F = L.filter(v => v.t==='repair' && !v.fault); let n = 0; for (const v of F) if (r()<.5) { v.fault = 'lap'; n++; } if (!n && !s.stats.laps) { if (F[0]) F[0].fault = 'lap'; else L.push({ t:'repair', fault:'lap' }); } }
  // Quête d'après 5 étoiles en cours : ses clients passent tôt, un ou deux par jour, tant que la caisse peut avancer les pièces
  const q = quest(s); if (q && !questShort(s,q.id)) for (let k=Math.min(2,q.n-(s.stats[q.id]||0)-s.orders.filter(o => questFits(s,q.id,o)).length);k>0;k--) { const i = L.findIndex(v => v.t==='repair' && (!v.fault || v.fault==='lap')); if (i>=0) L.splice(i,1); L.splice(Math.min(1,L.length),0,{ t:'repair', fault:q.id }); }
  for (let i=0;i<lures(s);i++) L.splice(i ? 1+Math.floor(r()*L.length) : 1,0,{ t:'buypc' }); // le premier passe tôt
  if (s.deco.some(d => d.items?.length)) for (let i=0;i<2+charm;i++) L.splice(1+Math.floor(r()*L.length),0,{ t:'goods' }); if (s.up.vitrine) L.splice(Math.floor(r()*L.length),0,{ t:'look' }); return L;
}
// Salaires du soir : ceux de l'équipe, et la journée entamée de ceux qu'on a remerciés aujourd'hui (book.gone)
export const wagesDue = s => Object.values({ ...s.book.gone, ...Object.fromEntries(s.team.map(t => [t.role,t.wage])) }).reduce((n,w) => n+w,0);
export const parted = (s, role, wage) => { if (s.today || s.worked?.[role]) (s.book.gone ??= {})[role] = wage; };
export const worked = (s, role) => { (s.worked ??= {})[role] = 1; }; // même avant l'ouverture, sa journée est due
export const dueTonight = s => RENT(s)+wagesDue(s);
// Annuler un montage accepté : le boîtier et les pièces posées restent à toi, le client le prend un peu mal
export const CANCEL_REP = 5;
export const cancellable = (s, o) => o.kind==='build' && !o.job && s.orders.includes(o);
export function cancel(s, o) {
  if (!cancellable(s,o)) return false;
  for (const b of [s.build,s.held,s.counter,...s.shelf,...(s.wip||[])]) if (b?.order===o.id) delete b.order;
  s.orders = s.orders.filter(q => q!==o); if (s.today) s.today.list = s.today.list.filter(v => !(v.t==='pickup' && v.id===o.id)); s.rep = Math.max(0,s.rep-CANCEL_REP); return true;
}
// « Urgent » : le supplément n'est dû que si le PC est prêt avant la fermeture
const overdue = s => s.orders.filter(o => o.urgent && !o.late && o.state!=='ready' && o.day <= s.day).map(o => { const from = o.price; o.late = 1; o.urgent = false; o.price = round(o.price/1.5); return { name:o.name, from, to:o.price }; });
export function endDay(s) { const late = overdue(s), rent = RENT(s), wages = wagesDue(s); if (rent) pay(s, rent, 'Loyer', 'rent'); if (wages) pay(s, wages, 'Salaires', 'team'); if (s.money <= FLOOR) s.broke = s.day; const rec = { day:s.day, in:s.book.in, out:s.book.out, rent, wages, ...(late.length ? { late } : {}) }; s.hist.push(rec); s.hist = s.hist.slice(-14); s.day++; s.hour = 9; s.today = null; s.book = { in:0, out:0, list:[] }; s.worked = {}; s.team.forEach(t => t.done = 0); return rec; }
