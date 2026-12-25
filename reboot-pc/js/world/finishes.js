// Finitions : peinture, parquet, marbre… dessinées une fois, puis appliquées aux murs, au sol et aux meubles.
import * as THREE from 'three';
import { canvasTex } from './textures.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from './batch.js';
const rnd = s => () => (s = Math.imul(s^s>>>15,2246822519)+0x9E3779B9|0, ((s^s>>>13)>>>0)/4294967296), cache = {}, once = (k,f) => cache[k] ??= f();
const rep = (t, n) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(n,n); return t; };
const grain = (x,X,Y,W,H,base,r) => { x.save(); x.beginPath(); x.rect(X,Y,W,H); x.clip(); x.fillStyle = base; x.fillRect(X,Y,W,H); for (let i=0;i<W*.9;i++) { const p = X+r()*W, d = r(); x.strokeStyle = d<.6?`rgba(70,38,14,${.04+r()*.12})`:`rgba(255,226,180,${.03+r()*.08})`; x.lineWidth = .6+r()*2.2; x.beginPath(); x.moveTo(p,Y); x.bezierCurveTo(p+(r()-.5)*14,Y+H*.3,p+(r()-.5)*18,Y+H*.7,p,Y+H); x.stroke(); } if (r()<.35) { const cx = X+W*(.25+r()*.5), cy = Y+H*r(); for (let k=6;k>0;k--) { x.strokeStyle = `rgba(74,40,16,${.09+.03*(6-k)})`; x.lineWidth = 1.6; x.beginPath(); x.ellipse(cx,cy,k*2.6,k*9,0,0,7); x.stroke(); } } x.restore(); };
// Parquet : 16 rangs de 20 cm sur 3,2 m ; chaque rang boucle sur lui-même (sinon un joint net traversait tout le sol)
const oak = () => once('oak', () => rep(canvasTex(2048,2048,(x,w,h) => { const r = rnd(7), C = ['#b88c5b','#c19766','#ad8050','#ba9160','#a67a4c']; for (let i=0;i<16;i++) { const X = i*128, L = []; let sum = 0; while (sum < h-500) { L.push(420+r()*360); sum += L.at(-1); } L.push(Math.max(420,h-sum)); const k = h/L.reduce((a,b) => a+b,0); let Y = r()*h;
  L.forEach((len,j) => { const H = len*k, c = C[r()*5|0]; for (const y of [Y,Y-h]) { if (y+H <= 0 || y >= h) continue; grain(x,X,y,128,H,c,rnd(i*31+j+1)); x.fillStyle = 'rgba(40,22,8,.55)'; x.fillRect(X,y,128,2); } Y = (Y+H)%h; }); x.fillStyle = 'rgba(40,22,8,.55)'; x.fillRect(X,0,2,h); } }),1));
// Placage des meubles : mêmes teintes, fil continu, sans coupes de lames au milieu d'un panneau.
// Le fil ondule et contourne des flammes (tout se raccorde en haut et en bas) : des traits droits faisaient un code-barres.
const figure = (x,X,W,H,base,r) => { x.save(); x.beginPath(); x.rect(X,0,W,H); x.clip(); x.fillStyle = base; x.fillRect(X,0,W,H);
  const a = 3+r()*5, b = 1+r()*3, p = r()*6.3, q = r()*6.3, k = 1+(r()*2|0), F = [0,1].map(() => [X+W*(.15+r()*.7), r()*H, 70+r()*110, 7+r()*13]);
  const bend = (px,y) => a*Math.sin(6.2832*k*y/H+p)+b*Math.sin(6.2832*(k+3)*y/H+q)+F.reduce((n,[cx,cy,l,amp]) => { const d = ((y-cy+H*1.5)%H)-H/2; return n+Math.tanh((px-cx)/14)*amp*Math.exp(-((d/l)**2)-((px-cx)/(W*.45))**2); },0);
  const line = (px,c,lw) => { x.strokeStyle = c; x.lineWidth = lw; x.beginPath(); for (let y=0;y<=H;y+=16) x[y?'lineTo':'moveTo'](px+bend(px,y),y); x.stroke(); };
  for (let px=X-16;px<X+W+16;px+=8+r()*20) { const d = r()<.7; line(px,d?`rgba(92,52,22,${.04+r()*.07})`:`rgba(255,230,190,${.05+r()*.07})`,5+r()*11); line(px+3+r()*5,`rgba(76,42,18,${.07+r()*.13})`,.7+r()*1.1); }
  for (let i=0;i<620;i++) { const px = X+r()*W, y = r()*H, l = 2+r()*7; x.strokeStyle = `rgba(66,36,14,${.1+r()*.18})`; x.lineWidth = .9; x.beginPath(); x.moveTo(px+bend(px,y),y); x.lineTo(px+bend(px,y+l),y+l); x.stroke(); }
  x.restore(); };
