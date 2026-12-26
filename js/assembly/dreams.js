// Les PC de rêve : cinq machines uniques, à regarder seulement. Même mètre que les vraies pièces.
// Ajouter un PC : une entrée dans DREAMS avec `make(kit)`, qui rend tick(t, dt).
import * as THREE from 'three';
import { Batch, G } from '../world/batch.js';
import * as M from './models.js';
import { fanUnit, bent, wet, SKIN } from './elite.js';
import { glassy } from './art.js';

const PI = Math.PI, V = (x,y,z) => new THREE.Vector3(x,y,z), grp = () => new THREE.Group();
const std = (color, roughness=.4, metalness=0, x={}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...x });
const cache = {}, once = (k,f) => cache[k] ??= f();
const mats = {
  base:() => once('base', () => std('#0b0c10',.5,.2)),
  gun:() => once('gun', () => std('#2b2f37',.34,.85)), pearl:() => once('pearl', () => std('#dfe3e9',.28,.15)), black:() => once('black', () => std('#0c0d11',.22,.5)), gold:() => once('gold', () => std('#d9a63f',.46,1)), brass:() => once('brass', () => std('#b98a45',.42,1)),
  red:() => once('red', () => std('#a50d1a',.22,.55)), carbon:() => once('carbon', () => std('#15171b',.45,.35)), chrome:() => once('chrome', () => std('#c4c9d0',.3,1)), jade:() => once('jade', () => std('#0c6a4e',.42,.45)), jade2:() => once('jade2', () => std('#1fa67f',.4,.45)),
};
const tube = (path, r, seg=14, n) => new THREE.TubeGeometry(path, n || Math.max(20, Math.ceil(path.getLength()/.005)), r, seg);
const curve = (pts, closed=false) => new THREE.CatmullRomCurve3(pts.map(p => V(...p)), closed, 'centripetal');
const poly = (pts, depth, bevel=.002) => M.slab(pts, depth, bevel);
// Peau tendue entre des ovales : [x, demi-largeur, haut, bas]. Sert aux têtes et aux carlingues.
function loft(S, seg=28) {
  const p = [], ix = [], ring = seg+1; S.forEach(([x,w,yt,yb]) => { for (let i=0;i<=seg;i++) { const a = i/seg*PI*2, c = Math.cos(a), s = Math.sin(a), k = .86; p.push(x, (yt+yb)/2+Math.sign(s)*Math.pow(Math.abs(s),k)*(yt-yb)/2, Math.sign(c)*Math.pow(Math.abs(c),k)*w); } });
  for (let j=0;j<S.length-1;j++) for (let i=0;i<seg;i++) { const a = j*ring+i, b = a+ring; ix.push(a,b,a+1, a+1,b,b+1); }
  for (const [j,f] of [[0,1],[S.length-1,-1]]) { const c = p.length/3, [x,,yt,yb] = S[j]; p.push(x,(yt+yb)/2,0); for (let i=0;i<seg;i++) f>0 ? ix.push(c,j*ring+i,j*ring+i+1) : ix.push(c,j*ring+i+1,j*ring+i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p,3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length/3*2),2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const taper = (path, r0, r1, seg=10, n=40) => { const g = tube(path, 1, seg, n), F = path.computeFrenetFrames(n), p = g.attributes.position, c = V(0,0,0), v = V(0,0,0); for (let i=0;i<=n;i++) { path.getPointAt(i/n, c); const r = r0+(r1-r0)*i/n; for (let j=0;j<=seg;j++) { const k = i*(seg+1)+j; v.fromBufferAttribute(p,k).sub(c).setLength(Math.max(1e-4,r)).add(c); p.setXYZ(k,v.x,v.y,v.z); } } g.computeVertexNormals(); return g; };

// Trousse commune : lumière, liquide, halo, cœur du PC
function kit(tone, liquid=tone) {
  const g = grp(), led = std(new THREE.Color(tone).multiplyScalar(.3),.35,0,{ emissive:tone, emissiveIntensity:1.9 }), rotors = [];
  const liq = wet(std(new THREE.Color(liquid).multiplyScalar(.4),.08,.2,{ emissive:liquid, emissiveIntensity:.75 })), glass = glassy(std('#dcecf6',.04,.1,{ transparent:true, opacity:.13, depthWrite:false, side:2 }));
  const k = { g, led, rotors, liq, glass, tone, b:new Batch(),
    fan(o, parent=g, b=k.b) { fanUnit(b, parent, rotors, { size:.12, skin:SKIN.pano_b, led, ...o }); },
    // Lueur douce, toujours tournée vers nous
    glow(x,y,z,s,color=tone,o=.5,fond=false) { const m = new THREE.SpriteMaterial({ map:glowTex(), color, transparent:true, opacity:o, depthWrite:false, blending:THREE.AdditiveBlending }), q = new THREE.Sprite(m); q.position.set(x,y,z); q.scale.setScalar(s); g.add(q);
      // halo d'ambiance : toujours derrière le PC, à la même taille à l'écran ; au milieu, il coupait la carte mère d'un trait net
      if (fond) { const p = V(0,0,0), e = V(0,0,0); q.renderOrder = -1; q.onBeforeRender = (r,sc,cam) => { p.copy(q.position).applyMatrix4(q.parent.matrixWorld); e.setFromMatrixPosition(cam.matrixWorld); const d = p.distanceTo(e), f = (d+.75)/Math.max(d,.05); p.sub(e).multiplyScalar(f).add(e); q.matrixWorld.makeScale(s*f,s*f,s*f).setPosition(p); }; }
      return q; },
    // Carte mère, bloc à eau, mémoire et carte graphique, comme dans un vrai PC. Centrés sur la carte mère.
    core({ board='azuro_x870', gpu='nvidor_80', metal=M.K.nickel, dy=0 }={}) {
      const c = grp(), o = M.BC, put = (slot,id) => { const p = M.buildPart(slot,id,led); p.position.copy(M.ANCHOR[slot]).sub(o); c.add(p); return p; };
      put('motherboard',board); put('ram','corsaro_d5x'); put('ssd','sumsang_4t'); let gp = null; if (gpu) { gp = put('gpu',gpu); gp.position.y += dy; rotors.push(...(gp.userData.rotors||[])); }
      const A = M.ANCHOR.cooler.clone().sub(o), b = new Batch(); b.add(G.rbox(.074,.074,.012,.005), metal, A.x,A.y,A.z+.008); b.add(G.rbox(.058,.058,.003,.001), liq, A.x,A.y,A.z+.016); for (let i=0;i<9;i++) b.add(G.box(.052,.0016,.0026), M.K.copper, A.x,A.y-.02+i*.005,A.z+.0186); b.add(G.rbox(.064,.064,.014,.005), glass, A.x,A.y,A.z+.024);
      for (const s of [-1,1]) b.add(G.box(.05,.0024,.002), led, A.x,A.y+s*.0335,A.z+.0165); b.flush(c);
      k.block = [A.x,A.y,A.z+.032]; g.add(c); return c;
    },
    pipe(pts, r=.0075, metal=M.K.nickel, b=k.b) { const P = bent(pts,.022); b.add(tube(P,r), liq); for (const [a,c] of [[pts[0],pts[1]],[pts.at(-1),pts.at(-2)]]) { const d = V(...c).sub(V(...a)).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d)), m = V(...a).addScaledVector(d,.008); b.add(G.cyl(r*1.5,.016,20), metal, m.x,m.y,m.z, e.x,e.y,e.z); } },
  };
  return k;
}
const glowTex = () => once('glow', () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64,64,0,64,64,64); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.25,'rgba(255,255,255,.42)'); g.addColorStop(.6,'rgba(255,255,255,.08)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0,0,128,128); return new THREE.CanvasTexture(c); });
const flameTex = () => once('flame', () => { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0,0,0,64); g.addColorStop(0,'#000'); g.addColorStop(.6,'#666'); g.addColorStop(1,'#fff'); x.fillStyle = g; x.fillRect(0,0,4,64); return new THREE.CanvasTexture(c); });
const arc = (r0,r1,a0,a1,d) => { const s = new THREE.Shape(); s.absarc(0,0,r1,a0,a1,false); s.absarc(0,0,r0,a1,a0,true); return new THREE.ExtrudeGeometry(s,{ depth:d, bevelEnabled:true, bevelSize:.0015, bevelThickness:.0015, bevelSegments:1, curveSegments:16 }).translate(0,0,-d/2); };

