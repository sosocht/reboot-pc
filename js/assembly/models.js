// Modèles 3D des pièces, aux dimensions réelles. Repère du boîtier (mètres) : x → avant, y → haut, z → côté ouvert.
import * as THREE from 'three';
import { Batch, G } from '../world/batch.js';
import { canvasTex } from '../world/textures.js';
import { CATALOG } from '../data/catalog.js';
import * as Art from './art.js';
import { prop } from '../core/assets.js';
import * as E from './elite.js';
import { laptop, lmb, lbat, lfan, lgpu, lram, LAPDUST, lapFaces } from './laptop.js';
import { isLap } from './rules.js';

const { once } = Art, PI = Math.PI;
const mat = (color, roughness=.5, metalness=0, x={}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...x });
// Métal brossé / peinture poudrée : relief fin répété à l'échelle réelle
const brush = (color, roughness=.4, x={}) => { const m = mat(color,roughness,1,{ roughnessMap:Art.brushed(), bumpMap:Art.brushed(), bumpScale:.12, ...x }); m.userData.scale = .06; return m; };
const powder = (color, roughness=.55, metalness=.5, x={}) => { const m = mat(color,roughness,metalness,{ bumpMap:Art.powder(), bumpScale:.07, ...x }); m.userData.scale = .03; return m; };
const fine = m => { m.userData.scale = .02; return m; }; // petites pièces usinées : à 6 cm, le brossage agrandi ressemblait à du bois
export const K = {
  case:powder('#212327',.48,.4), inner:powder('#3b3e44',.55,.35), alu:brush('#c3c6ca',.46), dark:powder('#121315',.52,.25), nickel:fine(brush('#bfbdb7',.42,{ metalness:.94 })), steel:mat('#8f9296',.44,.95), copper:mat('#d08050',.34,.95), gold:mat('#dcae50',.28,1),
  plastic:powder('#17181a',.46,0), grey:powder('#44474d',.5,.55), white:mat('#e4e4e2',.42), blade:mat('#1d1e21',.38,0,{side:2}), bladeClear:mat('#dfe5ec',.2,0,{side:2,transparent:true,opacity:.5,forceSinglePass:true}),
  screw:mat('#c9ccd0',.25,1), paste:mat('#a9adb0',.3,.2), glass:Art.glassy(mat('#1a2026',.05,0,{transparent:true,opacity:.16,depthWrite:false,side:2})), cable:mat('#17181b',.7), cable2:mat('#565e6e',.6), connector:mat('#0e0f11',.42),
  slot:mat('#0c0d0e',.4), blue:mat('#1d62c9',.4), chip:mat('#141416',.38,.05), ceramic:mat('#4a4d52',.6,.3), hole:mat('#040405',.9), rubber:mat('#101011',.95), silver:mat('#a9adb1',.4,.85), smoke:mat('#2b2f35',.42,.75), label:mat('#e8e8e4',.6), cream:mat('#d9d4c4',.5),
};
const FONT = '"Barlow Condensed","Arial Narrow",sans-serif';
export const label = (txt, w, h, { bg='#111', fg='#fff', sub='' }={}) => once(`lb${txt}|${sub}|${bg}|${w}|${h}`, () => {
  const H = 128, W = Math.round(H*w/h), t = canvasTex(W, H, x => { x.fillStyle=bg; x.fillRect(0,0,W,H); x.fillStyle=fg; x.textAlign='center'; x.textBaseline='middle'; let s=sub?64:84; do { x.font=`700 ${s}px ${FONT}`; s-=3; } while (x.measureText(txt).width>W*.9 && s>12); x.fillText(txt,W/2,sub?46:68); if (sub) { x.font=`600 30px ${FONT}`; x.fillText(sub,W/2,98); } }); return new THREE.MeshStandardMaterial({ map:t, roughness:.55 }); });
const done = (b, g, o={}) => { b.flush(g); return Object.assign(g, o); };
// Vitre fermée : deux reflets en biais et un liseré clair, sinon on croit le boîtier ouvert
const sheen = () => once('sheen', () => { const t = canvasTex(402, 434, x => { x.clearRect(0,0,402,434); const g = x.createLinearGradient(0,434,402,0); for (const [k,a] of [[0,0],[.3,0],[.4,.16],[.47,.03],[.52,.09],[.57,0],[1,0]]) g.addColorStop(k,`rgba(190,212,240,${a})`); x.fillStyle = g; x.fillRect(0,0,402,434); x.strokeStyle = 'rgba(200,220,245,.34)'; x.lineWidth = 2.5; x.strokeRect(3,3,396,428); });
  return new THREE.MeshBasicMaterial({ map:t, color:'#949494' /* pas éclairé : plus fort, il brille dans le noir */, transparent:true, opacity:.99, depthWrite:false, blending:THREE.AdditiveBlending }); });
const grp = () => new THREE.Group();
// Triangles sans surface retirés : leur normale nulle donnait un pixel invalide, étalé par le halo en une image toute noire
const sain = g => { const n = g.attributes.normal, keep = []; for (let i=0;i<n.count;i+=3) if ([0,1,2].every(k => n.getX(i+k)**2+n.getY(i+k)**2+n.getZ(i+k)**2 > .2)) keep.push(i,i+1,i+2); if (keep.length<n.count) { for (const k in g.attributes) { const a = g.attributes[k], s = a.itemSize; g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(keep.flatMap(i => Array.from(a.array.subarray(i*s,i*s+s)))),s)); } g.clearGroups(); } return g; };
export const slab = (pts, depth, bevel=0, holes=[]) => { const s = new THREE.Shape(pts.map(([x,y]) => new THREE.Vector2(x,y))); holes.forEach(h => s.holes.push(h)); return sain(new THREE.ExtrudeGeometry(s,{ depth:depth-bevel*2, bevelEnabled:bevel>0, bevelSize:bevel, bevelOffset:-bevel, bevelThickness:bevel, bevelSegments:2, curveSegments:28 }).translate(0,0,bevel)); };
export const ring = (x,y,r) => { const p = new THREE.Path(); p.absarc(x,y,r,0,PI*2,true); return p; };
const quad = (x0,y0,x1,y1) => { const p = new THREE.Path(); p.moveTo(x0,y0); p.lineTo(x0,y1); p.lineTo(x1,y1); p.lineTo(x1,y0); p.closePath(); return p; };
export const disk = r => new THREE.CircleGeometry(r,36);

