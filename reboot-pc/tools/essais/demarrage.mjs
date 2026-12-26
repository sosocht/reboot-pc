// Chronomètre un joueur : ouvrir, menu prêt, Jouer, ouvrir le site de l'ordinateur, chercher, filtrer, rouvrir. Dit aussi le plus long blocage de chaque étape.
// Usage : python3 tools/essais/chrome.py timeout 110 node tools/essais/demarrage.mjs [dossier du jeu] [pc|tel] [presse|tranquille]
// presse : tout de suite après l'écran titre (le pire cas) ; tranquille : 25 s après.
// Les dessins 3D sont neutralisés (GPU=1 pour les garder) : ici la carte graphique est imitée par le processeur, elle fausserait tout. On mesure donc le calcul du jeu, pas la carte graphique du joueur. CPU=4 par défaut (téléphone modeste) ; CPU=1 : ce serveur.
// headless --disable-audio-output --no-sandbox REBOOT_MUET
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import { CHROME, GPU, LIBRE, fichier, partie, JEU } from './commun.mjs';
if (!process.env.REBOOT_MUET) { console.error('à lancer par chrome.py'); process.exit(1); }
const { chromium } = createRequire('/opt/')('playwright'), R = path.resolve(process.argv[2] || JEU), TEL = (process.argv[3]||'tel')==='tel', PRESSE = (process.argv[4]||'presse')==='presse', CPU = +(process.env.CPU||4), M = { '.html':'text/html','.js':'text/javascript','.css':'text/css','.webp':'image/webp','.json':'application/json' }, w = ms => new Promise(f => setTimeout(f,ms));
setTimeout(() => { console.log('trop long'); process.exit(1); },+process.env.MAX||105000);
const b = await chromium.launch({ executablePath:CHROME, args:[...GPU,'--disable-audio-output','--mute-audio','--no-sandbox'] }), c = await b.newContext(TEL ? { viewport:{ width:800, height:360 }, deviceScaleFactor:2, hasTouch:true, isMobile:true } : { viewport:{ width:1440, height:900 } }), p = await c.newPage(), cdp = await c.newCDPSession(p);
p.on('pageerror', e => console.log('ERR',e.message.slice(0,200))); let nb = 0, octets = 0, moment = 'démarrage'; const dem = {};
await c.route('**/*', r => { const u = r.request().url(); if (!/jeu\.test|jsdelivr/.test(u)) return r.abort(); const f = fichier(u,R), ok = fs.existsSync(f) && fs.statSync(f).isFile(), body = ok ? fs.readFileSync(f) : ''; const D = dem[moment] ??= { n:0, o:0 }; D.n++; D.o += body.length; return r.fulfill({ status:ok?200:404, headers:{ 'content-type':M[path.extname(f)]||'application/octet-stream', [LIBRE.name]:'*' }, body }); });
const st = await partie(); st.money = 20000;
await p.addInitScript(([s,muet]) => {
  localStorage.setItem('reboot-pc.save',s); window.__L = []; new PerformanceObserver(l => { for (const e of l.getEntries()) __L.push([e.startTime,e.duration]); }).observe({ entryTypes:['longtask'] });
  if (muet) for (const C of [WebGL2RenderingContext]) { const P = C.prototype; for (const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements','texImage2D','texSubImage2D','generateMipmap','compileShader','linkProgram','finish','clear']) { const o = P[k]; P[k] = function(...a) { if (['compileShader','linkProgram'].includes(k)) return o.apply(this,a); }; } P.readPixels = function(...a) { const z = a.at(-1); if (z?.fill) z.fill(90); }; }
},[JSON.stringify(st),process.env.GPU!=='1']);
await cdp.send('Emulation.setCPUThrottlingRate',{ rate:CPU });
const T = {}, maint = () => p.evaluate(() => performance.now()), bloc = async (a,z) => p.evaluate(([a,z]) => Math.max(0,...__L.filter(([t]) => t>=a-5 && t<=z).map(x => x[1])),[a,z]);
const etape = async (nom, f, fin) => { moment = nom; const a = await maint(); await f(); await fin(); await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); const z = await maint(); await w(60); T[nom] = [z-a,await bloc(a,z)]; console.log(nom.padEnd(46),String(Math.round(z-a)).padStart(6)+' ms','| plus long blocage',String(Math.round(T[nom][1])).padStart(5)+' ms',dem[nom] ? `| ${dem[nom].n} fichiers, ${(dem[nom].o/1048576).toFixed(1)} Mo` : ''); };
await etape('ouvrir → écran titre',() => p.goto('https://jeu.test/',{ waitUntil:'commit' }).then(() => p.evaluate(() => 0)),() => p.waitForFunction(() => window.game?.mode==='menu',null,{ timeout:90000, polling:50 })); T.total = await maint(); console.log('  (depuis l’ouverture de la page)',Math.round(T.total),'ms');
if (!PRESSE) await w(25000);
await etape('Jouer → en jeu',() => p.evaluate(() => document.getElementById('bPlay').click()),() => p.waitForFunction(() => game.mode==='world',null,{ timeout:40000, polling:30 }));
const vues = () => p.waitForFunction(() => { const L = [...document.querySelectorAll('#desk .dBody img')].filter(i => { const r = i.getBoundingClientRect(); return r.width && r.top < innerHeight && r.bottom > 0; }); return L.length && L.every(i => i.complete && i.naturalWidth); },null,{ timeout:60000, polling:30 });
await etape('ouvrir le site de l’ordinateur',() => p.evaluate(() => { game.panel(); game.desk.open('parts'); }),vues);
await etape('rayon Cartes graphiques',() => p.evaluate(() => [...document.querySelectorAll('#desk .chips button')].find(b => /^Cartes graphiques/.test(b.textContent)).click()),vues);
await etape('chercher « 4070 »',() => p.evaluate(() => { const i = document.querySelector('#desk .find input'); i.focus(); i.value = '4070'; i.dispatchEvent(new Event('input',{ bubbles:true })); }),() => w(30));
await etape('ouvrir une fiche',() => p.evaluate(() => { const i = document.querySelector('#desk .find input'); i.value = ''; i.dispatchEvent(new Event('input',{ bubbles:true })); game.inspect.show('nvidor_80',null,() => {}); }),() => p.waitForFunction(() => game.inspect.open,null,{ timeout:20000 }));
await p.evaluate(() => { game.inspect.close?.(true); game.desk.close(); }); await w(300);
await etape('rouvrir le site',() => p.evaluate(() => { game.panel(); game.desk.open('parts'); }),vues); await p.evaluate(() => game.desk.close()); await w(200);
await etape('ouvrir l’établi',() => p.evaluate(() => game.enterBench()),() => p.waitForFunction(() => game.bench.active,null,{ timeout:30000, polling:30 }));
await b.close(); process.exit(0);
