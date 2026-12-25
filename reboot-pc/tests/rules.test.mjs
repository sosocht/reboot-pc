import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../js/assembly/rules.js'; import { CATALOG } from '../js/data/catalog.js';
const full = (o={}, box) => { const b = R.newBuild(box); b.panel=false;
  const ids = { motherboard:'azuro_b650', cpu:'amdor_r5', cooler:'calme_tower', ram:'corsaro_d5', ssd:'sumsang_1t', psu:'corsaro_750', gpu:'nvidor_60', fan:'zenix_f120', ...o };
  const put = s => { const r = R.install(b, ids[s]); assert.ok(r.ok, `${s}: ${r.reason}`); b.parts[s].secured = true; };
  put('motherboard'); put('cpu'); R.applyPaste(b); ['cooler','ram','ssd','psu','gpu','fan'].forEach(put);
  for (const c of R.availableCables(b)) R.plug(b, c); return b; };
const code = f => { const b = full(); f(b); return R.diagnose(b).code; };
test('watercooling : radiateur 360, boîtier adapté', () => {
  const b = R.newBuild('zenix_h5'); b.panel = false; for (const id of ['azuro_b650','amdor_r9']) R.install(b,id);
  for (const id of ['glacia_ice','glacia_360']) { assert.match(R.canInstall(b,id).reason,/360 mm/); assert.equal(R.advise(b,id).level,'bad'); }
  assert.ok(R.canInstall(b,'corsaro_h240').ok); b.caseId = 'zenix_h3'; assert.ok(!R.canInstall(b,'corsaro_h240').ok);
  for (const c of Object.keys(CATALOG).filter(i => CATALOG[i].slot==='case' && CATALOG[i].tier==='elite')) { b.caseId = c; assert.ok(R.canInstall(b,'glacia_ice').ok && R.canInstall(b,'glacia_360').ok, c); }
  R.install(b,'glacia_ice'); assert.equal(R.advise(b,'zenix_x9').level,'bad'); assert.equal(R.advise(b,'zenix_pano_w').level,'ok');
});
test('PC d’exception : complet, stable, puissance et images', () => {
  const big = full({ motherboard:'azuro_x870', cpu:'amdor_r9', cooler:'glacia_violet', ram:'corsaro_d5x', ssd:'sumsang_4t', psu:'corsaro_1200', gpu:'nvidor_59', fan:'glacia_lcd' }, 'vertex_orla'), d = R.diagnose(big);
  assert.ok(d.ok, d.code); assert.equal(d.load, 170+575+75); assert.equal(d.fps, Math.round(320*1.36*1.04)); assert.ok(d.temp < 70);
  assert.equal(R.diagnose(full({ psu:'corsaro_750', gpu:'nvidor_59', cpu:'amdor_r9' }, 'zenix_pano_b')).code,'watts');
});
test('un PC complet passe', () => { const b=full(), r=R.diagnose(b); assert.ok(r.ok); assert.deepEqual(R.progress(b), {done:21,total:21}); });
test('compatibilités', () => {
  const b = R.newBuild(); assert.ok(!R.canInstall(b,'azuro_b650').ok); b.panel=false; assert.ok(!R.canInstall(b,'amdor_r5').ok);
  R.install(b,'azuro_b650'); assert.match(R.canInstall(b,'intrel_i5').reason,/LGA1700/); assert.match(R.canInstall(b,'kingstar_d4').reason,/DDR4/);
  assert.match(R.canInstall(b,'nvidor_60').reason,/Visse/); b.parts.motherboard.secured=true; assert.match(R.canInstall(b,'nvidor_90').reason,/357/); });
test('chaque câble oublié est détecté', () => { for (const [c,w] of Object.entries({atx:'power',eps:'cpu',pcie:'gpu',cpufan:'cpufan',sysfan:'airflow',front:'front'})) assert.equal(code(b=>{delete b.cables[c]}), w); });
test('pièces oubliées', () => { assert.equal(code(b=>R.remove(b,'ram')),'ram'); assert.equal(code(b=>R.remove(b,'ssd')),'ssd'); assert.equal(code(b=>{b.paste=false}),'paste'); assert.equal(code(b=>{b.parts.gpu.secured=false}),'loose'); });
test('puissance et chaleur', () => {
  assert.equal(R.diagnose(full({psu:'calme_450',gpu:'nvidor_80'})).code,'watts');
  assert.equal(R.diagnose(full({motherboard:'azuro_b660',cpu:'intrel_i7',ram:'kingstar_d4',cooler:'calme_slim'})).code,'weakcooler');
  assert.ok(R.diagnose(full({motherboard:'azuro_b660',cpu:'intrel_i5',ram:'kingstar_d4',cooler:'calme_slim',psu:'calme_450'})).ok); });
