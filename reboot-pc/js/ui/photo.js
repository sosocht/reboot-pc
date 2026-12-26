// Photos du catalogue : même angle, même lumière, même taille dans le cadre et même ombre pour tous les produits.
import * as THREE from 'three';
import { CATALOG } from '../data/catalog.js';
import { GOODS } from '../data/goods.js';
import { DECOR } from '../data/decor.js';
import { ids } from '../data/photos.js';
import { goodsModel, decorModel } from '../world/decor3d.js';
import { showPart } from '../assembly/models.js';

export const W = 480, H = 320;                         // format commun
const DIR = new THREE.Vector3(.62,.42,1).normalize();  // trois quarts face, vu un peu de haut
const CASE_DIR = new THREE.Vector3(1,.42,.86).normalize(); // boîtiers : la façade compte autant que la vitre
const PSU_DIR = new THREE.Vector3(.56,.86,.7).normalize();     // alimentations : grille devant et étiquette dessus
const FILL_W = .8, FILL_H = .8, FOV = 20;              // part du cadre occupée
const P = new THREE.Vector3(), MV = new THREE.Matrix4();

// Bornes réelles de l'objet à l'écran (−1 à 1), lues sur ses sommets
function bounds(o, c) {
  let x0=9, x1=-9, y0=9, y1=-9;
  o.traverseVisible(m => { const a = m.isMesh && m.geometry.attributes.position; if (!a) return; MV.multiplyMatrices(c.matrixWorldInverse, m.matrixWorld).premultiply(c.projectionMatrix); const n = Math.max(1, Math.floor(a.count/2500));
    for (let i=0;i<a.count;i+=n) { P.fromBufferAttribute(a,i).applyMatrix4(MV); if (P.x<x0) x0 = P.x; if (P.x>x1) x1 = P.x; if (P.y<y0) y0 = P.y; if (P.y>y1) y1 = P.y; } });
  return [x0,x1,y0,y1];
}
// Les photos sont toutes prêtes dans assets/packs/photos.js (elles étaient refaites en 3D à chaque lancement : des dizaines de secondes de calcul, 80 Mo). Demandées derrière l'écran titre, qui n'en montre aucune.
let PHOTOS = {}, REVES = [], la = false, demande; const IMG = {}, URL_ = id => `data:image/webp;base64,${PHOTOS[id]}`;
export const photosLa = () => la;
export const photos = () => demande ??= (async () => { for (let n=0;n<3 && !la;n++) { try { const m = await import('../../assets/packs/photos.js'+(n ? '?'+n : '')); PHOTOS = m.default; REVES = m.REVES || []; break; } catch (e) { console.warn('photos', e); await new Promise(f => setTimeout(f,1500)); } }
  await Promise.all(Object.keys(PHOTOS).map(id => new Promise(ok => { const i = IMG[id] = new Image(); i.onload = i.onerror = ok; i.src = URL_(id); }))); la = true; })();
