// Haut de gamme : boîtiers panoramiques, watercooling sur mesure, pompes à écran. Même repère que models.js.
// Tout ce qui s'éclaire passe par `lit` : un matériau par montage, éteint quand le PC est éteint.
import * as THREE from 'three';
import { Batch, G } from '../world/batch.js';
import { canvasTex } from '../world/textures.js';
import { CATALOG } from '../data/catalog.js';
import * as Art from './art.js';
import { logo } from './brands.js';
import { K, ANCHOR, BC, blade, blades, slab, ring, disk } from './models.js';

const { once } = Art, PI = Math.PI, V = (x,y,z) => new THREE.Vector3(x,y,z), grp = () => new THREE.Group();
const std = (color, roughness=.5, metalness=0, x={}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...x });
export const isBig = p => !!p && (p.kind === 'loop' || p.rad === 360);

// ---------- Matériaux
export function lit(led, key, make) {
  const L = led.userData.lit ??= new Map();
  if (!L.has(key)) { const m = make(); m.userData.k = m.emissiveIntensity; m.emissiveIntensity = led.emissiveIntensity > 0 ? m.userData.k : 0; L.set(key, m); }
  return L.get(key);
}
// Liquide dans un tube transparent : cœur lumineux, bords sombres, filet clair de la paroi et petites bulles qui montent quand le PC est allumé
export function wet(m) {
  const t = { value:0 }; m.onBeforeRender = () => { if (m.emissiveIntensity > 0) t.value = performance.now()*.001 % 600; };
  m.onBeforeCompile = s => { s.uniforms.uT = t; s.vertexShader = 'varying vec3 vL;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position*vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));');
    s.fragmentShader = 'varying vec3 vL; uniform float uT;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float wf = abs(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance *= .22+1.05*wf*wf; diffuseColor.rgb *= .4+.6*wf;
      vec3 bq = vL/.0068 - vec3(uT*.5, uT*2.4, 0.), bi = floor(bq), bh = fract(sin(vec3(dot(bi,vec3(127.1,311.7,74.7)), dot(bi,vec3(269.5,183.3,246.1)), dot(bi,vec3(113.5,271.9,124.6))))*43758.5453);
      float bd = length(fract(bq)-.5-(bh-.5)*.55), bub = step(.8,bh.x)*smoothstep(.2,.13,bd)*(.3+.7*smoothstep(.04,.14,bd));`)
      .replace('#include <opaque_fragment>', 'outgoingLight += vec3(.5,.58,.68)*pow(1.-wf,3.)*.42 + bub*(vec3(.22)+totalEmissiveRadiance);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'wet'; return m;
}
const liquid = (led, color) => lit(led, 'liq'+color, () => wet(std(new THREE.Color(color).multiplyScalar(.42), .08, .2, { emissive:color, emissiveIntensity:.6 })));
// Pales dépolies, éclairées de l'intérieur
const frosted = led => lit(led, 'blades', () => { const m = std('#4d5562', .22, 0, { emissive:led.emissive.clone(), emissiveIntensity:.42, transparent:true, opacity:.6, side:2, forceSinglePass:true }); m.userData.tone = true; return m; });
// Voile lumineux derrière les pales : prend la couleur des anneaux
const veil = led => lit(led, 'veil', () => { const m = std('#000000', 1, 0, { emissive:led.emissive.clone(), emissiveIntensity:.55, transparent:true, opacity:.34, depthWrite:false, side:2, forceSinglePass:true, blending:THREE.AdditiveBlending }); m.userData.tone = true; return m; });
const acrylic = () => once('acrylic', () => Art.glassy(std('#66757f', .04, .1, { transparent:true, opacity:.2, depthWrite:false, side:2 })));
// Halo de l'éclairage sur les parois et le plancher : un seul lot additif, éteint avec le PC, à la couleur des anneaux
const spill = led => lit(led, 'spill', () => { const m = std('#000000', 1, 0, { emissive:'#ffffff', emissiveMap:once('spilltex', () => canvasTex(128,128,x => { const g = x.createRadialGradient(64,64,0,64,64,64); g.addColorStop(0,'#fff'); g.addColorStop(.45,'#6a6a6a'); g.addColorStop(1,'#000'); x.fillStyle = g; x.fillRect(0,0,128,128); })), emissiveIntensity:.34, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending });
  m.emissive = led.emissive; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(totalEmissiveRadiance, 1.);'); }; m.customProgramCacheKey = () => 'spill'; return m; });
const paint = (key, color, roughness, metalness, x) => once(key, () => std(color, roughness, metalness, x));
const white = () => paint('lacq', '#d6dae0', .34, .05), black = () => paint('glossk', '#0d0e11', .24, .45), anod = () => paint('anod', '#2a2d33', .34, .8), red = () => paint('anodr', '#b3121f', .3, .75);
const gold = () => once('bgold', () => { const m = std('#e0b566', .32, 1, { roughnessMap:Art.brushed() }); m.userData.scale = .06; return m; });
const titan = () => once('titan', () => { const m = std('#8b8f96', .36, .92, { roughnessMap:Art.brushed() }); m.userData.scale = .06; return m; });
const glassFront = () => once('glassf', () => Art.glassy(std('#10161c', .03, .2, { transparent:true, opacity:.1, depthWrite:false, side:2 })));
export const clearGlass = () => once('glassp', () => Art.glassy(std('#141b22', .03, .25, { transparent:true, opacity:.13, depthWrite:false, side:2 })));
export const SKIN = {
  pano_w:{ form:'flat', shell:white, inner:white, fan:white, trim:white, decal:'#3a3f46' },
  pano_b:{ form:'flat', shell:black, inner:() => K.case, fan:() => K.plastic, trim:black, decal:'#c8ccd2' },
  gold:{ form:'curve', shell:black, inner:black, fan:black, trim:gold, decal:'#e0b566' },
  open:{ shell:anod, inner:() => K.dark, fan:() => K.plastic, trim:red, decal:'#e8e9ec' },
  titane:{ form:'flat', shell:titan, inner:() => K.case, fan:() => K.plastic, trim:() => paint('anodb', '#1c79d8', .3, .75), decal:'#f4f6f9' },
  royale:{ form:'curve', shell:white, inner:white, fan:white, trim:gold, decal:'#9c742c' },
};

// ---------- Ventilateurs : cadre et anneaux fusionnés avec le décor, une seule géométrie par rotor
const rotorGeo = size => once('rotor'+size, () => {
  const t = grp(), rb = new Batch(), R = size*.45, hr = size*.165, bl = blade(hr*.98, R, .66, PI*2/7*.9, size*.14), m = K.blade;
  rb.add(G.cyl(hr,.018,28,hr*.95), m, 0,0,.0005, PI/2); for (let i=0;i<7;i++) rb.add(bl, m, 0,0,0, 0,0,i*PI*2/7); return rb.flush(t)[0].geometry;
});
const FACE = { z:[0,0,0], y:[-PI/2,0,0], '-y':[PI/2,0,0], x:[0,PI/2,0], '-x':[0,-PI/2,0] };
// b : lot statique, g : groupe qui reçoit les rotors. dir : où regarde la face avant
export function fanUnit(b, g, rotors, { x, y, z, dir='z', size=.12, led, skin, screen=null, halo=false, back=true, brand=null }) {
  const h = size/2, R = size*.462, [rx,ry,rz] = FACE[dir], frame = skin.fan();
  const hold = grp(); hold.position.set(x,y,z); hold.rotation.set(rx,ry,rz); g.add(hold);
  b.push(x,y,z, ry, rx, rz);
  b.add(once('efr'+size, () => { const c = .012, k = h-c; return slab([[-k,-h],[k,-h],[h,-k],[h,k],[k,h],[-k,h],[-h,k],[-h,-k]],.024,.0007,[ring(0,0,R+.0006)]).translate(0,0,-.012); }), frame);
  for (const [sx,sy] of [[1,1],[1,-1],[-1,1],[-1,-1]]) b.add(G.cyl(.0036,.025,10), K.rubber, sx*size*.418,sy*size*.418,0, PI/2);
  for (const s of back ? [-1,1] : [1]) { b.add(G.tor(halo?R-.0012:R+.0004, halo?.0026:.0034,56), led, 0,0,s*.012); if (halo) b.add(G.tor(R+.003,.0011,56), led, 0,0,s*.0124); }
  b.add(once('veil'+size, () => new THREE.RingGeometry(size*.21, R, 48)), veil(led), 0,0,-.008);
  for (let i=0;i<3;i++) { const a = i*PI*2/3+.5; b.add(G.box(R*.86,.004,.0026), frame, Math.cos(a)*R*.56, Math.sin(a)*R*.56, -.0108, 0,0,a); } b.add(G.cyl(size*.165,.0042,32), frame, 0,0,-.0106, PI/2); if (brand) b.add(disk(size*.15), Art.hub(brand), 0,0,-.0128, 0,PI); /* moteur au dos : les trois bras s'arrêtaient dans le vide */
  if (screen) { const r = size*.19; b.add(G.cyl(r+.0016,.004,36), K.chip, 0,0,.0118, PI/2); b.add(disk(r), screen, 0,0,.0141); b.add(G.tor(r+.0016,.0009,36), led, 0,0,.0138); }
  b.pop();
  const rot = new THREE.Mesh(rotorGeo(size), frosted(led)); rot.castShadow = false; hold.add(rot); rotors.push(rot);
}

// ---------- Petits écrans : cadran rond (température) ; un matériau par montage pour l'éteindre
const dialTex = (tone, big, unit, brand) => once(`dial${tone}${big}${unit}${brand}`, () => canvasTex(256,256,(x,W) => {
  x.fillStyle = '#05070c'; x.fillRect(0,0,W,W); x.lineCap = 'round';
  x.strokeStyle = '#1d2533'; x.lineWidth = 16; x.beginPath(); x.arc(128,128,103,PI*.75,PI*2.25); x.stroke(); x.strokeStyle = tone; x.beginPath(); x.arc(128,128,103,PI*.75,PI*1.62); x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.font = '600 84px "Barlow Condensed","Arial Narrow",sans-serif'; x.fillText(big,128,124); x.fillStyle = tone; x.font = '600 30px "Barlow Condensed",sans-serif'; x.fillText(unit,128,182); logo(x,brand,128,64,26,{ word:false, color:tone });
}));
export const screenMat = (led, tone='#7fdcff', big='41°', unit='CPU', brand='Glacia') => lit(led, 'scr'+tone+big+unit+brand, () => std('#05070c', .12, .3, { emissive:'#fff', emissiveMap:dialTex(tone,big,unit,brand), emissiveIntensity:1 }));

// ---------- Boîtier : tout ce qui change par rapport à un moyen tour classique
const curve = pts => new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0);
// Ligne brisée aux coudes arrondis (tubes rigides, poignées)
export function bent(pts, r=.016) {
  const P = pts.map(p => V(...p)), path = new THREE.CurvePath(); let at = P[0];
  for (let i=1;i<P.length-1;i++) { const a = P[i-1], c = P[i], n = P[i+1], k = Math.min(r, a.distanceTo(c)*.48, n.distanceTo(c)*.48), p0 = c.clone().add(a.clone().sub(c).setLength(k)), p1 = c.clone().add(n.clone().sub(c).setLength(k));
    if (at.distanceTo(p0) > 1e-4) path.add(new THREE.LineCurve3(at, p0)); path.add(new THREE.QuadraticBezierCurve3(p0, c, p1)); at = p1; }
  path.add(new THREE.LineCurve3(at, P.at(-1))); return path;
}
const tubeGeo = (path, r, seg=14) => new THREE.TubeGeometry(path, Math.max(16, Math.ceil(path.getLength()/.0045)), r, seg);

export function eliteCase(g, b, led, look) {
  const S = SKIN[look], KC = S.shell(), T = S.trim(), X = .21, Y = .225, Z = .105, rotors = [];
  // socle plein, filet lumineux sur les deux faces visibles
  b.add(G.rbox(.436,.017,.214,.004), KC, .004,-.2355,0); b.add(G.box(.39,.0036,.0016), led, .004,-.2355,.1078); b.add(G.box(.0016,.0036,.17), led, .2228,-.2355,0);
  for (const x of [-.17,.17]) for (const z of [-.075,.075]) b.add(G.cyl(.014,.004,24), K.rubber, x,-.2425,z);
  // couvercle de l'alimentation et son filet
  b.add(G.rbox(.018,.026,.05,.004), KC, .176,-.13,-.077); // passe-câble d'où sort la façade
  b.add(G.box(.2154,.002,.1715), KC, -.1012,-.121,-.00575); /* touche le dos et le plateau */ b.add(G.box(.19,.003,.0024), led, -.1,-.121,.0798);
  if (S.form==='flat') {
    b.add(G.box(.0028,.43,.205), glassFront(), .2158,0,.002);
    for (const s of [-1,1]) b.add(G.rbox(.014,.012,.214,.003), KC, .215,s*.2205,0);
    b.add(G.rbox(.012,.448,.012,.003), KC, .2135,0,-.1015);
    if (look==='titane') { // montants usinés de part et d'autre du verre, filets bleus en haut et en bas
      for (const s of [-1,1]) for (const [d,h] of [[.099,.43],[.0905,.4],[.082,.37]]) b.add(G.rbox(.0056,h,.0046,.0014), KC, .2198,0,s*d);
      for (const s of [-1,1]) { b.add(G.box(.0016,.0026,.2), T, .2226,s*.2175,0); b.add(G.box(.41,.0026,.0016), T, .004,s*.2245,.1076); }
    }
  } else if (S.form==='curve') {
    // façade en verre bombé : deux plateaux au bord arrondi, filets dorés qui suivent la courbe
    const R = .353, half = .3, cx = .228-R, edge = y => curve(Array.from({ length:13 }, (_,i) => { const a = -half+i*half/6; return V(cx+Math.cos(a)*R, y, Math.sin(a)*R); }));
    b.add(new THREE.CylinderGeometry(R,R,.428,40,1,true,PI/2-half,half*2), glassFront(), cx,0,0);
    const cap = once('goldcap', () => { const s = new THREE.Shape([new THREE.Vector2(.196,.107), ...Array.from({ length:13 }, (_,i) => { const a = half-i*half/6; return new THREE.Vector2(cx+Math.cos(a)*R+.001, Math.sin(a)*R*1.02); }), new THREE.Vector2(.196,-.107)]); return new THREE.ExtrudeGeometry(s,{ depth:.011, bevelEnabled:false }).rotateX(PI/2).translate(0,.0055,0); });
    for (const s of [-1,1]) { b.add(cap, KC, 0,s*.2205,0); b.add(tubeGeo(edge(s*.2135),.0026,8), T); b.add(tubeGeo(edge(s*.2275),.0018,8), T); }
    for (const s of [-1,1]) b.add(G.cyl(.0036,.442,12), T, cx+Math.cos(half)*R,0,s*Math.sin(half)*R);
    b.add(G.rbox(.006,.448,.006,.002), KC, -.2115,0,.1015);
    for (const s of [-1,1]) { b.add(G.box(.4,.003,.003), T, -.0095,s*.2268,.1062); b.add(G.box(.41,.003,.003), T, -.005,s*.2268,-.1062); }
    b.add(G.box(.41,.0022,.0022), T, .004,-.2275,.108);
    for (let i=0;i<5;i++) b.add(G.box(.0014,.0024,.15-i*.022), T, .2238,-.2395+i*.0001,0);
    if (look==='royale') for (const s of [-1,1]) for (const a of [.27,.243,.216]) b.add(G.cyl(.0022,.428,10), T, cx+Math.cos(a)*(R+.0024),0,s*Math.sin(a)*(R+.0024)); // tiges dorées qui suivent le verre
  } else {
    // tour ouverte : cadre à pans coupés, poignées et patins en tube, équerres anodisées
    const oct = (w,h,c) => [[-w+c,-h],[w-c,-h],[w,-h+c],[w,h-c],[w-c,h],[-w+c,h],[-w,h-c],[-w,-h+c]];
    const frame = once('openframe', () => { const hole = new THREE.Path(oct(.084,.196,.034).map(([x,y]) => new THREE.Vector2(x,y)).reverse()); return slab(oct(.108,.228,.04),.012,.0016,[hole]).translate(0,0,-.006).rotateY(PI/2); });
    b.add(frame, KC, .215,0,0);
    for (const sy of [-1,1]) for (const sz of [-1,1]) { b.add(G.box(.006,.05,.012), T, .2225,sy*.196,sz*.088, sz*sy*.7); for (const d of [-.014,.014]) b.add(G.cyl(.003,.003,8), K.screw, .2262,sy*.196+d*Math.cos(sz*sy*.7),sz*.088+d*Math.sin(sz*sy*.7), 0,0,PI/2); }
    for (const sz of [-1,1]) {
      b.add(tubeGeo(bent([[-.19,.23,sz*.088],[-.168,.2425,sz*.088],[.168,.2425,sz*.088],[.19,.23,sz*.088]],.018),.0062), K.alu);
      b.add(tubeGeo(bent([[-.19,-.228,sz*.092],[-.172,-.2385,sz*.092],[.18,-.2385,sz*.092],[.2,-.228,sz*.092]],.012),.0056), K.alu);
      for (const x of [-.1,.02,.1]) { b.add(G.cyl(.0078,.01,14), T, x,.2425,sz*.088, 0,0,PI/2); }
    }
    for (const x of [-.14,0,.14]) b.add(G.box(.014,.14,.003), T, x,-.02,-.1068, 0,0,-.55);
    for (const x of [-.059,.059]) b.add(G.box(.006,.003,.196), KC, x,.2235,0); // traverses qui portent les ventilateurs du toit
  }
  const gl = spill(led); b.add(G.plane(.21,.2), gl, .086,-.2224,.004, -PI/2); b.add(G.plane(.158,.35), gl, .134,.045,-.0912); b.add(G.plane(.27,.12), gl, -.085,-.1196,.03, -PI/2);
  // colonne de ventilateurs sur le côté, deux sous le GPU : toujours visibles
  const flat = { skin:S, led };
  for (const y of [-.052,.058,.168]) fanUnit(b, g, rotors, { ...flat, x:.146, y, z:-.0784, size:.108, back:false });
  for (const x of [.032,.14]) fanUnit(b, g, rotors, { ...flat, x, y:-.2075, z:.004, dir:'y', size:.106 });
  // toit : trois extracteurs, retirés quand un radiateur prend leur place
  const top = grp(), tb = new Batch(), tr = []; for (const x of look==='open' ? [-.118,0] : [-.118,0,.118]) /* Prisme : le 3e était sous la platine des prises */ fanUnit(tb, top, tr, { ...flat, x, y:.213, z:.006, dir:'-y', size:.116, back:false }); tb.flush(top); g.add(top);
  g.userData.top = top; return [...rotors, ...tr];
}

// ---------- Refroidissement : radiateur 360 sous le toit, commun aux deux familles
const hold = () => { const A = ANCHOR.cooler; return { x:[-.176-A.x,.176-A.x], mid:.06-A.x, y:.1955-A.y, z:.092-A.z, w:.053 }; }; // où les mains prennent le radiateur
function radiator(b, g, rotors, led, skin) {
  const y = .208, z = .031, pale = skin === SKIN.pano_w, body = pale ? white() : K.dark;
  b.add(G.rbox(.356,.027,.118,.002), body, 0,y,z); blades(g, q => { for (let i=0;i<72;i++) q.add(G.box(.0006,.0276,.104), K.alu, -.172+i*.00485,y,z); }, G.box(.345,.0276,.104), 'rad360', 72, 0, [0,y,z]); for (let i=0;i<9;i++) b.add(G.box(.352,.0278,.0016), pale ? body : K.slot, 0,y,z-.047+i*.0118);
  for (const s of [-1,1]) b.add(G.rbox(.018,.029,.122,.004), body, s*.184,y,z);
  for (const x of [-.117,.001,.119]) fanUnit(b, g, rotors, { x, y:.1817, z, dir:'-y', size:.118, led, skin });
}
// Raccord métallique au bout d'un tube, tourné vers `dir`
function fitting(b, at, dir, metal) {
  const q = new THREE.Quaternion().setFromUnitVectors(V(0,1,0), V(...dir).normalize()), e = new THREE.Euler().setFromQuaternion(q), d = V(...dir).normalize(), p = V(...at);
  const put = (geo, m, k) => { const c = p.clone().addScaledVector(d,k); b.add(geo, m, c.x,c.y,c.z, e.x,e.y,e.z); };
  put(G.cyl(.0112,.012,20), metal, .006); put(G.cyl(.0124,.0042,10), metal, .0032); put(G.cyl(.0096,.0035,20), K.rubber, .0128); put(G.cyl(.0106,.0042,20), metal, .0164);
}
const toward = (a, c) => [c[0]-a[0], c[1]-a[1], c[2]-a[2]];
function pipe(b, pts, liq, metal) {
  b.add(tubeGeo(bent(pts,.018),.0074), liq);
  fitting(b, pts[0], toward(pts[0],pts[1]), metal); fitting(b, pts.at(-1), toward(pts.at(-1),pts.at(-2)), metal);
}
const mounts = () => [[0,.05],[0,-.05]].map(([x,y]) => V(BC.x-.005+x, BC.y+.07+y, BC.z+.0165));

// Circuit sur mesure. `local` : repère du processeur, comme tous les refroidissements
export function loopCooler(id, led) {
  const p = CATALOG[id], A = ANCHOR.cooler, g = grp(), world = grp(), b = new Batch(), rotors = [], liq = liquid(led, p.color), acr = acrylic();
  world.position.copy(A).negate(); g.add(world);
  const metal = id==='glacia_orange' || id==='glacia_violet' || p.metal==='or' ? gold() : K.nickel, plate = p.res==='plate';
  radiator(b, world, rotors, led, id==='glacia_ice' || p.pale ? SKIN.pano_w : SKIN.pano_b); g.userData.hold = hold(); b.add(G.plane(.082,.019), Art.decal(p.brand,82,19,id==='glacia_ice' || p.pale?{ color:'#1f6f96' }:{}), -.05,.208,.031+.0594);
  // bloc processeur : semelle, cadre, couvercle transparent sur le liquide
  const z = A.z; b.add(G.rbox(.04,.04,.005,.001), K.copper, A.x,A.y,z+.0025);
  for (const s of [-1,1]) { b.add(G.box(.014,.022,.0028), metal, A.x,A.y+s*.036,z+.0072); b.add(G.cyl(.0052,.006,18), metal, A.x,A.y+s*.05,z+.0054, PI/2); b.add(G.box(.012,.022,.0024), metal, A.x,A.y+s*.043,z+.0062); }
  b.add(G.rbox(.072,.072,.012,.005), metal, A.x,A.y,z+.011); b.add(G.rbox(.058,.058,.003,.001), liq, A.x,A.y,z+.0182); for (let i=0;i<9;i++) b.add(G.box(.052,.0016,.0026), K.copper, A.x,A.y-.02+i*.005,z+.0208);
  b.add(G.rbox(.064,.064,.015,.005), acr, A.x,A.y,z+.0255); b.add(G.box(.03,.008,.001), metal, A.x,A.y-.022,z+.0334);
  b.add(G.box(.05,.0022,.002), led, A.x,A.y+.0335,z+.018); b.add(G.box(.05,.0022,.002), led, A.x,A.y-.0335,z+.018);
  // réservoir
  const rx = .133;
  if (!plate) {
    const cz = -.02, y0 = .034, y1 = .124, mid = (y0+y1)/2, H = y1-y0, lv = H*.82;
    b.add(G.cyl(.0215,lv,30), liq, rx,y0+lv/2,cz); b.add(new THREE.CylinderGeometry(.029,.029,H,36,1,true), acr, rx,mid,cz);
    b.add(G.cyl(.0038,H,10), acr, rx,mid,cz); for (const [y,s,h] of [[y0,-1,.021],[y1,1,.01]]) { b.add(G.cyl(.0318,h,36), metal, rx,y+s*(h/2-.001),cz); /* le pied, plus haut, loge la pompe et le raccord du tube */ b.add(G.tor(.0295,.0016,40), led, rx,y-s*.0022,cz, PI/2); }
    for (const a of [-.75,.75]) b.add(G.cyl(.0022,H,8), metal, rx+Math.sin(a)*.0325,mid,cz+Math.cos(a)*.0325);
    for (const y of [y0+.02,y1-.02]) { b.add(G.tor(.0322,.0032,36), K.dark, rx,y,cz, PI/2); b.add(G.box(.014,.012,.016), K.dark, rx,y,cz-.0345); b.add(G.box(.108,.008,.0044), K.dark, .146,y,-.064); /* patte vissée au cadre du ventilateur derrière */ for (const x of [.1,.192]) b.add(G.cyl(.0028,.002,10), metal, x,y,-.0612, PI/2); }
  } else {
    // plaque de distribution : canaux gravés visibles, pompe en façade
    const cz = -.047;
    b.add(G.rbox(.092,.132,.013,.006), acr, rx,.084,cz); b.add(G.rbox(.098,.138,.003,.004), K.dark, rx,.084,cz-.009);
    const ch = [[[-.034,.028],[-.034,.138],[-.008,.138],[-.008,.07],[.014,.07],[.014,.146],[.036,.146]],[[.034,.022],[.034,.108],[-.0,.108]],[[-.018,.026],[.012,.026],[.012,.052]]];
    for (const c of ch) b.add(tubeGeo(bent(c.map(([x,y]) => [rx+x,y,cz-.001]),.012),.0052,10), liq);
    for (const [x,y] of [[1,1],[1,-1],[-1,1],[-1,-1]]) b.add(G.cyl(.0036,.017,12), metal, rx+x*.039,.084+y*.058,cz, PI/2);
    for (const y of [.026,.142]) { b.add(G.box(.108,.008,.009), K.dark, .146,y,-.0621); for (const x of [.1,.192]) b.add(G.cyl(.0028,.002,10), metal, x,y,-.057, PI/2); } // pattes sur le cadre des ventilateurs
    b.add(G.cyl(.022,.016,36), K.dark, rx-.002,.085,cz+.014, PI/2); b.add(G.tor(.0222,.0017,40), led, rx-.002,.085,cz+.0222); b.add(disk(.0185), screenMat(led,p.color,'29°','EAU'), rx-.002,.085,cz+.0225);
    b.add(G.box(.06,.0026,.002), led, rx,.151,cz+.006);
  }
  // Tubes : posés une fois pour toutes. Deux raccords rapides, fermés, attendent la carte graphique : elle vient s'y brancher d'elle-même en descendant
  const inP = [A.x+.017, A.y, z+.0325], outP = [A.x-.017, A.y, z+.0325], zr = plate ? -.0405 : -.02;
  const low = plate ? [rx,.04,zr] : [rx,.026,zr+.03], ya = .1415, yb = .158, high = plate ? [[rx,yb,-.012],[rx,.128,-.012],[rx,.128,-.0405]] : [[rx,yb,zr],[rx,.134,zr]]; // ya, yb : les deux tubes du haut se croisent sans se toucher
  pipe(b, [outP,[outP[0],A.y,.022],[outP[0],ya,.022],[.193,ya,.022],[.193,.197,.022]], liq, metal);
  pipe(b, [[.193,.197,.064],[.193,yb,.064],[rx,yb,.064],...high], liq, metal);
  pipe(b, [low,[rx,low[1],.045],[inP[0],low[1],.045],[inP[0],A.y,.045],inP], liq, metal);
  const T0 = [-.018,low[1]], T1 = [inP[0],low[1]+.03]; // les deux raccords : sur le tube du bas, et sur celui qui monte au processeur
  for (const [q,rz] of [[T0,PI/2],[T1,0]]) { b.add(G.cyl(.0102,.022,20), metal, q[0],q[1],.045, 0,0,rz); b.add(G.cyl(.0088,.012,20), metal, q[0],q[1],.0545, PI/2); b.add(G.cyl(.0062,.0012,16), K.rubber, q[0],q[1],.0607, PI/2); }
  b.flush(world);
  // Bloc en eau de la carte graphique : il fait partie de la carte (on le voit dès qu'on la tient), en coordonnées de la carte
  const gpuBlock = gpuId => {
    const G0 = CATALOG[gpuId], L = G0.length/1000, T = G0.fans===3?.058:.044, P = ANCHOR.gpu, o = grp(), t = new Batch(), g0 = -.125, g1 = -.073, gy = P.y-(G0.fans===3?.0075:-.0005), zf = P.z+.135; // carte fine : bornier plus haut, il cachait le nom
    // plaque sous la carte, bornier sur la tranche
    const y = P.y-T-.0055, mx = P.x+L/2+.004, w = L-.03;
    t.add(G.rbox(w,.008,.112,.003), metal, mx,y,P.z+.064); t.add(G.rbox(w-.012,.008,.104,.003), acr, mx,y-.007,P.z+.064);
    for (const dz of [.028,.05,.072,.094]) t.add(G.box(w-.034,.0032,.0075), liq, mx,y-.0062,P.z+dz);
    t.add(G.box(w-.012,.015,.006), acr, mx,P.y-T+.006,P.z+.1235); t.add(G.box(L*.56,.0075,.0035), liq, P.x+L*.34,P.y-T+.0105,P.z+.1275);
    t.add(G.rbox(.092,.017,.012,.004), metal, (g0+g1)/2,gy,zf-.006); t.add(G.box(.07,.0022,.002), led, (g0+g1)/2,gy-.0074,zf+.0001); // en haut de la tranche : le nom de la carte reste lisible dessous
    // ses deux tubes font partie du bloc : ils arrivent et repartent avec la carte
    pipe(t, [[g1,gy,zf],[g1,gy,.085],[g1,T0[1],.085],[T0[0],T0[1],.085],[T0[0],T0[1],.061]], liq, metal);
    pipe(t, [[g0,gy,zf],[g0,gy,.085],[g0,T1[1],.085],[T1[0],T1[1],.085],[T1[0],T1[1],.061]], liq, metal);
    t.flush(o); o.position.copy(P).negate(); return o;
  };
  g.userData.gpuBlock = gpuBlock;
  g.userData.rotors = rotors; g.userData.screws = mounts(); g.userData.port = V(BC.x+.02, BC.y+.104, BC.z+.032); return g;
}

// Pompe à écran sur le processeur, radiateur 360, tuyaux gainés
export function aio360(id, led) {
  const p = CATALOG[id], A = ANCHOR.cooler, g = grp(), world = grp(), b = new Batch(), rotors = [], frost = p.brand==='Corsaro' ? SKIN.pano_b : SKIN.pano_w;
  world.position.copy(A).negate(); g.add(world);
  radiator(b, world, rotors, led, frost); g.userData.hold = hold();
  // signature de gamme. Corsaro : joues à chevrons jaunes, tête de pompe carrée ; Glacia : filet lumineux, tête ronde, gaines blanches
  const cor = p.brand==='Corsaro', tag = paint('cory', '#f4c81c', .34, .35);
  b.add(G.plane(.082,.019), Art.decal(p.brand,82,19,cor?{}:{ color:'#1f6f96' }), -.05,.208,.031+.0594);
  if (cor) { b.add(G.box(.11,.0032,.0008), tag, .075,.2005,.031+.0592); for (const s of [-1,1]) for (let i=0;i<3;i++) b.add(G.box(.0034,.021,.0008), tag, s*(.178+(i-1)*.0068)*1,.208,.031+.0615, 0,0,-s*.5); }
  else for (const y of [.1975,.2185]) b.add(G.box(.142,.0018,.0008), led, .082,y,.031+.0592);
  const z = A.z; b.add(G.cyl(.027,.0062,40), K.copper, A.x,A.y,z+.0031, PI/2);
  if (cor) { b.add(G.rbox(.066,.066,.032,.006), K.plastic, A.x,A.y,z+.022); b.add(G.rbox(.072,.072,.01,.004), K.alu, A.x,A.y,z+.035); b.add(G.plane(.058,.058), screenMat(led,'#ffd23a','41°','CPU','Corsaro'), A.x,A.y,z+.0403); for (const s of [-1,1]) { b.add(G.box(.064,.0022,.0012), led, A.x,A.y+s*.0325,z+.0402); b.add(G.box(.0022,.064,.0012), led, A.x+s*.0325,A.y,z+.0402); } }
  else { b.add(G.cyl(.035,.032,48,.034), K.plastic, A.x,A.y,z+.022, PI/2); b.add(G.cyl(.0368,.01,48), white(), A.x,A.y,z+.035, PI/2); b.add(disk(.0315), screenMat(led,'#7fdcff'), A.x,A.y,z+.0402); b.add(G.tor(.0335,.0022,56), led, A.x,A.y,z+.0402); }
  for (const s of [-1,1]) { b.add(G.box(.014,.02,.0028), K.steel, A.x,A.y+s*.038,z+.0072); b.add(G.cyl(.0052,.012,18), K.nickel, A.x,A.y+s*.05,z+.0054, PI/2); b.add(G.box(.012,.022,.0022), K.steel, A.x,A.y+s*.044,z+.0064); }
  for (const [o,zz] of [[0,.022],[.016,.064]]) {
    const pts = [V(A.x+.03,A.y-.006+o,z+.022), V(A.x+.048,A.y-.006+o,z+.053), V(.01,.108+o,zz), V(.11,.124+o,zz), V(.19,.16,zz), V(.193,.198,zz)];
    const way = new THREE.CatmullRomCurve3(pts,false,'centripetal'); b.add(new THREE.TubeGeometry(way,70,.0064,14), cor ? K.rubber : white()); if (cor) for (const t of [.3,.72]) { const q = way.getPointAt(t), d = way.getTangentAt(t), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0), d)); b.add(G.cyl(.0071,.007,14), tag, q.x,q.y,q.z, e.x,e.y,e.z); }
    b.add(G.cyl(.0082,.014,18), K.nickel, A.x+.036,A.y-.006+o,z+.0235, 0,0,PI/2); b.add(G.cyl(.0086,.014,18), K.nickel, .193,.19,zz);
  }
  b.flush(world); g.userData.rotors = rotors; g.userData.screws = mounts(); g.userData.port = V(BC.x+.02, BC.y+.1, BC.z+.03); return g;
}

// Ventilateur arrière haut de gamme : double anneau, ou écran au centre
export function eliteFan(id, led) {
  const p = CATALOG[id], g = grp(), b = new Batch(), rotors = [];
  fanUnit(b, g, rotors, { x:0, y:0, z:0, dir:'x', size:.12, led, skin:p.frame==='or' ? { ...SKIN.gold, fan:() => paint('satgold', '#d8a94e', .34, .95) } : SKIN[p.frame||'pano_b'], halo:p.style==='halo' || !!p.lux, screen:p.style==='screen' ? screenMat(led,p.lux?'#ffcf6b':'#c79bff','64%','FAN') : null, brand:p.brand });
  b.flush(g); g.userData.rotors = rotors; if (p.style==='halo') { const cap = new THREE.Mesh(disk(.0185), Art.hub(p.brand)); cap.position.z = .0099; rotors[0].add(cap); } return g;
}