// Pale de ventilateur vrillée et courbée
export function blade(r0, r1, sweep, chord, depth, nu=8, nv=5) {
  const p = [], ix = [], uv = []; for (let i=0;i<=nu;i++) for (let j=0;j<=nv;j++) { const u=i/nu, v=j/nv, r=r0+(r1-r0)*u, w=chord*(1-.22*u), a=sweep*u*u+(v-.5)*w, d=depth*(1-.25*u); p.push(Math.cos(a)*r,Math.sin(a)*r,(v-.5)*-d+Math.sin(v*PI)*depth*.14); uv.push(u,v); if (i<nu&&j<nv) { const q=i*(nv+1)+j; ix.push(q,q+nv+1,q+1,q+1,q+nv+1,q+nv+2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// Reflet de l'anneau sur la paroi intérieure du cadre : vif devant, éteint au fond. Suit la couleur et l'allumage du montage.
const rimGlow = led => E.lit(led,'rim',() => { const m = mat('#000000',1,0,{ emissive:'#ffffff', emissiveMap:once('rimtex',() => canvasTex(4,64,x => { const g = x.createLinearGradient(0,0,0,64); g.addColorStop(0,'#fff'); g.addColorStop(.35,'#555'); g.addColorStop(1,'#000'); x.fillStyle = g; x.fillRect(0,0,4,64); })), emissiveIntensity:.8, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending }); m.emissive = led.emissive; return m; });
// Ventilateur face à +z. rotor = partie mobile.
export function fanModel(size=.12, led=null, clear=false, brand='Zenix', { frame=true, n=9 }={}) {
  const g = grp(), b = new Batch(), R = size*.468, h = size/2;
  if (frame) {
    b.add(once('frame'+size, () => { const c = size*.058, k = h-c; return slab([[-k,-h],[k,-h],[h,-k],[h,k],[k,h],[-k,h],[-h,k],[-h,-k]],.025,.0008,[ring(0,0,R+.0012),...[[1,1],[1,-1],[-1,1],[-1,-1]].map(([x,y]) => ring(x*size*.4375,y*size*.4375,.0022))]).translate(0,0,-.0125); }), K.plastic);
    b.add(new THREE.CylinderGeometry(R+.0014,R+.0014,.0245,48,1,true).scale(-1,1,1), K.plastic, 0,0,0, PI/2);
    for (const [x,y] of [[1,1],[1,-1],[-1,1],[-1,-1]]) for (const z of [-.0128,.0128]) b.add(new THREE.RingGeometry(.0024,size*.041,24), K.rubber, x*size*.4375,y*size*.4375,z, z<0?PI:0);
    for (let i=0;i<4;i++) b.add(G.box(R-size*.14,.0042,.0028), K.plastic, Math.cos(i*PI/2+.5)*(R+size*.15)/2,Math.sin(i*PI/2+.5)*(R+size*.15)/2,-.0108, 0,0,i*PI/2+.5); b.add(G.cyl(size*.17,.004,28), K.plastic, 0,0,-.0104, PI/2); b.add(disk(size*.15), Art.hub(brand), 0,0,-.0126, 0,PI); // demi-tour vertical : à l’endroit vu de derrière
  }
  if (led) { b.add(G.tor(R-.0008,.0027,52), led, 0,0,.0112); if (frame) { b.add(G.tor(R-.0008,.0016,52), led, 0,0,-.0114); b.add(once('rim'+size,() => new THREE.CylinderGeometry(R+.0007,R+.0007,.022,48,1,true).scale(-1,1,1)), rimGlow(led), 0,0,0, PI/2); } }
  b.flush(g);
  const rotor = grp(), rb = new Batch(), hr = size*.165; rb.add(G.cyl(hr,.018,36,hr*.97), K.plastic, 0,0,.0005, PI/2); rb.add(disk(hr*.93), Art.hub(brand), 0,0,.0097);
  const bl = once(`blade${size}${n}`, () => blade(hr*.98,R*.985,.62,PI*2/n*.86,size*.15)); for (let i=0;i<n;i++) rb.add(bl, clear?K.bladeClear:K.blade, 0,0,0, 0,0,i*PI*2/n); if (!frame) rb.add(G.tor(R*.985,.0011,52), K.blade);
  rb.flush(rotor); g.add(rotor); g.userData.rotors = [rotor]; return g;
}
const collect = (g, ...subs) => { g.userData.rotors = subs.flatMap(s => s.userData.rotors || []); return g; };

// Points d'ancrage dans le boîtier
export const BC = new THREE.Vector3(-.065,.045,-.078);            // centre de la carte mère
const onB = (x,y,z=0) => new THREE.Vector3(BC.x+x, BC.y+y, BC.z+z);
export const ANCHOR = { motherboard:BC, cpu:onB(-.005,.07,.0055), paste:onB(-.005,.07,.0092), cooler:onB(-.005,.07,.0095), ram:onB(.0675,.062,.004), ssd:onB(-.012,-.0125,.004), psu:new THREE.Vector3(-.133,-.17,-.012), gpu:new THREE.Vector3(-.196,.005,-.066), fan:new THREE.Vector3(-.193,.128,.034) };
const RAMX = [.054,.0635,.073,.0825];

function port(b, y, h, w, m, kind) { // connecteur de la face arrière, ouverture vers -x
  b.add(G.box(.018,h,w), K.steel, -.1135,y,.001+w/2); b.add(G.box(.0006,h*.78,w*.74), K.hole, -.1227,y,.001+w/2); if (m) b.add(G.box(.0012,h*.6,w*.2), m, -.1228,y,.001+w/2); if (kind==='rj') b.add(G.box(.0007,h*.3,w*.16), K.hole, -.1228,y,.001+w*.84);
}
export function motherboard(id, led) {
  const p = CATALOG[id], g = grp(), b = new Batch(), w=.244, h=.305, am5 = p.socket==='AM5', hs = p.heat==='or'?once('mbor',()=>mat('#cfa14e',.38,.95)):p.heat==='titane'?once('mbti',()=>fine(brush('#8793a3',.36))):am5?K.silver:K.smoke, cx=-.005, cy=.07;
  b.add(G.box(w,h,.0016), K.dark); b.add(G.plane(w,h), Art.boardArt(id), 0,0,.00085); b.add(G.plane(w,h), Art.boardBackArt(id), 0,0,-.00085, 0,PI);
  // contre-plaque du socket, au dos : un cadre métal et ses quatre vis
  b.add(once('backplate',()=>slab([[-.04,-.043],[.04,-.043],[.047,-.036],[.047,.036],[.04,.043],[-.04,.043],[-.047,.036],[-.047,-.036]],.0012,0,[quad(-.018,-.022,.018,.022)])), K.steel, cx,cy,-.0021); for (const s of [-1,1]) for (const q of [-1,1]) b.add(G.cyl(.0036,.001,12), K.nickel, cx+q*.034,cy+s*.0385,-.0023, PI/2);
  // socket : contacts, cadre métallique, levier
  b.add(G.rbox(.05,.054,.0032,.001), K.slot, cx,cy,.0022); b.add(G.plane(am5?.036:.034,am5?.036:.041), Art.socketArt(p.socket), cx,cy,.0042);
  const oy = am5?.029:.031, ox = .0275, ix = am5?.0186:.0168, iy = am5?.0186:.0206; b.add(once('ilm'+p.socket, () => slab([[-ox,-oy+.004],[-ox+.004,-oy],[ox-.004,-oy],[ox,-oy+.004],[ox,oy-.004],[ox-.004,oy],[-ox+.004,oy],[-ox,oy-.004]],.0012,.0002,[quad(-ix,-iy,ix,iy)])), K.steel, cx,cy,.0066);
  for (const s of [-1,1]) { b.add(G.box(.012,.004,.006), K.steel, cx,cy+s*(oy+.0004),.0038); for (const q of [-1,1]) { b.add(G.cyl(.0024,.0018,6), K.nickel, cx+q*(ox-.0045),cy+s*(oy-.0045),.0083, PI/2); b.add(G.cyl(.0044,.004,18), K.slot, cx+q*.034,cy+s*.0385,.003, PI/2); b.add(G.cyl(.0022,.0008,14), K.nickel, cx+q*.034,cy+s*.0385,.0052, PI/2); } }
  b.add(G.cyl(.0009,.056,10), K.steel, cx+ox+.002,cy,.0062); b.add(G.cyl(.0009,.007,10), K.steel, cx+ox+.0052,cy-.028,.0062, 0,0,PI/2);
  // mémoire
  RAMX.forEach((x,i) => { const c = i%2?K.grey:K.slot; for (const s of [-1,1]) b.add(G.box(.0021,.137,.0066), c, x+s*.0022,.062,.0042); b.add(G.box(.0062,.137,.002), c, x,.062,.0018); b.add(G.box(.0024,.0024,.0058), c, x,.0666,.0038); for (const s of [-1,1]) { b.add(G.box(.0064,.007,.007), c, x,.062+s*.072,.0044); b.add(G.rbox(.0046,.0052,.0105,.001), i%2?K.white:K.ceramic, x,.062+s*.0735,.0075, s*.12); } });
  // étage d'alimentation : bobines, puces, radiateurs
  for (let i=0;i<8;i++) { b.add(G.rbox(.0072,.0072,.0062,.0009), K.ceramic, -.0565,.0325+i*.0105,.004); b.add(G.box(.0045,.0058,.0012), K.chip, -.0485,.0325+i*.0105,.0015); } for (let i=0;i<5;i++) b.add(G.rbox(.0072,.0072,.0062,.0009), K.ceramic, -.034+i*.0105,.1165,.004);
  b.add(G.box(.028,.11,.0024), K.chip, -.082,.062,.0019); b.add(G.box(.072,.014,.0016), K.chip, -.016,.1362,.0014); // tampons thermiques sous les radiateurs
  const fin = once('finV', () => slab([[-.017,-.064],[.017,-.064],[.017,.05],[.006,.064],[-.017,.064]],.026,.0012)); b.add(fin, hs, -.082,.066,.003); for (let i=0;i<13;i++) b.add(G.box(.0355,.0018,.0085), K.hole, -.082,.01+i*.0086,.0262); b.add(G.plane(.02,.1), Art.heatArt(id,20,100), -.0855,.06,.0308); b.add(G.box(.0205,.1005,.0014), hs, -.0855,.06,.03);
  if (p.tier && led) { b.add(G.box(.0026,.108,.0012), led, -.0712,.058,.0296); b.add(G.box(.046,.0022,.0012), led, .066,-.0445,.009); }
  if (p.lux) { // grand blindage du bas, vissé, avec son nom et son filet lumineux
    b.add(G.rbox(.152,.037,.0125,.0016), hs, -.021,-.1125,.0077); b.add(G.plane(.11,.017), label(p.name.toUpperCase(),.11,.017,{ bg:p.heat==='or'?'#1b1408':'#10151c', fg:p.heat==='or'?'#f0c766':'#dfe8f2' }), -.021,-.1115,.01405); if (led) for (const y of [-.0985,-.1265]) b.add(G.box(.13,.0018,.0012), led, -.021,y,.0142);
    for (const x of [-.091,.049]) for (const y of [-.099,-.126]) { b.add(G.cyl(.0024,.001,16), K.nickel, x,y,.0143, PI/2); b.add(G.box(.0032,.0005,.0004), K.hole, x,y,.0149); }
  }
  b.add(G.rbox(.082,.02,.02,.0014), hs, -.016,.1362,.012); for (let i=0;i<11;i++) b.add(G.box(.0018,.0205,.007), K.hole, -.051+i*.007,.1362,.0192);
  // prises arrière, dans leur plaque
  b.add(G.box(.0008,.1272,.0192), K.slot, -.1217,.08625,.0088);
  [[.1405,.013,.013,K.blue],[.1255,.0145,.0155,null],[.109,.013,.0155,K.blue],[.0935,.013,.0155,K.blue],[.0775,.0165,.0135,null,'rj'],[.0605,.013,.0155,K.slot]].forEach(a => port(b,...a)); for (let i=0;i<3;i++) { b.add(G.box(.014,.0118,.0125), K.slot, -.1155,.0465-i*.0126,.0072); b.add(G.cyl(.0036,.002,16), [K.blue,mat2('#3f9a4a'),mat2('#c8638a')][i], -.123,.0465-i*.0126,.0072, 0,0,PI/2); b.add(G.cyl(.0019,.0024,12), K.hole, -.1231,.0465-i*.0126,.0072, 0,0,PI/2); }
  // PCIe : blindage acier + verrou
  const pcie = (y,len,armor) => { const x=-.1+len/2; for (const s of [-1,1]) b.add(G.box(len,.0022,.0102), armor?K.steel:K.slot, x,y+s*.0027,.0059); b.add(G.box(len,.0034,.0068), K.slot, x,y,.0042); b.add(G.box(.0018,.0074,.0108), K.slot, -.1+.0128,y,.0058); if (len>.05) b.add(G.rbox(.0085,.0085,.0125,.001), K.ceramic, x+len/2+.0042,y,.0068); }; pcie(-.0405,.089,true); pcie(-.0815,.089,false); pcie(-.061,.0252,false);
  b.add(G.rbox(.052,.052,.0072,.0012), hs, .066,-.07,.0052); b.add(G.plane(.0495,.0495), Art.heatArt(id,49.5,49.5,true), .066,-.07,.0089);
  // connecteurs
  const multi = (x,y,nx,ny,s,m=K.connector) => { b.add(G.box(nx*s+.0016,ny*s+.0016,.0042), m, x,y,.0028); for (const k of [-1,1]) { b.add(G.box(nx*s+.0022,.0011,.0125), m, x,y+k*(ny*s/2+.0006),.0068); b.add(G.box(.0011,ny*s+.0022,.0125), m, x+k*(nx*s/2+.0006),y,.0068); } for (let i=0;i<nx;i++) for (let j=0;j<ny;j++) { const X=x+(i-(nx-1)/2)*s,Y=y+(j-(ny-1)/2)*s; b.add(G.box(.0009,.0009,.009), K.gold, X,Y,.007); if (i<nx-1) b.add(G.box(.0007,s*.9,.0095), m, X+s/2,Y,.0062); if (j<ny-1) b.add(G.box(s*.9,.0007,.0095), m, X,Y+s/2,.0062); } };
  multi(.1145,.04,2,12,.0042); multi(-.095,.1465,4,2,.0042); b.add(G.box(.003,.007,.009), K.connector, .1206,.04,.0085);
  const pins = (x,y,nx,ny,m=K.connector) => { b.add(G.box(nx*.00254,ny*.00254,.0025), m, x,y,.0022); for (let i=0;i<nx;i++) for (let j=0;j<ny;j++) b.add(G.box(.00065,.00065,.0072), K.gold, x+(i-(nx-1)/2)*.00254,y+(j-(ny-1)/2)*.00254,.0052); }; pins(.036,.1465,4,1,K.white); b.add(G.box(.0065,.001,.007), K.white, .0348,.1449,.0045); pins(-.07,-.022,4,1,K.white); pins(.092,-.1465,9,2); pins(-.09,-.1465,9,1); pins(.03,-.1465,5,2); pins(.055,-.1465,5,2);
  b.add(G.box(.0125,.024,.0095), K.blue, .1125,.0045,.0056); b.add(G.box(.0098,.0205,.0004), K.hole, .1125,.0045,.0105); b.add(G.box(.0042,.0185,.0085), K.blue, .1125,.0045,.0066);
  for (let i=0;i<4;i++) { b.add(G.box(.0165,.0135,.0082), K.slot, .1128,-.034-i*.0165,.005); b.add(G.box(.0006,.0105,.0032), K.hole, .1213,-.034-i*.0165,.0055); }
  // M.2
  b.add(G.box(.0055,.0225,.0042), K.slot, .0305,-.0125,.003); b.add(G.cyl(.0026,.003,12), K.gold, -.053,-.0125,.0024, PI/2);
  // condensateurs, puces, pile
  const cap = (x,y,r=.0032,h=.0078) => { b.add(G.cyl(r,h,18,r*.96), K.silver, x,y,h/2+.0008, PI/2); b.add(G.box(r*1.25,.0004,.0003), K.hole, x,y,h+.0009); b.add(G.box(.0004,r*1.25,.0003), K.hole, x,y,h+.0009); b.add(new THREE.CylinderGeometry(r*1.02,r*1.02,h*.94,10,1,true,0,1.1), K.chip, x,y,h/2+.0007, PI/2); };
  for (let i=0;i<9;i++) cap(-.0425+(i%2)*.0005,.0335+i*.0092); for (let i=0;i<6;i++) cap(.0435,.026+i*.0088,.0028,.007); for (let i=0;i<6;i++) cap(-.1155+(i%2)*.009,-.103-i*.0068,.003,.0066); for (const [x,y] of [[.03,-.101],[.038,-.101],[.014,-.12],[.096,-.112],[.104,-.112],[.096,.128],[.104,.128]]) cap(x,y);
  for (const [x,y,W,H] of [[-.024,-.0925,.007,.007],[.006,-.126,.009,.009],[-.05,-.121,.012,.006],[.05,.0115,.006,.006],[.1,.1,.008,.008],[-.078,-.0265,.0055,.0055],[.015,-.028,.007,.005],[.106,.0215,.006,.004]]) { b.add(G.box(W,H,.0014), K.chip, x,y,.0016); for (let i=0;i<6;i++) for (const s of [-1,1]) b.add(G.box(W*.07,.0011,.0004), K.steel, x+(i-2.5)*W*.155,y+s*(H/2+.0005),.0011); }
  b.add(G.cyl(.0108,.0026,30), K.slot, -.013,-.1065,.002, PI/2); b.add(disk(.0099), Art.battery(), -.013,-.1065,.0044); b.add(G.cyl(.01,.0028,30), K.steel, -.013,-.1065,.0029, PI/2);
  return done(b, g, { userData:{ screws:[[.112,.143],[.1,-.0],[.112,-.143],[-.112,-.143],[-.112,-.0],[-.112,.143]] /* on fait le tour : la main ne saute plus de gauche à droite à chaque vis */.map(([x,y])=>onB(x,y,.002)) } });
}
const mat2 = c => once('m2'+c, () => mat(c,.45));
export function cpu(id) {
  const p=CATALOG[id], g=grp(), b=new Batch(), amd=p.socket==='AM5', w=amd?.04:.0375, h=amd?.04:.045, ihs=once(p.lux?'ihsX':p.tier?'ihsE':'ihs',()=>mat(p.lux?'#2b2e35':p.tier?'#e0b257':'#bab8b2',.36,.95)); /* capot satiné : les stries d'aluminium brossé en faisaient une planche */
  b.add(G.box(w,h,.0011), once('cpupcb',()=>mat('#1a4a31',.45,.1))); b.add(G.plane(w,h), Art.padsArt(), 0,0,-.0006, PI); b.add(G.box(.0016,.0016,.0002), K.gold, -w/2+.0022,-h/2+.0022,.0006);
  if (amd) { const R=.0182, n=.0042, d=.0036, pts=[]; for (let k=0;k<4;k++) { const c=Math.cos(k*PI/2),s=Math.sin(k*PI/2), q=[[-R+.002,-R],[-.0105,-R],[-.0105,-R+d],[-.0105+n,-R+d],[-.0105+n,-R],[.0105-n,-R],[.0105-n,-R+d],[.0105,-R+d],[.0105,-R],[R-.002,-R]]; q.forEach(([x,y]) => pts.push([x*c-y*s,x*s+y*c])); } b.add(once('ihsA',()=>slab(pts,.0028,.0004)), ihs, 0,0,.0005); for (let k=0;k<4;k++) { b.push(0,0,0,0,0,k*PI/2); for (const s of [-1,1]) for (let i=0;i<3;i++) b.add(G.box(.0007,.0012,.0006), i%2?K.cream:K.gold, s*(.0084)+(i-1)*.0011,-.0166,.0008); b.pop(); } }
  else { b.add(G.rbox(.0332,.0408,.0014,.0006), ihs, 0,0,.0011); b.add(once('ihsI',()=>slab([[-.0142,-.0188],[.0142,-.0188],[.0142,.0188],[-.0142,.0188]],.0022,.0005)), ihs, 0,0,.0011); for (const s of [-1,1]) b.add(G.box(.004,.0012,.0004), K.gold, s*.012,-.0214,.0006); }
  b.add(G.plane(amd?.034:.03,amd?.034:.03), Art.cpuArt(id), 0,amd?0:.001,.00336); return done(b,g);
}
export function paste() { const g=grp(), m=new THREE.Mesh(G.sph(.0085,20),K.paste); m.scale.set(1,1,.16); g.add(m); return g; }
// Refroidissement liquide : pompe sur le processeur, radiateur sous le toit
function aio(id, led) {
  const p=CATALOG[id], g=grp(), b=new Batch(), rx=.1, ry=.093, rz=.1; b.add(G.cyl(.027,.0062,40), K.copper, 0,0,.0031, PI/2); b.add(G.cyl(.032,.03,48,.031), K.plastic, 0,0,.021, PI/2); b.add(disk(.0285), Art.hub(p.brand), 0,0,.0364); b.add(G.tor(.0296,.0014,52), led, 0,0,.0362);
  for (const s of [-1,1]) { b.add(G.box(.014,.02,.0028), K.steel, 0,s*.036,.0075); b.add(G.cyl(.0052,.012,18), K.nickel, 0,s*.05,.0085, PI/2); b.add(G.box(.012,.024,.0022), K.steel, 0,s*.044,.0068); }
  b.add(G.rbox(.277,.027,.12,.003), K.dark, rx,ry,rz); blades(g, q => { for (let i=0;i<112;i++) q.add(G.box(.0005,.0276,.108), K.alu, rx-.118+i*.00212,ry,rz); }, G.box(.2362,.0276,.108), 'aio', 56, 0, [rx-.0003,ry,rz]); for (let i=0;i<12;i++) b.add(G.box(.238,.0278,.0018), K.slot, rx,ry,rz-.05+i*.0091);
  for (const [z,o] of [[-.012,0],[.012,.014]]) { const c=new THREE.CatmullRomCurve3([[.03,z*.6,.024],[.047,.004+o,.049],[.036,.042,.066+z],[-.02,.047,rz+z],[-.03,.063,rz+z],[rx-.128,ry-.012,rz+z]].map(q=>new THREE.Vector3(...q)),false,'centripetal'); b.add(new THREE.TubeGeometry(c,60,.0052,12), K.rubber); b.add(G.cyl(.0066,.012,16), K.nickel, .034,z*.6,.024, 0,0,PI/2); b.add(G.cyl(.0066,.011,16), K.nickel, rx-.128,ry-.018,rz+z); }
  const fs=[-.06,.06].map(x=>{ const f=fanModel(.12,led,false,p.brand); f.rotation.x=PI/2; f.position.set(rx+x,ry-.0262,rz); g.add(f); return f; }); collect(g,...fs);
  g.userData.hold = { x:[rx-.125,rx+.125], mid:rx+.02 /* seule, la main le sort du bac par le milieu : au bout, elle était hors de l'image */, y:ry-.0126, z:rz+.06, w:.052 }; g.userData.screws=[[0,.05],[0,-.05]].map(([x,y])=>onB(-.005+x,.07+y,.024)); g.userData.port=onB(.02,.1,.03); b.flush(g); return g;
}
const driverHoles = () => [1,-1].map(s => new THREE.Path(Array.from({length:8},(_,i) => new THREE.Vector2(.004+Math.cos(i*PI/4)*.0052,s*.05-Math.sin(i*PI/4)*.0052)))); // octogones (44 ailettes) ; les plaques sont posées à x = −4 mm
// Lames plus fines qu'un pixel : vues à plus d'un mètre, elles grouillaient (moiré). Un PC exposé montre à la place un bloc rayé, dont la texture s'adoucit avec la distance
const stripes = (key, sx, sy) => once('raies'+key, () => { const v = sy > 0, t = canvasTex(v?8:32,v?32:8,x => { x.fillStyle = '#33363b'; x.fillRect(0,0,32,32); x.fillStyle = '#b9bdc2'; v ? x.fillRect(0,10,8,9) : x.fillRect(10,0,9,8); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(sx||1,sy||1); return mat('#fff',.5,.6,{ map:t }); });
export function blades(g, real, geo, key, sx, sy, at) { const fine = grp(), bloc = grp(), b = new Batch(); real(b); b.flush(fine); b.add(geo, stripes(key,sx,sy), ...at); b.flush(bloc); bloc.visible = false; g.add(fine,bloc); g.userData.fins = [fine,bloc]; }
export const coarse = pc => pc.traverse(o => { const f = o.userData.fins; if (f) { f[0].visible = false; f[1].visible = true; } });
export function cooler(id, led) {
  if (CATALOG[id].kind==='loop') return E.loopCooler(id, led);
  if (CATALOG[id].kind==='aio') return CATALOG[id].rad===360 ? E.aio360(id, led) : aio(id, led);
  const p=CATALOG[id], g=grp(), b=new Batch(); b.add(G.rbox(.04,.04,.0045,.0008), K.copper, 0,0,.0024);
  for (const s of [-1,1]) { b.add(G.box(.014,.02,.0028), K.steel, 0,s*.03,.0075); b.add(G.cyl(.0052,.005,18), K.nickel, 0,s*.05,.0045, PI/2); b.add(G.box(.012,.024,.0022), K.steel, 0,s*.042,.0068); }
  if (p.kind==='tower') { b.add(G.rbox(.044,.038,.009,.0012), K.nickel, 0,0,.0092);
    for (let i=0;i<5;i++) for (const s of [-1,1]) { const x=-.0165+i*.0082, y=s*(.03+(i%2)*.012), c=new THREE.CatmullRomCurve3([[x,0,.0092],[x,s*.014,.0092],[x,y*.82,.0125],[x,y,.024],[x,y,.036],[x,y,.151]].map(q=>new THREE.Vector3(...q)),false,'centripetal'); b.add(new THREE.TubeGeometry(c,36,.003,10), i%2?K.nickel:K.copper); b.add(G.sph(.003,10), K.nickel, x,y,.151); }
    const plate = once('fin4', () => slab([[-.027,-.052],[-.021,-.0595],[-.008,-.0595],[-.003,-.0555],[-.0012,-.0555],[-.0012,-.047],[.0014,-.0448],[.0066,-.0448],[.0092,-.047],[.0092,-.0595],[.016,-.0595],[.0195,-.056],[.0195,-.02],[.0165,-.014],[.0165,.014],[.0195,.02],[.0195,.056],[.016,.0595],[.0092,.0595],[.0092,.047],[.0066,.0448],[.0014,.0448],[-.0012,.047],[-.0012,.0555],[-.003,.0555],[-.008,.0595],[-.021,.0595],[-.027,.052],[-.024,.03],[-.027,.012],[-.027,-.012],[-.024,-.03]],.00045)); /* encoches ouvertes au-dessus des deux vis : le tournevis y passe penché, il coupait les ailettes */ blades(g, q => { for (let i=0;i<44;i++) q.add(plate, K.alu, -.004,0,.034+i*.0025); }, once('finbloc', () => slab([[-.0262,-.0515],[-.0205,-.0587],[.0155,-.0587],[.0189,-.0555],[.0189,.0555],[.0155,.0587],[-.0205,.0587],[-.0262,.0515],[-.0233,.03],[-.0262,.012],[-.0262,-.012],[-.0233,-.03]],.108)), 'tour', 0, 400, [-.004,0,.034]);
    b.add(once('fintop',()=>slab([[-.027,-.052],[-.021,-.0595],[.016,-.0595],[.0195,-.056],[.0195,.056],[.016,.0595],[-.021,.0595],[-.027,.052]],.0022,.0005,driverHoles())), K.dark, -.004,0,.1445); b.add(G.plane(.041,.11), Art.topPlate(), -.0076,0,.14675); for (let i=0;i<5;i++) for (const s of [-1,1]) if (i===0||i===4) b.add(G.cyl(.0036,.003,14), K.nickel, -.0165+i*.0082,s*(.03+(i%2)*.012),.1475, PI/2);
    const f=fanModel(.118,led,true,'Calme!'); f.rotation.y=PI/2; f.position.set(.0296,0,.091); g.add(f); collect(g,f); for (const s of [-1,1]) { b.add(G.cyl(.0008,.105,8), K.steel, .043,s*.0535,.091, PI/2); b.add(G.cyl(.0008,.0365,8), K.steel, .0248,s*.0595,.04, 0,0,PI/2); b.add(G.cyl(.0008,.05,8), K.steel, .018,s*.0595,.142, 0,0,PI/2); } }
  else { b.add(G.cyl(.019,.03,32), K.copper, 0,0,.02, PI/2); for (let i=0;i<44;i++) { const a=i*PI/22; b.push(0,0,.021,0,0,a); b.add(G.box(.0235,.0008,.03), once('fin',()=>mat('#c0c4ca',.42,.95)), .029,0,0); /* tôle unie : les stries brossées faisaient du bois gris */ b.add(G.box(.009,.0008,.03), K.alu, .0438,.0022,0, 0,0,.45); b.pop(); } const f=fanModel(.092,led,false,'Calme!'); f.position.z=.049; g.add(f); collect(g,f); for (const [x,y] of [[1,1],[1,-1],[-1,1],[-1,-1]]) { b.add(G.cyl(.0026,.036,10), K.slot, x*.0402,y*.0402,.0205, PI/2); b.add(G.box(.018,.005,.003), K.slot, x*.0352,y*.0352,.0088, 0,0,Math.atan2(y,x)); } /* bras : les quatre piliers flottaient à côté des ailettes */ }
  g.userData.screws=[[0,.05],[0,-.05]].map(([x,y])=>onB(-.005+x,.07+y,.0165)); g.userData.port=p.kind==='tower'?onB(.034,.128,.05):onB(.02,.12,.05); b.flush(g); return g;
}
// Une barrette : longueur x, hauteur y, épaisseur z
function dimm(id, led) {
  const p=CATALOG[id], g=grp(), b=new Batch(), d5=p.ram==='DDR5', c=once('ram'+id,()=>powder(p.color,.4,.7)), L=.0667;
  b.add(once('dimmpcb',()=>slab([[-.06665,0],[.0028,0],[.0028,.004],[.0064,.004],[.0064,0],[.06665,0],[.06665,.0312],[-.06665,.0312]],.0012).translate(0,0,-.0006)), once('dpcb',()=>mat('#14201b',.5)), 0,0,0); // encoche détrompeuse
  b.add(G.plane(.1333,.0058), Art.goldArt(), 0,.0029,.00066); b.add(once('goldback',()=>{ const q=new THREE.PlaneGeometry(.1333,.0058), u=q.attributes.uv; for (let i=0;i<u.count;i++) u.setX(i,1-u.getX(i)); return q; }), Art.goldArt(), 0,.0029,-.00066, 0,PI);
  const top = d5 ? [[L,.036],[.05,.036],[.044,.0395],[-.044,.0395],[-.05,.036],[-L,.036]] : [[L,.034],[.058,.0405],[.035,.0405],[.026,.036],[-.026,.036],[-.035,.0405],[-.058,.0405],[-L,.034]];
  const sh = once('spread'+p.ram,()=>slab([[-L,.0075],[-.05,.0075],[-.047,.0098],[.047,.0098],[.05,.0075],[L,.0075],...top],.0026,.0006)); for (const s of [-1,1]) { b.push(0,0,0,s<0?PI:0); b.add(sh, c, 0,0,.0007); for (let i=0;i<3;i++) b.add(G.box(d5?.03:.036,.0008,.0004), K.hole, d5?.043:.04,.0104+i*.0021,.0034); /* sous l’impression */ b.add(G.plane(.126,.0322), Art.ramArt(id), 0,.0235,.00345); b.add(G.box(.004,.006,.0006), K.steel, L-.004,.03,.0033); b.pop(); }
  if (d5) { b.add(G.rbox(.128,.0042,.0052,.0012), led, 0,.0396,0); b.add(G.box(.127,.008,.0034), K.slot, 0,.0342,0); /* support : la barre lumineuse flottait aux deux bouts */ } else b.add(G.box(.05,.0008,.0042), K.steel, 0,.0366,0);
  b.flush(g); return g;
}
const RAMQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1),new THREE.Vector3(1,0,0)));
export function ram(id, led) { const g=grp(); for (const x of [RAMX[1]-.0675,RAMX[3]-.0675]) { const d=dimm(id,led); d.quaternion.copy(RAMQ); d.position.set(x,0,.0006); g.add(d); } return g; }
export function ssd(id) {
  const p=CATALOG[id], g=grp(), b=new Batch(), s=p.brand==='Sumsang', pcb=once('ssdpcb'+s,()=>mat(s?'#101216':'#123a63',.42,.1));
  b.add(once('ssdb',()=>slab([[-.04,-.011],[.0355,-.011],[.0355,-.0095],[.04,-.0095],[.04,.0035],[.0365,.0035],[.0365,.0048],[.04,.0048],[.04,.0095],[.0355,.0095],[.0355,.011],[-.04,.011],...Array.from({length:11},(_,i)=>[-.04+Math.cos(PI/2-i*PI/10)*.0028,Math.sin(PI/2-i*PI/10)*.0028])],.0008)), pcb, 0,0,.001); for (let i=0;i<29;i++) if (i<20||i>22) for (const z of [.00185,.00096]) b.add(G.box(.0032,.00032,.0001), K.gold, .0382,-.0088+i*.00063,z); b.add(G.plane(.0716,.0216), Art.ssdBack(id), -.001,0,.00094, 0,PI); b.add(new THREE.RingGeometry(.0028,.0039,18,1,-PI/2,PI), K.gold, -.04,0,.00186);
  for (const x of [-.022,-.004]) b.add(G.rbox(.0155,.0175,.0013,.0003), K.chip, x,0,.0024); b.add(G.rbox(.0128,.0128,.0012,.0003), K.chip, .0158,0,.0024); for (let i=0;i<14;i++) b.add(G.box(.0009,.0005,.0005), i%2?K.cream:K.chip, .0265+(i%4)*.0019,-.0078+(i/4|0)*.0042,.002); b.add(G.box(.004,.0032,.001), K.ceramic, .029,-.004,.0023);
  b.add(G.plane(.062,.0198), Art.ssdArt(id), -.0056,0,.00312); return done(b,g,{ userData:{ screws:[onB(-.053,-.0125,.006)] } });
}
// Gamme Corsaro : même encombrement (vis et câbles), mais finition, liseré d'arête et grille propres à chaque modèle
const PSU = { corsaro_1000:{ grid:'square', trim:()=>K.silver, shell:()=>once('psuHX',()=>powder('#565b64',.5,.6)) }, corsaro_1200:{ grid:'bars', trim:()=>K.gold }, corsaro_1600:{ grid:'hex', trim:()=>K.gold, shell:()=>brushedFront() }, corsaro_2000:{ grid:'hex', trim:()=>K.nickel, shell:()=>once('psuPt',()=>powder('#dfe3e9',.4,.25)) }, corsaro_2500:{ grid:'bars', trim:()=>K.dark, shell:()=>once('psuOr',()=>mat('#d2a248',.36,.95)) } };
export function psu(id) {
  const p=CATALOG[id], g=grp(), b=new Batch(), cor=p.brand==='Corsaro', S=PSU[id]||{}; b.add(once('psub',()=>slab([[-.075,-.043],[.075,-.043],[.075,.043],[-.075,.043]],.15,.0012).translate(0,0,-.075)), S.shell?.()||K.dark); if (S.trim) for (const y of [-.0424,.0424]) for (const z of [-.0744,.0744]) b.add(G.box(.146,.0034,.0034), S.trim(), 0,y,z); for (const s of [-1,1]) b.add(G.plane(.146,.082), Art.psuArt(id), 0,0,s*.0752, 0,s<0?PI:0);
  // grille du ventilateur (dessous) et du dessus
  b.add(disk(.0665), K.hole, 0,-.0432,0, PI/2); const f=fanModel(.13,null,false,p.brand,{frame:false}); f.rotation.x=PI/2; f.position.y=-.0436; f.scale.z=.12; g.add(f); if (S.grid==='square') for (let i=1;i<8;i++) b.add(G.tor((.0076*i+.004)*1.3,.001,4), K.silver, 0,-.0462,0, PI/2,0,PI/4); else if (S.grid==='bars') { b.add(G.tor(.066,.0016,44), K.steel, 0,-.0462,0, PI/2); for (let i=-6;i<=6;i++) b.add(G.box(2*Math.sqrt(.066*.066-(i*.01)**2),.0016,.0034), K.steel, 0,-.0462,i*.01); } else if (S.grid==='hex') { for (let i=1;i<6;i++) b.add(G.tor(.012*i+.007,.0015,6), K.gold, 0,-.0462,0, PI/2); } else for (let i=1;i<9;i++) b.add(G.tor(.0076*i+.004,.0008,44), K.steel, 0,-.0462,0, PI/2); if (S.grid!=='bars') for (let i=0;i<4;i++) b.add(G.box(.132,.0012,.0016), K.steel, 0,-.0456,0, 0,i*PI/4); for (const x of [-.04,.04]) for (const z of [-.04,.04]) b.add(G.cyl(.0022,.0034,8), K.steel, x,-.0446,z); /* plots : la grille tient au bloc */ b.add(G.cyl(.0145,.0014,40), cor?once('yc',()=>mat('#f4c81c',.4)):K.grey, 0,-.0466,0); b.add(disk(.0132), Art.hub(p.brand), 0,-.04735,0, PI/2);
  // arrière : prise secteur, interrupteur, aération
  b.add(G.plane(.146,.082), Art.holesArt(146,82), -.0756,0,0, 0,-PI/2); b.add(G.box(.0012,.032,.052), K.dark, -.0761,.0205,.045); b.add(G.rbox(.005,.0245,.029,.002), K.slot, -.0772,.0205,.05); b.add(G.box(.0008,.0165,.022), K.hole, -.0799,.0205,.05); for (const [y,z] of [[.0245,0],[.0175,-.006],[.0175,.006]]) b.add(G.box(.004,.004,.0018), K.steel, -.079,y,.05+z); b.add(G.rbox(.004,.02,.0135,.001), K.slot, -.0772,.0205,.028); b.add(G.box(.0025,.0155,.0095), K.hole, -.0788,.0205,.028, 0,0,.12); b.add(G.box(.0005,.004,.0009), K.white, -.0802,.0245,.028);
  // sortie des câbles
  if (cor) { const P=[['CARTE MÈRE',24,12],['PROCESSEUR',66,12],['CARTE GRAPHIQUE',43,38],['SATA',14,62.5],['SATA',43,62.5],['SATA',72,62.5]]; b.add(G.plane(.086,.066), Art.plugArt(P), .0757,0,0, 0,PI/2); const so=(z,y,nz,ny)=>{ b.add(G.box(.0035,ny*.0044+.002,nz*.0044+.002), K.slot, .0768,y,z); for (let i=0;i<nz;i++) for (let j=0;j<ny;j++) b.add(G.box(.0006,.003,.003), K.hole, .0787,y+(j-(ny-1)/2)*.0044,z+(i-(nz-1)/2)*.0044); }; so(.019,.0145,9,2); so(-.023,.0145,4,2); so(.012,-.0125,4,2); so(-.012,-.0125,4,2); for (const z of [.029,0,-.029]) so(z,-.0235,5,1); }
  else { b.add(G.plane(.146,.082), Art.holesArt(146,82), .0756,0,0, 0,PI/2); b.add(G.tor(.0135,.003,26), K.slot, .0765,-.012,.012, 0,PI/2); b.add(disk(.0125), K.hole, .0766,-.012,.012, 0,PI/2); for (let i=0;i<14;i++) { const a=i*2.4,r=.0026*Math.sqrt(i); b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.07,-.012+Math.cos(a)*r,.012+Math.sin(a)*r],[.084,-.008+Math.cos(a)*r*.8,.012+Math.sin(a)*r],[.084,.006,.012+Math.sin(a)*r*.7+Math.cos(a)*r*.7],[.078,.015,.012+Math.sin(a)*r*.6]].map(q=>new THREE.Vector3(...q))),12,.0011,6), i%4===1?once('yw',()=>mat('#d2a91e',.6)):i%4===2?once('rw',()=>mat('#a3221c',.6)):K.cable); } }
  g.userData.screws=[[-.069,-.06],[.07,-.06],[.07,.045]].map(([z,y])=>new THREE.Vector3(-.2117,-.17+y*.6,-.012+z)); g.userData.axis='x'; b.flush(g); return g;
}
const GPU_ACC = { nvidor_60:'#62b52c', amdor_76:'#c22530', amdor_78:'#ee5f1c', nvidor_80:'#4d535d', nvidor_90:'#c4703c' };
export function gpu(id, led) {
  const p=CATALOG[id], L=p.length/1000, g=grp(), b=new Batch(), T=p.fans===3?.058:.044, H=.118, z0=.004, big=id==='nvidor_90', c=once('gpu'+id,()=>powder(p.color,.42,id==='nvidor_80'?.75:.35)), acc=p.accent||GPU_ACC[id], c2=once('gacc'+id,()=>mat(acc||'#44474d',.3,.75)), n=p.fans, D=Math.min(.098,(L-.02)/n-.0095), cx=i=>.012+(L-.02)*(i+.5)/n;
  b.add(once('gpcb'+id,()=>slab([[.0004,.012],[L-.03,.012],[L-.03,H],[.0004,H]],.0016)), once('gp',()=>mat('#0f1512',.5)), 0,.0008,z0, PI/2); b.add(G.box(.0825,.0016,.0172), once('gp',()=>mat('#0f1512',.5)), .076,0,.0076); for (const [x,z] of [[.008,.008],[L-.034,.008],[.008,.104],[L-.034,.104]]) b.add(G.cyl(.0024,.0052,8), K.nickel, x,.0033,z0+.012+z*.94); /* entretoises de la plaque arrière */ for (const s of [-1,1]) for (let i=0;i<82;i++) if (i<11||i>13) b.add(G.box(.00062,.0002,.0078), K.gold, .0355+i*.00099,s*.00092,.0036);
  // plaque arrière imprimée
  b.add(G.rbox(L-.004,.0022,.112,.0008), c, L/2,.0068,z0+.056); b.add(G.plane(L-.005,.1115), Art.gpuBack(id), L/2,.00795,z0+.056, -PI/2);
  // radiateur : ailettes + caloducs
  for (let i=0;i<Math.floor((L-.02)/.0024);i++) b.add(G.box(.0004,T-.019,H-.012), K.alu, .012+i*.0024,-(T-.019)/2-.003,z0+H/2); for (const z of [.032,.05,.068,.086]) { b.add(G.cyl(.003,L-.016,12), K.copper, L/2,-T+.0195,z0+z, 0,0,PI/2); for (const x of [.017,L-.014]) b.add(G.tor(.004,.003,14), K.copper, x,-T+.0195,z0+z, 0,PI/2); }
  // coque : contour anguleux percé pour les ventilateurs
  const e=.0015, zz0=0, zz1=H-.002, k=.012, out = p.fans===2 ? [[e,zz0+k],[e+k,zz0],[L*.38,zz0],[L*.41,zz0+.005],[L*.59,zz0+.005],[L*.62,zz0],[L-k,zz0],[L,zz0+k],[L,zz1-k],[L-k,zz1],[e,zz1]] : [[e,zz0],[L*.3,zz0],[L*.325,zz0+.006],[L*.345,zz0],[L*.655,zz0],[L*.675,zz0+.006],[L*.7,zz0],[L-.02,zz0],[L,zz0+.02],[L,zz1-.008],[L-.014,zz1],[e,zz1]];
  b.add(once('shroud'+id,()=>slab(out,.0145,.0016,Array.from({length:n},(_,i)=>ring(cx(i),H/2,D/2+.0012)))), c, 0,-T+.0145,z0, PI/2);
  for (let i=0;i<n;i++) { b.add(new THREE.CylinderGeometry(D/2+.0009,D/2+.0009,.014,52,1,true).scale(-1,1,1), K.slot, cx(i),-T+.0073,z0+H/2); b.add(G.tor(D/2+.003,.0013,56), c2, cx(i),-T+.0004,z0+H/2, PI/2); }
  // signature de la marque sur la face : biseaux (Amdor) ou liserés (Nvidor)
  if (p.brand==='Amdor') { for (const [x,s] of [[.012,1],[L-.012,-1]]) for (let j=0;j<(p.tier?3:2);j++) b.add(G.box(.0022,.0012,.018), c2, x+s*j*.0042,-T-.0001,z0+H-.016, 0,s*.62); b.add(G.box(L*.3,.0012,.0022), c2, L*.5,-T-.0001,z0+H-.0052); }
  else { for (const z of [z0+H-.0055,z0+.0085]) { /* le liseré s'arrête au bord de chaque cerclage, il passait dessus */ const R=D/2+.0058, dz=Math.abs(z-z0-H/2)-.0012, dx=dz<R?Math.sqrt(R*R-dz*dz):0, l=L*(p.tier?.86:.44)/2; let a=L/2-l; for (let i=0;i<=n;i++) { const e=i<n&&dx?Math.min(cx(i)-dx,L/2+l):L/2+l; if (e-a>.006) b.add(G.box(e-a,.0012,p.tier?.0016:.0024), c2, (a+e)/2,-T-.0001,z); if (i<n&&dx) a=Math.max(a,cx(i)+dx); else break; } } if (p.tier) for (const x of [.005,L-.005]) b.add(G.box(.0022,.0012,.07), c2, x,-T-.0001,z0+H/2); }
  for (let i=0;i<n-1;i++) { const x=(cx(i)+cx(i+1))/2; for (const s of [-1,1]) for (let j=0;j<3;j++) b.add(G.box(.0016,.0012,.02), c2, x+(j-1)*.004,-T+.0003,z0+H/2+s*(.043), 0,s*.5); } for (const x of [.008,L-.008]) for (const z of [.02,p.brand==='Amdor'?H-.04:H-.022]) { b.add(G.cyl(.0024,.0008,16), K.nickel, x,-T-.0001,z0+z); b.add(G.box(.003,.0004,.0006), K.hole, x,-T-.0006,z0+z); }
  // tranche visible : logo, éclairage, prise d'alimentation
  b.add(G.rbox(L*.68,T-.02,.0045,.0012), c, L*.36,-T/2+.0015,z0+H-.0015); b.add(G.plane(L*.62,.03*Math.min(1,(T-.022)/.03)), Art.gpuSide(id), L*.345,-T/2+.0015,z0+H+.0009); b.add(G.rbox(L*.62,.0022,.0024,.0008), led, L*.345,-T+.0165,z0+H-.0008);
  const px=L*.8; b.add(G.box(.0205,.0105,.012), K.connector, px,-.0045,z0+H-.0058); for (let i=0;i<4;i++) for (let j=0;j<2;j++) { b.add(G.box(.0032,.0032,.0005), K.hole, px-.0066+i*.0044,-.0068+j*.0045,z0+H+.0002); b.add(G.box(.0009,.0009,.0006), K.gold, px-.0066+i*.0044,-.0068+j*.0045,z0+H+.0004); }
  // modèles de luxe : deuxième filet sur la tranche, cadre et coins rapportés sur la plaque arrière
  if (p.lux) { b.add(G.rbox(L*.62,.0018,.0022,.0007), c2, L*.345,-.0082,z0+H-.0008); for (const z of [.0022,.1098]) b.add(G.box(L-.012,.0012,.0018), c2, L/2,.0084,z0+z); b.add(G.box(.0018,.0012,.108), c2, L-.0044,.0084,z0+.056); b.add(G.box(L*.34,.0012,.0022), led, L*.2,.0085,z0+.0205); }
  // équerre et sorties vidéo
  const bw=p.fans===3?.058:.04; b.add(G.box(.0011,bw,.121), K.steel, 0,-bw/2+.0095,z0+.0585); b.add(G.box(.0125,bw,.0011), K.steel, -.0058,-bw/2+.0095,z0+.119); b.add(G.plane(.112,.04), Art.bracketArt(), -.0007,-.0105,z0+.056, 0,-PI/2); [[.0345,1],[.0595,1],[.0845,0]].forEach(([z,dp]) => { b.add(G.box(.0014,.0062,dp?.0172:.0158), K.steel, -.0009,-.002-.0255+.004,z0+.112-z); b.add(G.box(.0006,.0042,dp?.0148:.0132), K.hole, -.0018,-.0235,z0+.112-z); });
  const fs=[]; for (let i=0;i<n;i++) { const f=fanModel(D,null,false,p.brand,{frame:false,n:11}); f.rotation.x=PI/2; f.position.set(cx(i),-T+.0065,z0+H/2); f.scale.z=.5; g.add(f); fs.push(f); }
  b.flush(g); collect(g,...fs); g.userData.screws=[new THREE.Vector3(-.2015,.008,.0577),new THREE.Vector3(-.2015,-.022,.0577)]; g.userData.port=new THREE.Vector3(-.196+px,.0005,-.066+z0+H+.004); return g;
}
export function rearFan(id, led) { const g = CATALOG[id].style ? E.eliteFan(id,led) : grp(); if (!CATALOG[id].style) { const f=fanModel(.12,led,true,'Zenix'); f.rotation.y=PI/2; g.add(f); collect(g,f); } g.userData.screws=[[.052,.052],[-.052,-.052]].map(([y,z])=>new THREE.Vector3(-.2112,.128+y,.034+z)); g.userData.axis='x'; return g; }