// ---------- 1. Réacteur : dix ventilateurs en couronne, deux anneaux qui tournent autour
function reacteur(k) {
  const { b, g, led, liq } = k, R = .305, gun = mats.gun(), pearl = mats.pearl();
  for (let i=0;i<10;i++) { const a = i*PI/5+PI/10; const h = grp(), hb = new Batch(); h.position.set(Math.cos(a)*R,Math.sin(a)*R,0); h.rotation.z = a-PI/2; g.add(h); k.fan({ x:0,y:0,z:0, skin:SKIN.pano_w }, h, hb); hb.flush(h); }
  for (let i=0;i<10;i++) { const a = i*PI/5; b.add(arc(.232,.243,a+.03,a+PI/5-.03,.05), gun); b.add(arc(.368,.392,a+.04,a+PI/5-.04,.062), i%2 ? pearl : gun); b.add(arc(.3935,.3965,a+.09,a+PI/5-.09,.02), led);
    b.push(Math.cos(a)*.308,Math.sin(a)*.308,0,0,0,a); b.add(G.rbox(.135,.02,.036,.004), gun); b.add(G.box(.09,.0035,.004), led, 0,0,.019); b.pop(); }
  b.add(G.tor(.2235,.0075,120), liq, 0,0,.012); b.add(G.tor(.2235,.0075,120), liq, 0,0,-.02);
  for (let i=0;i<20;i++) { const a = i*PI/10; b.push(Math.cos(a)*.2235,Math.sin(a)*.2235,-.004,0,0,a); b.add(G.rbox(.02,.008,.05,.002), M.K.nickel); b.pop(); }
  // support du cœur
  for (const a of [.62,PI-.62,PI+.62,-.62]) { b.push(Math.cos(a)*.195,Math.sin(a)*.195,-.0345,0,0,a); b.add(G.rbox(.13,.022,.01,.003), gun); b.add(G.cyl(.006,.022,16), M.K.nickel, -.05,0,.0095, PI/2); b.add(G.rbox(.016,.02,.022,.002), gun, .055,0,.0105); b.pop(); } // quatre bras : plaque d'un côté, couronne de l'autre, derrière les tubes b.add(G.rbox(.26,.32,.006,.003), gun, 0,0,-.016);
  const c = k.core({ gpu:'nvidor_80i' }); c.position.set(-.007,0,-.006); const [bx,y,z] = k.block, x = bx-.007; // la carte graphique passe à l'intérieur de l'anneau de liquide
  k.pipe([[x-.016,y,z],[x-.016,y,.075],[x-.016,.19,.075],[-.09,.19,.075],[-.09,.205,.012]]); k.pipe([[x+.016,y,z],[x+.016,y,.075],[.11,y,.075],[.11,.172,.075],[.135,.178,.012]]);
  // fourche : elle tient l'axe horizontal, les deux anneaux tournent dessus
  for (const s of [-1,1]) { b.add(G.cyl(.0105,.13,24), M.K.nickel, s*.455,0,0, 0,0,PI/2); b.add(G.cyl(.03,.024,36), gun, s*.522,0,0, 0,0,PI/2); b.add(G.tor(.022,.0022,40), led, s*.5355,0,0, 0,PI/2,0); b.add(taper(curve([[s*.522,-.01,0],[s*.545,-.2,0],[s*.45,-.42,0],[s*.24,-.55,0]]),.017,.024,16), gun); b.add(taper(curve([[s*.541,-.06,0],[s*.565,-.2,0],[s*.47,-.42,0],[s*.27,-.54,0]]),.0028,.0028,8), led); }
  b.add(G.cyl(.34,.024,72,.31), mats.base(), 0,-.565,0); b.add(G.tor(.308,.0024,90), led, 0,-.552,0, PI/2); b.add(G.tor(.16,.0016,70), led, 0,-.5525,0, PI/2);
  // cardans
  const rings = [[.445,.0085,.22],[.478,.0065,-.16]].map(([r,t,v],i) => { const h = grp(), rb = new Batch(); rb.add(G.tor(r,t,140), i ? M.K.nickel : gun); rb.add(G.tor(r-t*1.05,.0022,140), led); for (let n=0;n<4;n++) { const a = n*PI/2; rb.add(G.sph(t*2.1,18), i ? gun : pearl, Math.cos(a)*r,Math.sin(a)*r,0); } rb.flush(h); g.add(h); return { h, v }; });
  k.glow(0,0,-.05,1.15,k.tone,.34,true);
  return t => { rings[0].h.rotation.x = .1+t*.42; rings[1].h.rotation.x = -.05-t*.27; };
}