// Les cinq PC de rêve, encadrés au mur
export const reves = () => Promise.all(REVES.map(d => { const i = new Image(); i.src = 'data:image/webp;base64,'+d; return i.decode().then(() => i,() => null); }));
export function makePhotos(r, studio, env, after) {
  let neuf; const secours = id => (neuf ??= studio3d(r,studio,env,after))(id); // pas de photo (produit tout neuf en développement, paquet introuvable) : prise au vol, comme avant
  const vu = {}, thumbs = new Proxy(vu,{ get:(q,id) => !la || !connu.has(id) ? undefined : PHOTOS[id] ? URL_(id) : q[id] ??= secours(id) }), pics = new Proxy({},{ get:(q,id) => !la || !connu.has(id) ? undefined : IMG[id] || (thumbs[id], neuf.pics[id]) });
  return { thumbs, pics };
}
// Le studio 3D : une photo, rendue en WebP. Sert à tools/photos.mjs
export function studio3d(r, studio, env, after) {
  const s = studio(), pics = {}, c = new THREE.PerspectiveCamera(FOV, W/H, .01, 60), led = new THREE.MeshStandardMaterial({ color:'#9fb6ff', emissive:'#2a5cff', emissiveIntensity:1.4 });
  const rims = [['#d6e4ff',3.8,-1.1,.5,-.8],['#ffffff',3,1.2,.6,-.6]].map(([k,i,x,y,z]) => { const d = new THREE.DirectionalLight(k,i); d.position.set(x,y,z); s.add(d); return [d,i]; });
  const dim = new THREE.Vector2(), old = new THREE.Color();
  const shoot = (id, o, lum, flat) => {
    // une lueur additive sur fond transparent devient un rectangle noir : elle dépassait derrière les boîtiers élite
    if (CATALOG[id]?.slot==='case') o.traverse(m => { if (m.material?.blending===THREE.AdditiveBlending) m.visible = false; });
    s.environment = env(); s.environmentIntensity = lum; rims.forEach(([d,i]) => d.intensity = CATALOG[id]?.slot==='case' ? i*.55 : i); /* sinon le dessus noir des boîtiers vire au blanc */ const box = new THREE.Box3().setFromObject(o), mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length(), dir = flat ? new THREE.Vector3(.3,.12,1).normalize() : CATALOG[id]?.slot==='case' ? CASE_DIR : CATALOG[id]?.slot==='psu' ? PSU_DIR : DIR; s.add(o);
    let d = size*2.4, at = mid.clone(); const right = new THREE.Vector3(), up = new THREE.Vector3(); let B;
    for (let k=0;k<4;k++) {
      c.position.copy(at).addScaledVector(dir,d); c.lookAt(at); c.updateMatrixWorld(); c.updateProjectionMatrix(); B = bounds(o,c); if (k===3) break;
      const t = Math.tan(FOV*Math.PI/360)*d; right.setFromMatrixColumn(c.matrixWorld,0); up.setFromMatrixColumn(c.matrixWorld,1); at.addScaledVector(right,(B[0]+B[1])/2*t*W/H).addScaledVector(up,(B[2]+B[3])/2*t); d *= Math.max((B[1]-B[0])/2/FILL_W,(B[3]-B[2])/2/FILL_H);
    }
    // dans un coin du canvas, que l'image suivante recouvre
    const petit = r.getDrawingBufferSize(dim).x < W || dim.y < H, avant = petit && r.getSize(new THREE.Vector2()); /* petit écran (téléphone) : agrandi pour la photo, puis remis à sa taille ; le jeu restait en 480 × 320 */ if (petit) r.setSize(Math.ceil(W/r.getPixelRatio()),Math.ceil(H/r.getPixelRatio()),false); const pr = r.getPixelRatio(), a = r.getClearAlpha(), ex = r.toneMappingExposure; r.getClearColor(old); r.setClearColor(0,0); r.toneMappingExposure = 1.02;
    r.setRenderTarget(null); r.setViewport(0,0,W/pr,H/pr); r.setScissor(0,0,W/pr,H/pr); r.setScissorTest(true); r.render(s,c); r.setScissorTest(false); s.remove(o); const cv = pics[id] = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
    if (!flat) { const cx = (B[0]+B[1]+2)/4*W, w = (B[1]-B[0])/4*W*.98, y = (1-B[2])/2*H-3; x.save(); x.translate(cx,y); x.scale(1,.11); const g = x.createRadialGradient(0,0,0,0,0,w); g.addColorStop(0,'rgba(0,0,0,.62)'); g.addColorStop(.55,'rgba(0,0,0,.34)'); g.addColorStop(1,'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-w,-w,w*2,w*2); x.restore(); }
    x.drawImage(r.domElement,0,r.domElement.height-H,W,H,0,0,W,H);
    if (petit) r.setSize(avant.x,avant.y,false); r.getSize(dim); r.setViewport(0,0,dim.x,dim.y); r.setScissor(0,0,dim.x,dim.y); r.setClearColor(old,a); r.toneMappingExposure = ex; after?.();
  };
  const make = id => CATALOG[id] ? showPart(CATALOG[id].slot,id,led) : id==='paste' || id==='cables' ? showPart(id,id,led) : GOODS[id] ? goodsModel(id) : decorModel(id);
  const prend = id => { const o = make(id); if (GOODS[id]?.cat==='mouse') o.rotation.y = 2.75; /* boutons vers nous */ if (GOODS[id]?.cat==='gamepad') o.rotation.x = .55; shoot(id, o, CATALOG[id] ? CATALOG[id].slot==='case' ? 1.8 : 1.55 : GOODS[id] ? 1.4 : DECOR[id] ? 1.25 : 1.55, DECOR[id]?.wall); return pics[id].toDataURL('image/webp',.74); };
  prend.pics = pics; return prend;
}
const connu = new Set(ids());
