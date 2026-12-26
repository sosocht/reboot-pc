// Règles du montage, toutes les combinaisons qui comptent : l'avis, la pose, l'avancement et le test disent la même chose.
import test from 'node:test'; import assert from 'node:assert/strict';
import * as R from '../js/assembly/rules.js';
import { CATALOG, CABLES, LAPTOP } from '../js/data/catalog.js';
const by = s => Object.keys(CATALOG).filter(k => CATALOG[k].slot === s);
const monte = (b, id) => { const a = R.advise(b,id), r = R.install(b,id); assert.equal(r.ok, a.level !== 'bad', `${b.caseId} ${id} : avis « ${a.text} », pose ${r.ok ? 'acceptée' : r.reason}`); if (!r.ok) assert.ok(r.reason); return r.ok; };

test('chaque boîtier × carte × processeur × refroidissement × alimentation × carte graphique', () => {
  const [ssd] = by('ssd').filter(k => !CATALOG[k].lap), [fan] = by('fan'), rams = by('ram'); let finis = 0, n = 0;
  for (const c of by('case')) for (const mb of by('motherboard')) for (const cpu of by('cpu')) {
    const base = R.newBuild(c); base.panel = false; monte(base,mb); if (!monte(base,cpu)) continue; R.applyPaste(base);
    for (const cooler of by('cooler')) { const b1 = structuredClone(base); if (!monte(b1,cooler)) continue; monte(b1,rams[n++ % rams.length]); if (!b1.parts.ram) monte(b1,rams.find(r => CATALOG[r].ram === CATALOG[mb].ram)); monte(b1,ssd); monte(b1,fan); b1.parts.motherboard.secured = true;
      for (const psu of by('psu')) for (const gpu of by('gpu')) { const b = structuredClone(b1); monte(b,psu); if (!monte(b,gpu)) continue;
        for (const s of R.NEEDS_SCREWS) b.parts[s].secured = true; for (const k in CABLES) R.plug(b,k);
        const p = R.progress(b), d = R.diagnose(b); finis++; assert.equal(p.done, p.total); assert.ok(R.speed(b) > 0);
        const alerte = Object.values(b.parts).some(x => R.advise(b,x.id).level !== 'ok');
        assert.equal(d.ok, !alerte, `${c} ${cpu} ${cooler} ${psu} ${gpu} : test ${d.code}, alerte ${alerte}`); if (!d.ok) assert.ok(d.symptom && d.hint);
      }
    }
  }
  assert.ok(finis > 10000);
});

test('démontage complet : chaque retrait fait reculer l’avancement jusqu’à zéro', () => {
  const b = R.newBuild(by('case').at(-1)); b.panel = false;
  for (const s of ['motherboard','cpu','cooler','ram','ssd','psu','gpu','fan']) { if (s === 'cooler') R.applyPaste(b); if (s === 'gpu') b.parts.motherboard.secured = true; const id = by(s).find(i => R.canInstall(b,i).ok); assert.ok(R.install(b,id).ok, s); }
  for (const s of ['fan','gpu','psu','ssd','ram','cooler','cpu','motherboard']) { const avant = R.progress(b).done; assert.ok(R.remove(b,s).ok, s); assert.ok(R.progress(b).done < avant); }
  assert.equal(R.progress(b).done, 0); assert.equal(R.diagnose(b).ok, false);
});

test('portables : toutes les combinaisons de pièces se montent et passent le test', () => {
  let n = 0;
  const rec = (b, i) => { if (i === LAPTOP.length) { for (const s of R.screwsOf(b)) if (b.parts[s]) b.parts[s].secured = true; const p = R.progress(b), d = R.diagnose(b); n++; assert.equal(p.done, p.total); assert.ok(d.ok, d.code); assert.ok(R.speed(b) > 0); return; }
    for (const id of LAPTOP[i] === 'ssd' ? by('ssd').filter(k => CATALOG[k].lap) : by(LAPTOP[i])) { const c = structuredClone(b); if (monte(c,id)) rec(c, i+1); } };
  for (const c of by('laptop')) { const b = R.newBuild(c); b.panel = false; b.paste = true; rec(b, 0); }
  assert.ok(n >= 12);
});