// ---------- 2. Abysse : un PC qui tourne sous l'eau, au milieu des poissons
function abysse(k) {
  const { b, g, led } = k, brass = mats.brass(), R = .235, y0 = -.27, H = .56; let sd = 7; const rnd = () => (sd = sd*16807%2147483647)/2147483647;
  const base = (y,s) => { b.add(G.cyl(R+.026,.05,72,R+.012), brass, 0,y-s*.025,0, s<0?PI:0); b.add(G.tor(R+.014,.007,90), brass, 0,y,0,PI/2); for (let i=0;i<20;i++) { const a = i*PI/10; b.add(G.sph(.0075,12), M.K.nickel, Math.cos(a)*(R+.021),y-s*.025,Math.sin(a)*(R+.021)); } b.add(G.tor(R-.002,.0028,90), led, 0,y+s*.004,0,PI/2); };
  base(y0,1); base(y0+H,-1);
  for (let i=0;i<4;i++) { const a = PI/4+i*PI/2; b.add(G.cyl(.0085,H,16), brass, Math.cos(a)*(R+.012),y0+H/2,Math.sin(a)*(R+.012)); for (const f of [.02,.98]) b.add(G.cyl(.015,.022,20), brass, Math.cos(a)*(R+.012),y0+H*f,Math.sin(a)*(R+.012)); }
  for (const s of [-1,1]) for (const q of [-1,1]) b.add(taper(curve([[s*.15,y0-.045,q*.12],[s*.2,y0-.075,q*.16],[s*.2,y0-.115,q*.17]]),.017,.011,14), brass);
  // coupole
  b.add(G.cyl(.11,.05,48,.075), brass, 0,y0+H+.07,0); b.add(G.tor(.085,.012,48), brass, 0,y0+H+.1,0,PI/2); b.add(new THREE.SphereGeometry(.076,36,16,0,PI*2,0,PI/2), k.liq, 0,y0+H+.098,0);
  // sable, rochers, coraux
  const sand = once('sand', () => std('#cdb98d',.95)); b.add(new THREE.SphereGeometry(R-.006,48,12,0,PI*2,0,PI/2).scale(1,.13,1), sand, 0,y0+.004,0); const rock = once('rock', () => std('#3d4650',.9));
  for (let i=0;i<13;i++) { const a = rnd()*7, r = .1+rnd()*.1, s = .012+rnd()*.024; b.add(new THREE.DodecahedronGeometry(s,1), rock, Math.cos(a)*r,y0+.022,Math.sin(a)*r, a,a*2,0); }
  const branch = (m,p,d,l,r,n) => { const e = p.clone().addScaledVector(d,l), mid = p.clone().lerp(e,.5).add(V((rnd()-.5)*l*.3,0,(rnd()-.5)*l*.3)); b.add(taper(new THREE.CatmullRomCurve3([p,mid,e]),r,r*.62,8,8), m); if (n) for (let i=0;i<2+(rnd()>.6?1:0);i++) branch(m,e,d.clone().add(V((rnd()-.5)*1.3,.25,(rnd()-.5)*1.3)).normalize(),l*.74,r*.64,n-1); else b.add(G.sph(r*.95,8), m, e.x,e.y,e.z); };
  for (const [x,z,c,l] of [[.13,.12,'#ff5e7e',.045],[-.15,.1,'#ff9a3c',.04],[-.06,.18,'#c15cff',.03],[.18,-.02,'#ffd34d',.032],[.03,.19,'#ff5e7e',.022]]) { const m = once('coral'+c, () => std(c,.55,0,{ emissive:c, emissiveIntensity:.35 })); for (let i=0;i<2;i++) branch(m,V(x+i*.016,y0+.02,z),V((i-.5)*.5,1,(rnd()-.5)*.3).normalize(),l*.82,.006,3); }
  // algues qui ondulent
  const weeds = []; const wm = once('weed', () => std('#2fd07a',.5,0,{ emissive:'#0c8a4a', emissiveIntensity:.5, side:2 })); for (let i=0;i<9;i++) { const a = 2.6+i*.42+rnd()*.2, r = .15+rnd()*.05, h = .05+rnd()*.055, m = new THREE.Mesh(new THREE.PlaneGeometry(.014,h,1,14).translate(0,h/2,0), wm); m.position.set(Math.cos(a)*r,y0+.02,Math.sin(a)*r); m.rotation.y = a; m.userData = { o:m.geometry.attributes.position.array.slice(), p:rnd()*7 }; g.add(m); weeds.push(m); }
  const c = k.core({ gpu:'amdor_78' }); c.position.set(-.012,.03,-.04); b.add(G.rbox(.262,.325,.008,.003), brass, -.012,.03,-.05); b.add(G.cyl(.012,.16,16), brass, 0,y0+.06,-.06);
  const [x,y,z] = k.block, X = x-.012, Y = y+.03, Z = z-.04; k.pipe([[X-.016,Y,Z],[X-.016,Y,.055],[X-.016,y0+H,.055]],.007,brass); k.pipe([[X+.016,Y,Z],[X+.016,Y,.055],[X+.045,Y,.055],[X+.045,y0+H,.055]],.007,brass);
  // bulles, méduses, poissons
  const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8), std('#e8fbff',.05,.1,{ transparent:true, opacity:.5, depthWrite:false }), 70), bs = Array.from({ length:70 }, () => ({ a:rnd()*7, r:.03+rnd()*.17, s:.0012+rnd()*rnd()*.005, v:.05+rnd()*.07, p:rnd() })), O = new THREE.Object3D(); bub.frustumCulled = false; g.add(bub);
  const jm = std('#bff4ff',.2,0,{ emissive:'#37c8ff', emissiveIntensity:.7, transparent:true, opacity:.55, side:2, depthWrite:false }), jelly = [[-.09,.2,.1,.032],[.13,.19,.08,.025],[.05,-.085,.14,.02]].map(([X,Y,Z,s],i) => { const h = grp(); h.add(new THREE.Mesh(new THREE.SphereGeometry(s,28,14,0,PI*2,0,PI*.56),jm)); const L = new Batch(); for (let n=0;n<9;n++) { const a = n*PI*2/9; L.add(taper(curve([[Math.cos(a)*s*.7,0,Math.sin(a)*s*.7],[Math.cos(a+.4)*s*.5,-s*1.3,Math.sin(a+.4)*s*.5],[Math.cos(a)*s*.7,-s*2.8,Math.sin(a)*s*.7]]),s*.045,s*.01,5,14), jm); } L.flush(h); h.position.set(X,Y,Z); g.add(h); return { h, Y, p:i*2.1 }; });
  const fish = ['#ff7a1a','#ff7a1a','#2f7bff','#ffd21f','#ff7a1a','#2f7bff','#ffd21f','#ff4d8d'].map((col,i) => { const h = grp(), f = new Batch(), s = .8+rnd()*.34, m = once('fish'+col, () => std(col,.35,.1,{ emissive:col, emissiveIntensity:.28 })), wh = mats.pearl(); f.add(loft([[-.017,.0012,.0022,-.0022],[-.01,.003,.006,-.005],[0,.005,.0092,-.008],[.009,.0046,.0074,-.0066],[.0165,.002,.0022,-.0026]],16), m); f.add(G.cyl(.0088,.0022,18), wh, .0062,.0004,0,0,0,PI/2); for (const q of [-1,1]) { f.add(G.sph(.0015,8), mats.black(), .0115,.0022,q*.0038); f.add(poly([[0,0],[-.011,.006],[-.009,-.001]],.0006,0), m, .002,-.002,q*.005, q*.6,0,0); } f.add(poly([[-.006,.008],[.005,.0085],[-.004,.0145]],.0008,0), m); f.flush(h); const tail = new THREE.Mesh(poly([[0,0],[-.013,.009],[-.0095,0],[-.013,-.009]],.0008,0), m); tail.position.x = -.0165; h.add(tail); h.scale.setScalar(s*1.75); g.add(h); return { h, tail, a:rnd()*7, r:(i%2 ? .195 : .212)+rnd()*.001, y:-.11+i*.041, v:(i%2?1:-1)*(.22+rnd()*.2), p:rnd()*7 }; });
  const water = new THREE.Mesh(new THREE.CylinderGeometry(R-.004,R-.004,H-.02,72,1,true), std('#0a7fb8',.05,0,{ transparent:true, opacity:.13, depthWrite:false, emissive:'#0a6fae', emissiveIntensity:.3, side:THREE.BackSide })); water.position.y = y0+H/2; g.add(water); const gl = new THREE.Mesh(new THREE.CylinderGeometry(R,R,H,72,1,true), k.glass); gl.position.y = y0+H/2; gl.renderOrder = 3; g.add(gl);
  k.glow(0,-.02,-.1,.95,'#1a9dff',.32,true);
  return (t) => {
    bs.forEach((o,i) => { const u = (o.p+t*o.v/H*1.4)%1; O.position.set(Math.cos(o.a)*o.r+Math.sin(t*2+i)*.004, y0+.03+u*(H-.06), Math.sin(o.a)*o.r); O.scale.setScalar(o.s*(.6+u*.6)); O.updateMatrix(); bub.setMatrixAt(i,O.matrix); }); bub.instanceMatrix.needsUpdate = true;
    jelly.forEach(j => { const q = Math.sin(t*1.7+j.p); j.h.position.y = j.Y+Math.sin(t*.5+j.p)*.03; j.h.children[0].scale.set(1+q*.09,1-q*.13,1+q*.09); });
    fish.forEach(f => { const a = f.a+t*f.v, r = f.r; f.h.position.set(Math.cos(a)*r, f.y+Math.sin(t*.8+f.p)*.012, Math.sin(a)*r); f.h.rotation.y = -a+(f.v>0?-1:1)*PI/2+PI+Math.sin(t*9+f.p)*.08; f.tail.rotation.y = Math.sin(t*11+f.p)*.5; });
    weeds.forEach(w => { const p = w.geometry.attributes.position, o = w.userData.o; for (let i=0;i<p.count;i++) { const y = o[i*3+1]; p.setX(i, o[i*3]+Math.sin(t*1.4+w.userData.p+y*16)*y*.16); } p.needsUpdate = true; });
  };
}

