// Ce que partagent les essais : où est Chrome, où vont les photos, et une partie avancée fabriquée ici (jamais une vraie).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
export const JEU = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'), MAC = process.platform === 'darwin';
const pw = d => { try { return fs.readdirSync(d).filter(x => /^chromium-\d/.test(x)).map(x => `${d}/${x}/chrome-linux/chrome`); } catch { return []; } };
export const CHROME = process.env.CHROME || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser',...pw('/opt/pw-browsers'),...pw(os.homedir()+'/.cache/ms-playwright')].find(f => fs.existsSync(f));
if (!CHROME) { console.error('Chrome introuvable : donne son chemin dans CHROME=…'); process.exit(1); }
export const GPU = MAC ? ['--use-angle=metal','--enable-gpu'] : ['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'];
// Three.js : pris dans node_modules quand il y est (dans le cloud, jsdelivr est bloqué), sinon sur internet comme le vrai jeu
const CDN = fs.readFileSync(path.join(JEU,'index.html'),'utf8').match(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@([\d.]+)\//), TROIS = path.join(JEU,'node_modules/three');
const ici = fs.existsSync(TROIS) && JSON.parse(fs.readFileSync(path.join(TROIS,'package.json'),'utf8')).version === CDN[1];
export const MOTIFS = ['https://jeu.test/*', ...(ici ? [CDN[0]+'*'] : [])].map(urlPattern => ({ urlPattern }));
export const fichier = (url, R=JEU) => { if (url.startsWith(CDN[0])) return path.join(TROIS, decodeURIComponent(url.slice(CDN[0].length))); const p = decodeURIComponent(new URL(url).pathname); return path.join(R, p === '/' ? 'index.html' : p); };
export const LIBRE = { name:'access-control-allow-origin', value:'*' };
export const sortie = nom => { const d = path.join(process.env.ESSAIS||path.join(os.tmpdir(),'reboot-essais'),nom); fs.mkdirSync(d,{recursive:true}); return d; };
// PARTIE=fichier.json : essaie avec l'état d'une vraie partie (copie, à ne jamais mettre dans le dépôt)
export async function partie(R=JEU) {
  if (process.env.PARTIE) return JSON.parse(fs.readFileSync(process.env.PARTIE,'utf8'));
  const { newState } = await import(pathToFileURL(path.join(R,'js/core/state.js'))), { GOALS } = await import(pathToFileURL(path.join(R,'js/data/goals.js'))), s = newState();
  Object.assign(s,{ savedAt:Date.now(), power:true, door:true, day:9, money:1500, rep:379, bilan:0 }); for (const g of GOALS.slice(0,20)) s.goals[g.id] = 1; Object.assign(s.stats,{ tests:20, built:8, sold:6, fixed:9, orders:8, goods:12, earned:6000 }); return s;
}