const oak = () => once('oak',()=>mat('#fff',.62,0,{ map:canvasTex(512,512,(x,W,H)=>{ x.fillStyle='#a8794c'; x.fillRect(0,0,W,H); for(let i=0;i<420;i++){ const y=Math.random()*H; x.strokeStyle=`rgba(${60+Math.random()*50|0},${34+Math.random()*30|0},18,${.05+Math.random()*.16})`; x.lineWidth=.6+Math.random()*2.4; x.beginPath(); x.moveTo(0,y); x.bezierCurveTo(W*.3,y+Math.sin(i)*9,W*.7,y-Math.cos(i)*9,W,y+Math.sin(i*2)*5); x.stroke(); } }) }));
// Grille de façade à trous vraiment percés (les ventilateurs et leur lumière passent à travers)
const frontMesh = () => once('frontmesh', () => new THREE.MeshStandardMaterial({ roughness:.5, metalness:.55, alphaTest:.4, side:2, map:canvasTex(256,576,(x,W,H)=>{ x.fillStyle='#34373d'; x.fillRect(0,0,W,H); x.globalCompositeOperation='destination-out'; for (let j=0;j<72;j++) for (let i=0;i<29;i++) { x.beginPath(); x.arc(i*9+(j%2)*4.5+2,j*8+4,3.3,0,7); x.fill(); } }) }));
const brushedFront = () => once('frontalu', () => brush('#aeb3ba',.4,{ metalness:.85 }));
export function pcCase(led, id='zenix_h5') {
  const look = CATALOG[id].look, BR = CATALOG[id].brand, S = CATALOG[id].tier==='elite' ? E.SKIN[look] : null, KC = S ? S.shell() : look==='white' ? once('casew',()=>powder('#e9eaec',.42,.05)) : K.case, KI = S ? S.inner() : look==='white' ? once('innerw',()=>powder('#d5d7da',.5,.05)) : K.inner, logoC = S ? S.decal : look==='white' ? '#30343a' : '#b9bcc2';
  const g=grp(), b=new Batch(), X=.21, Y=.225, Z=.105;
  b.add(once('tray',()=>slab([[-.21,-.225],[.21,-.225],[.21,.225],[-.21,.225]],.0016,0,[quad(-.115,.075,-.025,.155),...[[.08,.12],[.08,.062],[.08,-.08]].map(([x,y])=>quad(x-.009,y-.026,x+.009,y+.026)),quad(-.175,.205,-.125,.216),quad(-.13,-.136,-.016,-.114)])), KI, 0,0,-.0925); b.add(G.box(.42,.45,.002), KC, 0,0,-Z); b.add(G.box(.42,.004,.21), KC, 0,-Y,0); if (look!=='open') b.add(G.box(.42,.004,.21), KC, 0,Y,0); else { b.add(G.box(.13,.004,.058), KC, .142,Y,.05); for (const s of [-1,1]) b.add(G.box(.42,.006,.014), KC, 0,Y,s*.098); for (const x of [-.204,.204]) b.add(G.box(.014,.006,.21), KC, x,Y,0); }
  const mesh=once('mesh',()=>mat('#fff',.55,.5,{ map:canvasTex(256,512,(x,W,H)=>{ x.fillStyle='#26282c'; x.fillRect(0,0,W,H); x.fillStyle='#060607'; for(let j=0;j<64;j++)for(let i=0;i<32;i++){ x.beginPath(); x.arc(i*8+(j%2)*4+2,j*8+4,2.7,0,7); x.fill(); } }) }));
  if (look!=='open') { /* la grille s'arrête avant les prises : une prise USB était à cheval sur son cadre */ b.add(G.plane(.235,.14), mesh, -.0475,Y+.0024,-.01, -PI/2); for (const s of [-1,1]) { b.add(G.box(.245,.0016,.004), K.dark, -.0475,Y+.0026,-.01+s*.072); b.add(G.box(.004,.0016,.148), K.dark, -.0475+s*.1205,Y+.0026,-.01); } }
  // arrière avec découpes ; ce que les pièces ne remplissent pas est fermé par la tôle : on voyait la table à travers le PC
  b.add(G.box(.003,.121,.038), KC, -X,-.048,.0745); for (let i=0;i<7;i++) b.add(G.rbox(.0034,.0042,.022,.0008), K.hole, -X,-.003-i*.015,.0745); b.add(G.box(.003,.121,.0095), KC, -X,-.048,-.0805); b.add(G.box(.003,.0085,.132), KC, -X,-.104,-.01); for (let i=0;i<5;i++) b.add(G.box(.0024,.0034,.122), KC, -X,-.00375-i*.0195,-.01);
  b.add(G.box(.003,.084,.032), KC, -X,-.1695,.0785); b.add(G.box(.003,.0065,.126), KC, -X,.1921,.032); b.add(G.box(.003,.13,.0035), KC, -X,.13,-.0284);
  for (const y of [.0672,.1953]) b.add(G.box(.0195,.0012,.025), KI, -.1988,y,-.0725); for (const z of [-.0853,-.0597]) b.add(G.box(.0195,.128,.0012), KI, -.1988,.13125,z); b.add(G.box(.0012,.128,.0064), KI, -.1886,.13125,-.082); // puits des prises de la carte mère
  b.add(G.box(.003,.45,.02), KC, -X,0,-.095); b.add(G.box(.003,.45,.012), KC, -X,0,.099); b.add(G.box(.003,.03,.19), KC, -X,.21,0); b.add(G.box(.003,.055,.19), KC, -X,.04,0); b.add(G.box(.003,.02,.19), KC, -X,-.118,0); b.add(G.box(.003,.014,.19), KC, -X,-.218,0); b.add(G.box(.003,.13,.03), KC, -X,.13,-.045);
  const caches = [grp(),grp()]; g.userData.caches = caches; g.add(...caches); /* retirés quand une carte graphique occupe la fente : ils cachaient ses sorties */ for (let i=0;i<6;i++) { const c = i<3 ? new Batch() : b; c.add(G.box(.0014,.0165,.12), i===0?KC:K.dark, -X,.006-i*.0195,-.01); if (i) for (let j=0;j<7;j++) c.add(G.box(.0018,.0075,.0095), K.hole, -X,.006-i*.0195,-.055+j*.0148); if (i<3) c.flush(caches[i>>1]); b.add(G.cyl(.003,.0022,14), K.screw, -X+.0015,.006-i*.0195,.056, 0,0,PI/2); }
  for (const z of [-.073,.053]) b.add(G.box(.002,.121,.006), KC, -X,-.048,z); // traverses qui portent les caches des fentes
  for (const r of [.018,.03,.042,.054]) b.add(G.tor(r,.0011,40), KC, -X,.128,.034,0,PI/2); for (let i=0;i<4;i++) b.add(G.box(.0016,.112,.002), KC, -X,.128,.034, i*PI/4);
  const sq = (h,v,hole) => slab([[-v,-h],[v,-h],[v,h],[-v,h]],.002,0,[hole]); b.add(once('fanplate',()=>sq(.061,.061,ring(0,0,.0565))), KC, -X-.001,.128,.034, 0,PI/2,0); b.add(once('psuplate',()=>sq(.043,.075,quad(-.072,-.029,.061,.038))), KC, -X-.001,-.17,-.012, 0,PI/2,0);
  // façade perforée (moyen tour classique)
  // H5 et X9 : la façade est un cadre, les ventilateurs se voient à travers la grille ou le verre
  const open = look==='black' || look==='white';
  if (!S) { if (open) { for (const s of [-1,1]) { b.add(G.rbox(.014,.024,.212,.005,3), KC, X+.006,s*.216,0); b.add(G.rbox(.014,.412,.016,.004,2), KC, X+.006,0,s*.098); } } else b.add(G.rbox(.014,.456,.212,.005,3), KC, X+.006,0,0);
  if (look==='wood') { b.add(G.box(.0008,.408,.182), K.hole, X+.0134,.006,0); for (let i=0;i<15;i++) b.add(G.rbox(.009,.404,.0072,.002), oak(), X+.0165,.006,-.0854+i*.0122); } else if (look==='white') b.add(G.box(.0016,.408,.182), K.glass, X+.0112,0,0); else if (look==='black') { b.add(G.plane(.182,.41), frontMesh(), X+.0122,0,0,0,PI/2); for (const y of [-.069,.069]) b.add(G.box(.0014,.0032,.182), K.dark, X+.013,y,0); }
  // H3 compact : plaque d'aluminium brossé pleine, l'air passe par les ouïes des côtés
  if (look==='mini') { const al=brushedFront(); b.add(G.rbox(.005,.43,.15,.0022), al, X+.0145,.004,0); b.add(G.box(.0008,.36,.0022), K.hole, X+.0172,.02,-.048); for (const s of [-1,1]) for (let i=0;i<22;i++) b.add(G.box(.0012,.0052,.013), K.hole, X+.0132,.19-i*.0176,s*.085); b.add(G.cyl(.0035,.0016,16), led, X+.0173,.196,-.048, 0,0,PI/2); }
  // boîtier compact : la cage à disques limite la longueur de la carte graphique
  if (look==='mini') { const x0=.072, x1=.168, y0=-.1212, y1=.118; /* posée sur le cache d'alimentation */ for (const z of [-.075,-.033]) b.add(G.rbox(x1-x0,y1-y0,.0016,.0004), KI, (x0+x1)/2,(y0+y1)/2,z); for (let i=0;i<7;i++) b.add(G.box(x1-x0,.0016,.042), KI, (x0+x1)/2,y0+i*(y1-y0)/6,-.054); for (let i=0;i<6;i++) b.add(G.rbox(.0025,.032,.042,.001), K.slot, x0-.001,y0+.0195+i*(y1-y0)/6,-.054); } for (const s of [-1,1]) b.add(G.box(.0016,.408,.003), K.dark, X+.0136,.006,s*.0925); b.add(G.plane(.05,.014), Art.decal(BR,50,14,{color:look==='mini'?'#2a2d33':logoC}), X+(look==='mini'?.0174:.0139),look==='mini'?-.19:-.216,.0,0,PI/2);
  for (const z of [-.055,.055]) b.add(G.box(.012,.2665,.006), KC, .2035,.07725,z); // rails des ventilateurs de façade, couleur du boîtier, pendus au cadre du haut
  // cache d'alimentation partiel, pieds, passe-câbles, support SSD, entretoises
  b.add(G.box(.17,.0018,.18), KI, .098,-.122,0); b.add(G.box(.0018,.03,.14), KI, .0138,-.136,.02); b.add(G.box(.17,.022,.0018), KI, .098,-.1325,.0895); b.add(G.plane(.06,.017), Art.decal(BR,60,17,{color:logoC}), .125,-.1325,.0906); for (let i=0;i<16;i++) for (let j=0;j<3;j++) b.add(G.box(.0032,.0006,.016), K.hole, .034+i*.0062,-.1209,-.055+j*.026);
  b.add(G.rbox(.016,.017,.05,.003), K.dark, .1745,-.1318,-.0672); // passe-câble d'où sort le fil du bouton, sous le cache
  for (const x of [-.16,.16]) for (const z of [-.075,.075]) { b.add(G.cyl(.017,.011,26,.0155), K.dark, x,-.2315,z); b.add(G.cyl(.015,.004,26), K.rubber, x,-.2385,z); }
  }
  // côté fermé : tôle brossée en retrait, liseré, ouïes, deux vis moletées (noir uni, on croyait voir un trou) ; la tour ouverte a ses propres équerres
  if (look!=='open') { const z=-Z-.0012, tole=once('side'+KC.uuid,()=>brush('#'+KC.color.clone().lerp(new THREE.Color('#8d939c'),.3).getHexString(),.34,{ metalness:.82 }));
    b.add(G.rbox(.384,.412,.0016,.0007), tole, 0,0,z); for (const s of [-1,1]) { b.add(G.box(.384,.0024,.0012), K.silver, 0,s*.2072,z-.0006); b.add(G.box(.0024,.412,.0012), K.silver, s*.1932,0,z-.0006); }
    for (let i=0;i<9;i++) b.add(G.rbox(.074,.0042,.0006,.0002), K.hole, .122,-.165+i*.0096,z-.0009); b.add(G.plane(.07,.02), Art.decal(BR,70,20,{color:logoC}), 0,.0,z-.0011, 0,PI,0);
    for (const y of [-.165,.165]) { b.add(G.cyl(.0085,.0064,12), K.screw, -.2,y,-Z-.0042, PI/2); for (const [w,h] of [[.0092,.0019],[.0019,.0092]]) b.add(G.box(w,h,.0006), K.hole, -.2,y,-Z-.0075); } }
  for (const y of [.12,.062,-.08]) { b.add(G.box(.018,.052,.0008), K.rubber, .08,y,-.0915); for (let i=0;i<8;i++) b.add(G.box(.0165,.0005,.0014), K.hole, .08,y-.022+i*.0063,-.0906); b.add(once('grom',()=>slab([[-.0112,-.028],[.0112,-.028],[.0112,.028],[-.0112,.028]],.0024,.0004,[quad(-.0088,-.0256,.0088,.0256)])), K.rubber, .08,y,-.0915); }
  if (!S) for (let i=0;i<2;i++) { b.add(G.rbox(.07,.1,.0025,.0006), K.dark, .148,.115-i*.13,-.0885); b.add(G.box(.052,.008,.0005), K.hole, .148,.15-i*.13,-.087); for (const s of [-1,1]) b.add(G.cyl(.0036,.003,16), K.screw, .148+s*.028,.072-i*.13,-.0865,PI/2); }
  for (const [x,y] of [[-.112,.143],[.112,.143],[-.112,0],[.1,0],[-.112,-.143],[.112,-.143]]) { b.add(G.cyl(.0031,.0115,6), K.gold, BC.x+x,BC.y+y,-.0858,PI/2); b.add(G.cyl(.0016,.0004,10), K.hole, BC.x+x,BC.y+y,-.0799,PI/2); }
  for (const s of S ? [-1] : [-1,1]) b.add(G.box(.004,.447,.004), KC, s<0 ? -.2108 : .2055,0,Z-.0028); // à l’arrière, au ras de la tôle : l’alimentation passe devant en sortant
  // prises du dessus
  for (const x of [.118,.136]) { b.add(G.box(.0125,.0012,.0055), K.steel, x,Y+.0024,.05); b.add(G.box(.0105,.0006,.0024), K.hole, x,Y+.0031,.0512); b.add(G.box(.0105,.0006,.0012), K.blue, x,Y+.0032,.049); } b.add(G.rbox(.0092,.0012,.0036,.0005), K.steel, .1,Y+.0024,.05); b.add(G.box(.0076,.0004,.0016), K.hole, .1,Y+.0031,.05); b.add(G.cyl(.0036,.0012,18), K.steel, .087,Y+.0024,.05); b.add(G.cyl(.0018,.0004,14), K.hole, .087,Y+.0032,.05);
  // dessous : grille d'aspiration de l'alimentation et son cadre (la tôle était pleine sous le ventilateur)
  { const [vx,vy,vw] = S ? [0,-.2443,.25] : [-.13,-.2273,.14]; b.add(G.plane(vw,.094), mesh, vx,vy,0, PI/2); for (const s of [-1,1]) { b.add(G.box(vw+.006,.0014,.004), K.dark, vx,vy,s*.048); b.add(G.box(.004,.0014,.1), K.dark, vx+s*(vw/2+.001),vy,0); } }
  const rot = S ? E.eliteCase(g,b,led,look) : null; b.flush(g);
  if (rot) g.userData.rotors = rot; else { const fs=[.13,.005].map(y=>{ const f=fanModel(.12,led,look==='white',BR); f.rotation.y=-PI/2; f.position.set(.186,y,.0); g.add(f); return f; }); collect(g,...fs); }
  const btn=new THREE.Mesh(G.cyl(.0075,.005,28),K.alu); btn.position.set(.162,Y+.005,.05); g.add(btn); const rg=new THREE.Mesh(G.tor(.0092,.0011,30),led); rg.rotation.x=PI/2; rg.position.set(.162,Y+.0045,.05); g.add(rg); g.userData.button=btn;
  const panel=grp(), pb=new Batch(), edge = S?.form==='curve' ? S.trim() : look==='pano_w' || look==='titane' ? KC : K.slot; pb.add(G.box(.42,.452,.0032), S ? E.clearGlass() : K.glass); for (const s of [-1,1]) { pb.add(G.box(.42,S?.0056:.009,.0036), edge, 0,s*(S?.2225:.2215),0); if (!S || s<0) pb.add(G.box(.009,.452,.0036), edge, s*.2055,0,0); pb.add(G.cyl(.0062,.008,24), K.alu, -.198,s*.205,.004,PI/2); pb.add(G.cyl(.0035,.0004,6), K.hole, -.198,s*.205,.0082,PI/2); } pb.add(G.plane(.044,.013), Art.decal(BR,44,13,{color:S?logoC:'#c8ccd2'}), .168,S?-.206:-.2,.0022); pb.flush(panel,false); const gl = new THREE.Mesh(G.plane(.402,.434), sheen()); gl.position.z=.0024; gl.renderOrder=2; panel.add(gl); panel.position.z=Z+.001; g.add(panel); g.userData.panel=panel;
  return g;
}
export const buildPart = (slot, id, led) => slot==='case' ? pcCase(led, id) : ({ motherboard, cpu, paste, cooler, ram, ssd, psu, gpu, fan:rearFan, laptop, lmb, lbat, lfan, lgpu, lram })[slot](id, led);

