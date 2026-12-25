// Post-it collés sur les PC : prix de vente (jaune) ou prénom du client (bleu).
import * as THREE from 'three';
import { canvasTex } from './textures.js';
const S = .1, PEN = '"Marker Felt","Bradley Hand","Segoe Print","Ink Free","Comic Sans MS",cursive', maps = new Map();
export const TAG_AT = new THREE.Vector3(.1,-.155,.112); // dans le repère du PC : bas de la vitre, côté façade
// Papier légèrement décollé en bas
let geo; const paper = () => { if (geo) return geo; geo = new THREE.PlaneGeometry(S,S,1,10); const p = geo.attributes.position; for (let i=0;i<p.count;i++) { const k = .5-p.getY(i)/S; p.setZ(i,k*k*.011); } geo.computeVertexNormals(); return geo; };
function face(a, b, blue) {
  const key = `${a}|${b}|${blue}`; if (maps.has(key)) return maps.get(key); if (maps.size > 40) { const [k,m] = maps.entries().next().value; m.map.dispose(); m.dispose(); maps.delete(k); }
  const map = canvasTex(256,256,x => { x.fillStyle = blue?'#9fd0f0':'#f7e04b'; x.fillRect(0,0,256,256); const g = x.createLinearGradient(0,0,0,256); g.addColorStop(0,'rgba(0,0,0,.10)'); g.addColorStop(.22,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(255,255,255,.16)'); x.fillStyle = g; x.fillRect(0,0,256,256);
    x.fillStyle = '#16233f'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.translate(128,134); x.rotate(-.05); const fit = (t,s,y) => { do { x.font = `700 ${s}px ${PEN}`; s -= 3; } while (x.measureText(t).width > 226 && s > 20); x.fillText(t,0,y); }; fit(a,b?74:96,b?-34:0); if (b) fit(b,62,48); });
  const m = new THREE.MeshStandardMaterial({ map, roughness:.92, side:2 }); maps.set(key,m); return m;
}
export function postit(a, b='', blue=false) { const m = new THREE.Mesh(paper(), face(a,b,blue)); m.name = 'postit'; m.castShadow = m.receiveShadow = true; m.rotation.z = -.04; return m; }
export function stick(view, tag) { unstick(view); tag.position.copy(view.tagAt || TAG_AT); tag.rotation.set(0,0,-.04); view.add(tag); return tag; }
export const unstick = view => { const t = view?.getObjectByName('postit'); t?.removeFromParent(); };
