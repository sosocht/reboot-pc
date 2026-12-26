// PC portable 15 pouces : coque, clavier, écran, intérieur et pièces, aux dimensions réelles (mètres).
// Deux repères. « Corps » : portable à l'endroit (x → droite, y → charnière, z → clavier).
// « Vue » : celui de l'établi (couché : x → droite, y → fond, z → haut), portable à l'envers, charnière vers soi. Les pièces, la pâte et le capot vivent dans la vue.
import * as THREE from 'three';
import { Batch, G } from '../world/batch.js';
import { canvasTex } from '../world/textures.js';
import { CATALOG } from '../data/catalog.js';
import * as Art from './art.js';
import { logo } from './brands.js';
import * as M from './models.js';
import { scrap } from '../core/assets.js';

const { once } = Art, PI = Math.PI, V = (x,y,z) => new THREE.Vector3(x,y,z), clamp = x => Math.max(0,Math.min(1,x));
const F = '"Barlow Condensed","Arial Narrow",sans-serif';
export const LAP = { w:.356, d:.238, half:.178, open:-1.95 };
export const UPSIDE = -.0973, UPRIGHT = -.1012; // hauteur du corps : à l'envers sur son écran, à l'endroit sur ses patins
const PLATE = -.0866, PCB = -.1000;       // capot (milieu) et dessus de la carte
const CPU = [.004,-.045];
export const LAPANCHOR = { lmb:V(.055,-.05,PCB), lbat:V(0,.0635,-.1032), lfan:V(-.06,-.06,-.0983), paste:V(CPU[0],CPU[1],-.0984), lram:V(.1,-.0225,-.0968), ssd:V(.094,-.0735,-.0985), lgpu:V(.014,-.088,PCB+.0062) };
export const CAPSCREWS = [[.166,.107],[.166,-.105],[-.166,-.105],[-.166,.107]];
const BOLTS = [[-.0535,.0045],[.1625,.0065],[.1535,-.0935],[-.0455,-.1065]]; // vis de la carte mère
const BAG0 = V(0,-.039,0);                // place du portable dans sa housse debout
const rr = (w,h,r,n=6) => { const p = []; for (const [cx,cy,a] of [[w/2-r,h/2-r,0],[-w/2+r,h/2-r,1],[-w/2+r,-h/2+r,2],[w/2-r,-h/2+r,3]]) for (let i=0;i<=n;i++) { const t = (a+i/n)*PI/2; p.push([cx+Math.cos(t)*r,cy+Math.sin(t)*r]); } return p; };
const hole = pts => { const p = new THREE.Path(); [...pts].reverse().forEach(([x,y],i) => i ? p.lineTo(x,y) : p.moveTo(x,y)); p.closePath(); return p; };
const mat = (k, o) => once('lap_'+k, () => new THREE.MeshStandardMaterial(o));
const shell = tone => once('lapshell'+tone, () => { const m = new THREE.MeshStandardMaterial({ color:tone, roughness:.46, metalness:.72, bumpMap:Art.powder(), bumpScale:.05 }); m.userData.scale = .03; return m; });
const inside = () => mat('in',{ color:'#3a3d42', roughness:.62, metalness:.55 });
const black = () => mat('blk',{ color:'#101113', roughness:.62 });
const kapton = () => mat('kap',{ color:'#a8641c', roughness:.35, metalness:.1 });

// ---------- Clavier : vraies touches, lettres imprimées par-dessus
const ROWS = [
  ['Éch',...Array.from({ length:12 },(_,i) => 'F'+(i+1)),'Suppr'],
  ['²','1','2','3','4','5','6','7','8','9','0',')','=','⌫'], ['⇥','A','Z','E','R','T','Y','U','I','O','P','^','$','⏎'], ['⇪','Q','S','D','F','G','H','J','K','L','M','ù','*',''],
  ['⇧','<','W','X','C','V','B','N',',',';',':','!','⇧'], ['Ctrl','Fn','⊞','Alt',' ','Alt','Ctrl','◀','▲▼','▶'],
];
const WIDE = { '⌫':1.75, '⇥':1.5, '⏎':1.25, '⇪':1.75, '⇧':1.25, ' ':5.4, 'Ctrl':1.2 };
function keys() { // [x, y, largeur, hauteur, lettre] en mètres, dans le repère du corps
  return once('lapkeys', () => { const L = [], W = .292, y0 = .0965; ROWS.forEach((row,r) => { const U = row.map((k,i) => r===4 && i===row.length-1 ? 2.6 : WIDE[k] || 1), sum = U.reduce((a,b) => a+b,0), u = W/sum, h = r ? .0172 : .0105, y = r ? y0-.0145-(r-1)*.0192-.004 : y0; let x = -W/2; row.forEach((k,i) => { const w = U[i]*u; L.push([x+w/2,y,w-.0024,h-.0016,k]); x += w; }); }); return L; });
}
const legends = () => Art.print('laplegend', 300, 118, 5, (x,W,H) => { x.clearRect(0,0,W,H); x.fillStyle = '#e8eaee'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [kx,ky,,h,k] of keys()) { x.font = `600 ${k.length>2 ? 3.1 : h<.012 ? 3.4 : 5.6}px ${F}`; x.fillText(k,W/2+kx*1000,H/2-(ky-.0475)*1000); } }, { alpha:true, roughness:.6 });