const veneer = () => once('veneer', () => rep(canvasTex(1024,1024,(x,w,h) => { const r = rnd(7), C = ['#b88c5b','#c19766','#b48754','#ba9160','#ad8050']; for (let i=0;i<8;i++) { figure(x,i*128,128,h,C[r()*5|0],r); x.fillStyle = 'rgba(40,22,8,.16)'; x.fillRect(i*128,0,1.5,h); } }),1));
const across = () => once('across', () => { const t = veneer().clone(); t.rotation = Math.PI/2; return t; }); // fil dans la longueur (plateaux larges)
const marble = (bg, vein, key, tile) => once(key, () => rep(canvasTex(1024,1024,(x,w,h) => { const r = rnd(21), around = f => { for (const dx of [-w,0,w]) for (const dy of [-h,0,h]) { x.save(); x.translate(dx,dy); f(); x.restore(); } }; x.fillStyle = bg; x.fillRect(0,0,w,h); for (let i=0;i<60;i++) { const X = r()*w, Y = r()*h, R = 120+r()*240; around(() => { const g = x.createRadialGradient(X,Y,0,X,Y,R); g.addColorStop(0,`rgba(${vein},.07)`); g.addColorStop(1,`rgba(${vein},0)`); x.fillStyle = g; x.fillRect(X-R,Y-R,R*2,R*2); }); } // veine : ruban plein qui enfle et s'amincit (un trait d'épaisseur constante faisait une rayure), dans un halo, avec des ramifications
  const vein2 = (X,Y,a,n,width,o) => { const pts = []; for (let k=0;k<=n;k++) { pts.push([X,Y,width*(.25+.75*Math.abs(Math.sin(k*.23+a*3)))*Math.sin(Math.PI*(k+.5)/(n+1))*(.7+r()*.6),a]); a += (r()-.5)*.42; X += Math.cos(a)*13; Y += Math.sin(a)*13; }
    const ribbon = new Path2D(), mid = new Path2D(), side = s => pts.map(([X,Y,t,a]) => [X-Math.sin(a)*t*s,Y+Math.cos(a)*t*s]); [...side(.5),...side(-.5).reverse()].forEach(([X,Y],i) => ribbon[i?'lineTo':'moveTo'](X,Y)); pts.forEach(([X,Y],i) => mid[i?'lineTo':'moveTo'](X,Y));
    around(() => { x.lineJoin = 'round'; for (const [lw,k] of [[width*14,.045],[width*5,.08]]) { x.strokeStyle = `rgba(${vein},${o*k*2})`; x.lineWidth = lw; x.stroke(mid); } x.fillStyle = `rgba(${vein},${o})`; x.fill(ribbon); });
    return pts; };
  for (let i=0;i<11;i++) { const big = i<4, pts = vein2(r()*w,r()*h,.6+r()*.7,62+r()*24|0,(big?6:1.6)*(.6+r()*.7),big?.42:.2); for (let k=10;k<pts.length-10;k+=14) if (r()<.35) vein2(pts[k][0],pts[k][1],pts[k][3]+(r()<.5?-1:1)*(.5+r()*.6),9+r()*12|0,.8+r()*.6,.14); } if (tile) { x.fillStyle = 'rgba(90,88,84,.5)'; for (const p of [0,512]) { x.fillRect(p,0,3,h); x.fillRect(0,p,w,3); } } }),1));
// Béton ciré : gris neuf, nuages de lissage, grain fin, joints sciés tous les 3,2 m (et non l'ancienne dalle trouée éclaircie)
const concrete = () => once('concrete', () => rep(canvasTex(1024,1024,(x,w,h) => { const r = rnd(33); x.fillStyle = '#999b9d'; x.fillRect(0,0,w,h);
  for (let i=0;i<620;i++) { const X = r()*w, Y = r()*h, R = 24+r()*r()*190, a = r()*3.14, c = r()<.5 ? '70,72,76' : '226,226,222'; for (const dx of [-w,0,w]) for (const dy of [-h,0,h]) { if (X+dx+R<0 || X+dx-R>w || Y+dy+R<0 || Y+dy-R>h) continue; x.save(); x.translate(X+dx,Y+dy); x.rotate(a); x.scale(1,.42); const g = x.createRadialGradient(0,0,0,0,0,R); g.addColorStop(0,`rgba(${c},.11)`); g.addColorStop(1,`rgba(${c},0)`); x.fillStyle = g; x.fillRect(-R,-R,R*2,R*2); x.restore(); } }
  for (let i=0;i<9000;i++) { x.fillStyle = r()<.55 ? 'rgba(55,57,60,.22)' : 'rgba(240,240,235,.18)'; x.fillRect(r()*w,r()*h,1+r()*1.5,1+r()*1.5); }
  x.fillStyle = 'rgba(58,60,64,.55)'; for (const p of [0,512]) { x.fillRect(p,0,2,h); x.fillRect(0,p,w,2); } }),.5));
