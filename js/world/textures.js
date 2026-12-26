// Matières du décor (photos Poly Haven) + affiches et taches dessinées.
import * as THREE from 'three';
import { surface } from '../core/assets.js';
const clamp = (x, a=0, b=1) => x < a ? a : x > b ? b : x;
export const ss = (a, b, x) => { const t = clamp((x-a)/(b-a)); return t*t*(3-2*t); };
const mix = (a, b, t) => a + (b-a)*t;
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h>>>13), 1274126177); return ((h ^ (h>>>16))>>>0)/4294967295; };
const F = 512, fields = {};
function fbmField(freq, oct, seed) {
  const out = new Float32Array(F*F); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const p = freq << o; if (p > F/2) break; const g = new Float32Array(p*p);
    for (let i = 0; i < p*p; i++) g[i] = hash(i%p, i/p|0, seed+o);
    for (let y = 0; y < F; y++) { const fy = y/F*p, y0 = fy|0, ty = fy-y0, sy = ty*ty*(3-2*ty), y1 = (y0+1)%p;
      for (let x = 0; x < F; x++) { const fx = x/F*p, x0 = fx|0, tx = fx-x0, sx = tx*tx*(3-2*tx), x1 = (x0+1)%p;
        out[y*F+x] += amp * mix(mix(g[y0*p+x0], g[y0*p+x1], sx), mix(g[y1*p+x0], g[y1*p+x1], sx), sy); } }
    tot += amp; amp *= .5;
  }
  let lo = 9, hi = -9; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i]-lo)/(hi-lo); return out;
}
const S = (f, u, v) => { let x = (u-Math.floor(u))*F, y = (v-Math.floor(v))*F; const x0 = x|0, y0 = y|0, tx = x-x0, ty = y-y0, x1 = (x0+1)&511, y1 = (y0+1)&511; return mix(mix(f[y0*F+x0], f[y0*F+x1], tx), mix(f[y1*F+x0], f[y1*F+x1], tx), ty); };
let aniso = 8; export const setAniso = a => { aniso = a; };
// Bruit doux qui se raccorde : sert à varier murs et sols (light.js)
let grey; export const noiseTex = () => { if (grey) return grey; const f = fields.n ??= fbmField(4,7,11), d = new Uint8Array(F*F*4); for (let i=0;i<F*F;i++) { const v = clamp((f[i]-.5)*1.5+.5)*255; d[i*4] = d[i*4+1] = d[i*4+2] = v; d[i*4+3] = 255; } grey = new THREE.DataTexture(d,F,F); grey.wrapS = grey.wrapT = THREE.RepeatWrapping; grey.magFilter = THREE.LinearFilter; grey.minFilter = THREE.LinearMipmapLinearFilter; grey.generateMipmaps = true; grey.needsUpdate = true; return grey; };
export async function makeMaterials(step) {
  fields.n = fbmField(4, 7, 11); await step();
  const M = { wall:surface('damaged_plaster',2.5), floor:surface('garage_floor',3.2,{ color:'#c9ccd2' }), door:surface('rusted_shutter',3), rust:surface('rusty_metal_02',1.1,{ color:'#8a817a' }), roof:surface('worn_corrugated_iron',2.6), wood:surface('worn_planks',1.5), asphalt:surface('asphalt_02',4), brick:surface('brick_wall_04',2.4) };
  M.wall.normalScale.setScalar(1.3);
  const p = (color, roughness=.6, metalness=0, x={}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...x });
  return Object.assign(M, { pane:p('#0d1116',.12,.4), black:p('#17181a',.55), rubber:p('#121213',.92), steel:p('#9a9da0',.36,.9), dark:p('#232528',.55,.6), white:p('#c9c7c0',.5), red:p('#7d2015',.45,.1), blue:p('#1f3fd0',.45), cream:p('#a59a80',.65), mat:p('#16264a',.93), glassy:p('#9fb4bd',.08,0,{ transparent:true, opacity:.2, depthWrite:false }) });
}
// Étiquettes et affiches dessinées
export function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }
// Ombre de contact : rectangle aux bords fondus. Crasse de pied de mur : bande dense contre l'arête, irrégulière.
let soft, edge;
export const softShade = () => soft ??= canvasTex(128, 128, (x, w) => { const im = x.createImageData(w, w); for (let j=0,i=0;j<w;j++) for (let k=0;k<w;k++,i+=4) { const d = Math.hypot(Math.max(0,Math.abs((k+.5)/w-.5)-.24), Math.max(0,Math.abs((j+.5)/w-.5)-.24))/.26; im.data[i] = 10; im.data[i+1] = 7; im.data[i+2] = 5; im.data[i+3] = 255*(1-ss(0,1,d))**1.3; } x.putImageData(im,0,0); });
export const edgeShade = () => { if (edge) return edge; edge = canvasTex(512, 128, (x, w, h) => { const im = x.createImageData(w, h); for (let j=0,i=0;j<h;j++) for (let k=0;k<w;k++,i+=4) { const t = 1-(j+.5)/h, n = fields.n ? S(fields.n,k/w,t*.25) : .5, a = (1-ss(0,.62+n*.38,t))**1.5*(.7+n*.6); im.data[i] = 24; im.data[i+1] = 16; im.data[i+2] = 10; im.data[i+3] = 255*clamp(a); } x.putImageData(im,0,0); }); edge.wrapS = THREE.RepeatWrapping; return edge; };
// Sapin brut des palettes : fil clair, nœuds, taches
let pine; export const pineTex = () => { if (pine) return pine; let s = 5; const r = () => (s = (s*16807)%2147483647)/2147483647; pine = canvasTex(512, 512, (x, w) => { x.fillStyle = '#b39366'; x.fillRect(0,0,w,w); for (let i=0;i<900;i++) { x.strokeStyle = r()<.6 ? `rgba(92,60,28,${.05+r()*.18})` : `rgba(236,210,160,${.05+r()*.14})`; x.lineWidth = .6+r()*2.4; const X = r()*w, Y = r()*w, L = 60+r()*260; x.beginPath(); x.moveTo(X,Y); x.quadraticCurveTo(X+(r()-.5)*12,Y+L/2,X+(r()-.5)*6,Y+L); x.stroke(); } for (let i=0;i<14;i++) { const X = r()*w, Y = r()*w; x.fillStyle = 'rgba(70,42,20,.6)'; x.beginPath(); x.ellipse(X,Y,3+r()*5,6+r()*10,0,0,7); x.fill(); } for (let i=0;i<26;i++) { const X = r()*w, Y = r()*w, R = 16+r()*60, g = x.createRadialGradient(X,Y,0,X,Y,R); g.addColorStop(0,`rgba(50,36,22,${.1+r()*.22})`); g.addColorStop(1,'rgba(50,36,22,0)'); x.fillStyle = g; x.fillRect(X-R,Y-R,R*2,R*2); } }); pine.wrapS = pine.wrapT = THREE.RepeatWrapping; return pine; };
export function blob(seed, color, soft=.5) { return canvasTex(256, 256, (x, w) => { const im = x.createImageData(w, w), col = new THREE.Color(color).convertLinearToSRGB(); for (let j=0,i=0;j<w;j++) for (let k=0;k<w;k++,i+=4) { const u=k/w, v=j/w, d=Math.hypot(u-.5,v-.5)*2 + (S(fields.n,u+seed,v)-.5)*.9; im.data[i]=col.r*255; im.data[i+1]=col.g*255; im.data[i+2]=col.b*255; im.data[i+3]=ss(.8,.8-soft,d)*255; } x.putImageData(im,0,0); }); }

// Retouche une texture photo au chargement, sans toucher au fichier : marques et autocollants recouverts. Repères donnés pour une image de côté « ref ».
export function retouche(t, ref, paint) {
  if (t) t.userData.retouche ??= x => retouche(x,ref,paint); // refaite quand la pleine qualité arrive
  const im = t?.image; if (!im) { if (t) setTimeout(() => retouche(t,ref,paint), 60); return; }
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im,0,0); x.scale(im.width/ref, im.height/ref); paint(x, c); t.image = c; t.needsUpdate = true;
}