// Présentation d'une pièce seule (vignettes et vue rapprochée) : orientation naturelle, centrée
const EUL = { gpu:[-PI/2,0,0], cooler:[-PI/2,0,0], fan:[0,-PI/2,0], psu:[-PI/2,0,0], lmb:[-.25,0,0], lbat:[-.5,0,0], lfan:[-.5,0,0], lgpu:[-.35,0,0], lram:[-.2,0,0] };
export function showPart(slot, id, led) {
  const o = grp(), p = slot==='ram' ? grp() : slot==='paste' ? syringe() : slot==='cables' ? cableModel('atx', null, [.16,.34,.52,.7,.86]) : buildPart(slot, id, led);
  if (slot==='ram') [[.004,0,.012],[-.004,.0,-.012]].forEach(v => { const d = dimm(id,led); d.position.set(...v); p.add(d); });
  if (slot==='paste') p.rotation.set(0,PI/2,0); if (slot==='cooler' && E.isBig(CATALOG[id])) p.rotation.set(-.5,0,0); else if (EUL[slot]) p.rotation.set(...EUL[slot]); if (slot==='gpu') p.traverse(m => { if (m.material===Art.gpuBack(id)) m.material = Art.gpuBack(id,true); }); o.add(p); const bx = new THREE.Box3().setFromObject(o), c = bx.getCenter(new THREE.Vector3()); p.position.sub(c); o.userData.r = bx.getSize(new THREE.Vector3()).length()/2; o.userData.part = p; o.userData.rotors = p.userData.rotors||[]; return o;
}
// Repères affichés dans la vue rapprochée : [x,y,z, direction visible, texte] dans le repère de la pièce
export function points(slot, id) {
  const p = CATALOG[id], L = (p.length||0)/1000, T = p.fans===3?.058:.044;
  const front = { mini:[.2225,.05,.085,1,0,0,'Ouïes : l’air frais entre ici'], wood:[.2303,.05,0,1,0,0,'Lames de bois : l’air passe entre'], white:[.2222,.05,0,1,0,0,'Façade en verre'], pano_w:[.2175,.02,0,1,0,0,'Façade en verre'], pano_b:[.2175,.02,0,1,0,0,'Façade en verre'], gold:[.2285,.05,0,1,0,0,'Verre bombé'], royale:[.2285,.05,0,1,0,0,'Verre bombé'], titane:[.2175,.02,0,1,0,0,'Façade en verre'], open:[.2222,.05,.096,1,0,0,'Cadre ouvert'] }[p.look];
  return ({
    case:[[.06,.0,.107,0,0,1,'Vitre en verre'],front||[.224,.05,0,1,0,0,'Façade percée : l’air frais entre ici'],[.162,.232,.05,0,1,0,'Bouton power'],[-.212,-.06,0,-1,0,0,'Sorties des cartes']],
    motherboard:[[-.005,.07,.01,0,0,1,`Socket ${p.socket} : place du processeur`],[.068,.03,.012,0,0,1,`Fentes ${p.ram}`],[-.05,-.0405,.012,0,0,1,'PCIe : carte graphique'],[-.01,-.0125,.006,0,0,1,'M.2 : SSD'],[.1145,.04,.014,0,0,1,'Prise 24 broches'],[.066,-.07,.012,0,0,1,'Chipset'],[-.124,.09,.01,-1,0,0,'Prises USB, écran, réseau, son']],
    cpu:[[-.0158,-.001,.0036,0,0,1,'Capot métallique : la chaleur sort par ici'],[.012,-.012,-.001,0,0,-1,'Contacts dorés : ne pas toucher']],
    cooler:p.kind==='loop'?[[-.0,.0,.035,0,0,1,'Bloc processeur : le liquide lui prend sa chaleur'],[p.res==='plate'?.236:.203,p.res==='plate'?-.06:-.03,p.res==='plate'?.03:.078,0,0,1,p.res==='plate'?'Plaque de distribution et pompe':'Réservoir : le liquide y est visible'],[.1,.032,.095,0,0,1,'Tubes rigides et raccords en métal'],[.07,.096,.16,0,0,1,'Radiateur 360 mm']]:p.rad===360?[[0,-.0245,.042,0,0,1,'Pompe avec petit écran'],[.08,.0,.09,0,0,1,'Tuyaux gainés'],[.07,.096,.16,0,0,1,'Radiateur 360 mm'],[.02,.055,.1,0,-1,0,'Trois ventilateurs']]:p.kind==='aio'?[[0,.0225,.037,0,0,1,'Pompe et plaque froide'],[.051,.02,.045,0,0,1,'Tuyaux'],[.22,.095,.16,0,0,1,'Radiateur 240 mm'],[.1,.055,.1,0,-1,0,'Ventilateurs']]:p.kind==='tower'?[[0,0,0,0,0,-1,'Base en cuivre : touche le processeur'],[-.03,0,.09,-1,0,0,'Ailettes : refroidissent dans l’air'],[.046,0,.11,1,0,0,'Ventilateur 120 mm'],[.005,-.044,.028,0,-1,0,'Caloducs : transportent la chaleur']]:[[0,0,0,0,0,-1,'Base en cuivre : touche le processeur'],[.04,0,.02,1,0,0,'Ailettes en aluminium'],[0,.02,.062,0,0,1,'Ventilateur 92 mm']],
    ram:[[.045,.003,.016,0,0,1,'Contacts dorés'],[.0086,.0062,.016,0,0,1,'Encoche : un seul sens possible'],[-.04,.036,.016,0,0,1,'Radiateur en aluminium']],
    ssd:[[.0003,-.0068,.0035,0,0,1,'Puces de stockage, sous l’étiquette'],[.0385,-.003,.002,0,0,1,'Connecteur et son encoche'],[-.039,0,.002,0,0,1,'Trou pour la vis']],
    psu:[[-.08,.02,.052,-1,0,0,'Prise secteur'],[-.08,.02,.028,-1,0,0,'Interrupteur'],[.08,-.01,.0,1,0,0,p.brand==='Corsaro'?'Prises pour chaque câble':'Câbles fixés'],[.0085,.027,.0755,0,0,1,`Puissance : ${p.watts} W`],[0,-.047,.034,0,-1,0,'Ventilateur']],
    gpu:[[.012+(L-.02)/p.fans,-T,.062,0,-1,0,'Ventilateurs'],[-.001,-.022,.05,-1,0,0,'Sorties vers l’écran'],[.076,-.001,.0,0,0,-1,'Connecteur PCIe doré'],[L*.8,-.005,.124,0,0,1,'Prise d’alimentation'],[L*.5,.009,.06,0,1,0,'Plaque arrière']],
    lmb:[[-.051,.005,.002,0,0,1,'Processeur soudé'],[.045,.0405,.005,0,0,1,'Support de la barrette'],[.081,-.0235,.004,0,0,1,'Support du SSD'],[-.0305,-.048,.004,0,0,1,'Carte Wi-Fi'],[-.029,.0555,.0032,0,0,1,'Prise de la batterie']],
    lbat:[[0,0,.0105,0,0,1,'Trois cellules lithium-ion'],[.026,-.0445,.007,0,0,1,'Prise vers la carte mère'],[-.134,.0325,.011,0,0,1,'Quatre vis la tiennent']],
    lfan:[[-.058,.001,.0075,0,0,1,'Turbine : souffle l’air vers l’arrière'],[-.01,-.03,.008,0,0,1,'Caloducs en cuivre'],[-.058,-.0445,.008,0,0,1,'Ailettes de sortie'],[.064,.015,.004,0,0,1,'Plaque posée sur le processeur']],
    lgpu:[[.004,-.0025,.0046,0,0,1,'Puce graphique, sous le métal'],[.0255,.0085,.0024,0,0,1,'Mémoire vidéo'],[-.012,.0192,.0013,0,0,1,'Contacts dorés']],
    lram:[[.02,.0128,.0014,0,0,1,'Contacts dorés'],[.0058,.0125,.0012,0,0,1,'Encoche : un seul sens possible'],[-.01,-.004,.0024,0,0,1,'Puces de mémoire, sous l’étiquette']],
    fan:[[.013,.035,0,1,0,0,'Pales : aspirent l’air'],[.0145,-.0182,0,1,0,0,p.style==='screen'?'Moteur, sous l’écran':'Moteur'],[-.013,-.03,0,-1,0,0,'Sortie de l’air']],
  })[slot] || [];
}

