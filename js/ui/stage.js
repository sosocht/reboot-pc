// Vues où l'on fait tourner l'objet : un clic net sur le fond vide ferme, un glisser ne ferme jamais.
// `hit` dit si le point touche l'objet (ou si l'écran est fermé).
export function tapOut(hit, close) {
  const c = document.getElementById('view'); let d = null;
  const far = e => Math.hypot(e.clientX-d.x, e.clientY-d.y) >= 5, drop = () => { d = null; };
  c.addEventListener('pointerdown', e => { d = e.isPrimary && e.button===0 && !hit(e.clientX,e.clientY) ? { x:e.clientX, y:e.clientY, t:performance.now() } : null; });
  c.addEventListener('pointermove', e => { if (d && far(e)) drop(); });
  c.addEventListener('pointerup', e => { const ok = d && !far(e) && performance.now()-d.t < 250 && !hit(e.clientX,e.clientY); drop(); if (ok) close(); });
  c.addEventListener('pointercancel', drop);
}
// Zoom vers le pointeur : le point visé reste sous la souris ; le clic droit (ou Maj) glissé déplace la vue. Décalage en pixels.
export function pan() {
  const c = document.getElementById('view'), P = { x:0, y:0, tx:0, ty:0, mx:null, my:null, hand:false };
  const at = e => { P.mx = e.clientX; P.my = e.clientY; };
  for (const el of [c, document.getElementById('insTags')]) el?.addEventListener('wheel', at, { passive:true });
  c.addEventListener('pointerdown', e => { P.hand = e.button===2 || e.shiftKey; }); c.addEventListener('pointerup', () => setTimeout(() => P.hand = false, 50));
  P.reset = () => { P.x = P.y = P.tx = P.ty = 0; P.mx = null; P.hand = false; };
  // `l` : mouvement lu par l'écran (pris pour le déplacement, il ne fait plus tourner) ; z0 → z1 : distance visée avant et après la molette ; (cx,cy) : centre de l'objet, `base` : distance où il est recentré
  P.step = (g, l, z0, z1, base, cx, cy, W, H, dt) => {
    if (P.hand && (l.x || l.y)) { const u = (g.input.touch ? 2.4 : 1.4)*g.input.sens; P.tx += l.x/u; P.ty += l.y/u; l.x = l.y = 0; }
    if (z1 !== z0 && P.mx !== null) { const r = z0/z1; P.tx = (P.mx-cx)*(1-r)+P.tx*r; P.ty = (P.my-cy)*(1-r)+P.ty*r; }
    const far = Math.max(0, base/z1-1), mx = far*W/2, my = far*H/2; P.tx = Math.max(-mx,Math.min(mx,P.tx)); P.ty = Math.max(-my,Math.min(my,P.ty));
    const k = 1-Math.exp(-dt*14); P.x += (P.tx-P.x)*k; P.y += (P.ty-P.y)*k; return P;
  };
  return P;
}
// Le point (en pixels) est-il dans le cadre de cette boîte vue par la caméra ?
const Q = new THREE.Vector3();
export function inBox(box, matrix, cam, x, y, pad=8) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i=0;i<8;i++) { Q.set(i&1?box.max.x:box.min.x, i&2?box.max.y:box.min.y, i&4?box.max.z:box.min.z); if (matrix) Q.applyMatrix4(matrix); Q.project(cam); const px = (Q.x*.5+.5)*innerWidth, py = (.5-Q.y*.5)*innerHeight; x0 = Math.min(x0,px); x1 = Math.max(x1,px); y0 = Math.min(y0,py); y1 = Math.max(y1,py); }
  return x > x0-pad && x < x1+pad && y > y0-pad && y < y1+pad;
}
// Pièce par pièce : le creux d'un ventilateur ou d'un boîtier compte comme l'objet
export function onObject(obj, cam, x, y) {
  let hit = false; obj.updateMatrixWorld(true);
  obj.traverseVisible(m => { if (hit || !m.isMesh) return; const s = m.isInstancedMesh ? m : m.geometry; if (!s.boundingBox) s.computeBoundingBox(); hit = inBox(s.boundingBox, m.matrixWorld, cam, x, y); });
  return hit;
}
// Scènes de la vue rapprochée : la pièce montée dans un PC fini, ou l'accessoire posé sur un bureau.
// Rend { obj, focus, whole, near, xray, tick } : `focus` est la pièce à mettre en valeur.
import * as THREE from 'three';
import { Batch, G } from '../world/batch.js';
import { CATALOG } from '../data/catalog.js';
import { GOODS } from '../data/goods.js';
import { PCView } from '../assembly/pcview.js';
import { goodsModel, goodsFlat } from '../world/decor3d.js';
import { showcase } from '../shop/showcase.js';

