// Règles du montage. Aucune dépendance à la 3D : testable seul (tests/rules.test.mjs).
import { CATALOG, CABLES, LAPTOP } from '../data/catalog.js';

export const PARTS = ['motherboard','cpu','cooler','ram','ssd','psu','gpu','fan'];
export const NEEDS_SCREWS = ['motherboard','cooler','ssd','psu','gpu','fan'];
// Un portable suit les mêmes règles qu'un PC, avec ses propres pièces : tout passe par ces trois fonctions
export const isLap = b => CATALOG[b?.caseId]?.slot==='laptop', partsOf = b => isLap(b) ? LAPTOP : PARTS;
const LAPSCREWS = ['lmb','lbat','lfan','lgpu','ssd'], SCREWED = [...NEEDS_SCREWS,'lmb','lbat','lfan','lgpu'];
export const LAPONLY = LAPTOP.filter(s => s !== 'ssd'); // le SSD, lui, va dans les deux
export const screwsOf = b => isLap(b) ? LAPSCREWS : NEEDS_SCREWS;
const ON_BOARD = ['cpu','cooler','ram','ssd','gpu'], NAMES = { cpu:'processeur', cooler:'refroidisseur', ram:'mémoire', ssd:'SSD', gpu:'carte graphique', lbat:'batterie', lfan:'ventilateur', lgpu:'carte graphique', lram:'mémoire' };

export const newBuild = (caseId='zenix_h5') => ({ caseId, panel:true, parts:{}, paste:false, cables:{}, tested:false });
const ok = { ok:true };
const no = reason => ({ ok:false, reason });
const get = (b, slot) => b.parts[slot] && CATALOG[b.parts[slot].id];
// Taille du radiateur d'un refroidissement liquide (0 : ventirad à air)
export const radOf = c => c?.kind === 'aio' || c?.kind === 'loop' ? c.rad || 240 : 0;
const noRad = (c, box) => c.kind === 'loop' ? `Il faut un boîtier avec une place de ${radOf(c)} mm.` : radOf(c) > 240 ? `Il faut une place de ${radOf(c)} mm pour le radiateur.` : 'Pas de place pour le radiateur dans ce boîtier.';

// Ce boîtier laisse-t-il la place à un refroidissement assez fort pour ce processeur ?
const coolable = (cpu, box) => Object.values(CATALOG).some(c => c.slot==='cooler' && radOf(c) <= box.rad && c.height <= box.maxCooler && c.cools >= cpu.tdp*.75);

// Peut-on commencer à poser cette catégorie ?
export function slotReady(b, slot) {
  if (isLap(b)) {
    if (b.panel) return no('Enlève d’abord le capot.');
    if (slot === 'paste' ? b.paste : b.parts[slot]) return no(slot === 'paste' ? 'Il y a déjà de la pâte thermique.' : 'Cette pièce est déjà en place.');
    if (slot === 'paste' && b.parts.lfan) return no('Retire le ventilateur pour mettre de la pâte.');
    if (slot === 'lmb') return b.parts.lbat ? no('Retire d’abord la batterie : elle alimente la carte.') : ok;
    return slot === 'lbat' || b.parts.lmb ? ok : no('Pose d’abord la carte mère.');
  }
  if (b.panel) return no('Ouvre d’abord le boîtier.');
  if (slot === 'cables') return availableCables(b).length || Object.keys(b.cables).length ? ok : no('Rien à brancher pour l’instant.');
  if (slot === 'paste') {
    if (b.paste) return no('Il y a déjà de la pâte thermique.');
    if (!b.parts.cpu) return no('Pose d’abord le processeur.');
    if (b.parts.cooler) return no('Retire le ventirad pour mettre de la pâte.');
    return ok;
  }
  if (b.parts[slot]) return no('Cette pièce est déjà en place.');
  if (ON_BOARD.includes(slot) && !b.parts.motherboard) return no('Pose d’abord la carte mère.');
  if (slot === 'cooler' && !b.parts.cpu) return no('Pose d’abord le processeur.');
  if (slot === 'gpu' && !b.parts.motherboard.secured) return no('Visse d’abord la carte mère.');
  return ok;
}

