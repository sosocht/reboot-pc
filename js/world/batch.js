// Regroupe les objets fixes par matériau : beaucoup de détails, peu d'appels de rendu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export const G = {
  box:(w,h,d)=>new THREE.BoxGeometry(w,h,d), rbox:(w,h,d,r=.01,s=Math.min(w,h,d)<.012?1:2)=>new RoundedBoxGeometry(w,h,d,s,Math.min(r,w/2.01,h/2.01,d/2.01)),
  cyl:(r,h,s=20,r2=r,open=false)=>new THREE.CylinderGeometry(r2,r,h,s,1,open), sph:(r,s=20)=>new THREE.SphereGeometry(r,s,Math.max(8,s*.7|0)),
  tor:(r,t,s=28)=>new THREE.TorusGeometry(r,t,t<.004?5:12,s), plane:(w,h)=>new THREE.PlaneGeometry(w,h), cap:(r,l,s=14)=>new THREE.CapsuleGeometry(r,l,6,s),
};
const O = new THREE.Object3D();
// Pas geo.clone() : Three.js fabriquait d'abord une forme par défaut (une boîte arrondie entière) avant d'y recopier la nôtre
const copie = g => new THREE.BufferGeometry().copy(g);
// Les matières unies (ni image, ni lueur, ni verre) ne font qu'un seul dessin : couleur, rugosité et métal voyagent avec chaque point. Même image, 30 dessins de moins par PC
export const UNI = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:1, metalness:1 }); UNI.name = 'uni';
UNI.onBeforeCompile = s => { s.vertexShader = 'attribute vec2 rm; varying vec2 vRm;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvRm = rm;'); s.fragmentShader = 'varying vec2 vRm;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor *= vRm.x;').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor *= vRm.y;'); }; UNI.customProgramCacheKey = () => 'uni';
const simple = THREE.MeshStandardMaterial.prototype, IMAGES = ['map','normalMap','roughnessMap','metalnessMap','aoMap','emissiveMap','bumpMap','alphaMap','lightMap','displacementMap','envMap'];
export const unie = m => m.type==='MeshStandardMaterial' && !m.transparent && m.opacity===1 && !m.alphaTest && m.side===THREE.FrontSide && m.shadowSide===null && !m.vertexColors && !m.flatShading && !m.wireframe && !m.polygonOffset && !m.clippingPlanes && m.depthWrite && m.depthTest && m.colorWrite && m.visible && m.emissive.getHex()===0 && m.userData.k===undefined && !m.userData.tone && m.onBeforeCompile===simple.onBeforeCompile && !IMAGES.some(k => m[k]);
// Fusionne un ensemble d'objets immobiles : une seule géométrie par matière. bakeWork rend la main entre deux pièces (bakeSoft : cinq millièmes de seconde à la fois, le jeu ne se fige pas)
function* bakeWork(root, objs) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), map = new Map(), out = new THREE.Group(), L = [];
  for (const o of objs) o.traverseVisible(m => { if (m.isMesh) L.push([m,inv.clone().multiply(m.matrixWorld)]); });
  for (const [m,mx] of L) { yield; const g = m.geometry.index ? m.geometry.toNonIndexed() : copie(m.geometry), M = m.material, u = !Array.isArray(M) && unie(M); for (const k in g.attributes) if (!(u ? ['position','normal'] : ['position','normal','uv']).includes(k)) g.deleteAttribute(k); g.applyMatrix4(mx);
    if (u) { const n = g.attributes.position.count, c = new Uint16Array(n*4), r = new Uint8Array(n*4), q = [M.color.r,M.color.g,M.color.b,1].map(x => Math.round(Math.min(1,Math.max(0,x))*65535)), a = Math.round(M.roughness*255), e = Math.round(M.metalness*255); for (let i=0;i<n;i++) { c.set(q,i*4); r[i*4] = a; r[i*4+1] = e; } g.setAttribute('color',new THREE.BufferAttribute(c,4,true)); g.setAttribute('rm',new THREE.BufferAttribute(r,4,true)); }
    if (mx.determinant()<0) { const p = g.attributes; for (const k in p) { const a = p[k], n = a.itemSize; for (let i=0;i<a.count;i+=3) for (let c=0;c<n;c++) { const t = a.array[(i+1)*n+c]; a.array[(i+1)*n+c] = a.array[(i+2)*n+c]; a.array[(i+2)*n+c] = t; } } }
    const key = (u ? 'uni' : M.uuid)+m.castShadow; if (!map.has(key)) map.set(key,{ m:u ? UNI : M, c:m.castShadow, l:[] }); map.get(key).l.push(g); }
  for (const { m, c, l } of map.values()) { yield; const x = new THREE.Mesh(mergeGeometries(l), m); x.castShadow = c; x.receiveShadow = true; out.add(x); l.forEach(g => g.dispose()); } return out;
}
export function bake(root, objs=[root]) { const w = bakeWork(root,objs); for (;;) { const r = w.next(); if (r.done) return r.value; } }
export async function bakeSoft(root, objs, ok) { const w = bakeWork(root,objs); let t = performance.now(); for (;;) { const r = w.next(); if (r.done) return r.value; if (performance.now()-t > 5) { await new Promise(f => setTimeout(f,12)); if (!ok()) return null; t = performance.now(); } } }
export class Batch {
  constructor() { this.map = new Map(); this.base = new THREE.Matrix4(); this.stack = []; }
  push(x=0,y=0,z=0,ry=0,rx=0,rz=0) { this.stack.push(this.base.clone()); O.position.set(x,y,z); O.rotation.set(rx,ry,rz); O.scale.set(1,1,1); O.updateMatrix(); this.base.multiply(O.matrix); return this; }
  pop() { this.base = this.stack.pop(); return this; }
  add(geo, mat, x=0,y=0,z=0, rx=0,ry=0,rz=0, uvOffset=0) {
    O.position.set(x,y,z); O.rotation.set(rx,ry,rz); O.scale.set(1,1,1); O.updateMatrix();
    let g = geo.index ? geo.toNonIndexed() : copie(geo); for (const k in g.attributes) if (!['position','normal','uv'].includes(k)) g.deleteAttribute(k);
    const s = mat.userData.scale;
    const uv = () => { const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv; for (let i=0;i<p.count;i++){ const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i)); let a,b; if(ay>=ax&&ay>=az){a=p.getX(i);b=p.getZ(i)}else if(ax>=az){a=p.getZ(i);b=p.getY(i)}else{a=p.getX(i);b=p.getY(i)} u.setXY(i,(a+uvOffset)/s,(b+(uvOffset?uvOffset*.37:0))/s);} };
    const local = mat.userData.local;
    if (s && local) uv();
    g.applyMatrix4(O.matrix).applyMatrix4(this.base);
    if (s && !local) uv();
    if (!this.map.has(mat)) this.map.set(mat, []); this.map.get(mat).push(g); return this;
  }
  flush(parent, cast=true, receive=true) {
    const out = []; for (const [mat, list] of this.map) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = cast && !mat.transparent; m.receiveShadow = receive; parent.add(m); out.push(m); list.forEach(g=>g.dispose()); }
    this.map.clear(); return out;
  }
}