// Chemins des câbles (repère du boîtier)
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
// n : fils, r : rayon d'un fil, p : points de passage, plug : connecteur d'arrivée
const X=V(1,0,0), Y=V(0,1,0), Z=V(0,0,1);
export const CABLE_PATH = {
  // 24 broches : de l'alim, derrière le plateau par la trappe du bas, ressort par le passe-câbles
  atx:   () => ({ n:12, r:.00155, out:.042, p:[V(-.055,-.155,.007),V(-.036,-.151,-.03),V(-.03,-.1395,-.07),V(-.031,-.1287,-.0925),V(-.012,-.112,-.099),V(.05,-.094,-.099),V(.085,-.06,-.099),V(.086,.02,-.099),V(.08,.058,-.097),V(.076,.066,-.0845),V(.0645,.076,-.079),V(.0632,.0795,-.055),V(.0555,.0845,-.044),onB(.1145,.04,.016)] /* entre la carte mère et la cage à disques du boîtier compact */, 
    plug:[.013,.053,.016] }),
  eps:   () => ({ n:8, r:.0012, out:.02, p:[V(-.055,-.155,-.035),V(-.042,-.148,-.06),V(-.05,-.128,-.092),V(-.07,-.115,-.099),V(-.13,-.06,-.099),V(-.15,.08,-.099),V(-.15,.17,-.099),V(-.15,.198,-.099),V(-.151,.2105,-.093),V(-.155,.212,-.078),V(-.157,.204,-.069),V(-.159,.193,-.053),onB(-.095,.1465,.016)], plug:[.021,.011,.016] }),
  pcie:  a => ({ n:8, r:.0012, out:.02, p:[V(-.055,-.1825,0),V(-.022,-.153,.07),V(.012,-.136,.096),V(.03,-.1,.097),V(a.x+.028,a.y-.035,.09),V(a.x+.012,a.y,.08),a], plug:[.021,.011,.014] }),
  cpufan:a => ({ n:2, r:.00105, p:[a,V(Math.max(a.x+.012,-.022),a.y+(.186-a.y)*.6,Math.max(a.z-.015,-.05)),V(-.019,.1875,-.061),onB(.036,.1465,.011)], plug:[.011,.006,.009] }),
  sysfan:() => ({ n:2, r:.00105, p:[V(-.18,.068,.0),V(-.165,.05,-.02),V(-.15,.035,-.05),onB(-.07,-.022,.011)], plug:[.011,.006,.009] }),
  rgb:   () => ({ n:3, r:.0009, p:[V(.177,.11,-.0614),V(.162,.17,-.0614),V(.11,.19,-.0614),V(.06,.196,-.061),onB(.09,.146,.011)], plug:[.012,.006,.009] }),
  front: () => ({ n:4, r:.001, p:[V(.17,-.13,-.058),V(.1,-.14,-.07),V(.03,-.14,-.069),V(.0098,-.131,-.066),V(.0098,-.111,-.063),V(.016,-.103,-.052),onB(.092,-.1465,.011)], plug:[.024,.007,.009] }),
};
// `out` : largeur de la prise modulaire (le long de z) ; `fixed` : alimentation à câbles fixés, tout sort du passe-fil, sans prise
export function cableModel(kind, port, at, fixed) {
  const { n, r, p, plug, out } = CABLE_PATH[kind](port), g=grp(), end=p.at(-1), strands=[], plugs=[]; if (fixed && out) p[0] = V(-.055,-.155,0);
  // Toron rond gainé entre les deux prises ; à chaque bout les fils s'étalent sur la largeur du connecteur
  const L = plug[1]>plug[0] ? Y : X, S = L===Y ? X : Y, long = Math.max(plug[0],plug[1]), cols = n<4 ? n : Math.ceil(n/2), pas = n<4 ? r*2.3 : (long-.005)/cols;
  const near = (a,b,d) => a.clone().lerp(b, Math.min(.5, d/a.distanceTo(b))), pts = [p[0], near(p[0],p[1],.022), ...p.slice(1,-1), near(end,p.at(-2),.03), end];
  const mid = new THREE.CatmullRomCurve3(pts), R = r*1.15*Math.sqrt(n); let u = L.clone();
  const frame = pts.map((q,j) => { const t = (pts[j+1]||q).clone().sub(pts[j-1]||q).normalize(); u = u.clone().addScaledVector(t,-u.dot(t)); if (u.lengthSq() < .01) u = Z.clone().addScaledVector(t,-Z.dot(t)); u.normalize(); return [u, new THREE.Vector3().crossVectors(t,u)]; });
  for (let i=0;i<n;i++) {
    const flat = L.clone().multiplyScalar(((n<4 ? i : i>>1)-(cols-1)/2)*pas).addScaledVector(S, n<4 ? 0 : (i%2-.5)*r*2.2), d = R*Math.sqrt((i+.5)/n), th = i*2.39996;
    const head = !out ? flat : fixed ? V(0,Math.sin(th)*d*.6,Math.cos(th)*d*.6) : V(0,(i%2-.5)*.0044,((i>>1)-(cols-1)/2)*(out-.006)/cols);
    const c = new THREE.CatmullRomCurve3(pts.map((q,j) => j===0 ? q.clone().add(head) : j===pts.length-1 ? q.clone().add(flat) : q.clone().addScaledVector(frame[j][0],Math.cos(th)*d).addScaledVector(frame[j][1],Math.sin(th)*d)));
    const m = new THREE.Mesh(new THREE.TubeGeometry(c,46,r,5), n>3 && i%4===1 ? K.cable2 : K.cable); m.castShadow = true; g.add(m); strands.push(m);
  }
  // colliers qui tiennent le toron
  const ties = []; if (n>=4) for (const t of at || [.36,.68]) { const m = new THREE.Mesh(G.cyl(R+r*1.1,.0042,14),K.connector); m.position.copy(mid.getPointAt(t)); m.quaternion.setFromUnitVectors(Y, mid.getTangentAt(t)); m.userData.t = t; g.add(m); ties.push(m); }
  const piece = (geo, pos, q, list) => { const m = new THREE.Mesh(geo,K.connector); m.position.copy(pos); if (q) m.quaternion.copy(q); g.add(m); list.push(m); };
  piece(G.rbox(...plug,.0015), end, null, plugs); piece(G.rbox(plug[0]*.36,plug[1]*.3,.0032,.0008), end.clone().addScaledVector(Z,plug[2]/2+.001), null, plugs);
  // prise de départ (bloc d'alimentation, ventilateur, façade)
  const t = mid.getTangentAt(0), lat = L.clone().addScaledVector(t,-L.dot(t)); if (lat.lengthSq() < .01) lat.copy(Z).addScaledVector(t,-Z.dot(t)); lat.normalize();
  const start = [], q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, lat, new THREE.Vector3().crossVectors(t,lat)));
  if (!out) piece(G.rbox(.01,long,Math.max(.006,r*5.4),.0014), p[0].clone().addScaledVector(t,.003), q, start); else if (!fixed) piece(G.rbox(.008,.011,out,.0012), p[0].clone().addScaledVector(X,.003), null, start);
  // Branchement : le câble est déjà tiré jusqu'à sa sortie (u0), la fiche suit ensuite son bout jusqu'à la prise — c'est elle que la main tient
  let u0 = .97; while (u0 > .55 && mid.getPointAt(u0-.01).z > end.z-.022 && mid.getPointAt(u0-.01).distanceTo(end) < .07) u0 -= .01; /* jamais derrière le plateau ni loin de la prise : la main qui suit la fiche ne traverse rien */ const home = plugs.map(m => m.position.clone());
  g.userData.dim = plug; g.userData.head = end.clone();
  const show = (u, h) => { strands.forEach(m => { const c = m.geometry.index.count; m.geometry.setDrawRange(0,Math.floor(c*Math.min(1,u*1.02)/30)*30); }); plugs.forEach((m,i) => m.position.copy(home[i]).add(h).sub(end)); ties.forEach(m => m.visible = m.userData.t <= u); };
  g.userData.grow = k => { const u = u0+(1-u0)*Math.min(1,k); show(u, g.userData.head.copy(k >= 1 ? end : mid.getPointAt(u))); };
  g.userData.unroll = k => { const u = Math.max(.02,u0*k); show(u, mid.getPointAt(u)); }; // avant la main : il sort de sa prise au lieu d'apparaître tout entier
  g.userData.end=end; return g;
}
export function screwModel() { return new THREE.Mesh(once('screw',()=>{ const b=new Batch(),t=grp(); b.add(G.cyl(.0036,.0024,14),K.screw,0,0,.0012,Math.PI/2); b.add(G.cyl(.0014,.008,8),K.screw,0,0,-.003,Math.PI/2); return b.flush(t)[0].geometry; }),K.screw); }
export function screwdriver() { const g=grp(), s=grp(), p=prop('screwdriver'); p.rotation.x=-PI/2; p.position.z=.1355; s.add(p); g.add(s); return g; }
// Bac à pièces posé sur l'établi : mousse antistatique avec ses encoches. Origine au centre du fond ; BIN_H = hauteur du bord
export const BIN_H = .112, FOAM = BIN_H-.018;
// Encoches vraiment creusées [x, y, largeur, longueur, profondeur], vues de dessus : une par petite pièce, les autres en réserve ; les grosses se posent sur la mousse
export const NEST = { fan:[-.137,0,.036,.128,.045], ram:[-.088,0,.032,.139,.02], cpu:[-.018,.102,.05,.055,.0032], ssd:[.008,.045,.088,.03,.002], ram2:[-.045,-.045,.032,.139,.02], cpu2:[.055,.102,.05,.055,.0032], ssd2:[.044,-.004,.088,.03,.002], vis:[.128,.082,.062,.096,.03], vis2:[.128,-.09,.062,.096,.03], outil:[.044,-.11,.088,.056,.03] };
export function partsBin() {
  const g=grp(), b=new Batch(), W=.36, D=.33, H=BIN_H, sh=once('binshell',()=>mat('#23304f',.5)), foam=once('binfoam',()=>mat('#fff',.98,0,{ map:canvasTex(512,512,(x,w,h)=>{ x.fillStyle='#24262b'; x.fillRect(0,0,w,h); for (let i=0;i<9000;i++) { x.fillStyle=Math.random()<.5?'#1d1f23':'#2d3036'; x.fillRect(Math.random()*w,Math.random()*h,2,2); } }) })), w=(W-.018)/2, d=(D-.018)/2, uv=geo=>{ const u=geo.attributes.uv; for (let i=0;i<u.count;i++) u.setXY(i,u.getX(i)*2.9,u.getY(i)*2.9); return geo; }; foam.map.wrapS=foam.map.wrapT=THREE.RepeatWrapping;
  for (const s of [-1,1]) { b.add(G.rbox(.01,H,D,.004), sh, s*(W/2-.005),H/2,0); b.add(G.rbox(W,H,.01,.004), sh, 0,H/2,s*(D/2-.005)); b.add(G.rbox(.02,.008,D+.012,.003), sh, s*W/2,H-.004,0); b.add(G.rbox(W+.012,.008,.02,.003), sh, 0,H-.004,s*D/2); }
  b.add(uv(slab([[-w,-d],[w,-d],[w,d],[-w,d]],.047,0,Object.values(NEST).map(([x,y,a,c]) => quad(x-a/2,y-c/2,x+a/2,y+c/2))).rotateX(-PI/2)), foam, 0,FOAM-.047,0); for (const [x,y,a,c,p] of Object.values(NEST)) b.add(uv(new THREE.PlaneGeometry(a,c).rotateX(-PI/2)), once('binfond',()=>mat('#0d0e11',.98)), x,FOAM-p,-y); b.flush(g); return g;
}
export function syringe() { const g=grp(),b=new Batch(); b.add(G.cyl(.0009,.013,10,.0017),K.slot,0,0,.0065,-PI/2); b.add(G.cyl(.0032,.006,16),K.slot,0,0,.0155,PI/2); b.add(G.cyl(.0072,.052,26),K.white,0,0,.0445,PI/2); b.add(new THREE.CylinderGeometry(.0073,.0073,.036,30,1,true), Art.syringeArt(),0,0,.044,PI/2); b.add(G.rbox(.026,.0125,.0022,.001),K.white,0,0,.0712); b.flush(g); const r=grp(),rb=new Batch(); rb.add(G.cyl(.0042,.05,14),K.white,0,0,-.012,PI/2); rb.add(G.cyl(.0085,.0022,22),K.white,0,0,.0135,PI/2); rb.flush(r); r.position.z=.105; g.add(r); g.userData.rod=r; return g; }