// Cette pièce précise rentre-t-elle physiquement ?
export function canInstall(b, id) {
  const p = CATALOG[id], ready = slotReady(b, p.slot);
  if (!ready.ok || isLap(b)) return ready;
  const mb = get(b, 'motherboard'), box = CATALOG[b.caseId];
  if (p.slot === 'cpu' && p.socket !== mb.socket) return no(`Il ne rentre pas : processeur ${p.socket}, carte mère ${mb.socket}.`);
  if (p.slot === 'ram' && p.ram !== mb.ram) return no(`L’encoche ne correspond pas : barrettes ${p.ram}, carte mère ${mb.ram}.`);
  if (p.slot === 'gpu' && p.length > box.maxGpu) return no(`Trop longue : ${p.length} mm, le boîtier accepte ${box.maxGpu} mm.`);
  if (p.slot === 'cooler' && radOf(p) > box.rad) return no(noRad(p, box));
  if (p.slot === 'cooler' && p.height > box.maxCooler) return no(`Trop haut : ${p.height} mm, le boîtier accepte ${box.maxCooler} mm.`);
  return ok;
}
// Avis avant de choisir, sans tenir compte de l'ordre de montage. level : ok | warn | bad
export function advise(b0, id) {
  // la pièce remplacerait celle qui occupe déjà l'emplacement
  const p = CATALOG[id], b = b0.parts[p.slot] ? { ...b0, parts:{ ...b0.parts, [p.slot]:undefined } } : b0, box = CATALOG[b.caseId], P = s => get(b, s), mb = P('motherboard'), cpu = P('cpu'), psu = P('psu'), gpu = P('gpu');
  if (p.slot==='laptop') return { level:'ok', text:'' }; if (isLap(b0) !== LAPONLY.includes(p.slot) && p.slot!=='ssd') return { level:'bad', text:isLap(b0) ? 'Pour un PC fixe' : 'Pour un portable' };
  const bad = text => ({ level:'bad', text }), warn = text => ({ level:'warn', text }), good = text => ({ level:'ok', text });
  switch (p.slot) {
    case 'case': if (gpu && gpu.length > p.maxGpu) return bad(`Trop petit de ${gpu.length-p.maxGpu} mm pour ta ${gpu.name}`); if (radOf(P('cooler')) > p.rad) return bad('Pas de place pour ton radiateur'); if (P('cooler')?.height > p.maxCooler) return bad(`Trop étroit pour ton ventirad`); if (cpu && !P('cooler') && !coolable(cpu, p)) return warn('Ton processeur y chaufferait trop'); return gpu || P('cooler') ? good('Tes pièces rentrent dedans') : good(`Cartes graphiques jusqu’à ${p.maxGpu} mm`);
    case 'motherboard': if (cpu && cpu.socket !== p.socket) return bad(`Le processeur est en ${cpu.socket}`); if (P('ram') && P('ram').ram !== p.ram) return bad(`La mémoire est en ${P('ram').ram}`); return good(`Processeurs ${p.socket}, mémoire ${p.ram}`);
    case 'cpu': if (mb && mb.socket !== p.socket) return bad(`La carte mère est en ${mb.socket}`); if (P('cooler') && P('cooler').cools < p.tdp*.75) return warn('Le ventirad en place est trop faible'); if (psu && gpu && loadOf(p, gpu) > psu.watts*.9) return warn('Alim trop faible'); if (!P('cooler') && !coolable(p, box)) return warn('Trop chaud pour ce boîtier'); return good(mb ? `Va sur la carte mère (${mb.socket})` : `Demande une carte mère ${p.socket}`);
    case 'ram': return mb && mb.ram !== p.ram ? bad(`La carte mère est en ${mb.ram}`) : good(mb ? `Va sur la carte mère (${mb.ram})` : `Demande une carte mère ${p.ram}`);
    case 'gpu': if (p.length > box.maxGpu) return bad(`Trop longue de ${p.length-box.maxGpu} mm`); if (psu && loadOf(cpu, p) > psu.watts*.9) return warn('Trop gourmande pour cette alimentation'); return good(`Rentre, il reste ${box.maxGpu-p.length} mm`);
    case 'cooler': if (radOf(p) > box.rad) return bad(box.rad ? `Il faut un radiateur ${radOf(p)} mm : ce boîtier s’arrête à ${box.rad}` : 'Pas de place pour le radiateur'); if (p.height > box.maxCooler) return bad(`Trop haut de ${p.height-box.maxCooler} mm`); if (cpu && p.cools < cpu.tdp*.75) return warn(`Trop faible : le processeur chauffe à ${cpu.tdp} W`); return good(cpu ? `Assez fort pour ${cpu.tdp} W` : 'Rentre dans ce boîtier');
    case 'psu': { const l = loadOf(cpu, gpu); return l > p.watts*.9 ? warn(`Trop juste : ce PC demande ${l} W`) : good(cpu && gpu ? `Assez pour ce PC (${l} W)` : 'Rentre dans ce boîtier'); }
    case 'lmb': case 'lbat': case 'lfan': case 'lgpu': case 'lram': return good('Va dans ce portable');
    default: return good('Compatible');
  }
}
// Consommation, pièce par pièce
const BASE = { motherboard:40, ram:8, ssd:7, fan:20 };
const loadOf = (cpu, gpu) => (cpu?.tdp||0) + (gpu?.watts||0) + 75;
export function power(b) {
  const list = PARTS.filter(s => b.parts[s] && s !== 'psu' && s !== 'cooler').map(s => ({ slot:s, id:b.parts[s].id, w:s==='cpu' ? get(b,s).tdp : s==='gpu' ? get(b,s).watts : BASE[s] })).sort((x,y) => y.w-x.w);
  const max = get(b,'psu')?.watts || 0; return { list, total:list.reduce((n,x) => n+x.w, 0), max, safe:Math.round(max*.9) };
}
// own : on remet la pièce du client, avec ses défauts
export function install(b, id, own=false) {
  const r = canInstall(b, id); if (!r.ok) return r;
  const slot = CATALOG[id].slot; if (own && b.aside?.[slot]?.id===id) { b.parts[slot] = { ...b.aside[slot], secured:!SCREWED.includes(slot) }; delete b.aside[slot]; b.tested = false; return ok; }
  b.parts[slot] = { id, secured: !SCREWED.includes(slot) };
  b.tested = false; delete b.price; /* autre contenu : l'ancien prix du post-it ne vaut plus */ return ok;
}
export function applyPaste(b) { const r = slotReady(b,'paste'); if (r.ok) { b.paste = true; b.tested = false; } return r; }