const slats = () => once('slats', () => canvasTex(512,512,(x,w,h) => { const r = rnd(4); x.fillStyle = '#0c0d0f'; x.fillRect(0,0,w,h); for (let i=0;i<8;i++) { grain(x,i*64+5,0,54,h,'#3a3029',r); const g = x.createLinearGradient(i*64+5,0,i*64+59,0); g.addColorStop(0,'rgba(0,0,0,.45)'); g.addColorStop(.15,'rgba(255,255,255,.07)'); g.addColorStop(.85,'rgba(0,0,0,.05)'); g.addColorStop(1,'rgba(0,0,0,.5)'); x.fillStyle = g; x.fillRect(i*64+5,0,54,h); } }));
const roller = () => once('roller', () => { const t = canvasTex(256,256,(x,w,h) => { const r = rnd(2), d = x.createImageData(w,h); for (let i=0;i<d.data.length;i+=4) { const n = 118+r()*20; d.data[i] = d.data[i+1] = n; d.data[i+2] = 255; d.data[i+3] = 255; } x.putImageData(d,0,0); }); t.colorSpace = THREE.NoColorSpace; return rep(t,5); });
// Ciel étoilé : des points de fibre optique de tailles et de teintes différentes, allumés avec le courant
const stars = () => once('stars', () => rep(canvasTex(2048,2048,(x,w,h) => { const r = rnd(58), C = ['255,255,255','205,222,255','255,236,205']; x.fillStyle = '#000'; x.fillRect(0,0,w,h); for (let i=0;i<400;i++) { const X = 12+r()*(w-24), Y = 12+r()*(h-24), R = 1.3+r()*r()*2.6, a = .45+r()*.55, g = x.createRadialGradient(X,Y,0,X,Y,R*2.4), c = C[r()*3|0]; g.addColorStop(0,`rgba(${c},${a})`); g.addColorStop(.35,`rgba(${c},${a*.8})`); g.addColorStop(1,`rgba(${c},0)`); x.fillStyle = g; x.fillRect(X-R*3,Y-R*3,R*6,R*6); } }),.5));
const clear = m => { m.emissive.set('#000'); m.emissiveMap = null; m.map = m.normalMap = m.roughnessMap = m.metalnessMap = m.aoMap = null; m.metalness = 0; m.color.set('#fff'); m.roughness = .8; m.normalScale.set(1,1); };
const paint = c => m => { m.color.set(c); m.normalMap = roller(); m.normalScale.set(.35,.35); m.roughness = .82; };
const LOOK = {
  wall_white:paint('#e6e3dc'), wall_blue:paint('#22336a'), wall_green:paint('#8a9f88'), wall_dark:m => { m.map = once('sl2', () => rep(slats().clone(),2.5)); m.roughness = .62; },
  floor_smooth:m => { m.map = concrete(); m.roughness = .44; },
  floor_oak:m => { m.map = oak(); m.roughness = .55; /* plus poli, le soleil de la porte brûlait le parquet en tache blanche */ }, floor_marble:m => { m.map = once('fm', () => rep(marble('#e4e1da','96,92,88','mw',true).clone(),2)); m.roughness = .43; /* à .13, le soleil de la vitrine y brûlait une grosse boule blanche */ m.color.set('#a9a7a3'); },
  ceil_white:paint('#efeeea'), ceil_black:paint('#17191d'), ceil_oak:m => { m.map = oak(); m.roughness = .68; }, ceil_stars:m => { m.color.set('#0c1330'); m.roughness = .95; m.emissive.set('#fff'); m.emissiveMap = stars(); },
  oak:m => { m.map = veneer(); m.roughness = .5; }, oak_across:m => { m.map = across(); m.roughness = .5; }, bench_pro:m => { m.map = across(); m.color.set('#e2cbb0'); m.roughness = .38; }, marble_black:m => { m.map = marble('#131417','214,206,192','mb'); m.roughness = .44; /* plus poli, le soleil de la vitrine faisait un voile blanc */ },
};
export function finish(m, kind, old) { if (m.userData.kind===kind) return; m.userData.kind = kind; if (!LOOK[kind]) { m.copy(old); m.userData = { scale:old.userData.scale, kind }; m.needsUpdate = true; return; } clear(m); LOOK[kind](m,old); m.needsUpdate = true; }
// ---------- Allègement du décor
// Formes moins facettées pour les petites pièces (les bords restent arrondis à l'œil)
const few = (r,s) => Math.min(s, r<.006?6 : r<.015?8 : r<.04?12 : r<.1?20 : s);
export const LG = { ...G,
  rbox:(w,h,d,r=.01) => Math.max(w,h,d)<.07 ? G.box(w,h,d) : G.rbox(w,h,d,r, r<=.012 || Math.max(w,h,d)<.1 ? 1 : 2), cyl:(r,h,s=20,r2=r,open=false) => G.cyl(r,h,few(Math.max(r,r2),s),r2,open), sph:(r,s=20) => G.sph(r,few(r,s)),
  tor:(r,t,s=28) => new THREE.TorusGeometry(r,t,t<.004?4:t<.015?6:12, r<.04?Math.min(s,18):Math.min(s,28)),
};
// Matières unies : un seul maillage, la couleur, la rugosité et le métal sont portés par les sommets (bien moins d'appels de dessin)
let flat;
const flatMat = () => flat ??= Object.assign(new THREE.MeshStandardMaterial({ vertexColors:true }), { onBeforeCompile:s => {
  s.vertexShader = 'attribute vec2 rm; varying vec2 vRm;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRm = rm;');
  s.fragmentShader = 'varying vec2 vRm;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>','float roughnessFactor = vRm.x;').replace('#include <metalnessmap_fragment>','float metalnessFactor = vRm.y;'); } });
