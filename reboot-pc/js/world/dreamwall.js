// Le mur des PC de rêve, derrière le comptoir : cinq caissons lumineux et une enseigne. S'éteint avec le courant.
import * as THREE from 'three';
import { Batch, G } from './batch.js';
import { canvasTex } from './textures.js';
import { DREAMS } from '../assembly/dreams.js';

export const WALL = { x:4.5, z:.72, z0:-.1, z1:1.54, y0:1.2, y1:2.5 };
const F = '"Barlow Condensed",sans-serif';
// Un grand cadre au milieu, quatre autour : [x, y, largeur, hauteur]
const PLACE = [[0,1.73,.62,.82],[-.575,1.9525,.4,.375],[.575,1.9525,.4,.375],[-.575,1.5075,.4,.375],[.575,1.5075,.4,.375]];

export function dreamWall() {
  const g = new THREE.Group(), b = new Batch(), glow = [], black = new THREE.MeshStandardMaterial({ color:'#0d0e12', roughness:.64, metalness:.55 }), spots = [], cadres = []; // cadres noirs (le mur n'est pas dans la vue du titre), remplis quand les photos arrivent
  g.position.set(WALL.x,0,WALL.z); g.rotation.y = -Math.PI/2;
  const bright = (m,k) => { glow.push([m,k]); m.emissiveIntensity = 0; return m; };
  DREAMS.forEach((d,i) => {
    const [x,y,w,h] = PLACE[i], t = .022, D = .05, c = document.createElement('canvas'), tex = new THREE.CanvasTexture(c); c.width = Math.round(w*1100); c.height = Math.round(h*1100); cadres.push(tex); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    for (const s of [-1,1]) { b.add(G.rbox(t,h+t*2,D,.003), black, x+s*(w/2+t/2),y,D/2); b.add(G.rbox(w,t,D,.003), black, x,y+s*(h/2+t/2),D/2); } b.add(G.box(w,h,.01), black, x,y,.006);
    const pic = new THREE.Mesh(G.plane(w,h), bright(new THREE.MeshStandardMaterial({ color:'#101114', roughness:.62, map:tex, emissive:'#fff', emissiveMap:tex }), 1)); pic.position.set(x,y,.031); g.add(pic);
    // lueur du caisson sur le mur
    const halo = new THREE.MeshBasicMaterial({ color:d.tone, map:haloTex(), transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false }), q = new THREE.Mesh(G.plane(w*1.75,h*1.6), halo); q.position.set(x,y,.003); g.add(q); glow.push([halo,.3,'opacity']);
    spots.push({ i, name:d.name, pos:new THREE.Vector3(WALL.x-.05,y,WALL.z+x) });
  });
  const neon = (txt,W,H,size,color,y,k,panel) => { const t = canvasTex(1536,Math.round(1536*H/W),(x,w,h) => { x.fillStyle = panel ? '#0b0c11' : '#b98a45'; x.fillRect(0,0,w,h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${size}px ${F}`; if (panel) { x.shadowColor = color; for (const s of [46,18]) { x.shadowBlur = s; x.fillStyle = color; x.fillText(txt,w/2,h*.54,w*.94); } x.shadowBlur = 0; x.fillStyle = '#dbe8ff'; } else x.fillStyle = '#1c1206'; x.fillText(txt,w/2,h*.54,w*.94); }); const m = new THREE.MeshStandardMaterial({ map:t, color:panel ? '#4a4d55' : '#fff', roughness:panel?.3:.35, metalness:panel?0:.8, emissive:'#fff', emissiveMap:t, emissiveIntensity:0 }); if (k) bright(m,k); b.add(G.rbox(W+.03,H+.03,.03,.004), black, 0,y,.016); const q = new THREE.Mesh(G.plane(W,H),m); q.position.set(0,y,.0325); g.add(q); };
  neon('PC DE RÊVE DE SOUHEIL',1.55,.19,164,'#2f6bff',2.335,.95,true);
  neon('Prière de ne pas baver sur la vitre',.42,.045,104,'',1.245,0,false);
  b.flush(g); let now = -1;
  const fill = L => cadres.forEach((t,i) => { if (L[i]) { t.image.getContext('2d').drawImage(L[i],0,0,t.image.width,t.image.height); t.needsUpdate = true; } });
  return { g, spots, fill, tick(k) { if (k === now) return; now = k; for (const [m,v,p] of glow) m[p||'emissiveIntensity'] = v*k; } };
}
let halo; const haloTex = () => halo ??= canvasTex(128,128,(x) => { const g = x.createRadialGradient(64,64,10,64,64,64); g.addColorStop(0,'#fff'); g.addColorStop(.5,'#777'); g.addColorStop(1,'#000'); x.fillStyle = g; x.fillRect(0,0,128,128); });
