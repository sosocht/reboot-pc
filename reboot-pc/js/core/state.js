// État complet de la partie (une seule structure, sauvegardée telle quelle).
export const VERSION = 2, SHELF = 3, WIP = 4; // WIP : places de l'étagère des PC à finir
// Vieux stock trouvé dans le garage : de quoi monter deux PC.
const START = ['azuro_b650','azuro_b660','amdor_r5','intrel_i5','calme_tower','calme_slim','corsaro_d5','kingstar_d4','sumsang_1t','kingstar_500','corsaro_750','calme_450','nvidor_60','amdor_76','zenix_f120','zenix_f120'];
import { NAMES, isWoman } from '../data/people.js';
import { repair } from './repair.js';
export const SKIN0 = { who:'m04', hair:'afro', hairColor:'#2a201b', beard:'full', glasses:'none', top:'bomber', topColor:'#1d1f22', legs:'#4a4235', skin:0, size:1 };
const extra = () => ({
  orders:[], counter:null, win:[null,null], sold:[], rep:0, day:1, hour:9, today:null, book:{ in:0, out:0, list:[] }, hist:[], goods:{}, deco:[], up:{}, use:{}, team:[], worked:{}, box:[], cart:{}, bought:{}, ranked:1, recent:[], broke:0 /* jour de la faillite */, wip:Array(WIP).fill(null), bilan:0 /* jour dont le bilan n’a pas encore été lu */, skin:{ ...SKIN0 }, shop:'REBOOT', radio:{ on:false, st:0, vol:.6 }, nid:1, chosen:0 /* quand le joueur a recommencé, ou repris une partie gardée */, gid:'' /* quelle partie : « n… » créée par le joueur, « g… » partie d’avant les trois emplacements */, medals:{}, deja:{} /* objectifs réussis avant leur tour */,
});
export const newState = () => ({
  v:VERSION, savedAt:0, money:2000, power:false, door:false,
  stock:START.reduce((o,i) => (o[i] = (o[i]||0)+1, o), {}), cases:['zenix_h5','zenix_h5'], build:null, held:null, // build : sur l'établi · held : dans les mains
  shelf:Array(SHELF).fill(null), tips:{}, goals:{}, stats:{ tests:0, built:0, sold:0, fixed:0, orders:0, goods:0, earned:0 },
  player:{ x:-.6, z:2.35, yaw:0 }, view:'fp', pitch:-.05 /* hauteur du regard */, ...extra(),
});
export const progressOf = s => !s ? 0 : Object.keys(s.goals||{}).length*100 + (s.stats?.tests||0) + (s.day||1)*40 + (s.rep||0) + Object.keys(s.up||{}).length*20 + Object.keys(s.build?.parts||{}).length - (s.v===1 ? 40 : s.day===undefined ? 0 : 40);
export function valid(s) { return !!(s && (s.v===1 || s.v===VERSION) && s.stock && Array.isArray(s.shelf) && s.player); }
// Reprend une ancienne partie sans rien perdre
// lost : reçoit ce qui était illisible et a été retiré (vide pour une partie saine)
export function migrate(s, lost=[]) {
  if (s.v === 1) { s.cases = Array(Math.max(0,s.cases|0)).fill('zenix_h5'); s.v = 2; if (s.at==='hands') { s.held = s.build; s.build = null; } delete s.at; }
  // un champ abîmé (nombre devenu vide, liste devenue texte) reprend sa valeur de départ : il ne doit pas bloquer toute la partie
  const kind = v => Array.isArray(v) ? 'list' : v === null ? 'null' : typeof v, base = newState();
  for (const k in base) if (s[k] !== undefined && (base[k] === null ? !['object','null'].includes(kind(s[k])) : kind(s[k]) !== kind(base[k]) || typeof s[k]==='number' && !Number.isFinite(s[k]))) { s[k] = base[k]; lost.push(k); }
  while (s.shelf.length < SHELF) s.shelf.push(null); for (const k in base) if (s[k] === undefined && !['bought','ranked'].includes(k)) s[k] = base[k]; while (s.wip.length < WIP) s.wip.push(null); repair(s, lost); for (const k of ['x','z','yaw']) if (!Number.isFinite(s.player[k])) s.player[k] = base.player[k];
  // les clients d'une ancienne partie étaient tous des hommes : le visage suit le prénom déjà donné
  const fit = o => { if (o && o.name && o.look !== undefined && NAMES.m.includes(o.name) && isWoman(o.look)) o.look++; }; for (const o of [...(s.orders||[]),...(s.sold||[]),...(s.today?.list||[]).flatMap(v => [v,v?.o])]) fit(o);
  // parties d'avant le tri « Récent » : on retrouve l'ordre des achats. Le stock garde ses modèles dans leur ordre d'arrivée, puis viennent
  // les boîtiers des PC montés et le carton en attente. Rangs négatifs : tout achat noté depuis passe devant.
  if (!s.ranked) {
    const mine = [...(s.sold||[]).map(x => x.build), ...s.shelf, s.counter, s.held, s.build].filter(b => b?.caseId && !Object.values(b.parts||{}).some(p => p?.own)), L = [...Object.keys(s.stock), ...Object.keys(s.goods||{}), ...mine.map(b => b.caseId), ...(s.cases||[])].filter(id => id!=='zenix_h5' && !START.includes(id)).concat(s.box||[]);
    s.bought ??= {}; L.forEach((id,i) => { if (!(s.bought[id] > 0)) s.bought[id] = i-L.length; }); s.ranked = 1;
  }
  for (const k in base) if (s[k] === undefined) s[k] = base[k]; for (const k in base.stats) s.stats[k] ??= 0; for (const k in base.skin) s.skin[k] ??= base.skin[k];
  // jamais hors des murs : une position folle laissait le joueur dehors, dans le vide
  s.player.x = Math.min(4.8,Math.max(-11.2,s.player.x)); s.player.z = Math.min(3.1,Math.max(-3.6,s.player.z)); return s;
}
