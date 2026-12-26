// Pour chaque pièce, un PC complet et compatible où la montrer. Aucune 3D : testé dans tests/showcase.test.mjs
import { CATALOG, LAPTOP, idsFor } from '../data/catalog.js';
import * as R from '../assembly/rules.js';

const ORDER = ['motherboard','cpu','cooler','ram','ssd','psu','gpu','fan'];
// PC de référence : le premier qui contient la pièce sert de point de départ, sinon le premier de sa gamme
const REFS = {
  std:[
    ['zenix_h5','azuro_b650','amdor_r5','calme_tower','corsaro_d5','sumsang_1t','corsaro_750','nvidor_60','zenix_f120'],
    ['zenix_x9','azuro_z790','intrel_i7','corsaro_h240','corsaro_d5','sumsang_2t','corsaro_1000','nvidor_80','zenix_f120'],
    ['nordik_pin','azuro_b650','amdor_r7','calme_tower','corsaro_d5','sumsang_1t','corsaro_750','amdor_78','zenix_f120'],
    ['zenix_h3','azuro_b660','intrel_i5','calme_slim','kingstar_d4','kingstar_500','calme_450','amdor_76','zenix_f120'],
  ],
  elite:[
    ['zenix_pano_w','azuro_x870','amdor_r9','glacia_ice','corsaro_d5x','sumsang_4t','corsaro_1200','nvidor_59','glacia_halo'],
    ['zenix_pano_b','azuro_z890','intrel_i9','glacia_green','corsaro_d5x','sumsang_4t','corsaro_1600','nvidor_59','glacia_lcd'],
    ['vertex_orla','azuro_x870','amdor_r9','glacia_orange','corsaro_d5x','sumsang_4t','corsaro_1200','amdor_98','glacia_halo'],
    ['vertex_prisme','azuro_x870','amdor_r7x3d','glacia_red','corsaro_d5x','sumsang_4t','corsaro_1200','nvidor_80i','glacia_halo'],
    ['zenix_pano_b','azuro_z890','intrel_i9','glacia_violet','corsaro_d5x','sumsang_4t','corsaro_1200','nvidor_59','glacia_lcd'],
    ['vertex_royale','azuro_z790x','intrel_i9x','glacia_soleil','kingstar_d5r','sumsang_16t','corsaro_2500','nvidor_69','glacia_infini'],
    ['zenix_titane','azuro_x870x','amdor_r9x3d','glacia_diamant','corsaro_d5t','sumsang_8t','corsaro_2000','amdor_99','glacia_nova'],
  ],
};
const memo = {};
export function showcase(id) {
  if (memo[id]) return structuredClone(memo[id]);
  const p = CATALOG[id]; if (p.slot==='laptop' || LAPTOP.includes(p.slot) && p.slot!=='ssd') { const b = R.newBuild(p.slot==='laptop' ? id : 'lap_silver'); b.panel = false; for (const x of LAPTOP) { if (x==='lfan') R.applyPaste(b); R.install(b, p.slot===x ? id : idsFor(x)[0]); b.parts[x].secured = true; } b.panel = b.tested = true; b.counted = 1; return b; }
  const tier = p.tier === 'elite' ? 'elite' : 'std', ref = REFS[tier].find(r => r.includes(id)) || REFS[tier][0];
  const near = slot => slot === p.slot ? [id] : [...new Set([...ref.filter(x => CATALOG[x].slot === slot), ...idsFor(slot).filter(x => (CATALOG[x].tier || 'std') === tier), ...idsFor(slot)])];
  const fill = (b, i) => {
    if (i === ORDER.length) { for (const c of R.availableCables(b)) R.plug(b, c); return R.diagnose(b).ok ? b : null; }
    for (const x of near(ORDER[i])) { const t = structuredClone(b); if (ORDER[i] === 'cooler') R.applyPaste(t); if (!R.install(t, x).ok) continue; t.parts[ORDER[i]].secured = true; const r = fill(t, i+1); if (r) return r; }
    return null;
  };
  for (const c of near('case')) { const start = R.newBuild(c); start.panel = false; const b = fill(start, 0); if (b) { b.panel = true; b.tested = true; b.counted = 1; memo[id] = b; return structuredClone(b); } }
  return null;
}