// ---------- Outils de réparation : bombe d'air sec et clé USB
// Bombe tenue à la main : origine au bout de la paille, la paille part vers -z, le bidon pend derrière.
export function airCan() {
  const g=grp(), b=new Batch(), cz=.108, red=once('airred',()=>mat('#c8261a',.38)), tin=once('airtin',()=>mat('#c9ccd1',.28,.9)),
    lab=once('airlab',()=>mat('#fff',.42,.1,{ map:canvasTex(512,512,(x,W,H)=>{ x.fillStyle='#e9ecf2'; x.fillRect(0,0,W,H); x.fillStyle='#1530c8'; x.fillRect(0,0,W,H*.62); x.textAlign='center'; x.textBaseline='middle'; const ecrit=(s,u,v)=>{ x.save(); x.translate(W*u,H*v); x.scale(.65,1); x.fillText(s,0,0); x.restore(); }; // le tour est plus long que la hauteur : lettres resserrées
      for (const u of [.25,.75]) { x.fillStyle='#fff'; x.font=`700 84px ${FONT}`; ecrit('AIR SEC',u,.24); x.font=`600 36px ${FONT}`; ecrit('Dépoussiérant',u,.42); x.fillStyle='#1b1d22'; ecrit('Tiens la bombe droite',u,.76); ecrit('400 ml',u,.87); } x.fillStyle='#c8261a'; x.fillRect(0,H*.6,W,H*.035); }) }));
  b.add(new THREE.CylinderGeometry(.031,.031,.15,40,1,true), tin, 0,-.107,cz); b.add(new THREE.CylinderGeometry(.0314,.0314,.128,40,1,true), lab, 0,-.11,cz);
  b.add(G.tor(.0298,.0022,40), tin, 0,-.032,cz, PI/2); b.add(G.tor(.0298,.0022,40), tin, 0,-.182,cz, PI/2); b.add(disk(.0296), tin, 0,-.182,cz, PI/2);
  b.add(new THREE.SphereGeometry(.03,32,10,0,PI*2,0,PI/2).scale(1,.42,1), tin, 0,-.032,cz); b.add(G.cyl(.0125,.006,24), tin, 0,-.0165,cz);
  b.add(G.cyl(.0035,.01,12), K.white, 0,-.01,cz); b.add(G.rbox(.0135,.0125,.019,.0025), red, 0,0,cz-.002); b.add(G.rbox(.012,.0035,.02,.0012), red, 0,.0078,cz+.002, -.12);
  b.add(G.cyl(.0028,.008,12), red, 0,0,cz-.0145, PI/2); b.add(G.cyl(.0016,cz-.016,8), red, 0,0,(cz-.016)/2, PI/2); b.flush(g); g.scale.setScalar(.86); return g;
}
// Clé USB : origine au bout de la prise, le corps monte vers +y
export function usbKey() {
  const g=grp(), b=new Batch(), body=once('usbbody',()=>mat('#1b3fd0',.34,.35));
  b.add(G.box(.012,.013,.0046), K.steel, 0,.0065,0); for (const x of [-.0026,.0026]) b.add(G.box(.0024,.0024,.0049), K.hole, x,.0075,0);
  b.add(G.rbox(.0178,.04,.0092,.0032), body, 0,.033,0); b.add(G.rbox(.0186,.006,.0098,.002), K.alu, 0,.0155,0); b.add(G.tor(.0042,.0012,20), K.alu, 0,.056,0);
  b.add(G.plane(.0135,.027), once('usbface',()=>mat('#fff',.4,.1,{ map:canvasTex(128,256,(x,W,H)=>{ x.fillStyle='#fff'; x.fillRect(0,0,W,H); x.fillStyle='#1530c8'; x.textAlign='center'; x.font=`700 46px ${FONT}`; x.save(); x.translate(W/2,H/2); x.rotate(-PI/2); x.fillText('SYSTÈME',0,16); x.restore(); }) })), 0,.034,.00475);
  b.flush(g); return g;
}

