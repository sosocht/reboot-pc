// Ce qui a une photo au catalogue, et de quoi savoir si elle est encore à jour (tools/photos.mjs, tests/photos.test.mjs)
import { CATALOG } from './catalog.js'; import { GOODS } from './goods.js'; import { DECOR } from './decor.js';
export const ids = () => [...Object.keys(CATALOG),'paste','cables',...Object.keys(GOODS),...Object.keys(DECOR)];
// Seulement ce qui change l'image : un nouveau prix ne demande pas de nouvelle photo
export const signature = id => { const p = CATALOG[id] || GOODS[id] || DECOR[id] || {}, { buy, sell, price, spec, desc, text, lvl, charm, fps, perf, tier, lux, watts, cools, ...x } = p, t = JSON.stringify(x); let h = 5381; for (let i=0;i<t.length;i++) h = (h*33 ^ t.charCodeAt(i))>>>0; return h.toString(36); };