test('démontage', () => { const b=full(); assert.ok(!R.remove(b,'cpu').ok); assert.ok(!R.remove(b,'motherboard').ok); assert.ok(R.remove(b,'cooler').ok); assert.ok(!b.paste&&!b.cables.cpufan); assert.ok(R.remove(b,'cpu').ok); });
test('avis donné aussi quand l’emplacement est occupé, et pour les boîtiers', () => {
  const b = R.newBuild('zenix_h5'); b.panel = false; for (const id of ['azuro_b650','amdor_r5']) R.install(b,id); b.parts.motherboard.secured = true;
  const long = Object.keys(CATALOG).filter(i => CATALOG[i].slot==='gpu').sort((x,y) => CATALOG[y].length-CATALOG[x].length), mid = long.find(i => CATALOG[i].length<=320 && CATALOG[i].length>260);
  assert.ok(R.install(b,mid).ok); assert.equal(R.advise(b,long[0]).level, CATALOG[long[0]].length>320?'bad':'ok'); assert.equal(R.advise(b,'zenix_h3').level,'bad'); assert.equal(R.advise(b,'zenix_x9').level,'ok');
  assert.ok(b.parts.gpu);
});
test('avis du processeur : il prévient aussi quand l’alimentation ne suivra plus', () => {
  const b = full({ motherboard:'azuro_b660', cpu:'intrel_i5', ram:'kingstar_d4', psu:'calme_450', gpu:'amdor_76' });
  assert.equal(R.advise(b,'intrel_i5').level,'ok'); assert.equal(R.advise(full({ motherboard:'azuro_z890', cpu:'intrel_i5', psu:'calme_450', gpu:'amdor_78' },'zenix_pano_b'),'intrel_i7').level,'warn');
});
test('avis : pas de « compatible » quand aucun ventirad assez fort ne rentre dans le boîtier', () => {
  const b = R.newBuild('zenix_h3'); b.panel = false; R.install(b,'azuro_b660');
  assert.equal(R.advise(b,'intrel_i5').level,'ok'); assert.equal(R.advise(b,'intrel_i7').level,'warn');
  assert.ok(R.install(b,'intrel_i7').ok); assert.equal(R.advise(b,'zenix_h3').level,'warn'); assert.equal(R.advise(b,'zenix_h5').level,'ok');
});
test('tous les PC à une pièce près : un avis « ok » donne toujours un PC qui passe le test, « impossible » jamais', () => {
  const S = ['motherboard','cpu','cooler','ram','ssd','psu','gpu','fan'], ids = s => Object.keys(CATALOG).filter(i => CATALOG[i].slot===s);
  const make = c => { const b = R.newBuild(c.case); b.panel = false; for (const s of S) { if (s==='cooler') R.applyPaste(b); if (!R.install(b,c[s]).ok) return null; b.parts[s].secured = true; } for (const x of R.availableCables(b)) R.plug(b,x); return b; };
  let seed = 1, n = 0; const pick = l => l[(seed = (seed*48271)%2147483647)%l.length];
  while (n < 1500) {
    const c = { case:pick(ids('case')) }; for (const s of S) c[s] = pick(ids(s)); const b = make(c); if (!b || !R.diagnose(b).ok) continue; n++;
    for (const slot of [...S,'case']) for (const id of ids(slot)) { const a = R.advise(b,id), x = make({ ...c, [slot]:id }), good = !!x && R.diagnose(x).ok; assert.equal(a.level==='ok', good, `${id} : « ${a.text} » dans ${JSON.stringify(c)}`); assert.ok(!/undefined|NaN/.test(a.text), a.text); }
  }
});