// ---------- 3. Stratos : un vaisseau debout, prêt à décoller. Les réacteurs sont des ventilateurs
function stratos(k) {
  const { b, g, led } = k, red = mats.red(), car = mats.carbon(), gun = mats.gun(), ch = mats.chrome();
  const mir = (pts,s) => { const p = pts.map(([x,y]) => [x*s,y]); return s<0 ? p.reverse() : p; };
  // carlingue
  b.add(poly([[-.155,-.24],[-.12,-.29],[.12,-.29],[.155,-.24],[.165,.12],[.12,.25],[.05,.40],[0,.455],[-.05,.40],[-.12,.25],[-.165,.12]],.05,.006), car, 0,0,-.075);
  b.add(poly([[-.135,-.235],[-.1,-.265],[.1,-.265],[.135,-.235],[.142,.115],[.1,.225],[-.1,.225],[-.142,.115]],.012,.003), gun, 0,0,-.027);
  b.add(loft([[.235,.055,.105,-.105],[.3,.05,.082,-.082],[.37,.036,.05,-.05],[.43,.02,.024,-.024],[.475,.004,.004,-.004]],32), red, 0,0,-.018, 0,0,PI/2);
  b.add(loft([[.262,.03,.05,-.05],[.3,.034,.044,-.044],[.35,.028,.026,-.026],[.385,.012,.008,-.008]],28), once('visor', () => std('#1a0508',.05,.6,{ emissive:'#ff2136', emissiveIntensity:.35 })), 0,0,.014, 0,0,PI/2);
  for (const s of [-1,1]) {
    b.add(poly(mir([[.152,-.25],[.186,-.22],[.196,.1],[.15,.235],[.118,.262],[.128,.215],[.158,.11],[.146,-.215]],s),.085,.005), red, 0,0,-.06);
    b.add(tube(bent([[s*.171,-.2,.032],[s*.18,.09,.032],[s*.138,.222,.032]],.05),.0024,8), led);
    // ailes en trois lames, relevées vers l'arrière
    [[.40,.0,1],[.315,-.09,.84],[.23,-.18,.66]].forEach(([w,y,q],i) => { b.push(s*.176,y,-.045-i*.004, s*(.3+i*.1),0,0); b.add(poly(mir([[0,.115*q],[.06,.12*q],[w,-.1*q-.05],[w+.02,-.21*q-.05],[w-.05,-.15*q-.04],[.1,-.075*q],[0,-.075*q]],s),.016,.004), i===1 ? car : red); b.add(poly(mir([[.055,.098*q],[w-.015,-.11*q-.045],[w-.018,-.122*q-.045],[.055,.085*q]],s),.0022,0), led, 0,0,.0166); b.add(poly(mir([[.02,.045*q],[.09,.035*q],[w*.62,-.075*q],[.1,-.045*q],[.02,-.045*q]],s),.004,.001), i===1 ? red : car, 0,0,.0162); b.pop(); });
    // canons
    b.add(G.cyl(.0085,.3,20), gun, s*.262,.075,-.045); b.add(G.cyl(.012,.07,20), ch, s*.262,-.03,-.045); b.add(G.cyl(.0055,.012,16), led, s*.262,.229,-.045);
  }
  // réacteurs, côte à côte sous leur bâti
  b.add(G.rbox(.3,.028,.085,.008), gun, 0,-.29,-.032);
  const flames = []; for (const [x,sz] of [[-.12,.08],[0,.1],[.12,.08]]) { const y = -.335-(x?0:.004); b.add(new THREE.CylinderGeometry(sz*.5,sz*.62,.075,40,1,true), once('nozzle', () => std('#2b2f37',.3,.9,{ side:2 })), x,y,-.03); b.add(G.tor(sz*.615,.0042,48), ch, x,y-.037,-.03,PI/2); b.add(G.tor(sz*.55,.0026,48), led, x,y-.03,-.03,PI/2); const h = grp(); h.position.set(x,y+.012,-.03); h.rotation.x = PI/2; g.add(h); const hb = new Batch(); k.fan({ x:0,y:0,z:0, size:sz*.74 }, h, hb); hb.flush(h);
    const f = new THREE.Mesh(new THREE.ConeGeometry(sz*.46,.172,28,1,true).rotateX(PI).translate(0,-.086,0), new THREE.MeshBasicMaterial({ color:'#ff4a1c', alphaMap:flameTex(), transparent:true, opacity:.75, blending:THREE.AdditiveBlending, depthWrite:false, side:2 })), f2 = new THREE.Mesh(new THREE.ConeGeometry(sz*.22,.105,24,1,true).rotateX(PI).translate(0,-.0525,0), new THREE.MeshBasicMaterial({ color:'#ffe0a8', alphaMap:flameTex(), transparent:true, opacity:1, blending:THREE.AdditiveBlending, depthWrite:false, side:2 })); for (const m of [f,f2]) { m.position.set(x,y-.036,-.03); g.add(m); } flames.push({ f, f2, s:k.glow(x,y-.07,-.03,.24,'#ff6a2a',.6) }); }
  const c = k.core({ gpu:'nvidor_60', board:'azuro_z890', metal:ch }); c.scale.setScalar(.86); c.position.set(0,.0,-.012); const [x,y,z] = k.block.map(v => v*.86);
  k.pipe([[x-.014,y,z-.012],[x-.014,y,.062],[x-.014,.17,.062],[-.06,.17,.062],[-.06,.2,-.016]],.0068,ch); k.pipe([[x+.014,y,z-.012],[x+.014,y,.062],[.075,y,.062],[.075,.2,.062],[.075,.2,-.016]],.0068,ch);
  b.add(poly([[-.128,-.21],[.128,-.21],[.134,.11],[.092,.21],[-.092,.21],[-.134,.11]],.003,.001), k.glass, 0,0,.109); for (const s of [-1,1]) for (const Y of [-.19,.1]) b.add(G.cyl(.004,.126,12), ch, s*.12,Y,.0475,PI/2); // devant la carte graphique, sans la toucher
  // pas de tir
  b.add(G.cyl(.2,.018,60,.18), mats.base(), 0,-.6,-.03); b.add(G.tor(.182,.0024,80), led, 0,-.589,-.03,PI/2); for (const s of [-1,1]) { b.add(tube(bent([[s*.15,-.59,-.03],[s*.215,-.5,-.075],[s*.15,-.25,-.075]],.05),.0095), gun); }
  return t => { flames.forEach(({ f, f2, s },i) => { const q = 1+Math.sin(t*31+i*2)*.08+Math.sin(t*17+i)*.07; f.scale.set(1,q,1); f2.scale.set(1,2-q,1); s.material.opacity = .5+q*.12; }); g.position.y = Math.sin(t*1.3)*.004; };
}