// ---------- Corps : châssis creux, clavier, écran sur sa charnière
function body(id, screen) {
  const p = CATALOG[id], g = new THREE.Group(), b = new Batch(), skin = shell(p.tone), w = LAP.w, d = LAP.d, k = mat('key'+p.keys,{ color:p.keys, roughness:.7 }), U = g.userData;
  // tour du châssis (ouvert dessous) et plateau du clavier
  b.add(once('lapring', () => M.slab(rr(w,d,.013),.0172,.0012,[hole(rr(w-.0048,d-.0048,.011))])), skin, 0,0,-.0095);
  b.add(once('lapdeck', () => M.slab(rr(w-.003,d-.003,.012),.0022,.0004,[hole(rr(.3,.112,.004).map(([x,y]) => [x,y+.0475])),hole(rr(.122,.074,.004).map(([x,y]) => [x,y-.0635]))])), skin, 0,0,.0073);
  b.add(G.box(.304,.116,.0008), black(), 0,.0475,.0072); b.add(G.box(.126,.078,.0008), inside(), 0,-.0635,.0072);
  for (const [x,y,kw,kh] of keys()) b.add(G.rbox(kw,kh,.0021,.0007,1), k, x,y,.0089);
  b.add(G.plane(.3,.118), legends(), 0,.0475,.01002);
  b.add(G.rbox(.1205,.0725,.0012,.0005), mat('pad'+p.tone,{ color:new THREE.Color(p.tone).multiplyScalar(.86), roughness:.3, metalness:.35 }), 0,-.0635,.0086);
  // grilles des haut-parleurs, de chaque côté du clavier
  for (const s of [-1,1]) for (let i=0;i<22;i++) for (let j=0;j<2;j++) b.add(G.box(.0022,.0022,.0003), black(), s*(.1605+j*.0045),.0015+i*.0042,.0096);
  // prises sur les côtés, sorties d'air à l'arrière
  for (const [s,y,l,h] of [[-1,.082,.009,.0032],[-1,.066,.0148,.0052],[-1,.045,.009,.0032],[1,.08,.0135,.0055],[1,.058,.0135,.0055],[1,.036,.0036,.0036]]) { b.add(G.box(.0012,l+.0012,h+.0012), M.K.steel, s*(w/2-.0004),y,-.001); b.add(G.box(.0014,l,h), M.K.hole, s*(w/2-.0002),y,-.001); }
  for (let i=0;i<17;i++) b.add(G.box(.0036,.0016,.0062), M.K.hole, .083+i*.0048,d/2-.0004,-.0014);
  // charnières
  for (const s of [-1,1]) b.add(G.cyl(.0044,.052,18), black(), s*.112,d/2-.0052,.0108,0,0,PI/2);
  b.flush(g);
  // bouton marche : touche en métal, voyant blanc dessous
  const key = new THREE.Group(), kb = new Batch(); kb.add(G.rbox(.0165,.0092,.0018,.0008), M.K.silver, 0,0,0); kb.flush(key); key.position.set(.1615,.1045,.0099); g.add(key); U.button = key;
  U.ledMat = new THREE.MeshStandardMaterial({ color:'#23262b', emissive:'#dfe9ff', emissiveIntensity:0 }); const led = new THREE.Mesh(G.box(.006,.0007,.0003), U.ledMat); led.position.set(0,-.0022,.00095); key.add(led);
  // écran
  const lid = U.lid = new THREE.Group(), lb = new Batch(), hy = d/2-.0052; lid.position.set(0,hy,.0108); g.add(lid); const ly = -(d/2-.0052+d/2)/2-.0012, ld = d-.0076;
  lb.add(once('laplid', () => M.slab(rr(w-.001,.2304,.012),.0046,.0011)), skin, 0,ly,.0002+.0002);
  lb.add(G.plane(w-.006,ld-.004), mat('bezel',{ color:'#08090a', roughness:.35 }), 0,ly,.00025, PI);
  lb.add(G.box(.0032,.0032,.0002), mat('lens',{ color:'#1c2740', roughness:.1, metalness:.6 }), 0,ly-ld/2+.0062,.00015);
  lb.add(G.box(.186,.0062,.0042), black(), 0,-.0022,.0008);
  lb.push(0,ly,.0052,0,0,PI); lb.add(G.plane(.06,.02), Art.decal(p.brand,60,20,{ word:false, color:/^#[cde]/.test(p.tone) ? '#3a3f47' : '#dfe3ea' }), 0,.004,0); lb.pop(); lb.flush(lid);
  const s = new THREE.Mesh(G.plane(.332,.2075), screen); s.position.set(0,ly-.0012,.0001); s.rotation.x = PI; lid.add(s);
  return g;
}
// ---------- Intérieur (repère de la vue) : dos du clavier, carte, puces, haut-parleurs, nappes
const boardArt = () => Art.print('lapboard', 232, 128, 7, (x,W,H) => { x.fillStyle = '#0f2a3a'; x.fillRect(0,0,W,H); const r = Art.rnd(77); x.lineCap = 'round';
  for (let i=0;i<210;i++) { let a = r()*W, b = r()*H; x.strokeStyle = `rgba(${r()<.5?'52,104,128':'34,74,94'},${.35+r()*.4})`; x.lineWidth = .16+r()*.22; x.beginPath(); x.moveTo(a,b); for (let k=0;k<4;k++) { const n = 3+r()*16, q = (r()*8|0)*PI/4; a += Math.cos(q)*n; b += Math.sin(q)*n; x.lineTo(a,b); } x.stroke(); }
  for (let i=0;i<520;i++) { x.fillStyle = r()<.4 ? 'rgba(205,176,96,.8)' : 'rgba(150,170,180,.5)'; x.beginPath(); x.arc(r()*W,r()*H,.18+r()*.26,0,7); x.fill(); }
  for (let i=0;i<150;i++) { x.fillStyle = '#b9bcc0'; const a = r()*W, b = r()*H, v = r()<.5; x.fillRect(a,b,v?.5:1.3,v?1.3:.5); } x.fillStyle = 'rgba(226,232,236,.75)'; for (let i=0;i<70;i++) { x.font = `500 1.5px ${F}`; x.fillText('RCUL'[r()*4|0]+(100+(r()*800|0)),r()*W,r()*H); } });
function guts() {
  const g = new THREE.Group(), b = new Batch();
  b.add(G.box(LAP.w-.005,LAP.d-.005,.0008), inside(), 0,0,-.1044); // dos du clavier
  for (let i=0;i<13;i++) b.add(G.box(LAP.w-.03,.0014,.0012), inside(), 0,-.097+i*.017,-.1036);
  for (const [x,y] of BOLTS) b.add(G.cyl(.0032,.0026,14), M.K.nickel, x,y,-.1026,PI/2); // plots de la carte mère
  const wire = tube(b);
  // antennes du Wi-Fi, nappes du pavé tactile et fil des haut-parleurs : ils s'arrêtent au bord de la carte, qui se retire
  wire([[.0515,-.1132,PCB+.0012],[.062,-.1143,PCB+.001],[.12,-.1145,PCB+.001]],M.K.cable); wire([[.0438,-.1132,PCB+.0012],[.034,-.1148,PCB+.001],[-.05,-.1152,PCB+.001]],M.K.cream);
  for (const [x,w] of [[-.02,.016],[.062,.009]]) b.add(G.box(w,.0119,.0003), kapton(), x,.0184,-.1013, 0,-.38);
  for (const s of [-1,1]) { b.add(G.rbox(.019,.074,.0078,.0024), black(), s*.1622,.062,-.0998); b.add(G.rbox(.0125,.026,.0008,.0003), mat('hp',{ color:'#2a2c30', roughness:.8 }), s*.1622,.079,-.0957); }
  wire([[-.158,.0245,PCB+.002],[-.15,.0155,PCB+.0012],[-.07,.0152,PCB+.0012],[-.05,.0148,PCB+.0012],[-.044,.0132,PCB+.0012]],M.K.cable2,.0008);
  // plots des vis du capot
  for (const [x,y] of CAPSCREWS) b.add(G.cyl(.0036,.0135,16), M.K.nickel, x,y,-.0957,PI/2);
  b.flush(g); return g;
}
const tube = b => (pts, m, rad=.0007) => b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => V(...q)),false,'centripetal'),26,rad,6), m);
// Carte mère : processeur soudé, supports de la barrette et du SSD, Wi-Fi. Dessinée dans la vue, puis ramenée autour de son ancre
export function lmb(id) {
  const g = new THREE.Group(), b = new Batch(), chip = M.K.chip, O = LAPANCHOR.lmb, wire = tube(b); b.push(-O.x,-O.y,-O.z);
  // carte : contourne le ventilateur
  const out = [[-.058,.0125],[.168,.0125],[.168,-.0985],[.1605,-.0985],[.1605,-.112],[-.052,-.112],[-.058,-.106]];
  b.add(once('lappcb', () => M.slab(out,.0012)), mat('pcb',{ color:'#0d2230', roughness:.5 }), 0,0,PCB-.0012);
  const face = once('lappcbtop', () => { const s = new THREE.ShapeGeometry(new THREE.Shape(out.map(([x,y]) => new THREE.Vector2(x,y)))), u = s.attributes.uv, q = s.attributes.position; for (let i=0;i<u.count;i++) u.setXY(i,(q.getX(i)+.06)/.232,(q.getY(i)+.114)/.128); return s; }); b.add(face, boardArt(), 0,0,PCB+.00012);
  // processeur soudé : support vert et puce miroir
  const [cx,cy] = CPU; b.add(G.box(.044,.026,.0008), mat('bga',{ color:'#1c4a35', roughness:.5 }), cx,cy,PCB+.0005); b.add(G.rbox(.0215,.0125,.0007,.0003), mat('die',{ color:'#5a6068', roughness:.12, metalness:.9 }), cx,cy,PCB+.0012); for (let i=0;i<8;i++) b.add(G.box(.0014,.0008,.0006), M.K.cream, cx-.018+(i%2)*.036,cy-.009+(i/2|0)*.006,PCB+.0012);
  // étage d'alimentation, puces, condensateurs
  for (let i=0;i<5;i++) { b.add(G.rbox(.0068,.0068,.003,.0006), M.K.ceramic, -.046+i*.0085,-.0205,PCB+.0016); b.add(G.box(.0046,.0052,.001), chip, -.046+i*.0085,-.013,PCB+.0006); }
  for (const [x,y,W,H] of [[.047,-.0225,.012,.012],[.0545,-.048,.009,.009],[-.036,-.075,.013,.011],[.012,-.078,.01,.007],[.15,-.05,.01,.01],[.153,-.03,.006,.006],[.035,-.0725,.006,.008],[-.0405,-.045,.007,.007],[.151,.002,.009,.006]]) { b.add(G.box(W,H,.0012), chip, x,y,PCB+.0007); for (let i=0;i<5;i++) for (const s of [-1,1]) b.add(G.box(W*.08,.001,.0004), M.K.steel, x+(i-2)*W*.18,y+s*(H/2+.0004),PCB+.0003); }
  const r = Art.rnd(31); for (let i=0;i<150;i++) { const x = -.05+r()*.21, y = -.108+r()*.116; if (Math.abs(x-cx)<.027 && Math.abs(y-cy)<.017 || x>.05 && x<.14 && y>-.087 || BOLTS.some(([a,c]) => Math.hypot(x-a,y-c) < .0065) || x>-.03 && x<.004 && y<-.092) continue; b.add(G.box(.0012+r()*.001,.0008,.0006), r()<.5?M.K.cream:chip, x,y,PCB+.0004, 0,0,(r()*2|0)*PI/2); }
  // support de la barrette : connecteur au fond, deux bras en métal
  const A = LAPANCHOR.lram; b.add(G.box(.0725,.0062,.0052), black(), A.x,A.y+.0165,PCB+.0026); for (const s of [-1,1]) { b.add(G.box(.0016,.026,.0034), M.K.steel, A.x+s*.0358,A.y+.0005,PCB+.0018); b.add(G.box(.0034,.0052,.0042), black(), A.x+s*.0362,A.y-.0125,PCB+.0021); } for (let i=0;i<60;i++) b.add(G.box(.00042,.0009,.0003), M.K.gold, A.x-.031+i*.00105,A.y+.013,PCB+.0036);
  // support du SSD et de la carte Wi-Fi
  const S = LAPANCHOR.ssd; b.add(G.box(.0055,.0225,.0036), M.K.slot, S.x+.0418,S.y,PCB+.0018); b.add(G.cyl(.0026,.0022,12), M.K.gold, S.x-.04,S.y,PCB+.0009,PI/2);
  b.add(G.box(.022,.016,.0009), mat('wifi',{ color:'#16331f', roughness:.5 }), .026,-.098,PCB+.0022); b.add(G.box(.0165,.0115,.0014), M.K.steel, .0245,-.098,PCB+.0032); for (const s of [-1,1]) b.add(G.cyl(.0012,.0012,10), M.K.gold, .0335,-.098+s*.0045,PCB+.0032,PI/2);
  wire([[.0335,-.0935,PCB+.004],[.046,-.1,PCB+.003],[.0512,-.1115,PCB+.0012]],M.K.cable); wire([[.0335,-.1025,PCB+.004],[.04,-.107,PCB+.0026],[.0436,-.1115,PCB+.0012]],M.K.cream);
  // connecteur de la carte graphique, le long de son bord du fond
  { const U = LAPANCHOR.lgpu; b.add(G.box(.05,.0046,.0062), black(), U.x,U.y+.0222,PCB+.0031); for (let i=0;i<40;i++) b.add(G.box(.0006,.0012,.0003), M.K.gold, U.x-.0228+i*.00117,U.y+.0205,PCB+.0063); }
  // prises des nappes, des haut-parleurs et de la batterie, pile
  b.add(G.box(.019,.0042,.0018), M.K.cream, -.02,.0092,PCB+.001); b.add(G.box(.016,.0015,.0003), kapton(), -.02,.0118,PCB+.0009); b.add(G.box(.0115,.004,.0016), black(), .062,.0092,PCB+.0009); b.add(G.box(.009,.0015,.0003), kapton(), .062,.0118,PCB+.0008); b.add(G.box(.0062,.0042,.002), M.K.cream, -.044,.0095,PCB+.0011);
  b.add(G.box(.018,.0055,.003), M.K.cream, .026,.0055,PCB+.0015); b.add(G.cyl(.0074,.0022,26), M.K.steel, .1535,-.012,PCB+.0012,PI/2);
  b.add(G.plane(.028,.0098), Art.decal(CATALOG[id].brand,20,7,{ color:'#c9d6de' }), -.013,-.1005,PCB+.0003); for (const [x,y] of BOLTS) b.add(G.cyl(.0044,.0004,20), M.K.gold, x,y,PCB+.0002,PI/2);
  b.pop(); b.flush(g); g.userData.screws = BOLTS.map(([x,y]) => V(x,y,PCB+.0006)); return g;
}
// ---------- Capot du dessous : grilles d'air, patins, étiquette. Repère : plaque à plat, dehors vers +z
export function cover(id) {
  const p = CATALOG[id], g = new THREE.Group(), b = new Batch(); b.add(once('lapcover', () => M.slab(rr(LAP.w-.0012,LAP.d-.0012,.0125),.0014,.0003,CAPSCREWS.map(([x,y]) => M.ring(x,y,.0026)))), shell(p.tone), 0,0,-.0007);
  for (let j=0;j<7;j++) for (let i=0;i<20;i++) b.add(G.box(.0046,.0017,.0002), M.K.hole, -.163+i*.0066,-.094+j*.0056,.00075); // prise d'air sous le ventilateur
  for (const y of [-.1115,.1]) b.add(G.rbox(y<0?.26:.2,.0062,.0024,.0011), M.K.rubber, 0,y,.0013);
  b.add(G.plane(.072,.03), Art.print('laptag'+id,72,30,10,(x,W,H) => { x.fillStyle = '#d9dbde'; x.fillRect(0,0,W,H); logo(x,p.brand,14,6.5,5,{ color:'#1b1d21' }); x.fillStyle = '#1b1d21'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = `700 4.6px ${F}`; x.fillText(p.name,4,14.5); x.font = `500 2.7px ${F}`; x.fillText('Entrée 20 V  3,25 A',4,19.5); x.fillText('N° de série 7C2-04581',4,23.2); const r = Art.rnd(id.length*13+7); let a = 42; while (a<67) { const n = .3+r()*.8; x.fillRect(a,17,n,8.5); a += n+.3+r()*.6; } }), .092,-.018,.00082);
  b.flush(g); g.userData.caps = CAPSCREWS.map(([x,y]) => { const s = M.screwModel(); s.scale.setScalar(.72); s.position.set(x,y,0); g.add(s); return s; }); return g;
}
export const capScrews = (panel, k) => panel.userData.caps.forEach((s,i) => { const f = clamp(k*4-i); s.position.z = f*.0035; s.rotation.z = -f*9; });