const plain = m => m.type==='MeshStandardMaterial' && !m.map && !m.normalMap && !m.roughnessMap && !m.metalnessMap && !m.aoMap && !m.transparent && m.side===THREE.FrontSide && !m.emissive.getHex() && !m.clippingPlanes && !m.polygonOffset && m.userData.scale===undefined && m.userData.kind===undefined;
const paintVerts = (g,m) => { const n = g.attributes.position.count, c = new Float32Array(n*3), rm = new Float32Array(n*2); for (let i=0;i<n;i++) { m.color.toArray(c,i*3); rm[i*2] = m.roughness; rm[i*2+1] = m.metalness; } g.setAttribute('color',new THREE.BufferAttribute(c,3)); g.setAttribute('rm',new THREE.BufferAttribute(rm,2)); g.deleteAttribute('uv'); };
// Les petits détails sont rangés à la fin du maillage : la passe d'ombres (et l'occlusion) s'arrête avant eux
export function shade(mesh, cast, ao) {
  const g = mesh.geometry, all = g.attributes.position.count;
  if (cast && cast<all) { mesh.onBeforeShadow = () => g.setDrawRange(0,cast); mesh.onAfterShadow = () => g.setDrawRange(0,Infinity); }
  if (ao!==undefined && ao<all) { mesh.onBeforeRender = (r,s,c,geo,m) => { if (m.isMeshNormalMaterial) g.setDrawRange(0,ao); }; mesh.onAfterRender = () => g.setDrawRange(0,Infinity); }
}
// Remplace Batch.flush : regroupe et classe (0 = porte une ombre, 1 = pas d'ombre, 2 = minuscule, ni ombre ni occlusion)
const size = new THREE.Vector3();
export function flushLight(b, parent, mute=[]) {
  const groups = new Map();
  for (const [mat,list] of b.map) { const merge = plain(mat), key = merge ? flatMat() : mat; if (!groups.has(key)) groups.set(key,[]);
    for (const g of list) { g.computeBoundingBox(); const d = g.boundingBox.getSize(size).toArray().sort((p,q) => p-q), cls = mat.transparent ? 0 : g.userData.tiny || d[2]<.08 ? 2 : d[2]<.14 || d[1]<.025 || mute.includes(mat) ? 1 : 0; if (merge) paintVerts(g,mat); groups.get(key).push({ g, cls }); } }
  const out = [];
  for (const [mat,list] of groups) { list.sort((p,q) => p.cls-q.cls); const geo = mergeGeometries(list.map(e => e.g)), count = k => list.reduce((n,e) => n+(e.cls<=k ? e.g.attributes.position.count : 0),0), m = new THREE.Mesh(geo,mat), cast = count(0);
    m.castShadow = !mat.transparent && cast>0; m.receiveShadow = true; m.userData.cut = [cast,count(1)]; shade(m,...m.userData.cut); parent.add(m); out.push(m); list.forEach(e => e.g.dispose()); }
  b.map.clear(); return out;
}