// ---------- 4. Dragon : son corps est le circuit d'eau. Il s'enroule autour de la machine et garde sa perle
function dragon(k) {
  const { b, g, led, liq } = k, jade = mats.jade(), jade2 = mats.jade2(), gold = mats.gold(), N = 190, turns = 1.9;
  const P = []; for (let i=0;i<=60;i++) { const u = i/60, a = -2.1+u*turns*PI*2, q = Math.min(1,u*5), rx = .285*(.86+.14*q), rz = .2*(.86+.14*q); P.push([Math.cos(a)*rx, -.325+u*.6, Math.sin(a)*rz]); }
  // le cou passe devant et la tête se tend vers la perle
  const L = P.at(-1); P.push([L[0]-.03,L[1]+.055,L[2]+.05],[L[0]-.02,L[1]+.13,L[2]+.09],[L[0]+.06,L[1]+.175,L[2]+.115]);
  const path = curve(P), F = path.computeFrenetFrames(N), rad = u => .0065+.034*Math.pow(Math.sin(Math.min(1,u*1.35)*PI/2),.8)*(u>.9?1-(u-.9)*2.2:1), c = V(0,0,0), T = V(0,0,0), U = V(0,1,0), B = V(0,0,0), n = V(0,0,0), mx = new THREE.Matrix4(), O = new THREE.Object3D();
  // cœur liquide visible entre les écailles
  { const t = tube(path,1,14,N), p = t.attributes.position, v = V(0,0,0); for (let i=0;i<=N;i++) { path.getPointAt(i/N,c); for (let j=0;j<=14;j++) { const q = i*15+j; v.fromBufferAttribute(p,q).sub(c).setLength(rad(i/N)*.86).add(c); p.setXYZ(q,v.x,v.y,v.z); } } t.computeVertexNormals(); b.add(t, liq); }
  // écailles, plaques du ventre et crête
  const scale = once('scaleG', () => { const s = new THREE.Shape(); s.moveTo(0,-.5); s.bezierCurveTo(.42,-.42,.5,.0,.0,.62); s.bezierCurveTo(-.5,.0,-.42,-.42,0,-.5); return new THREE.ExtrudeGeometry(s,{ depth:.08, bevelEnabled:true, bevelSize:.05, bevelThickness:.07, bevelSegments:1, curveSegments:4 }); });
  const len = path.getLength(), list = []; let s = 0, row = 0; while (s < len*.975) { const u = s/len, r = rad(u), w = r*.62; list.push([u,r,w,row++]); s += w*.84; }
  const cnt = list.length*8, im = [new THREE.InstancedMesh(scale,jade,cnt), new THREE.InstancedMesh(scale,jade2,cnt), new THREE.InstancedMesh(scale,gold,list.length*3)], ct = [0,0,0], spines = new Batch();
  for (const [u,r,w,rw] of list) {
    path.getPointAt(u,c); path.getTangentAt(u,T); B.crossVectors(T,U).normalize(); const up = V(0,0,0).crossVectors(B,T).normalize();
    for (let j=0;j<10;j++) { const a = (j+(rw%2)*.5)/10*PI*2, belly = Math.cos(a)<-.62; if (belly && j%1) continue; n.copy(up).multiplyScalar(Math.cos(a)).addScaledVector(B,Math.sin(a)); const x = V(0,0,0).crossVectors(T,n).normalize(), z = n.clone().addScaledVector(T,-.3).normalize(), y = V(0,0,0).crossVectors(z,x); mx.makeBasis(x.multiplyScalar(belly?w*1.15:w),y.multiplyScalar(w*1.35),z.multiplyScalar(w*.8)); mx.setPosition(c.x+n.x*r*.9,c.y+n.y*r*.9,c.z+n.z*r*.9); const q = belly ? 2 : (rw+j)%5===0 ? 1 : 0; if (ct[q] < im[q].count) im[q].setMatrixAt(ct[q]++,mx); }
    if (rw%2===0 && u>.05 && u<.95) { const e = new THREE.Euler().setFromRotationMatrix(mx.makeBasis(T.clone(),up.clone(),V(0,0,0).crossVectors(T,up))), h = r*1.15; spines.add(poly([[-r*.55,0],[r*.35,0],[-r*.35,h*.62],[-r*1.05,h]],r*.12,r*.02), rw%4===0 ? led : gold, c.x+up.x*r*.86,c.y+up.y*r*.86,c.z+up.z*r*.86, e.x,e.y,e.z); }
  }
  im.forEach((m,i) => { m.count = ct[i]; m.castShadow = true; m.frustumCulled = false; g.add(m); }); spines.flush(g);
  // tête
  const head = grp(), hb = new Batch(), eye = std('#ffb000',.2,0,{ emissive:'#ff9a00', emissiveIntensity:2.6 }); path.getPointAt(1,c); path.getTangentAt(1,T); head.position.copy(c); const H = 1.12; head.scale.setScalar(H);
  hb.add(loft([[-.03,.026,.024,-.02],[-.005,.036,.034,-.018],[.022,.04,.04,-.012],[.045,.034,.034,-.006],[.07,.025,.021,-.003],[.1,.0215,.018,-.003],[.122,.019,.0195,-.004],[.134,.01,.012,-.002]],30), jade);
  const jaw = grp(), jb = new Batch(); jb.add(loft([[-.012,.026,.004,-.016],[.02,.027,.002,-.016],[.06,.02,0,-.013],[.1,.016,.001,-.011],[.118,.007,0,-.005]],26), jade2); for (const q of [-1,1]) for (let i=0;i<7;i++) jb.add(new THREE.ConeGeometry(.0026-i*.0001,i===6?.017:.0095,8), mats.pearl(), .03+i*.0125,.004,q*(.0205-i*.0014)); jb.add(taper(curve([[.01,.004,0],[.06,.008,0],[.105,.018,0],[.13,.012,0]]),.008,.002,10,20), std('#c4182c',.3,0,{ emissive:'#a00818', emissiveIntensity:.5 })); jb.flush(jaw); jaw.position.set(.006,-.013,0); jaw.rotation.z = -.38; head.add(jaw);
  for (const q of [-1,1]) {
    for (let i=0;i<8;i++) hb.add(new THREE.ConeGeometry(.0027,i===7?.019:i%3===0?.013:.009,8), mats.pearl(), .036+i*.0115,-.007,q*(.0255-i*.0014), PI,0,0);
    hb.add(G.sph(.0095,18), eye, .04,.0215,q*.0275); hb.add(G.sph(.0042,12), mats.black(), .0455,.0225,q*.0345); hb.add(taper(curve([[.07,.022,q*.017],[.045,.037,q*.029],[.015,.04,q*.034],[-.02,.05,q*.04]]),.0065,.002,10,20), gold);
    hb.add(taper(curve([[0,.034,q*.017],[-.04,.068,q*.03],[-.09,.082,q*.05],[-.135,.122,q*.05]]),.0095,.0012,12,34), gold); hb.add(taper(curve([[-.055,.073,q*.037],[-.07,.1,q*.032],[-.066,.128,q*.03]]),.0055,.001,10,16), gold);
    hb.add(taper(curve([[.118,.004,q*.017],[.14,.0,q*.05],[.11,-.03,q*.085],[.07,-.02,q*.12],[.03,-.06,q*.14]]),.0032,.0008,8,44), gold); hb.add(G.sph(.0062,12), jade2, .124,.0165,q*.0105); hb.add(G.sph(.0022,8), mats.black(), .1295,.0175,q*.0125);
    for (let i=0;i<5;i++) hb.add(taper(curve([[-.012-i*.004,.012-i*.008,q*.034],[-.045-i*.006,.012-i*.018,q*(.052+i*.004)],[-.09-i*.004,.024-i*.03,q*(.06+i*.007)]]),.0062,.0008,8,16), i%2 ? led : jade2);
  }
  for (let i=0;i<4;i++) hb.add(new THREE.ConeGeometry(.0055-i*.0008,.02-i*.003,8), gold, .008+i*.02,.043-i*.006,0,0,0,.5); hb.flush(head); head.rotation.set(0,-.62,.02,'YXZ'); g.add(head);
  // la perle
  const pearl = new THREE.Mesh(G.sph(.034,40), std('#eafff6',.05,.1,{ emissive:'#7dffcf', emissiveIntensity:1.5 })), pg = grp(); pg.add(pearl); for (let i=0;i<3;i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.047+i*.007,.0012,6,60), gold); r.rotation.set(i*1.1,i*.8,0); pg.add(r); } const ph = head.position.clone().add(V(.235,-.02,.165)); pg.position.copy(ph); g.add(pg); const halo = k.glow(ph.x,ph.y,ph.z,.34,'#7dffcf',.55);
  // socle de pagode et machine
  [[.36,.03,-.415],[.33,.022,-.389],[.225,.024,-.366]].forEach(([r,h,y],i) => { b.add(G.cyl(r,h,8,r-.012), i===1 ? gold : mats.base(), 0,y,0,0,PI/8,0); }); b.add(new THREE.TorusGeometry(.318,.0026,6,8), led, 0,-.376,0,PI/2,0,PI/8);
  const co = k.core({ gpu:'nvidor_60', metal:gold }); co.position.set(-.005,-.115,-.045); b.add(G.rbox(.264,.335,.012,.004), mats.black(), -.005,-.115,-.058); for (const q of [-1,1]) { b.add(G.cyl(.0085,.42,20), gold, -.005+q*.14,-.15,-.055); b.add(G.sph(.0145,20), gold, -.005+q*.14,.064,-.055); }
  // les deux tubes finissent dans le corps : le point le plus proche du dragon, à l'arrière et à droite
  const body = path.getSpacedPoints(400), into = (...p) => { const t = V(...p); return body.reduce((a,q) => q.distanceTo(t) < a.distanceTo(t) ? q : a).toArray(); }, [kx,ky,kz] = k.block, x0 = kx-.021, x1 = kx+.011, y0 = ky-.115, z0 = kz-.045, back = into(x0,.02,-.2), side = into(.27,.075,-.08);
  k.pipe([[x0,y0,z0],[x0,y0,.055],[x0,.075,.055],[x0,.075,-.09],[back[0],back[1],-.09],back],.007,gold); k.pipe([[x1,y0,z0],[x1,y0,.055],[.085,y0,.055],[.085,.075,.055],[.085,.075,side[2]],side],.007,gold);
  k.glow(0,-.08,-.16,.9,'#12c48a',.14,true); k.led.emissiveIntensity = 1.35;
  return t => { jaw.rotation.z = -.36-Math.sin(t*1.1)*.07; pg.rotation.set(t*.4,t*.7,0); pearl.material.emissiveIntensity = 1.45+Math.sin(t*2)*.3; halo.material.opacity = .5+Math.sin(t*2)*.12; k.liq.emissiveIntensity = .5+Math.sin(t*1.6)*.2; };
}