const V = (x,y,z) => new THREE.Vector3(x,y,z);
const sphere = (o, root) => { root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o, true); return { c:root.worldToLocal(b.getCenter(V(0,0,0))), r:b.getSize(V(0,0,0)).length()/2 }; };
// Angle de départ par pièce : la façade à droite, la vitre vers nous
const VIEW = { case:[-.62,.2], motherboard:[-.3,.12], cpu:[-.3,.12], cooler:[-.42,.08], ram:[-.35,.16], ssd:[-.3,.1], psu:[-.35,.16], gpu:[-.36,.1], fan:[-.95,.08], lmb:[-.25,.35], lbat:[-.25,.35], lfan:[-.25,.35], lgpu:[-.25,.35], lram:[-.25,.35] };
// Câbles branchés sur la pièce : ils la suivent quand elle est dessinée par-dessus les parois
const WIRES = { gpu:['pcie'], cooler:['cpufan'], fan:['sysfan'], psu:['atx','eps','pcie'], motherboard:['atx','eps','cpufan','sysfan','front'] };
const pcView = (b) => { const v = new PCView(b); v.lap && v.display(true); v.run(true, b); v.hookup(); return v; };

export function inPC(id) {
  const p = CATALOG[id], b = showcase(id), v = pcView(b), obj = new THREE.Group(); obj.add(v);
  const all = sphere(v, v), part = p.slot==='case' ? null : v.parts[p.slot], f = part ? sphere(part, v) : all;
  return { obj, move:v, focus:part, whole:all, near:{ c:f.c, r:part ? Math.min(all.r, Math.max(.1, f.r*1.55)) : all.r }, view:VIEW[p.slot], xray:['cpu','ssd','psu','ram','fan'].includes(p.slot) /* tubes et ventirads passaient devant */, build:b, wires:(WIRES[p.slot]||[]).flatMap(k => v.cables[k]?.children || []), tick:dt => v.update(dt) };
}
// Sur ce bureau de démonstration tout est branché, même quand le courant du magasin est coupé
const lit = new Map(), on = m => { const max = m.userData.max; if (!max) return m; if (!lit.has(m)) { const c = m.clone(); c.emissiveIntensity = max; lit.set(m,c); } return lit.get(m); };
const lightUp = o => o.traverse(n => { if (n.isMesh) n.material = Array.isArray(n.material) ? n.material.map(on) : on(n.material); });
const COIN = [-.6,.0005,.1], DESK = { monitor:'ecran_27', keyboard:'clavier_g', mouse:'souris_g', headset:'casque_g' };
const AT = { monitor:[-.12,0,-.16,.06], keyboard:[-.16,.004,.14,0], mouse:[.17,.004,.15,-.1], headset:[-.61,.0045,.08,.5] }; // les coussinets descendent à −4 mm : posé sur le bois, à côté du tapis
export function onDesk(id) {
  const g = GOODS[id], obj = new THREE.Group(), v = new THREE.Group(), b = new Batch(); obj.add(v);
  const top = new THREE.MeshStandardMaterial({ color:'#6b4a30', roughness:.55 }), leg = new THREE.MeshStandardMaterial({ color:'#15171b', roughness:.5, metalness:.4 });
  b.add(G.rbox(1.5,.035,.74,.01), top, 0,-.0175,0); for (const x of [-.68,.68]) { b.add(G.rbox(.05,.2,.6,.01), leg, x,-.13,0); } b.flush(v);
  const mat = goodsFlat(); mat.position.set(-.06,.002,.14); v.add(mat); let focus = g.cat==='pad' ? mat : null;
  for (const cat in DESK) { if (cat==='headset' && !(g.cat in DESK) && g.cat!=='pad') continue; const m = goodsModel(g.cat===cat ? id : DESK[cat]), [x,y,z,r] = AT[cat]; m.position.set(x,y,z); m.rotation.y = r; lightUp(m); v.add(m); if (g.cat===cat) focus = m; }
  if (!focus) { focus = goodsModel(id); focus.position.set(...COIN); focus.rotation.y = .35; lightUp(focus); v.add(focus); } // petit accessoire : au coin du bureau, à la place du casque
  const pb = showcase('nvidor_60'), pc = pcView(pb); pc.scale.setScalar(.9); pc.position.set(.52,.22,-.1); pc.rotation.y = -.35; v.add(pc);
  const all = sphere(v, v), f = sphere(focus, v);
  return { obj, move:v, focus, whole:{ c:all.c, r:all.r*.8 }, near:{ c:f.c, r:Math.max(.2, f.r*1.5) }, view:[-.12,.3], xray:false, tick:dt => pc.update(dt) };
}