export function canRemove(b, slot) {
  if (b.panel) return no(isLap(b) ? 'Enlève d’abord le capot.' : 'Ouvre d’abord le boîtier.');
  if (!b.parts[slot]) return no('Rien à retirer.');
  if (slot === 'cpu' && b.parts.cooler) return no('Retire d’abord le ventirad.');
  if (slot === 'motherboard' || slot === 'lmb') {
    const left = (slot === 'lmb' ? LAPTOP : ON_BOARD).filter(s => s !== slot).filter(s => b.parts[s]);
    if (left.length) return no(`Retire d’abord : ${left.map(s => NAMES[s]).join(', ')}.`);
  }
  return ok;
}
export function remove(b, slot) {
  const r = canRemove(b, slot); if (!r.ok) return r;
  const part = b.parts[slot], id = part.id; delete b.parts[slot]; delete b.price; if (part.own) (b.aside ??= {})[slot] = { ...part, secured:false, loose:false };
  for (const c in CABLES) if (CABLES[c].needs.includes(slot)) delete b.cables[c];
  if (slot === 'cpu' || slot === 'cooler' || slot === 'lfan') b.paste = false; // on nettoie : il faut en remettre
  b.tested = false; return { ok:true, id, own:!!part.own };
}

export const availableCables = b => Object.keys(CABLES).filter(c => !b.cables[c] && CABLES[c].needs.every(s => b.parts[s]));
export function plug(b, c) {
  if (b.panel || !availableCables(b).includes(c)) return no('Impossible à brancher.');
  b.cables[c] = true; b.tested = false; return ok;
}