// ---------- Poussière : voile gris et moutons posés sur les faces visibles, quatre zones à souffler
const seeded = Art.rnd;
const dustTex = () => once('dusttex', () => canvasTex(256,256,(x,W,H)=>{ const r=seeded(11); x.clearRect(0,0,W,H); x.fillStyle='rgba(160,150,134,.3)'; x.fillRect(0,0,W,H);
  for (let i=0;i<70;i++) { const a=r()*W, c=r()*H, R=14+r()*34, gr=x.createRadialGradient(a,c,0,a,c,R); gr.addColorStop(0,`rgba(168,160,146,${.2+r()*.3})`); gr.addColorStop(1,'rgba(168,160,146,0)'); x.fillStyle=gr; x.fillRect(a-R,c-R,R*2,R*2); }
  for (let i=0;i<2600;i++) { const v=105+r()*85|0; x.fillStyle=`rgba(${v},${v-6},${v-16},${.35+r()*.55})`; x.fillRect(r()*W,r()*H,1+r()*1.8,1+r()*1.8); }
  x.lineWidth=.9; for (let i=0;i<150;i++) { const a=r()*W, c=r()*H; x.strokeStyle=`rgba(140,132,118,${.25+r()*.5})`; x.beginPath(); x.moveTo(a,c); x.quadraticCurveTo(a+(r()-.5)*34,c+(r()-.5)*34,a+(r()-.5)*44,c+(r()-.5)*44); x.stroke(); } }));
