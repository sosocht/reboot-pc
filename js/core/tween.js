// Petites animations pilotées par la boucle de jeu.
import { hold } from './audio.js';
export const ease = {
  io: t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2,
  out: t => 1 - Math.pow(1-t, 3),
  in: t => t*t*t,
  back: t => 1 + 2.2*Math.pow(t-1, 3) + 1.2*Math.pow(t-1, 2),
  lin: t => t,
  body: t => t*t*t*(10-15*t+6*t*t), // geste humain : départ et arrivée sans à-coup
};
const live = new Set();
export function tween(ms, fn, e = ease.io) {
  return new Promise(res => { live.add({ t:0, d:ms/1000, fn, e, res }); fn(0,0); });
}
export const wait = ms => tween(ms, () => {}, ease.lin);
// Attend qu'une condition soit vraie (au plus `max` ms)
export const until = (f, max=1500) => new Promise(res => live.add({ t:0, d:max/1000, f, res }));
export function updateTweens(dt) {
  // Menu pause ouvert : les gestes attendent (le personnage est figé, les objets ne doivent pas continuer sans lui)
  // (game.paused couvre aussi « Personnage » ouvert depuis la pause, qui cache le menu)
  const paused = !!globalThis.game?.paused; hold(paused); if (paused) return;
  for (const w of [...live]) {
    if (w.f) { w.t += dt; if (w.t >= w.d || w.f(dt)) { live.delete(w); w.res(); } continue; }
    w.t += dt; const k = Math.min(1, w.t / w.d);
    w.fn(w.e(k), k);
    if (k >= 1) { live.delete(w); w.res(); }
  }
}
// Nouvelle partie chargée : aucun ancien geste ne doit continuer
export const clearTweens = () => live.clear();
export const tweening = () => live.size > 0;
// Courbe qui passe par des poses datées, sans à-coup ni dépassement. K = [[temps, a, b, …], …] ; rend [a, b, …] à l'instant t
export function track(K) {
  const n = K.length, m = K[0].length-1, M = Array.from({ length:m }, (_,j) => { const d = [], s = Array(n).fill(0); for (let i=0;i<n-1;i++) d.push((K[i+1][j+1]-K[i][j+1])/(K[i+1][0]-K[i][0])); for (let i=1;i<n-1;i++) if (d[i-1]*d[i] > 0) { const a = K[i][0]-K[i-1][0], b = K[i+1][0]-K[i][0]; s[i] = 3*(a+b)/((2*b+a)/d[i-1]+(b+2*a)/d[i]); } return s; });
  const f = t => { t = Math.max(K[0][0],Math.min(K[n-1][0],t)); let i = 0; while (i < n-2 && t > K[i+1][0]) i++; const h = K[i+1][0]-K[i][0], u = (t-K[i][0])/h, u2 = u*u, u3 = u2*u; return M.map((s,j) => (2*u3-3*u2+1)*K[i][j+1]+(u3-2*u2+u)*h*s[i]+(3*u2-2*u3)*K[i+1][j+1]+(u3-u2)*h*s[i+1]); };
  f.end = K[n-1][0]; return f;
}
