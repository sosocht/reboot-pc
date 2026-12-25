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
// Fusionne un ensemble d'objets immobiles : une seule géométrie par matière
export function bake(root, objs=[root]) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), map = new Map(), out = new THREE.Group();
  for (const o of objs) o.traverseVisible(m => { if (!m.isMesh) return; let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const k in g.attributes) if (!['position','normal','uv'].includes(k)) g.deleteAttribute(k); const mx = inv.clone().multiply(m.matrixWorld); g.applyMatrix4(mx); if (mx.determinant()<0) { const p = g.attributes; for (const k in p) { const a = p[k], n = a.itemSize; for (let i=0;i<a.count;i+=3) for (let c=0;c<n;c++) { const t = a.array[(i+1)*n+c]; a.array[(i+1)*n+c] = a.array[(i+2)*n+c]; a.array[(i+2)*n+c] = t; } } } const key = m.material.uuid+m.castShadow; if (!map.has(key)) map.set(key,{ m:m.material, c:m.castShadow, l:[] }); map.get(key).l.push(g); });
  for (const { m, c, l } of map.values()) { const x = new THREE.Mesh(mergeGeometries(l), m); x.castShadow = c; x.receiveShadow = true; out.add(x); l.forEach(g => g.dispose()); } return out;
}
export class Batch {
  constructor() { this.map = new Map(); this.base = new THREE.Matrix4(); this.stack = []; }
  push(x=0,y=0,z=0,ry=0,rx=0,rz=0) { this.stack.push(this.base.clone()); O.position.set(x,y,z); O.rotation.set(rx,ry,rz); O.scale.set(1,1,1); O.updateMatrix(); this.base.multiply(O.matrix); return this; }
  pop() { this.base = this.stack.pop(); return this; }
  add(geo, mat, x=0,y=0,z=0, rx=0,ry=0,rz=0, uvOffset=0) {
    O.position.set(x,y,z); O.rotation.set(rx,ry,rz); O.scale.set(1,1,1); O.updateMatrix();
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k in g.attributes) if (!['position','normal','uv'].includes(k)) g.deleteAttribute(k);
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