// ---------- 5. Tesseract : un cube dans un cube, relié par des tubes, posé sur une pointe
function tesseract(k) {
  const { g, led, liq } = k, bk = once('cage', () => std('#101116',.55,.3)), ch = once('node', () => std('#9aa0aa',.5,.7)), out = grp(), inn = grp(), E = [[0,1],[1,3],[3,2],[2,0],[4,5],[5,7],[7,6],[6,4],[0,4],[1,5],[2,6],[3,7]], at = (i,s) => V((i&1?1:-1)*s,(i&2?1:-1)*s,(i&4?1:-1)*s);
  const cage = (root, s, w, big) => { const b = new Batch(); for (const [p,q] of E) { const a = at(p,s), c = at(q,s), m = a.clone().lerp(c,.5), d = c.clone().sub(a), ax = Math.abs(d.x)>.001?0:Math.abs(d.y)>.001?1:2, L = s*2-w*1.6; b.add(G.rbox(ax===0?L:w,ax===1?L:w,ax===2?L:w,w*.18), bk, m.x,m.y,m.z); for (const x of [0,1,2]) if (x!==ax) { const t = w*.16, dim = [t,t,t]; dim[ax] = L*.96; dim[3-ax-x] = w*.22; for (const sg of [1,-1]) { const p2 = m.clone(); p2.setComponent(x,p2.getComponent(x)+sg*w*.47); b.add(G.box(...dim), led, p2.x,p2.y,p2.z); } } }
    for (let i=0;i<8;i++) { const p = at(i,s); b.add(G.rbox(w*1.7,w*1.7,w*1.7,w*.3), big ? ch : bk, p.x,p.y,p.z); } b.flush(root); };
  cage(out,.27,.017,true); cage(inn,.158,.0085,false);
  // les huit tubes pleins de liquide relient les deux cubes et suivent leur rotation
  const tubes = Array.from({ length:8 }, () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.0072,.0072,1,14), liq); g.add(m); return m; });
  for (const [x,y,z,dir] of [[0,0,.289,'z'],[0,.289,0,'y'],[.289,0,0,'x']]) { const fb = new Batch(); for (const u of [-1,1]) { const p = [x,y,z], ax = dir==='z'?0:dir==='y'?2:1; p[ax] += u*.2; const br = [x,y,z], sz = [.03,.03,.03]; br[ax] = u*.263; fb.add(G.rbox(...sz,.005), bk, br[0],br[1],br[2]); k.fan({ x:p[0],y:p[1],z:p[2], dir, size:.12 }, out, fb); } fb.flush(out); }
  const p2 = grp(); { const b = new Batch(); b.add(G.rbox(.27,.31,.006,.003), bk, 0,0,-.012); b.flush(p2); } const c = k.core({ gpu:'nvidor_60', metal:ch }); c.position.z = -.004; p2.add(c); p2.scale.setScalar(.78); inn.add(p2); g.add(out,inn);
  // quatre tirants tiennent la plaque aux coins du cube intérieur
  { const b = new Batch(); for (const x of [-1,1]) for (const y of [-1,1]) { const p = [x*.099,y*.115,-.011]; b.add(tube(curve([p,[x*.1285,y*.1365,-.0845],[x*.155,y*.155,-.155]]),.0032,10), ch); b.add(G.cyl(.0065,.009,16), ch, p[0],p[1],-.0135, PI/2); } b.flush(inn); }
  { const b = k.b; b.add(G.cyl(.235,.022,72,.2), mats.base(), 0,-.535,0); b.add(G.tor(.2,.0026,90), led, 0,-.523,0,PI/2); b.add(G.cyl(.05,.03,48,.03), ch, 0,-.51,0); b.add(G.tor(.12,.0016,60), led, 0,-.523,0,PI/2); for (let i=0;i<3;i++) { const a = i*PI*2/3+.5; b.add(taper(curve([[Math.cos(a)*.15,-.525,Math.sin(a)*.15],[Math.cos(a)*.165,-.492,Math.sin(a)*.165],[Math.cos(a)*.045,-.484,Math.sin(a)*.045]]),.01,.005,12,24), ch); } }
  // chaque tube garde ses deux coins : les cubes oscillent l'un par rapport à l'autre, sinon il sautait d'un coin à l'autre
  const pair = [4,1,0,2,5,7,6,3], q0 = new THREE.Quaternion().setFromUnitVectors(V(1,1,1).normalize(),V(0,1,0)), qs = new THREE.Quaternion(), a = V(0,0,0), d = V(0,0,0), Y = V(0,1,0); k.glow(0,0,0,1.05,k.tone,.3,true); out.quaternion.copy(q0);
  return t => { out.quaternion.copy(qs.setFromAxisAngle(Y,PI/6+Math.sin(t*.4)*.42)).multiply(q0); inn.rotation.set(Math.sin(t*.45)*.2,Math.sin(t*.3)*.35,Math.sin(t*.37)*.12); inn.position.y = Math.sin(t*1.1)*.006; out.updateMatrix(); inn.updateMatrix(); tubes.forEach((m,i) => { a.copy(at(i,.262)).applyMatrix4(out.matrix); d.copy(at(pair[i],.156)).applyMatrix4(inn.matrix); m.position.copy(a).lerp(d,.5); m.scale.y = a.distanceTo(d); m.quaternion.setFromUnitVectors(Y,d.sub(a).normalize()); }); };
}