const fluffTex = () => once('flufftex', () => canvasTex(128,128,(x)=>{ const r=seeded(29), gr=x.createRadialGradient(64,64,2,64,64,46); gr.addColorStop(0,'rgba(150,142,130,.9)'); gr.addColorStop(.55,'rgba(150,142,130,.45)'); gr.addColorStop(1,'rgba(150,142,130,0)'); x.fillStyle=gr; x.fillRect(0,0,128,128);
  for (let i=0;i<260;i++) { const a=r()*6.283, d=r()*r()*46, a0=64+Math.cos(a)*d, b0=64+Math.sin(a)*d, v=130+r()*95|0; x.strokeStyle=`rgba(${v},${v-7},${v-18},${.3+r()*.55})`; x.lineWidth=.6+r()*1.2; x.beginPath(); x.moveTo(a0,b0); x.bezierCurveTo(a0+(r()-.5)*30,b0+(r()-.5)*30,a0+(r()-.5)*40,b0+(r()-.5)*40,a0+(r()-.5)*34,b0+(r()-.5)*34); x.stroke(); } }));
export const dustName = z => DUST_ZONES[z] || LAPDUST[z];
export const DUST_ZONES = { cooler:'Ventirad', gpu:'Carte graphique', fan:'Ventilateur', floor:'Fond du boîtier' };
// Faces poussiéreuses d'une zone : [x,y,z, normale ('z' | '-y' | 'x'), largeur, hauteur, moutons]
function dustFaces(b, zone) {
  const A=ANCHOR.cooler, P=ANCHOR.gpu, F=ANCHOR.fan, id=s=>b.parts[s]?.id;
  if (zone==='cooler') { if (!id('cooler')) return []; const k=CATALOG[id('cooler')].kind;
    if (k==='tower') return [[A.x-.004,A.y,A.z+.1485,'z',.046,.118,5],[A.x-.004,A.y-.0602,A.z+.092,'-y',.044,.108,3],[A.x+.03,A.y,A.z+.1515,'z',.024,.1,2]];
    if (k==='slim') return [[A.x,A.y,A.z+.0625,'z',.088,.088,6]];
    if (CATALOG[id('cooler')].rad===360) return [[0,.2105,.0915,'z',.35,.024,6],[A.x,A.y,A.z+.0415,'z',.05,.05,2]];
    return [[A.x+.1,A.y+.095,A.z+.1612,'z',.265,.024,5],[A.x,A.y,A.z+.0378,'z',.05,.05,2]]; }
  if (zone==='gpu') { if (!id('gpu')) return []; const p=CATALOG[id('gpu')], L=p.length/1000, T=p.fans===3?.058:.044; return [[P.x+.004+L*.45,P.y-T*.52,P.z+.1248,'z',L*.84,T*.9,5],[P.x+L*.5,P.y-T-.0016,P.z+.064,'-y',L*.94,.108,7]]; }
  if (zone==='fan') return id('fan') ? [[F.x,F.y,F.z+.0613,'z',.024,.108,3],[F.x+.0136,F.y,F.z,'x',.11,.11,4]] : [];
  return [...(id('motherboard') ? [[BC.x-.005,BC.y-.085,BC.z+.0098,'z',.215,.105,6]] : [[BC.x,BC.y,-.0903,'z',.22,.26,6]]),[.11,.045,-.0903,'z',.15,.23,7],[.098,-.1325,.0912,'z',.165,.02,3],...(id('psu') ? [[ANCHOR.psu.x,-.17,.0646,'z',.138,.076,4]] : [[-.11,-.2226,0,'z',.001,.001,0]])];
}
export const dustZones = b => (isLap(b) ? Object.keys(LAPDUST).map(z => [z, lapFaces(b,z)[0]]) : Object.keys(DUST_ZONES).map(z => [z, dustFaces(b,z)[0]])).filter(x => x[1]).map(([z,f]) => [z, new THREE.Vector3(f[0],f[1],f[2])]);
export function dustModel(b, ZONES=DUST_ZONES, facesOf=dustFaces) {
  const g=grp(), zones={};
  Object.keys(ZONES).forEach((zone,n) => {
    const faces=facesOf(b,zone); if (!faces.length) return; const r=seeded(101+n*37), z=grp(), m=new THREE.MeshStandardMaterial({ map:dustTex(), color:'#a39a89', roughness:1, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 }),
      f=new THREE.MeshStandardMaterial({ map:fluffTex(), color:'#918979', roughness:1, transparent:true, depthWrite:false, side:THREE.DoubleSide }), tufts=[];
    for (const [x,y,zz,dir,w,h,count] of faces) {
      const s=grp(); s.position.set(x,y,zz); if (dir==='-y') s.rotation.x=PI/2; else if (dir==='x') s.rotation.y=PI/2; z.add(s);
      const veil=new THREE.Mesh(G.plane(w,h), m); veil.receiveShadow=true; s.add(veil);
      for (let i=0;i<count;i++) { const d=Math.min(.012+r()*.014, Math.max(.012,Math.min(w,h)*1.1)), t=grp(); t.position.set((r()-.5)*Math.max(0,w-d*.6),(r()-.5)*Math.max(0,h-d*.6),.0012); t.rotation.z=r()*6.28; const a=new THREE.Mesh(G.plane(d,d*(.65+r()*.35)), f); const c=a.clone(); c.scale.setScalar(.62); c.position.z=d*.14; c.rotation.set((r()-.5)*.8,(r()-.5)*.8,r()*3); t.add(a,c); s.add(t); tufts.push(t); }
    }
    g.add(z); const c=new THREE.Vector3(faces[0][0],faces[0][1],faces[0][2]); zones[zone]={ group:z, veil:m, fluff:f, tufts, center:c };
  });
  g.userData.zones=zones; return g;
}
// Quantité visible dans une zone, de 0 (propre) à 1
export function setDustZone(z, k) { z.group.visible = k > .02; z.veil.opacity = Math.min(.9,k*.95); z.fluff.opacity = Math.min(.9,k*1.4); z.tufts.forEach((t,i) => { t.visible = i/z.tufts.length < k*1.1; t.scale.setScalar(.45+.55*Math.min(1,k*1.3)); }); }