export function progress(b) {
  if (isLap(b)) return { total:LAPTOP.length+1+LAPSCREWS.length, done:LAPTOP.filter(s => b.parts[s]).length+(b.paste ? 1 : 0)+LAPSCREWS.filter(s => b.parts[s]?.secured).length };
  const total = PARTS.length + 1 + NEEDS_SCREWS.length + Object.keys(CABLES).length;
  const done = PARTS.filter(s => b.parts[s]).length + (b.paste ? 1 : 0) + NEEDS_SCREWS.filter(s => b.parts[s]?.secured).length + Object.keys(b.cables).length;
  return { done, total };
}
export function reseat(b, slot) { if (!b.parts[slot]?.loose) return no('Cette pièce est déjà bien enfoncée.'); const p = get(b,slot), mb = get(b,'motherboard'); if (slot === 'ram' && mb && p.ram !== mb.ram) return no(`Elles ne rentrent pas : barrettes ${p.ram}, carte mère ${mb.ram}.`); delete b.parts[slot].loose; b.tested = false; return ok; }
export function blow(b, n) { b.dust = Math.max(0,(b.dust||0)-n); if (b.dust < .02) b.dust = 0; return b.dust; }
// Cette pièce peut-elle rester dans ce PC ? Non si elle est morte, du mauvais type, trop faible pour le reste, ou trop chaude
export function works(b, slot, part) {
  if (part.bad) return false; if (isLap(b)) return true;
  const c = { ...b, parts:{ ...b.parts, [slot]:part } }, P = s => get(c,s), cpu = P('cpu'), mb = P('motherboard'), ram = P('ram'), cooler = P('cooler'), w = power(c);
  if (slot === 'psu' && w.total > w.safe) return false;
  if ((slot === 'ram' || slot === 'motherboard') && ram && mb && ram.ram !== mb.ram) return false;
  return !((slot === 'cpu' || slot === 'cooler') && cpu && cooler && heat(cpu,cooler) > 95);
}
export const cost = b => CATALOG[b.caseId].buy + partsOf(b).reduce((n, s) => n + (get(b, s)?.buy || 0), 0);