// ---------- Pièces qui se changent (repère de la vue, autour de leur ancre)
const at = (slot, L) => L.map(([x,y,z]) => V(x,y,z));
export function lbat(id) {
  const p = CATALOG[id], g = new THREE.Group(), b = new Batch(), W = .286, H = .078; b.add(once('lapbat', () => M.slab(rr(W,H,.004),.0092,.001)), black(), 0,0,0);
  for (let i=0;i<3;i++) b.add(G.rbox(.09,.069,.0012,.0005), mat('cell',{ color:'#1c1e22', roughness:.38, metalness:.15 }), (i-1)*.0935,0,.0094);
  b.add(G.plane(.082,.05), Art.print('lbat'+id,82,50,10,(x,W2,H2) => { x.fillStyle = '#e9eaec'; x.fillRect(0,0,W2,H2); logo(x,p.brand,20,9,7,{ color:'#17191d' }); x.fillStyle = '#17191d'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = `700 9px ${F}`; x.fillText(`${p.wh} Wh`,5,22); x.font = `500 3.6px ${F}`; x.fillText('Batterie lithium-ion rechargeable',5,30); x.fillText('15,4 V   4 680 mAh',5,34.6); x.fillStyle = '#c5402c'; x.fillRect(5,39,72,.6); x.fillText('Ne pas percer, plier ni chauffer.',5,43.6); x.strokeStyle = '#17191d'; x.lineWidth = .8; x.beginPath(); x.moveTo(66,12); x.lineTo(72,22); x.lineTo(60,22); x.closePath(); x.stroke(); x.fillStyle = '#17191d'; x.font = `700 6px ${F}`; x.fillText('!',65.2,19); }), 0,0,.01012);
  b.add(G.box(.02,.0045,.0026), M.K.cream, .026,-.0445,.0052); for (let i=0;i<5;i++) b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(.0195+i*.0032,-.0385,.0075),V(.0195+i*.0032,-.0425,.0082),V(.0195+i*.0032,-.0445,.0062)]),10,.0009,6), [M.K.cable,M.K.cable,mat('red',{ color:'#b32a22', roughness:.6 }),mat('red'),M.K.cable2][i], 0,0,0);
  const S = [[-.134,.0325],[.134,.0325],[.134,-.0325],[-.134,-.0325]]; for (const [x,y] of S) b.add(G.cyl(.0052,.0012,18), M.K.nickel, x,y,.0094,PI/2);
  b.flush(g); const A = LAPANCHOR.lbat; g.userData.screws = S.map(([x,y]) => V(A.x+x,A.y+y,A.z+.0112)); g.userData.hold = { x:[-.118,.118], y:0, z:.0104, w:H }; return g;
}
export function lfan(id) {
  const g = new THREE.Group(), b = new Batch(), A = LAPANCHOR.lfan, fx = -.058, fy = -.001, cx = CPU[0]-A.x, cy = CPU[1]-A.y, Z = -.0036, up = .0086;
  // boîtier plat du ventilateur : fond, tour, couvercle percé
  const R = rr(.078,.074,.006); b.add(once('lapfan0', () => M.slab(R,.001)), black(), fx,fy,Z); b.add(once('lapfan1', () => M.slab(R,.0098,0,[hole(rr(.0745,.0705,.005))])), black(), fx,fy,Z); b.add(once('lapfan2', () => M.slab(R,.0009,.0002,[M.ring(0,.002,.0275)])), black(), fx,fy,Z+.0098);
  // ailettes de sortie, contre la charnière
  for (let i=0;i<34;i++) b.add(G.box(.0006,.0125,.0086), M.K.copper, fx-.034+i*.00206,fy-.0435,Z+.0055); for (const z of [Z+.0011,Z+.0099]) b.add(G.box(.0705,.0125,.0005), M.K.copper, fx,fy-.0435,z);
  // caloducs aplatis : des ailettes à la plaque du processeur
  for (const [q,o] of [[0,0],[1,.0062]]) { const c = new THREE.CatmullRomCurve3([V(fx-.032,fy-.0415+o,0),V(fx+.03,fy-.0415+o,0),V(fx+.0465,fy-.034+o,0),V(cx-.03,cy-.008+o*1.6,0),V(cx-.012,cy-.003+o,0),V(cx+.014,cy-.003+o,0)]); const t = new THREE.TubeGeometry(c,60,.0036,12); t.scale(1,1,.62); b.add(t, M.K.copper, 0,0,.0052); }
  b.add(G.rbox(.034,.026,.0022,.0006), M.K.copper, cx,cy,.0021); const S = [[.0215,.0125],[.0215,-.0125],[-.0215,.0125],[-.0905-cx,.0355-cy]]; // plaque froide, ses bras et la patte du ventilateur
  for (const [x,y] of S.slice(0,3)) { b.push(cx,cy,.0014,0,0,Math.atan2(y,x)); b.add(G.box(.0155,.0052,.0009), M.K.steel, .0175,0,0); b.pop(); b.add(G.cyl(.0038,.0022,16), M.K.steel, cx+x,cy+y,.0014,PI/2); }
  b.add(G.box(.012,.009,.001), black(), cx+S[3][0]+.0012,cy+S[3][1]+.0005,.0008); b.add(G.cyl(.0038,.0022,16), M.K.steel, cx+S[3][0],cy+S[3][1],.0014,PI/2);
  b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(fx+.036,fy+.026,.003),V(fx+.046,fy+.034,.001),V(fx+.056,fy+.041,-.0005)]),14,.0011,6), M.K.cable, 0,0,0); b.add(G.box(.0062,.0048,.0024), M.K.cream, fx+.058,fy+.042,-.0004);
  b.flush(g);
  const rot = new THREE.Group(), q = new Batch(); q.add(G.cyl(.0135,.0074,30), mat('hub',{ color:'#1b1d20', roughness:.45 }), 0,0,.0042,PI/2); for (let i=0;i<37;i++) { q.push(0,0,.0042,0,0,i*2*PI/37); q.add(G.box(.0148,.00055,.0066), mat('pale',{ color:'#24272b', roughness:.42 }), .0202,0,0, 0,0,.42); q.pop(); } q.add(G.plane(.02,.02), Art.decal(CATALOG[id].brand,20,20,{ word:false, color:'#aeb4bd' }), 0,0,.00805); q.flush(rot); rot.position.set(fx,fy+.002,Z+.0008); g.add(rot);
  Object.assign(g.userData, { rotors:[rot], screws:S.map(([x,y]) => V(A.x+cx+x,A.y+cy+y,A.z+.0034)), hold:{ x:[-.084,.066], y:.004, z:.0062, w:.05 } }); void up; return g;
}
// Carte graphique : petite plaque posée au-dessus de la carte mère, enfoncée dans son connecteur, tenue par deux vis
export function lgpu(id) {
  const p = CATALOG[id], g = new THREE.Group(), b = new Batch(), A = LAPANCHOR.lgpu, W = .062, H = .042, S = [[-.0265,-.0168],[.0265,-.0168]], plate = mat('lg'+p.color,{ color:p.color, roughness:.36, metalness:.88 }), acc = mat('lga'+p.accent,{ color:p.accent, roughness:.4, metalness:.3 });
  b.add(once('lgpcb', () => M.slab([...rr(W,H,.0018)],.001,0,S.map(([x,y]) => M.ring(x,y,.0016)))), mat('lgb',{ color:'#101418', roughness:.5 }), 0,0,0);
  for (let i=0;i<40;i++) b.add(G.box(.0007,.003,.0002), M.K.gold, -.0228+i*.00117,.0192,.00108); // contacts dorés
  // mémoire autour de la puce, bobines d'alimentation, petits composants
  for (const [x,y] of [[-.0255,.0085],[-.0255,-.0035],[.0255,.0085],[.0255,-.0035]]) b.add(G.rbox(.0078,.0098,.0012,.0002), M.K.chip, x,y,.0016); for (let i=0;i<4;i++) b.add(G.rbox(.0052,.0046,.0022,.0004), M.K.ceramic, -.0098+i*.0065,-.0172,.0021);
  const r = Art.rnd(id.length*17+3); for (let i=0;i<34;i++) { const x = -.029+r()*.058, y = -.0195+r()*.036; if (Math.abs(x)<.0185 && y>-.0135 && y<.0165 || S.some(([a,c]) => Math.hypot(x-a,y-c)<.0045)) continue; b.add(G.box(.0011,.0007,.0005), r()<.5 ? M.K.cream : M.K.chip, x,y,.0012, 0,0,(r()*2|0)*PI/2); }
  // plaque de métal sur la puce : nom gravé, filet de couleur, quatre rivets
  b.add(G.rbox(.0355,.0285,.003,.0009), plate, 0,.0015,.0028); b.add(G.box(.0355,.0014,.0003), acc, 0,-.0098,.00432); for (const x of [-.0152,.0152]) for (const y of [-.0072,.0132]) b.add(G.cyl(.0012,.0004,12), M.K.nickel, x,y,.0044,PI/2);
  b.add(G.plane(.029,.0145), Art.print('lgart'+id,29,14.5,20,(x,w,h) => { x.clearRect(0,0,w,h); const ink = /^#[89a-f]/.test(p.color) ? '#17191d' : '#eef0f3'; logo(x,p.brand,w/2,4,3.6,{ color:ink }); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 5.4px ${F}`; x.fillText(p.name,w/2,10.4); }, { alpha:true, roughness:.45, metalness:.4 }), 0,.0036,.00436);
  for (const [x,y] of S) { b.add(G.cyl(.0036,.0003,18), M.K.gold, x,y,.00115,PI/2); b.add(G.cyl(.0026,.0062,14), M.K.nickel, x,y,-.0031,PI/2); } // pastilles et entretoises
  b.flush(g); g.userData.screws = S.map(([x,y]) => V(A.x+x,A.y+y,A.z+.0014)); return g;
}
// Barrette courte (67,6 × 30 mm), à plat, contacts vers le fond
export function lram(id) {
  const p = CATALOG[id], g = new THREE.Group(), b = new Batch(); b.add(once('sodimm', () => M.slab([[-.0338,-.015],[.0338,-.015],[.0338,.0148],[.0072,.0148],[.0072,.0108],[.0044,.0108],[.0044,.0148],[-.0338,.0148]],.001)), mat('sopcb',{ color:'#12301f', roughness:.5 }), 0,0,0);
  for (const s of [-1,1]) for (let i=0;i<4;i++) { b.add(G.rbox(.0128,.0098,.0011,.0002), M.K.chip, -.0232+i*.0152,-.0015,s>0?.0016:-.0006); } for (let i=0;i<58;i++) { const x = -.0318+i*.00112; if (x>.0036 && x<.008) continue; b.add(G.box(.0007,.0034,.0002), M.K.gold, x,.0128,.00105); }
  b.add(G.plane(.058,.0205), Art.print('so'+id,58,20.5,12,(x,W,H) => { const king = p.brand==='Kingstar'; x.fillStyle = king?'#f1f1ef':'#16181c'; x.fillRect(0,0,W,H); logo(x,p.brand,15,6.5,6,{ color:king?undefined:'#f0e04a' }); x.fillStyle = king?'#17191d':'#eef0f3'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = `700 5.6px ${F}`; x.fillText(`${p.gb} Go`,3.4,15); x.font = `500 2.9px ${F}`; x.fillText('SO-DIMM pour portable',18,15.2); }), 0,-.0036,.00225);
  b.flush(g); return g;
}

// ---------- Housse : le client l'apporte dedans, elle voyage ainsi dans tout le magasin
const CLOTH = { lap_silver:['#5a5f68','#2f3339','#d9763a'], lap_night:['#33425f','#1b2436','#d8b06a'], lap_black:['#33353a','#1a1b1e','#c23b32'], lap_royal:['#d9d2c2','#8f7440','#c9992f'] };
const cloth = c => once('cloth'+c, () => { const t = canvasTex(256,256,(x,W,H) => { x.fillStyle = c; x.fillRect(0,0,W,H); const r = Art.rnd(19); for (let i=0;i<256;i+=4) for (let j=0;j<256;j+=4) { const o = ((i+j)/4)%2; x.fillStyle = o ? `rgba(255,255,255,${.03+r()*.06})` : `rgba(0,0,0,${.06+r()*.1})`; x.fillRect(i,j,4,4); } for (let i=0;i<900;i++) { x.fillStyle = `rgba(255,255,255,${r()*.12})`; x.fillRect(r()*W,r()*H,5,1); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; const m = new THREE.MeshStandardMaterial({ map:t, roughness:.95 }); m.userData.scale = .05; return m; });
function bag(id) {
  const [c0,c1,c2] = CLOTH[id] || CLOTH.lap_black, g = new THREE.Group(), b = new Batch(), W = .424, H = .286, T = .056, y = -.243+H/2, main = cloth(c0), trim = cloth(c1), zip = mat('zip',{ color:'#8d9198', roughness:.35, metalness:.9 }), pull = mat('pull'+c2,{ color:c2, roughness:.6 });
  for (const s of [-1,1]) b.add(once('bagface', () => M.slab(rr(W-.008,H,.026,8),.012,.0052)), main, 0,y,s>0 ? T/2-.012 : -T/2);
  // tour rembourré : côtés et fond, ouvert en haut
  for (const s of [-1,1]) b.add(G.rbox(.016,H-.03,T-.004,.0075,3), trim, s*(W/2-.0085),y-.002,0); b.add(G.rbox(W-.03,.016,T-.004,.0075,3), trim, 0,-.243+.0085,0); b.add(G.box(W-.03,H-.03,.001), mat('dedans',{ color:'#0b0c0e', roughness:1 }), 0,y-.012,-T/2+.0135);
  // poche de devant : sa fermeture, sa tirette, une couture
  b.add(once('bagpocket', () => M.slab(rr(W-.05,.17,.018,8),.0085,.0036)), main, 0,-.146,T/2-.0045); b.add(G.box(W-.09,.0044,.0016), zip, 0,-.0748,T/2+.0042); for (let i=0;i<54;i++) b.add(G.box(.0022,.0062,.0014), zip, -.164+i*.0062,-.0748,T/2+.0046); b.add(G.rbox(.0075,.012,.0032,.001), zip, .148,-.077,T/2+.006); b.add(G.rbox(.0065,.026,.0024,.001), pull, .148,-.095,T/2+.0062);
  b.add(G.rbox(.052,.02,.0018,.0006), trim, -.13,-.196,T/2+.0046); b.add(G.box(.034,.0022,.0006), pull, -.13,-.196,T/2+.0058);
  for (const s of [-1,1]) b.add(G.box(W-.05,.0012,.0006), trim, 0,-.243+H-.012,s*(T/2+.0002));
  b.flush(g); return g;
}

// ---------- Poussière : ventilateur et ailettes
export const LAPDUST = { lapfan:'Ventilateur', lapfins:'Ailettes' };
export const lapFaces = (b, z) => !b.parts.lfan ? [] : z==='lapfan' ? [[-.118,-.059,-.0905,'z',.06,.06,6],[-.02,-.03,-.0935,'z',.07,.04,2]] : [[-.118,-.1045,-.0913,'z',.07,.013,4],[-.05,-.098,-.0913,'z',.05,.02,2]];

// ---------- L'image à l'écran du portable
function paintScreen(x, W, H, kind, d) {
  const bg = c => { x.fillStyle = c; x.fillRect(0,0,W,H); }, tx = (s,a,b,z,c='#fff',al='center',w=600) => { x.fillStyle = c; x.textAlign = al; x.textBaseline = 'middle'; x.font = `${w} ${z}px ${F}`; x.fillText(s,a,b); }, bar = (a,b,w,h,k,c) => { x.fillStyle = 'rgba(255,255,255,.16)'; x.beginPath(); x.roundRect(a,b,w,h,h/2); x.fill(); x.fillStyle = c; x.beginPath(); x.roundRect(a,b,Math.max(h,w*clamp(k)),h,h/2); x.fill(); };
  if (kind==='logo') { bg('#05060a'); x.globalAlpha = clamp((d.k??1)*2.2); logo(x,d.brand,W/2,H/2-40,170,{ word:false }); logo(x,d.brand,W/2,H/2+110,70,{ mark:false }); x.globalAlpha = 1; }
  else if (kind==='boot') { bg('#1530c8'); tx('REBOOT',W/2,H/2-20,150,'#fff','center',700); bar(W/2-170,H/2+90,340,10,d.k,'#fff'); }
  else if (kind==='nodisk') { bg('#0a0b0f'); tx('Aucun disque trouvé',W/2,H/2-30,72); tx('Le système ne peut pas démarrer.',W/2,H/2+40,36,'#a9b0bf','center',500); tx('NO BOOT DEVICE',W/2,H-60,28,'#6d7484','center',500); }
  else { // bureau : température en direct, batterie
    const g = x.createLinearGradient(0,0,W,H); g.addColorStop(0,'#101b46'); g.addColorStop(.6,'#2a3f9c'); g.addColorStop(1,'#6f4aa8'); x.fillStyle = g; x.fillRect(0,0,W,H); const hot = d.temp>=90, c = hot ? '#ff7a5c' : d.temp>=75 ? '#ffc861' : '#8fe0a5';
    x.fillStyle = 'rgba(8,11,26,.72)'; x.beginPath(); x.roundRect(70,70,W-140,H-190,28); x.fill(); tx(kind==='ok' ? 'Tout va bien' : 'Test en cours',110,132,52,'#fff','left',700); if (kind!=='ok') bar(W-430,126,320,14,d.k,'#8fb2ff'); tx('Processeur',110,214,32,'#aeb8d6','left',500); tx(`${d.temp} °C`,110,292,112,c,'left',700); if (hot) tx('Trop chaud',110,374,38,c,'left',600);
    const L = d.curve || [], X0 = 440, Y0 = 392, GW = W-110-X0, GH = 190; x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 2; for (let i=0;i<4;i++) { x.beginPath(); x.moveTo(X0,Y0-i*GH/3); x.lineTo(X0+GW,Y0-i*GH/3); x.stroke(); } x.strokeStyle = c; x.lineWidth = 7; x.lineJoin = x.lineCap = 'round'; x.beginPath(); L.forEach((t,i) => x[i?'lineTo':'moveTo'](X0+GW*i/60,Y0-GH*clamp((t-30)/80))); x.stroke();
    x.fillStyle = 'rgba(8,11,26,.85)'; x.fillRect(0,H-64,W,64); x.fillStyle = '#4f6bff'; x.beginPath(); x.roundRect(20,H-50,36,36,8); x.fill(); x.strokeStyle = '#dfe6ff'; x.lineWidth = 3; x.strokeRect(W-94,H-43,46,22); x.fillStyle = '#dfe6ff'; x.fillRect(W-46,H-37,5,10); x.fillStyle = '#8fe0a5'; x.fillRect(W-90,H-39,38*(d.bat??.86),14); tx(`${Math.round((d.bat??.86)*100)} %`,W-108,H-31,28,'#dfe6ff','right',600);
    if (d.glitch) { const r = Art.rnd(1+(d.glitch*997|0)); for (let i=0;i<60;i++) { x.fillStyle = ['#ff2bd6','#2bff6a','#2bd9ff','#ffe92b'][r()*4|0]; x.fillRect((r()*32|0)*32,(r()*20|0)*32,32+(r()*3|0)*32,32); } } }
}

export class LapView extends THREE.Group {
  constructor(b) {
    super(); this.lap = true; this.caseInfo = CATALOG[b.caseId]; this.anchors = LAPANCHOR; this.tone = null; this.led = new THREE.MeshStandardMaterial(); this.parts = {}; this.screws = {}; this.cables = {}; this.speed = this.target = 0; this.phi = PI; this.lidK = 0;
    this.screenMat = new THREE.MeshStandardMaterial({ color:'#07080a', roughness:.16, emissive:'#fff', emissiveIntensity:0 }); this.box = body(b.caseId,this.screenMat); this.add(this.box);
    this.inner = guts(); this.inner.rotation.x = PI; this.inner.position.z = UPSIDE; this.box.add(this.inner); // écrit dans la vue, porté par le corps
    this.lidOff = cover(b.caseId); this.lidOff.position.z = PLATE; this.inner.add(this.lidOff);
    this.panel = cover(b.caseId); this.panel.position.z = PLATE; this.add(this.panel); this.bag = bag(b.caseId); this.add(this.bag);
    this.sync(b); this.rest(1); this.cover(true);
  }
  get tagAt() { return TAG; }
  // 1 : dans sa housse, debout. 0 : sorti, à l'envers sur l'établi (la housse est placée par l'établi)
  rest(k) { this.phi = PI; this.box.rotation.set(PI,0,0); this.box.position.set(0,k ? BAG0.y : 0,k ? 0 : UPSIDE); this.lid(0); if (k) { this.bag.position.set(0,0,0); this.bag.quaternion.identity(); this.bag.scale.set(1,1,1); } }
  // Posé, retourné : f va de π (à l'envers) à 0 (à l'endroit), en roulant au-dessus de la table
  roll(f) { this.phi = f; this.box.rotation.set(f,0,0); this.box.position.set(0,0,UPRIGHT+(UPSIDE-UPRIGHT)*f/PI+Math.abs(Math.sin(f))*.118); }
  lid(k) { this.lidK = k; this.box.userData.lid.rotation.x = LAP.open*k; }
  // Capot en place (il suit le corps) ou libre, tenu par l'établi. L'intérieur ne se dessine que capot retiré
  cover(on) { this.shut = on; this.lidOff.visible = on; this.panel.visible = !on; this.inner.children.forEach(o => { if (o!==this.lidOff) o.visible = !on; }); for (const o of [...Object.values(this.parts),...Object.values(this.screws).flat(),this.dust]) if (o) o.visible = !on; }
  // Pour une photo : ouvert sur une table, ou intérieur visible de face
  display(inside) { this.bag.visible = false; if (inside) { this.box.position.set(0,0,UPSIDE); this.cover(false); this.panel.visible = false; } else { this.cover(true); this.box.rotation.set(-PI/2,0,0); this.box.position.set(0,-.09,.03); this.lid(.92); } return this; }
  // En vente : ouvert et allumé, posé devant le client. Les pieds touchent la planche (y = −0,243)
  expo() { this.bag.visible = false; this.cover(true); this.box.rotation.set(-PI/2,0,0); this.box.position.set(0,-.2305,.012); this.lid(.9); this.show('logo',{ k:1 }); return this; }
  get look() { return `${this.phi.toFixed(2)}|${this.shut}|${this.lidK.toFixed(1)}`; } // ce qui change le relief sous les bras
  make(slot, id) { const o = slot==='paste' ? M.paste() : M.buildPart(slot,id,this.led); if (slot==='paste') o.scale.setScalar(.62); o.position.copy(LAPANCHOR[slot]); o.userData.id = id; if (slot==='ssd') { const A = LAPANCHOR.ssd; o.userData.screws = [V(A.x-.0412,A.y,A.z+.002)]; } return o; }
  put(slot, id) { scrap(this.drop(slot)); const o = this.make(slot,id); o.visible = !this.shut; this.parts[slot] = o; this.add(o); return o; }
  drop(slot) { const o = this.parts[slot]; if (o) { this.remove(o); delete this.parts[slot]; } this.unscrew(slot); return o; }
  screwAt(slot, i) { const s = M.screwModel(); s.scale.setScalar(.8); s.position.copy(this.parts[slot].userData.screws[i]); s.visible = !this.shut; (this.screws[slot] ??= []).push(s); this.add(s); return s; }
  unscrew(slot) { this.screws[slot]?.forEach(s => this.remove(s)); delete this.screws[slot]; }
  // Barrette mal enfoncée : elle remonte du côté libre
  loose(slot, k=1) { const o = this.parts[slot]; if (slot!=='lram' || !o) return; o.position.copy(LAPANCHOR.lram).add(V(0,-.0022*k,.0022*k)); o.rotation.x = -.15*k; }
  setDust(b) {
    if (!(b.dust > 0) || !b.parts.lfan) { scrap(this.dust); this.dust = null; return; } if (!this.dust) { this.add(this.dust = M.dustModel(b,LAPDUST,lapFaces)); this.dust.visible = !this.shut; }
    const Z = this.dust.userData.zones, left = z => 1-(b.blown?.[z]||0), rest = Object.keys(Z).reduce((n,z) => n+left(z),0), level = rest > .01 ? Math.min(1,b.dust*Object.keys(Z).length/rest) : 0; for (const z in Z) M.setDustZone(Z[z],level*left(z));
  }
  sync(b) { for (const s in b.parts) { this.put(s,b.parts[s].id); if (b.parts[s].secured) (this.parts[s].userData.screws||[]).forEach((_,i) => this.screwAt(s,i)); if (b.parts[s].loose) this.loose(s); } if (b.paste) this.put('paste'); this.setDust(b); }
  show(kind, d={}) { // écran : 'off' ou une image
    const m = this.screenMat, on = kind!=='off'; this.box.userData.ledMat.emissiveIntensity = on || d.led ? 2.4 : 0; if (!on) { m.emissiveIntensity = 0; m.emissiveMap = null; m.needsUpdate = true; this.tx?.dispose(); /* éteint : son image quitte la carte graphique (elle y restait après chaque portable rangé) ; rallumé, elle repart */ return; }
    if (!this.cv) { this.cv = document.createElement('canvas'); this.cv.width = 1024; this.cv.height = 640; this.tx = new THREE.CanvasTexture(this.cv); this.tx.colorSpace = THREE.SRGBColorSpace; this.tx.anisotropy = 8; } paintScreen(this.cv.getContext('2d'),1024,640,kind,{ brand:this.caseInfo.brand, ...d }); this.tx.needsUpdate = true; if (m.emissiveMap!==this.tx) { m.emissiveMap = this.tx; m.needsUpdate = true; } m.emissiveIntensity = 1.05;
  }
  // Même langage que PCView : sans objet ici
  hookup() {} dress() { return null; } carry() {} uncable() {} cable() {} portPos() { return V(0,0,0); } standby() {} lamps() {}
  run(on, b, level=1) { this.target = on && !b?.parts.lfan?.bad ? level : 0; }
  update(dt) { this.speed += (this.target-this.speed)*Math.min(1,dt*1.8); if (this.speed > .004) this.parts.lfan?.userData.rotors.forEach(r => r.rotation.z -= this.speed*dt*30); }
}
const TAG = V(.1,-.155,.0355);
// Modèle seul, pour la vignette et la vue rapprochée
export const laptop = id => new LapView({ caseId:id, parts:{} }).display(false);
export const BAGTAG = TAG, OPENTAG = V(.12,-.198,.128); // où se colle le post-it : sur la housse, ou debout devant le portable ouvert