export const DREAMS = [
  { id:'dragon', name:'Dragon', tone:'#2dffae', liquid:'#19f0a0', make:dragon, view:[-.28,.12], text:'Son corps est le circuit d’eau. Il garde sa perle.' },
  { id:'reacteur', name:'Réacteur', tone:'#38d0ff', make:reacteur, view:[-.42,.12], text:'Dix ventilateurs en couronne, deux anneaux qui tournent autour.' },
  { id:'abysse', name:'Abysse', tone:'#3ad4ff', make:abysse, view:[-.3,.1], far:1.05, text:'Il tourne sous l’eau, au milieu des poissons.' },
  { id:'stratos', name:'Stratos', tone:'#ff2f45', make:stratos, view:[-.4,.06], text:'Trois ventilateurs en guise de réacteurs. Prêt à décoller.' },
  { id:'tesseract', name:'Tesseract', tone:'#a05cff', make:tesseract, view:[-.3,.16], text:'Un cube dans un cube, en équilibre sur une pointe.' },
];
// Un PC de rêve complet : { obj, r, tick(t,dt) }, centré sur l'origine
export function dream(i) {
  const D = DREAMS[i], k = kit(D.tone, D.liquid), move = D.make(k); k.b.flush(k.g); move(0,0); const obj = grp(), in2 = grp(); in2.add(k.g); obj.add(in2);
  const bx = new THREE.Box3(); obj.updateMatrixWorld(true); obj.traverse(o => { if (o.isMesh && !o.isInstancedMesh) bx.expandByObject(o); }); const c = bx.getCenter(V(0,0,0)); in2.position.copy(c).negate();
  return { obj, r:bx.getSize(V(0,0,0)).length()/2, tick:(t,dt) => { move(t,dt); k.rotors.forEach(r => r.rotation.z -= dt*16); } };
}