// Images par seconde en jeu (null tant qu'on ne peut pas savoir) et chaleur du processeur en pleine charge
export const speed = b => { if (isLap(b)) return get(b,'lgpu')?.fps ?? null; const g = get(b,'gpu'), c = get(b,'cpu'); return g && c ? Math.round(g.fps*c.perf*(get(b,'ram')?.gb >= 32 ? 1.04 : 1)) : null; };
const heat = (cpu, cooler) => Math.round(42 + cpu.tdp / cooler.cools * 38);
// Soin du montage, montré par l'écran de test : processeur frais, réserve de courant, pas de poussière
export const COOL = 70, SPARE = .75;
// Réglages d'un montage soigné, pour le montage conseillé : même jugement que l'écran de test
export const calm = (cpu, cool) => heat(cpu,cool) <= COOL, roomy = (cpu, gpu, psu) => loadOf(cpu,gpu) <= psu.watts*SPARE;
export function care(b) { if (isLap(b)) return { cool:true, spare:true, clean:!(b.dust > .05) }; const cpu = get(b,'cpu'), cool = get(b,'cooler'), psu = get(b,'psu'); return { cool:!!cpu && !!cool && heat(cpu,cool) <= COOL, spare:!!psu && loadOf(cpu,get(b,'gpu')) <= psu.watts*SPARE, clean:!(b.dust > .05) }; }
// Client fidèle : b.want dit ce que son PC doit faire en plus. Rend la première chose qui manque encore
const WANT = { fps:speed, gb:b => { const r = get(b,isLap(b) ? 'lram' : 'ram'), mb = get(b,'motherboard'); return r && mb && r.ram !== mb.ram ? 0 : r?.gb; } /* mauvais type : elles ne comptent pas */, ssd:b => get(b,'ssd')?.gb };
export const lacks = b => Object.keys(b.want||{}).find(k => WANT[k] && !(WANT[k](b) >= b.want[k])) || null;
// Ce que le client veut en plus d'une réparation : b.want, et b.keep (une de ses pièces à garder). ok : déjà bon ou pas encore
export const asks = b => [...Object.keys(b?.want||{}).filter(k => WANT[k]).map(k => ({ text:k==='gb' ? `${size(b.want[k])} de mémoire` : k==='ssd' ? `SSD de ${size(b.want[k])}` : `${b.want[k]} images/s en jeu`, ok:WANT[k](b) >= b.want[k] || null })), ...(b?.keep ? [{ text:'Garder son SSD', ok:b.parts[b.keep] ? !!b.parts[b.keep].own : null }] : [])];
const size = n => n>=1000 ? `${n/1000} To` : `${n} Go`;
const WISH = {
  fps:(a,v) => [`Il tourne à ${a} images/s. Il en faut ${v}.`,'Rien n’est en panne. Quelle pièce dessine les images ?'],
  gb:(a,v) => [`Il marche, mais il n’a que ${size(a)} de mémoire. Il en faut ${v}.`,'Rien n’est en panne. Il faut de plus grosses barrettes.'],
  ssd:(a,v) => [`Il marche, mais son disque ne fait que ${size(a)}. Il faut ${size(v)}.`,'Rien n’est en panne. Le SSD tient avec une seule vis.'],
};
// Ce que mesure l'écran pendant le test. k : avancement de 0 à 1. On y lit la panne : ce qui chauffe, ce qui consomme trop
export function sensors(b, k=1) {
  const cpu = get(b,'cpu'), gpu = get(b,'gpu'), psu = get(b,'psu'); if (!cpu || !gpu || !psu) return null;
  const warm = Math.min(1,k*1.5), push = Math.min(1,.4+k*2), air = b.parts.fan && b.cables.sysfan, load = loadOf(cpu,gpu), dust = b.dust > (b.dusty ? .2 : .7) ? b.dust : 0;
  return { gpu:Math.round(36 + warm*(6+gpu.watts/(gpu.fans||2)*.22 + (CATALOG[b.caseId].rad ? 0 : 4) + dust*22) + (air ? 0 : k*32)), watts:Math.round(load*push), max:psu.watts, safe:Math.round(psu.watts*.9) };
}
// Allumage : on suit le même ordre qu'un vrai PC. `stage` = jusqu'où il va.
// Portable : il démarre sur sa batterie, chargeur débranché. Mêmes étapes qu'un gros PC
function diagnoseLap(b) {
  const p = b.parts, fail = (stage, code, symptom, hint) => ({ ok:false, stage, code, symptom, hint });
  if (!p.lmb) return fail('dead','lmb','Rien ne s’allume.','Il manque la pièce qui relie tout.');
  if (!p.lbat || p.lbat.bad) return fail('dead', p.lbat ? 'badlbat' : 'lbat', 'Sans le chargeur, rien ne s’allume.', 'Qui donne le courant quand il est débranché ?');
  if (p.lmb.bad) return fail('dead','badlmb','Rien ne s’allume, même avec le chargeur.','La batterie est bonne. Quelle pièce relie tout le reste ?');
  if (!p.lram) return fail('beep','lram','Écran noir et trois bips.','Trois bips : il cherche sa mémoire.');
  if (p.lram.loose) return fail('beep','lramloose','Écran noir et trois bips.','La barrette est là. Est-elle bien enfoncée ?');
  if (p.lram.bad) return fail('beep','badlram','Écran noir et trois bips.','La barrette est bien enfoncée. Essaie avec une autre.');
  if (!p.lgpu) return fail('beep','lgpu','Écran noir et trois bips.','La mémoire répond. Qui dessine les images ?');
  if (!p.lfan) return fail('hot','lfan','Il s’éteint au bout de quelques secondes.','Rien ne refroidit le processeur.');
  if (!b.paste) return fail('hot','lpaste','La température grimpe d’un coup, puis il s’éteint.','Il manque quelque chose entre le processeur et le cuivre.');
  if (!p.ssd || p.ssd.bad) return fail('bios', p.ssd ? 'badssd' : 'ssd','Message à l’écran : « Aucun disque trouvé ».', p.ssd ? 'Le SSD est bien posé, mais personne ne répond.' : 'Où est rangé le système ?');
  if (p.lfan.bad) return { ...fail('stress','badlfan','Il chauffe, et on n’entend aucun souffle.','L’air ne bouge plus. Quelle pièce le pousse ?'), temp:101 };
  if (b.dust > (b.dusty ? .2 : .7)) return { ...fail('stress','dust','Il souffle très fort et tout ralentit.','Regarde le ventilateur et les ailettes. L’air passe-t-il encore ?'), temp:96 };
  if (p.lgpu.bad) return { ...fail('stress','badlgpu','Des carrés de couleur apparaissent à l’écran.','Qui dessine les images ?'), temp:63 };
  if (LAPSCREWS.some(s => p[s] && !p[s].secured)) return { ...fail('stress','loose','Ça marche, mais quelque chose bouge dedans.','Vérifie que chaque pièce est bien vissée.'), temp:66 };
  if (b.keep && !p[b.keep]?.own) return { ...fail('stress','keep','Il marche, mais ce n’est plus son disque.','Ses photos sont sur l’ancien : remets le SSD du client.'), temp:61 };
  const miss = lacks(b); if (miss) return { ...fail('stress','want',...WISH[miss](WANT[miss](b),b.want[miss])), temp:61 };
  return { ok:true, stage:'done', code:'ok', temp:b.dust > .05 ? 68 : 61, fps:speed(b) };
}
export function diagnose(b) {
  if (isLap(b)) return diagnoseLap(b);
  const P = s => get(b, s), c = b.cables;
  const fail = (stage, code, symptom, hint) => ({ ok:false, stage, code, symptom, hint });
  if (b.parts.psu?.bad) return fail('dead','badpsu','Rien ne se passe. Aucun voyant.','Tous les câbles sont en place. Qui fournit le courant ?');
  if (!P('psu') || !P('motherboard') || !c.atx) return fail('dead','power','Rien ne se passe. Aucun voyant.', !P('psu') ? 'D’où vient le courant dans un PC ?' : !P('motherboard') ? 'Il manque la pièce qui relie tout.' : 'Suis le courant entre l’alimentation et la carte mère.');
  if (!c.front) return fail('dead','front','Un voyant brille sur la carte mère, mais le bouton ne fait rien.', 'Le bouton est-il relié à la carte mère ?');
  if (!P('cpu') || !c.eps) return fail('black','cpu','Les ventilateurs tournent. L’écran reste noir.', !P('cpu') ? 'Le PC n’a pas de cerveau.' : 'Le processeur reçoit-il du courant ? Regarde en haut à gauche.');
  if (!P('ram')) return fail('beep','ram','Écran noir et trois bips.', 'Trois bips : la carte mère cherche sa mémoire.');
  if (P('ram').ram !== P('motherboard').ram) return fail('beep','ramtype','Écran noir et trois bips.','Les barrettes ne descendent pas jusqu’au bout. Vont-elles sur cette carte mère ?');
  if (b.parts.ram.loose) return fail('beep','ramloose','Écran noir et trois bips.','Les barrettes sont là. Sont-elles enfoncées à fond ?');
  if (b.parts.ram.bad) return fail('beep','badram','Écran noir et trois bips.','Les barrettes sont bien enfoncées. Essaie avec d’autres.');
  if (b.parts.gpu?.loose) return fail('black','gpuloose','Le PC tourne, mais l’écran ne reçoit aucune image.','Regarde la carte graphique de près. Est-elle bien droite ?');
  if (!P('gpu') || !c.pcie) return fail('black','gpu','Le PC tourne, mais l’écran ne reçoit aucune image.', !P('gpu') ? 'Quelle pièce dessine les images ?' : 'La carte graphique est posée. A-t-elle du courant ?');
  if (!P('cooler')) return fail('hot','cooler','Il s’éteint au bout de quelques secondes. Ça sent le chaud.', 'Rien ne refroidit le processeur.');
  if (!c.cpufan) return fail('bios','cpufan','Message à l’écran : « CPU FAN ERROR ».', 'Le ventirad ne tourne pas. Est-il branché ?');
  if (!b.paste) return fail('hot','paste','La température grimpe d’un coup, puis il s’éteint.', 'Il manque quelque chose entre le processeur et le ventirad.');
  if (!P('ssd')) return fail('bios','ssd','Message à l’écran : « Aucun disque trouvé ».', 'Où est rangé le système du PC ?');
  if (b.parts.ssd.bad) return fail('bios','badssd','Message à l’écran : « Aucun disque trouvé ».','Le SSD est bien posé, mais personne ne répond.');
  if (b.osBad) return fail('os','os','Le système plante au démarrage.','Toutes les pièces répondent. Le problème n’est pas dans le boîtier.');
  const loose = NEEDS_SCREWS.find(s => b.parts[s] && !b.parts[s].secured);
  const cpu = P('cpu'), gpu = P('gpu'), cooler = P('cooler'), psu = P('psu');
  const load = loadOf(cpu, gpu), temp = heat(cpu, cooler), fps = speed(b);
  const info = { load, temp, fps };
  if (load > psu.watts * .9) return { ...fail('stress','watts','Il démarre bien, puis s’éteint d’un coup dès que le jeu se lance.', `Le PC demande ${load} W en jeu. Compare avec l’alimentation.`), ...info };
  if (temp > 95) return { ...fail('stress','weakcooler','En plein jeu, le processeur dépasse 95 °C et le PC s’éteint.', coolable(cpu, CATALOG[b.caseId]) ? `Le processeur chauffe à ${cpu.tdp} W. Jusqu’où va ce ventirad ?` : `Le processeur chauffe à ${cpu.tdp} W. Aucun ventirad assez fort ne rentre dans ce boîtier.`), ...info, temp:101 };
  if (b.dust > (b.dusty ? .2 : .7)) return /* panne « poussière » : deux zones soufflées ne suffisent pas */ { ...fail('stress','dust','Le jeu ralentit et les ventilateurs hurlent.','Regarde les ventilateurs et les ailettes. L’air passe-t-il encore ?'), ...info };
  if (b.parts.gpu.bad) return { ...fail('stress','badgpu','Des carrés de couleur apparaissent dans le jeu.','Qui dessine les images ?'), ...info };
  if (!P('fan') || !c.sysfan) return { ...fail('stress','airflow','Le jeu ralentit. L’air est brûlant dans le boîtier.', !P('fan') ? 'L’air chaud ne peut pas sortir par l’arrière.' : 'Le ventilateur arrière ne tourne pas.'), ...info };
  if (loose) return { ...fail('stress','loose','Ça marche, mais une pièce vibre et fait du bruit.', 'Vérifie que chaque pièce est bien vissée.'), ...info };
  if (b.rgbOff) return { ...fail('stress','rgb','Tout marche, mais les lumières restent éteintes.','Un petit câble donne leur couleur aux ventilateurs.'), ...info };
  const miss = lacks(b); if (miss) return { ...fail('stress','want',...WISH[miss](WANT[miss](b),b.want[miss])), ...info };
  return { ok:true, stage:'done', code:'ok', ...info };
}
