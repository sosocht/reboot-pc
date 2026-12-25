// Modèles des meubles et des accessoires vendus. Origine au sol, face avant vers +z (muraux : origine au centre, contre le mur).
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, G as FIN } from './batch.js';
import { finish, flushLight, shade as cutShadows, LG as G } from './finishes.js';
import { canvasTex, softShade } from './textures.js';
import { GOODS } from '../data/goods.js';
import { DECOR } from '../data/decor.js';
import { BRAND, logo } from '../assembly/brands.js';
import { decal, hub } from '../assembly/art.js';
import { gadget, isGadget } from './gadgets.js';
const C = {}, once = (k,f) => C[k] ??= f(), F = '"Barlow Condensed",sans-serif', V = (...a) => new THREE.Vector3(...a);
const P = (c,r=.6,m=0,x={}) => once(`p${c}${r}${m}${JSON.stringify(x)}`, () => new THREE.MeshStandardMaterial({ color:c, roughness:r, metalness:m, ...x }));
const M = (k,o) => once('m'+k, () => new THREE.MeshStandardMaterial(typeof o==='function' ? o() : o));
const oak = () => once('oak', () => { const m = new THREE.MeshStandardMaterial(); m.userData = { scale:1.5 }; finish(m,'oak'); return m; }), blk = () => P('#17181b',.5), oakX = () => once('oakX', () => { const m = new THREE.MeshStandardMaterial(); m.userData = { scale:1.5 }; finish(m,'oak_across'); return m; }), steel = () => P('#9da1a6',.35,.9), chrome = () => P('#cfd2d6',.18,1), white = () => P('#e8e8e5',.55);
const rgb = () => M('rgb',{ color:'#222', emissive:'#2a5cff', emissiveIntensity:1.8 });
let rs = 1; const rnd = () => (rs = (rs*16807)%2147483647)/2147483647;
// ---------- Grains de matière (relief et couleur répétés)
const mapOf = (w,h,draw,linear) => { const t = canvasTex(w,h,draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (linear) t.colorSpace = THREE.NoColorSpace; return t; };
const bump = (key, size, height) => once('n'+key, () => mapOf(size,size,(x,w) => { const h = height(w), d = x.createImageData(w,w); for (let j=0;j<w;j++) for (let i=0;i<w;i++) { const a = h[j*w+(i+1)%w]-h[j*w+(i+w-1)%w], b = h[((j+1)%w)*w+i]-h[((j+w-1)%w)*w+i], l = Math.hypot(a,b,1), k = (j*w+i)*4; d.data[k] = 128-a/l*127; d.data[k+1] = 128+b/l*127; d.data[k+2] = 128+127/l; d.data[k+3] = 255; } x.putImageData(d,0,0); }, true));
const weave = () => bump('weave',256,w => { const h = new Float32Array(w*w); for (let j=0;j<w;j++) for (let i=0;i<w;i++) h[j*w+i] = (((i>>2)+(j>>2))%2 ? Math.sin((i%4+.5)/4*Math.PI) : Math.sin((j%4+.5)/4*Math.PI))*.9+rnd()*.8; return h; });
const grainN = () => bump('grain',256,w => { const h = Float32Array.from({length:w*w},() => rnd()); for (let k=0;k<2;k++) for (let i=0;i<h.length;i++) h[i] = (h[i]+h[(i+1)%h.length]+h[(i+w)%h.length])/3; return h.map(v => v*3.2); });
const speckle = (key,base,dots,n=5000) => once('s'+key, () => mapOf(256,256,(x,w) => { x.fillStyle = base; x.fillRect(0,0,w,w); for (let i=0;i<n;i++) { x.fillStyle = dots[rnd()*dots.length|0]; x.fillRect(rnd()*w,rnd()*w,1+rnd()*2,1+rnd()*2); } }));
const cloth = (key,color,scale=.12) => once('cl'+key, () => { const m = new THREE.MeshStandardMaterial({ map:speckle('cl'+key,color,['rgba(255,255,255,.09)','rgba(0,0,0,.14)'],14000), normalMap:weave(), normalScale:new THREE.Vector2(.7,.7), roughness:.95 }); m.userData = { scale }; return m; });
const leather = (key,color) => once('le'+key, () => { const m = new THREE.MeshStandardMaterial({ color, normalMap:grainN(), normalScale:new THREE.Vector2(.35,.35), roughness:.46 }); m.userData = { scale:.14 }; return m; });
// ---------- Formes
// Coussin : boîte arrondie et bombée, puis déformable (profil de dossier, côtés relevés)
function pillow(w,h,d,r,puff=0,warp) {
  const n = v => Math.max(6,Math.min(22,Math.round(v*30))); let g = new THREE.BoxGeometry(w,h,d,n(w),n(h),n(d)); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const p = g.attributes.position, v = V(), c = V(), H = V(w/2-r,h/2-r,d/2-r), T = V(w/2,h/2,d/2);
  for (let i=0;i<p.count;i++) { v.fromBufferAttribute(p,i); c.copy(v).clamp(H.clone().negate(),H); v.sub(c); if (v.lengthSq()>0) v.setLength(r); v.add(c);
    if (puff) { const ax = 1-(v.x/T.x)**2, ay = 1-(v.y/T.y)**2, az = 1-(v.z/T.z)**2; if (h<=d) v.y += Math.sign(v.y)*puff*Math.max(0,ax*az); else v.z += Math.sign(v.z)*puff*Math.max(0,ax*ay); }
    warp?.(v); p.setXYZ(i,v.x,v.y,v.z); }
  g.computeVertexNormals(); g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(p.count*2),2)); return g;
}
const tube = (pts,r,seg=40,closed=false,rad=8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)),closed,'catmullrom',.25),seg,r,rad,closed);
const lathe = (pts,s=32) => new THREE.LatheGeometry(pts.map(([x,y]) => new THREE.Vector2(x,y)),s);
// Passepoil : rectangle arrondi dans un plan horizontal
const piping = (w,d,r) => { const pts = []; for (const [x,z,a] of [[w/2-r,d/2-r,0],[-w/2+r,d/2-r,1],[-w/2+r,-d/2+r,2],[w/2-r,-d/2+r,3]]) for (let k=0;k<=3;k++) { const t = a*Math.PI/2+k*Math.PI/6; pts.push([x+Math.cos(t)*r,0,z+Math.sin(t)*r]); } return tube(pts,.0045,90,true,6); };
// ---------- Images
const screenArt = (k,draw) => M('scr'+k, () => ({ color:'#050506', emissive:'#fff', emissiveMap:canvasTex(512,288,draw), emissiveIntensity:.95, roughness:.25 }));
const wallpaper = (x,w,h) => { const g = x.createLinearGradient(0,0,w,h); g.addColorStop(0,'#101a5c'); g.addColorStop(.5,'#1f48d8'); g.addColorStop(1,'#ff8a5c'); x.fillStyle = g; x.fillRect(0,0,w,h); x.fillStyle = 'rgba(255,255,255,.12)'; for (let i=0;i<5;i++) { x.beginPath(); x.ellipse(w*.2+i*90,h*1.05,190,120+i*26,0,0,7); x.fill(); } };
const print = (k,w,h,draw,x={}) => M('pr'+k, () => ({ roughness:.6, map:canvasTex(w,h,draw), ...x }));
const text = (x,t,X,Y,size,color='#fff',weight=700,max) => { x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${weight} ${size}px ${F}`; x.fillText(t,X,Y,max); };
const sign = (k,w,h,t,bg,fg,glow=0) => once('sg'+k, () => { const tx = canvasTex(1024,Math.round(1024*h/w),(x,W,H) => { x.fillStyle = bg; x.fillRect(0,0,W,H); text(x,t,W/2,H*.54,H*.68,fg,700,W*.92); }); return new THREE.MeshStandardMaterial({ map:tx, roughness:.45, emissive:'#fff', emissiveMap:tx, emissiveIntensity:glow }); });

// Surface courbe faite point par point
function sheet(pos, uv, ix) { const g = new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
// Coque de souris : s de l'avant à l'arrière, u de droite à gauche, `o` décolle ou enfonce la surface
function shell(s0,s1,u0,u1,o=0) {
  const N = 18, M = 18, pos = [], uv = [], ix = [], ease = t => s0<.03 && s1>.97 ? .5-.5*Math.cos(t*Math.PI) : s0<.03 ? t*t : s1>.97 ? 1-(1-t)*(1-t) : t /* plus de points au nez et au talon, où la coque tourne vite */, at = (s,u) => { const e = Math.pow(Math.max(0,1-Math.pow(Math.abs(2*s-1),s<.5?7:3.2)),.5), a = u*Math.PI, w = (.0285+.006*Math.pow(Math.abs(s-.42)/.58,1.6)+o)*e, h = (.026+.0135*Math.exp(-Math.pow((s-.6)/.3,2))+o)*e, c = Math.cos(a), k = Math.sin(a); return [Math.sign(c)*Math.pow(Math.abs(c),.62)*w, .003+Math.pow(k,.72)*h, -.062+s*.124]; };
  for (let i=0;i<=N;i++) for (let j=0;j<=M;j++) { pos.push(...at(s0+(s1-s0)*ease(i/N),u0+(u1-u0)*j/M)); uv.push(i/N,j/M); }
  for (let i=0;i<N;i++) for (let j=0;j<M;j++) { const a = i*(M+1)+j, b = a+M+1; ix.push(a,a+1,b, a+1,b+1,b); }
  return sheet(pos,uv,ix);
}
// Dessous de la souris : la coque était ouverte, on voyait à travers
function sole() { const g = shell(0,1,0,1,-.0014), p = g.attributes.position, a = g.index.array; for (let i=0;i<p.count;i++) p.setY(i,.0032); for (let i=0;i<a.length;i+=3) [a[i],a[i+1]] = [a[i+1],a[i]]; g.computeVertexNormals(); return g; }
// Bande d'un rouleau, tournée vers l'avant et le haut
function arc(r,L,a0,a1) { const pos = [], uv = [], ix = []; for (let i=0;i<=14;i++) { const a = a0+(a1-a0)*i/14; for (const j of [0,1]) { pos.push((j-.5)*L,Math.sin(a)*r,Math.cos(a)*r); uv.push(j,i/14); } if (i<14) ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2); } return sheet(pos,uv,ix); }
// Écran : dalle mince, menton avec pastille et témoin, coque électronique au dos, pied à rotule. Le 27 est cintré (rayon 0,8 m) sur un pied en V cerclé de bleu.
function monitor(b,id) {
  const c = id==='ecran_27', [w,h] = GOODS[id].size || (c?[.61,.35]:[.54,.315]), R = .8, z0 = c ? -w*w/16/R : 0, z = x => c ? z0+x*x/(2*R) : 0, bend = v => { v.z += z(v.x); };
  if (c) { for (const s of [-1,1]) { b.add(G.rbox(.028,.012,.17,.005), blk(), s*.058,.006,.012,0,s*.78); b.add(G.rbox(.03,.006,.03,.002), steel(), s*.118,.013,.071,0,s*.78); } b.add(new THREE.CylinderGeometry(.043,.043,.016,48), blk(), 0,.008,-.062); b.add(new THREE.TorusGeometry(.035,.0028,8,48), M('wled',{ color:'#123', emissive:'#6fb4ff', emissiveIntensity:2 }), 0,.0165,-.062,Math.PI/2); }
  else { b.add(G.rbox(.24,.01,.17,.004), blk(), 0,.005,0); b.add(G.box(.2,.0008,.13), steel(), 0,.0104,.004); } const vy = .14+h*.45; /* le pied monte jusqu'à la plaque de fixation : il s'arrêtait 6 cm dessous, l'écran flottait */ b.add(G.rbox(.045,vy,.022,.008), blk(), 0,vy/2+.004,-.048+z0); b.add(G.cyl(.013,.056,24), steel(), 0,vy,-.049+z0,0,0,Math.PI/2); b.add(G.rbox(.1,.1,.02,.006), blk(), 0,vy,-.028+z0); b.add(G.rbox(w*.55,h*.5,.022,.006), blk(), 0,vy,-.018+z0);
  for (const [x,l] of [[-.1,.02],[-.07,.016],[.075,.015],[.095,.015]]) { b.add(G.box(l+.004,.0016,.009), steel(), x,.14+h*.2-.0004,-.019+z0); b.add(G.box(l,.0008,.0055), P('#050506',.9), x,.14+h*.2-.0014,-.019+z0); } // prises sous la coque
  b.add(G.plane(.085,.02), decal(GOODS[id].brand,85,20,{ color:'#b9bdc4' }), 0,.14+h*.87,-.0102+z0,0,Math.PI);
  b.add(pillow(w,h,.018,.006,0,bend), blk(), 0,.14+h/2,0);
  const s = new THREE.PlaneGeometry(w-.012,h-.024,32,1), p = s.attributes.position; for (let i=0;i<p.count;i++) p.setZ(i,z(p.getX(i))); s.computeVertexNormals(); b.add(s, screenArt('w',wallpaper), 0,.146+h/2,.0096);
  b.add(G.plane(.06,.012), decal(GOODS[id].brand,60,12,{ color:'#c9ced6' }), 0,.1493,.0094+z0); b.add(G.box(.004,.0025,.0012), M('wled',{ color:'#123', emissive:'#6fb4ff', emissiveIntensity:2 }), w/2-.03,.149,.0093+z(w/2-.03));
  for (let i=0;i<15;i++) b.add(G.box(.007,.015,.001), P('#050506',.9), -.098+i*.014,.14+h*.7-.0155,-.0288+z0); // au-dessus de la fixation, dans la partie plate
}
// Lettres du clavier (disposition française), sur le plan incliné des touches
const KEYS = [['²','1','2','3','4','5','6','7','8','9','0','°','+','⌫'],['Tab','A','Z','E','R','T','Y','U','I','O','P','^','$','*'],['Verr','Q','S','D','F','G','H','J','K','L','M','ù','Entrée'],['Maj','W','X','C','V','B','N',',',';',':','!','Maj'],['Ctrl','Fn','Alt','','Alt','Fn','Menu','Ctrl']], WIDE = [[1,1,1,1,1,1,1,1,1,1,1,1,1,2],[1.5,1,1,1,1,1,1,1,1,1,1,1,1,1.5],[1.75,1,1,1,1,1,1,1,1,1,1,1,2.25],[2.25,1,1,1,1,1,1,1,1,1,1,2.75],[1.25,1.25,1.25,6.25,1.25,1.25,1.25,1.25]];
function keyLabels(b,glow) {
  const U = 26.6, m = M('keys'+glow, () => ({ roughness:.6, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2, map:canvasTex(1596,504,x => { x.scale(4,4); x.fillStyle = glow?'#b9c8ff':'#3a3d44'; x.textAlign = 'center'; x.textBaseline = 'middle'; KEYS.forEach((r,j) => { let u = 0; r.forEach((t,i) => { x.font = `600 ${t.length>1?5.4:9}px ${F}`; x.fillText(t,(u+WIDE[j][i]/2)*U,12.6+j*25.2+.5); u += WIDE[j][i]; }); }); }) }));
  b.add(G.plane(.399,.126), m, 0,.0318,.0006,-Math.PI/2+.05);
}
// Dessous d'un clavier : patins, pieds arrière qui le portent, étiquette
function under(b,p) {
  for (const s of [-1,1]) { b.add(G.rbox(.034,.0016,.01,.0005), P('#3a3c41',.95), s*.17,.0012,.052,.05); b.add(G.rbox(.034,.0085,.01,.002), P('#3a3c41',.95), s*.17,.0042,-.052); }
  b.add(G.plane(.09,.034), print('kl'+p.name,720,272,(x,w,h) => { x.fillStyle = '#d9dadc'; x.fillRect(0,0,w,h); logo(x,p.brand,30,62,64,{ align:'left', color:'#15171b' }); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = '#26282d'; x.font = `600 44px ${F}`; x.fillText(p.name,30,140); x.font = `500 32px ${F}`; x.fillText('5 V  500 mA · USB · S/N 24-0716',30,206); }), 0,.0036,0,Math.PI/2+.05);
}
export function goodsModel(id) { // accessoire seul, posé au sol
  const p = GOODS[id], g = new THREE.Group(), b = new Batch(), sc = p.tone && p.cat==='headset' ? P(p.tone,.5) : blk(), ac = p.accent || '#7d1520';
  if (p.cat==='monitor') monitor(b,id);
  else if (isGadget(p.cat)) gadget(KIT,b,p);
  else if (p.cat==='keyboard') { const g2 = !!p.glow; b.add(G.rbox(.42,.02,.135,.006), p.tone ? P(p.tone,.5) : blk(), 0,.014,0,.05); b.add(G.plane(.05,.01), decal(p.brand,50,10,p.tone?{ color:'#23262c' }:{}), 0,.0107,.0678,.05); keyLabels(b,g2 && !p.tone); under(b,p); // vraie disposition sur 15 unités (retour, tabulation, entrée, majuscules, barre d'espace) : ce n'était qu'un damier
    const mat = p.keys ? P(p.keys,.6) : white(), U = .0266; [[1,1,1,1,1,1,1,1,1,1,1,1,1,2],[1.5,1,1,1,1,1,1,1,1,1,1,1,1,1.5],[1.75,1,1,1,1,1,1,1,1,1,1,1,2.25],[2.25,1,1,1,1,1,1,1,1,1,1,2.75],[1.25,1.25,1.25,6.25,1.25,1.25,1.25,1.25]].forEach((row,r) => { let u = 0; for (const k of row) { b.add(G.box(k*U-.003,.009,.0216), mat, (u+k/2-7.5)*U,.027-(r-2)*.0013,-.05+r*.0252,.05); u += k; } }); if (g2) b.add(G.box(.41,.002,.125), rgb(), 0,.0246,0,.05); }
  else if (p.cat==='mouse') { const sh = P(p.tone||'#1d1f24',.56), co = P('#08090b',.7);
    b.add(shell(0,1,0,1,-.0014), co); for (const [u0,u1] of [[.12,.485],[.515,.88]]) b.add(shell(.004,.5,u0,u1), sh); b.add(shell(.515,.997,.12,.88), sh); for (const u of [[.005,.105],[.895,.995]]) b.add(shell(.004,.997,...u,-.0004), P('#2a2d33',.8));
    b.add(sole(), co); for (const z of [-.046,.044]) b.add(G.rbox(.026,.0024,.009,.001), P('#e6e6e3',.5), 0,.002,z); b.add(new THREE.CylinderGeometry(.0085,.0085,.0008,28), P('#2a2d33',.6), 0,.003,-.004); b.add(new THREE.CylinderGeometry(.0035,.0035,.0006,20), P('#7d1520',.2), 0,.0024,-.004); b.add(G.plane(.036,.009), decal(p.brand,36,9), 0,.0030,.02,Math.PI/2); // semelle, patins, capteur
    for (const s of [.36,.5]) b.add(shell(s,s+.12,.9,.955,.0012), sh); b.add(shell(.03,.4,.492,.508,-.0002), rgb()); b.add(G.cyl(.009,.0066,24), co, 0,.0258,-.034,0,0,Math.PI/2); for (const x of [-.002,.002]) b.add(G.tor(.009,.0007,24), rgb(), x,.0258,-.034,0,Math.PI/2); const lg = shell(.67,.79,.43,.57,.0004), q = lg.attributes.uv; for (let i=0;i<q.count;i++) q.setXY(i,1-q.getY(i),1-q.getX(i)); b.add(lg, M('souris'+p.brand, () => ({ color:'#222', emissive:'#2a5cff', emissiveIntensity:1.8, alphaTest:.5, map:canvasTex(256,256,(x,w) => logo(x,p.brand,w/2,w/2,w*.86,{ word:false, color:'#fff' })) }))); /* un rectangle bleu tenait lieu de logo */ }
  else if (p.cat==='headset') { b.push(0,-.032,0); const t = new THREE.TorusGeometry(.085,.0085,10,30,Math.PI); b.add(t, P(ac,.5), 0,.115,0); b.add(new THREE.TorusGeometry(.079,.011,10,30,Math.PI), sc, 0,.113,0);
    for (const s of [-1,1]) { b.add(G.rbox(.012,.05,.02,.004), chrome(), s*.085,.107,0); b.add(new THREE.CylinderGeometry(.0455,.0455,.032,56), sc, s*.084,.075,0,0,0,Math.PI/2); b.add(new THREE.TorusGeometry(.034,.013,14,48), P('#26272b',.95), s*.0595,.075,0,0,Math.PI/2); /* le coussinet traversait la coque en dents de scie */ b.add(new THREE.CylinderGeometry(.026,.026,.003,44), P(ac,.4), s*.1015,.075,0,0,0,Math.PI/2); b.add(new THREE.CircleGeometry(.0225,40), hub(p.brand), s*.1032,.075,0,0,s*Math.PI/2); }
    const c = new THREE.CatmullRomCurve3([[-.092,.066,.028],[-.094,.056,.056],[-.08,.048,.088],[-.048,.046,.104]].map(v => new THREE.Vector3(...v))); b.add(G.cyl(.009,.012,16), blk(), -.092,.066,.03,Math.PI/2); b.add(new THREE.TubeGeometry(c,24,.0032,8), blk()); b.add(G.cap(.0075,.014), P('#15161a',1), -.045,.046,.105,0,.3,Math.PI/2); b.pop(); }
  else { b.add(new THREE.CylinderGeometry(.035,.035,.42,56), P('#15171d',.95), 0,.035,0,0,0,Math.PI/2); b.add(new THREE.CylinderGeometry(.0378,.0378,.075,56), P('#f4c81c',.6), .1,.035,0,0,0,Math.PI/2); /* la bague passe par-dessus le bord libre, qui la coupait */ b.add(arc(.0381,.066,.45,1.03), decal(p.brand,66,22,{ color:'#17181b' }), .1,.035,0);
    // bouts du rouleau : la spirale du tapis enroulé, et le bord libre qui retombe
    for (const s of [-1,1]) b.add(tube(Array.from({length:41},(_,i) => { const a = i*.5, r = .004+i/40*.029; return [s*.2103,.035+Math.sin(a)*r,Math.cos(a)*r]; }),.0011,32,false,3), P('#3a3d46',.9)); b.add(G.box(.42,.0035,.006), P('#3a3d46',.9), 0,.0455,.0338,1.27); }
  b.flush(g); return g;
}
// Ce que les petits accessoires partagent avec les meubles
const KIT = { G:{ ...FIN, rbox:(w,h,d,r=.004) => FIN.rbox(w,h,d,r,Math.max(w,h,d)<.03 ? 2 : 5) } /* vus de tout près, jamais en rayon : formes complètes */, P, M, blk, steel, chrome, white, rgb, cloth, tube, lathe, canvasTex };
// Tapis XL déroulé
export function goodsFlat() { const m = new THREE.Mesh(G.rbox(.9,.004,.4,.0015), P('#15171d',.95)), g = new THREE.Group(), h = new THREE.Mesh(G.box(.9,.0006,.012), P('#f4c81c',.6)); h.position.set(0,.0021,.18); const l = new THREE.Mesh(G.plane(.1,.024), decal('Corsaro',100,24)); l.rotation.x = -Math.PI/2; l.position.set(.38,.0023,.155); g.add(m,h,l); return g; }
// Taille de la boîte, ramenée à 29 cm de large : les cases du mur sont tous les 31 cm, les plus larges se traversaient
const BOX = id => { const [w,h,d] = GOODS[id].box, s = Math.min(1,.29/w); return [w*s,h*s,d*s]; };
// Imprimé aux proportions de la boîte : sur un carré étiré, les lettres du clavier étaient trois fois trop larges et celles du tapis écrasées
const boxFace = id => once('bx'+id, () => { const p = GOODS[id], br = BRAND[p.brand], [bw,bh] = BOX(id), k = 560/Math.max(bw,bh), W = Math.round(bw*k), H = Math.round(bh*k), e = Math.min(W,H), m = e*.06; return new THREE.MeshStandardMaterial({ roughness:.5, map:canvasTex(W,H,x => { x.fillStyle = br.bg; x.fillRect(0,0,W,H); const light = br.bg==='#f0f0ee', wide = bw>bh*2, fit = (t,w,size,y,max) => { do x.font = `${w} ${size}px ${F}`; while (x.measureText(t).width > max && (size -= 2) > 10); x.fillText(t,m,y); };
  logo(x,p.brand,m,m+e*.07,e*.13,{ align:'left', wordColor:light?'#141518':undefined }); x.fillStyle = light?'#141518':'#fff'; const max = (wide?W*.5:W)-2*m; fit(p.name.replace(/ RGB$/,''),700,e*(wide?.29:.17),H-m-e*.115,max); fit(p.spec.join(' · '),600,e*(wide?.14:.1),H-m,max); }) }); });
// Boîte à deux matières seulement (côtés, face) : 2 appels de rendu au lieu de 6
const carton = (w,h,d) => { const g = G.box(w,h,d); g.clearGroups(); g.addGroup(0,24,0); g.addGroup(24,12,1); return g; }; // le dos est imprimé comme la face : au comptoir, on lit la boîte des deux côtés
// Boîte de l'accessoire avec sa photo, prête à mettre en rayon
export function goodsBox(id, pic, dos) { const p = GOODS[id], [w,h,d] = BOX(id), g = new THREE.Group(), o = new THREE.Mesh(once('ct'+[w,h,d],() => carton(w,h,d)),[P(BRAND[p.brand].bg,.5),boxFace(id)]); o.position.y = h/2; o.castShadow = o.receiveShadow = true; g.add(o); if (pic) { const s = Math.min(w,h)*.62, k = w>h*1.6?1.6:1.3, q = new THREE.Mesh(G.plane(s*k,s*k*pic.height/pic.width), once('pic'+id, () => { const t = new THREE.CanvasTexture(pic); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map:t, transparent:true, alphaTest:.05, roughness:.45 }); })); q.position.set(w>h*2?w*.2:w>h*1.3?w*.14:0,h*(w>h*2?.5:w>h*1.3?.6:.54),d/2+.002); g.add(q); if (dos) { const r = q.clone(); r.position.x *= -1; r.position.z *= -1; r.rotation.y = Math.PI; g.add(r); } } g.userData.size = [w,h,d]; g.userData.k = Math.min(1,.3/w,.44/h); /* taille en rayon, la même dans toutes les mains */ return g; }
// Place les articles (6 ou 10) : positions locales des cases, 14 mm sous le dessus de la tablette (la marge que tous ajoutent en posant)
export const slotsOf = id => id==='stand_goods' ? [0,1].flatMap(r => [-.37,0,.37].map(x => [x,.379+r*.52,.02])) : id==='stand_wall' ? [0,1].flatMap(r => [-.62,-.31,0,.31,.62].map(x => [x,.594+r*.62,.06])) : [];

// ---------- Monstera : limbe en cœur, découpé, plié le long de la nervure
const leafTex = () => once('leafT', () => canvasTex(512,512,(x,w,h) => { const g = x.createRadialGradient(w/2,h*.6,20,w/2,h/2,w*.6); g.addColorStop(0,'#2f6b2c'); g.addColorStop(1,'#1c4a22'); x.fillStyle = g; x.fillRect(0,0,w,h); for (let i=0;i<2600;i++) { x.fillStyle = i%2?'rgba(150,210,110,.07)':'rgba(0,20,0,.09)'; x.beginPath(); x.arc(rnd()*w,rnd()*h,1+rnd()*4,0,7); x.fill(); } x.strokeStyle = 'rgba(196,222,130,.75)'; x.lineCap = 'round'; x.lineWidth = 9; x.beginPath(); x.moveTo(w/2,h); x.lineTo(w/2,20); x.stroke(); for (let i=0;i<6;i++) for (const s of [-1,1]) { const y = h*(.88-i*.135); x.lineWidth = 4.5-i*.4; x.beginPath(); x.moveTo(w/2,y); x.quadraticCurveTo(w/2+s*w*.2,y-30,w/2+s*w*.47,y-72-i*6); x.stroke(); } }));
function leafGeo(seed) {
  const L = .36, rows = 60, cols = 24, pos = [], uv = [], ix = [];
  for (let j=0;j<=rows;j++) { const t = j/rows, W = .205*Math.pow(Math.sin(Math.PI*Math.min(.999,t*.86+.14)),.62)*(t<.1?.62+t*3.8:1)*(1-.25*t*t);
    for (let i=0;i<=cols;i++) { const u = i/cols*2-1, a = Math.abs(u), K = .3;
      // trois fentes obliques par côté, qui montent vers le bord
      let cut = 0; for (const [n,c] of [.34,.54,.72].entries()) cut = Math.max(cut,1-((t-c-Math.max(0,a-K)*.1-((seed*(n+1)*(u<0?2:1))%3-1)*.02)/.028)**2);
      const x = Math.sign(u)*(a<K ? a : K+(a-K)*(1-Math.min(1,cut*1.25)*.9))*W, y = t*L-(t<.16 ? (1-t/.16)*.055*a : 0);
      pos.push(x,y,Math.abs(x)*.42-Math.abs(x)*Math.abs(x)*2.1-y*y*.85+Math.sin(y*44+x*30)*.0025); uv.push(x/.43+.5,y/.37+.07); if (i<cols && j<rows) { const q = j*(cols+1)+i; ix.push(q,q+1,q+cols+1, q+1,q+cols+2,q+cols+1); } } }
  return sheet(pos,uv,ix);
}
function plant(b) {
  const pot = M('ceram',{ color:'#e4e0d8', roughness:.28 }), soil = M('soil', () => ({ map:speckle('soil','#2b1d12',['#4a3220','#150d07','#6b4a2c'],9000), roughness:1 })), st = P('#4f7a34',.55), leaf = M('leaf', () => ({ map:leafTex(), roughness:.38, side:THREE.DoubleSide })), young = M('leafY', () => ({ map:leafTex(), color:'#d4f0b0', roughness:.34, side:THREE.DoubleSide }));
  b.add(lathe([[0,0],[.125,0],[.14,.012],[.19,.31],[.196,.34],[.18,.345],[.172,.33],[.17,.29],[0,.29]]), pot); b.add(G.cyl(.171,.02,28), soil, 0,.295,0);
  rs = 11; for (let i=0;i<26;i++) { const a = rnd()*6.28, r = Math.sqrt(rnd())*.15; b.add(new THREE.DodecahedronGeometry(.008+rnd()*.012,0), i%3 ? P('#5a3d26',1) : P('#9a8a72',1), Math.sin(a)*r,.306,Math.cos(a)*r,rnd()*3,rnd()*3); }
  // [azimut, portée, hauteur, taille, inclinaison]
  [[0,.19,.50,.95,1.25],[1.25,.23,.62,1.05,.95],[2.5,.2,.55,1,1.05],[3.7,.22,.68,1.05,.9],[5.0,.21,.57,1,1.1],[.65,.13,.82,.92,.7],[2.0,.12,.9,.88,.6],[4.35,.14,.78,.95,.75],[5.65,.11,.95,.78,.45],[3.1,.05,1.02,.62,.25],[1.7,.22,.42,.78,1.35],[4.8,.2,.4,.7,1.4]].forEach(([a,r,h,k,t],i) => {
    r *= .6; k *= .76; t *= .7; h *= .93; // feuillage tenu dans l'emplacement du pot : il ne traverse plus les murs ni les meubles voisins
    const sx = Math.sin(a), cz = Math.cos(a), tip = [sx*r,h,cz*r]; b.add(tube([[sx*.03,.3,cz*.03],[sx*r*.28,.3+(h-.3)*.66,cz*r*.28],tip],.0062-i*.0002,16,false,7), st);
    const g = leafGeo(i+2); g.scale(k,k,k); g.rotateX(t); g.rotateZ(((i*7)%5-2)*.09); g.rotateY(a); g.translate(...tip); b.add(g, i>8 && i<10 ? young : leaf); });
}
function cactus(b) {
  const clay = M('clay', () => ({ map:speckle('clay','#b05a38',['rgba(255,220,190,.18)','rgba(60,20,10,.2)'],6000), roughness:.9 })), R = 12;
  const skin = M('cac', () => ({ map:mapOf(512,256,(x,w,h) => { x.fillStyle = '#4a7f4a'; x.fillRect(0,0,w,h); for (let i=0;i<R;i++) { const X = i/R*w, gr = x.createLinearGradient(X,0,X+w/R,0); gr.addColorStop(0,'rgba(190,225,160,.4)'); gr.addColorStop(.5,'rgba(10,40,20,.45)'); gr.addColorStop(1,'rgba(190,225,160,.4)'); x.fillStyle = gr; x.fillRect(X,0,w/R+1,h); } for (let i=0;i<1800;i++) { x.fillStyle = 'rgba(220,240,190,.10)'; x.fillRect(rnd()*w,rnd()*h,2,2); } }), roughness:.6 }));
  b.add(lathe([[0,.014],[.078,.014],[.084,.02],[.115,.15],[.128,.152],[.128,.185],[.108,.186],[.104,.165],[0,.165]]), clay); b.add(lathe([[0,0],[.12,0],[.128,.018],[.12,.018],[.11,.008],[0,.008]]), clay);
  b.add(G.cyl(.104,.012,28), M('sand', () => ({ map:speckle('sand','#8f7d5c',['#b9a67f','#5d5038','#d3c4a0'],9000), roughness:1 })), 0,.167,0);
  const spine = new THREE.ConeGeometry(.0008,.018,3,1); spine.translate(0,.009,0); const sm = P('#efe6c4',.5);
  const arm = (r,l,x,y,z,rz=0) => { const g = new THREE.CapsuleGeometry(r,l,10,R*6), p = g.attributes.position; for (let i=0;i<p.count;i++) { const a = Math.atan2(p.getZ(i),p.getX(i)), k = 1+.11*(Math.pow(Math.abs(Math.cos(a*R/2)),.6)-.55); p.setX(i,p.getX(i)*k); p.setZ(i,p.getZ(i)*k); } g.computeVertexNormals(); g.rotateZ(rz); g.translate(x,y,z); b.add(g,skin);
    const axis = V(0,1,0).applyAxisAngle(V(0,0,1),rz), side = V(1,0,0).applyAxisAngle(V(0,0,1),rz), depth = V(0,0,1), o = V(x,y,z);
    for (let i=0;i<R;i++) { const a = i/R*Math.PI*2; for (let s=-l/2-r*.55, k=0; s<=l/2+r*.6; s+=.032, k++) { const cap = Math.max(0,Math.abs(s)-l/2), rr = Math.sqrt(Math.max(0,r*r-cap*cap))*1.06, n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(depth,Math.sin(a)), at = o.clone().addScaledVector(axis,s+(i%2)*.012).addScaledVector(n,rr), nn = n.clone().addScaledVector(axis,Math.sign(s)*cap/r).normalize();
      for (let q=-1;q<=1;q+=2) { const d = nn.clone().addScaledVector(axis,q*.55).addScaledVector(V().crossVectors(axis,n),q*.4).normalize(), sg = spine.clone(); sg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d)); sg.translate(at.x,at.y,at.z); b.add(sg,sm); } } } };
  arm(.056,.31,0,.375,0); arm(.03,.05,.07,.355,0,Math.PI/2); arm(.03,.1,.108,.425,0); arm(.027,.05,-.065,.3,0,Math.PI/2); arm(.027,.075,-.1,.365,0);
  for (let i=0;i<9;i++) { const a = i*.698, g = G.sph(.012,10); g.scale(.7,.35,1.5); g.translate(0,0,.014); g.rotateX(-.45); g.rotateY(a); g.translate(0,.588,0); b.add(g,P('#e2557f',.6)); } b.add(G.sph(.008,10), P('#f4c94a',.6), 0,.596,0);
}
function rug(b) {
  const top = M('rug', () => ({ roughness:1, normalMap:weave(), normalScale:new THREE.Vector2(.5,.5), map:canvasTex(1024,716,(x,w,h) => { const cream = '#e6dfcc', navy = '#182a75', blue = '#2b47b0', red = '#b8432d'; x.fillStyle = navy; x.fillRect(0,0,w,h);
    const frame = (m,c,l) => { x.strokeStyle = c; x.lineWidth = l; x.strokeRect(m,m,w-2*m,h-2*m); }; frame(26,cream,10); frame(70,cream,6);
    const dia = (X,Y,a,b2,c) => { x.fillStyle = c; x.beginPath(); x.moveTo(X,Y-b2); x.lineTo(X+a,Y); x.lineTo(X,Y+b2); x.lineTo(X-a,Y); x.fill(); };
    for (let i=0;i<22;i++) { dia(58+i*43.4,48,11,13,i%2?red:cream); dia(58+i*43.4,h-48,11,13,i%2?red:cream); } for (let j=1;j<14;j++) { dia(48,48+j*44.3,13,11,j%2?red:cream); dia(w-48,48+j*44.3,13,11,j%2?red:cream); }
    x.fillStyle = blue; x.fillRect(100,100,w-200,h-200); dia(w/2,h/2,330,230,cream); dia(w/2,h/2,300,208,navy); dia(w/2,h/2,200,138,red); dia(w/2,h/2,168,115,cream); dia(w/2,h/2,100,68,navy); dia(w/2,h/2,44,30,red);
    for (const sx of [-1,1]) for (const sy of [-1,1]) { dia(w/2+sx*330,h/2+sy*175,62,62,cream); dia(w/2+sx*330,h/2+sy*175,40,40,navy); dia(w/2+sx*330,h/2+sy*175,16,16,red); }
    for (let i=0;i<60000;i++) { x.fillStyle = i%2?'rgba(255,255,255,.07)':'rgba(0,0,0,.12)'; x.fillRect(rnd()*w,rnd()*h,2,4); } }) }));
  b.add(G.rbox(1.92,.016,1.4,.006), P('#152466',1), 0,.008,0); b.add(G.plane(1.91,1.39), top, 0,.0166,0,-Math.PI/2);
  rs = 5; const f = P('#ddd5bf',1); for (const s of [-1,1]) for (let z=-.69;z<=.691;z+=.0115) b.add(G.box(.055+rnd()*.012,.003,.004), f, s*.966,.0025,z+rnd()*.003,0,(rnd()-.5)*.35);
}
function sofa(b) {
  const f = cloth('sofa','#46546e'), c = cloth('sofaC','#51607c'), seam = P('#3a465c',.9), foot = oak();
  b.add(pillow(1.66,.2,.76,.035), f, 0,.23,0); b.add(pillow(1.66,.52,.19,.075,.012), f, 0,.55,-.276,-.12);
  for (const x of [-1,1]) { b.add(pillow(.18,.44,.78,.08,0,v => { if (v.y>0) v.x *= 1+v.y*.35; }), f, x*.75,.38,0); b.add(piping(.15,.72,.06), seam, x*.75,.585,0);
    b.add(pillow(.655,.15,.62,.05,.022), c, x*.33,.405,.065); b.add(piping(.64,.605,.05), seam, x*.33,.405,.065);
    b.add(pillow(.64,.36,.16,.07,.035), c, x*.325,.64,-.17,-.2);
    for (const z of [-.3,.3]) b.add(G.cyl(.013,.14,14,.026), foot, x*.73,.07,z,z>0?.1:-.1,0,x*-.1); }
  b.add(pillow(.38,.36,.12,.055,.035,v => { const k = 1-.16*(1-(v.x/.19)**2); v.y *= 1.08*(.9+.1*Math.abs(v.x)/.19); v.x *= .92+.08*Math.abs(v.y)/.18; v.z *= k*1.1; }), cloth('red','#bd4530'), .5,.64,-.04,-.38,.22,.12);
  b.add(pillow(.34,.32,.1,.045,.03), cloth('cream','#d8cdb2'), -.55,.63,-.07,-.3,-.3,-.1);
}
function lamp(b) {
  const brass = P('#c3a16a',.3,1), shade = M('shade', () => ({ color:'#e9dcc2', normalMap:weave(), normalScale:new THREE.Vector2(.4,.4), emissive:'#ffce8a', emissiveIntensity:.55, side:THREE.DoubleSide, roughness:.95 }));
  b.add(lathe([[0,0],[.15,0],[.152,.012],[.14,.024],[.03,.034],[.018,.05],[0,.05]],40), blk()); b.add(G.cyl(.011,1.44,14), brass, 0,.76,0); b.add(G.sph(.018,14), brass, 0,.62,0);
  b.add(G.cyl(.19,.29,48,.12,true), shade, 0,1.55,0); for (const [r,y] of [[.19,1.405],[.12,1.695]]) b.add(G.tor(r,.0045,48), brass, 0,y,0, Math.PI/2);
  const braid = P('#8a7448',.8); b.add(G.cyl(.1902,.016,48,.1863,true), braid, 0,1.413,0); b.add(G.cyl(.1243,.016,48,.1205,true), braid, 0,1.687,0); b.add(G.box(.004,.296,.002), braid, 0,1.55,-.156,.236);
  for (let i=0;i<3;i++) b.add(G.box(.12,.004,.004), brass, Math.cos(i*2.094)*.06,1.66,Math.sin(i*2.094)*.06,0,-i*2.094);
  b.add(G.cyl(.02,.06,14), brass, 0,1.49,0); b.add(G.sph(.038), M('bulb',{ color:'#fff', emissive:'#ffd9a0', emissiveIntensity:5 }), 0,1.545,0);
  b.add(tube([[.03,1.48,.02],[.05,1.34,.03],[.05,1.24,.03]],.0015,10), brass); b.add(G.sph(.01,10), brass, .05,1.23,.03);
  b.add(tube([[0,.02,-.13],[.05,.006,-.158],[.02,.006,-.168],[-.04,.006,-.172]],.004,30), blk()); b.add(G.rbox(.05,.018,.03,.006), blk(), -.062,.009,-.17);
}
// Chaise baquet : dossier à profil, côtés relevés, coutures bleues
function chair(b) {
  const L = leather('seat','#1a1b1f'), B = leather('blue','#1a3ac4'), pl = P('#141518',.4);
  const wide = y => { const t = (y+.42)/.84; return t<.2 ? .9+t*.2 : t<.44 ? .94-(t-.2)*.7 : t<.68 ? .77+(t-.44)*1.55 : t<.8 ? 1.14 : Math.max(.56,1.14-(t-.8)*3.1); };
  b.push(0,.93,-.215,0,-.13);
  b.add(pillow(.46,.84,.09,.04,.012,v => { v.x *= wide(v.y); v.z += (v.x/.25)**2*.05; }), L);
  for (const s of [-1,1]) { b.add(pillow(.085,.8,.12,.04,0,v => { const y = v.y; v.x += s*(.205*wide(y)); v.z += .045+(y<-.1?.02:0); }), B);
    b.add(tube([-.36,-.2,0,.2,.33,.4].map(y => [s*.11*wide(y),y,.064]),.004,30), P('#2f55e0',.6)); b.add(G.tor(.03,.008,20), pl, s*.085,.27,.058); b.add(G.cyl(.028,.012,20), P('#050506',.9), s*.085,.27,.05,Math.PI/2); }
  b.add(pillow(.22,.13,.08,.038,.014), L, 0,.34,.07); b.add(pillow(.29,.15,.075,.036,.016), B, 0,-.22,.075);
  b.add(G.plane(.15,.04), M('chlogo', () => ({ map:canvasTex(256,70,(x,w,h) => text(x,'REBOOT',w/2,h/2+3,56)), transparent:true, roughness:.5 })), 0,.2,.064);
  b.add(G.rbox(.3,.6,.03,.015), pl, 0,0,-.05); b.pop();
  b.add(pillow(.42,.11,.46,.045,.018), L, 0,.49,.02); for (const s of [-1,1]) { b.add(pillow(.095,.13,.47,.045,0,v => { if (v.z>.1) v.y -= (v.z-.1)*.18; }), B, s*.235,.505,.02); b.add(tube([[s*.11,.546,-.17],[s*.11,.55,.03],[s*.105,.53,.22]],.004,20), P('#2f55e0',.6));
    b.add(G.rbox(.04,.03,.12,.008), pl, s*.27,.47,-.05); b.add(G.cyl(.017,.19,14), chrome(), s*.305,.56,-.04); b.add(pillow(.085,.04,.27,.018,.006), leather('pad','#101114'), s*.305,.675,0); b.add(G.cyl(.028,.03,18), pl, s*.19,.73,-.235,0,0,Math.PI/2); }
  b.add(G.rbox(.3,.06,.3,.015), pl, 0,.41,0); b.add(G.cyl(.011,.18,8), pl, .19,.4,.04,0,0,1.35); b.add(G.cyl(.024,.16,20), chrome(), 0,.3,0); b.add(G.cyl(.036,.13,20), pl, 0,.19,0);
  for (let i=0;i<5;i++) { const a = i*1.2566+.3, s = Math.sin(a), c = Math.cos(a); b.add(pillow(.055,.04,.3,.016,0,v => { v.y -= v.z*.14; v.x *= 1-v.z*1.1; }), chrome(), s*.15,.125,c*.15,0,a);
    b.add(G.cyl(.012,.05,10), pl, s*.295,.08,c*.295); b.add(G.rbox(.055,.035,.055,.015), pl, s*.295,.065,c*.295,0,a); for (const o of [-.018,.018]) b.add(G.cyl(.029,.014,20), pl, s*.295+c*o,.029,c*.295-s*o,0,a,Math.PI/2); }
}
// Tour avec vitre : trois ventilateurs lumineux
function tower(b) {
  b.add(G.cyl(.011,.003,18), steel(), .05,.4565,.15); for (const x of [-.01,.015]) b.add(G.box(.014,.002,.006), P('#050506',.9), x,.456,.15); for (const x of [-.08,.08]) for (const z of [-.17,.17]) b.add(G.cyl(.018,.008,14), P('#0b0c0e',.9), x,.004,z);
  b.add(G.rbox(.21,.012,.42,.004), blk(), 0,.012,0); b.add(G.rbox(.21,.02,.42,.006), blk(), 0,.445,0); b.add(G.box(.008,.42,.41), blk(), -.101,.23,0); b.add(G.box(.2,.42,.008), blk(), 0,.23,-.206);
  for (const [x,z] of [[.1,.2],[-.1,.2],[.1,-.2]]) b.add(G.box(.012,.43,.012), blk(), x,.23,z);
  for (let i=0;i<3;i++) { const y = .11+i*.13; b.add(G.box(.13,.13,.012), P('#0b0c0e',.6), 0,y,.17); b.add(G.tor(.052,.005,36), M('fan'+i, () => ({ color:'#111', emissive:['#2a5cff','#6a3cff','#ff2d8a'][i], emissiveIntensity:2.6 })), 0,y,.182); b.add(G.cyl(.016,.008,18), P('#23252a',.4), 0,y,.184,Math.PI/2); for (let k=0;k<7;k++) b.add(G.box(.016,.042,.002), P('#2b2e36',.35), Math.sin(k*.898)*.029,y+Math.cos(k*.898)*.029,.179,0,.3,-k*.898); }
  b.add(G.box(.008,.29,.29), P('#10141c',.7), -.09,.26,-.04); b.add(G.rbox(.09,.04,.26,.006), P('#22242a',.35,.6), -.04,.17,-.05); b.add(G.box(.004,.012,.24), rgb(), .007,.17,-.05); b.add(G.rbox(.08,.08,.08,.01), steel(), -.045,.3,-.07); b.add(G.tor(.028,.004,24), rgb(), .005,.3,-.07,0,Math.PI/2);
  b.add(G.box(.004,.41,.4), M('glassT',{ color:'#8fa6c4', transparent:true, opacity:.14, roughness:.05, metalness:.2, depthWrite:false }), .104,.23,0); b.add(G.box(.2,.42,.004), M('glassT2',{ color:'#8fa6c4', transparent:true, opacity:.1, roughness:.05, depthWrite:false }), 0,.23,.205);
}
function setup(b, g) {
  const top = M('desk', () => ({ color:'#1c1d21', normalMap:grainN(), normalScale:new THREE.Vector2(.15,.15), roughness:.5 }));
  b.add(G.rbox(1.6,.032,.72,.012), top, 0,.744,-.28); for (const x of [-.7,.7]) { b.add(G.rbox(.06,.71,.09,.012), blk(), x,.37,-.3); b.add(G.rbox(.07,.035,.64,.012), blk(), x,.0175,-.28); b.add(G.rbox(.05,.04,.5,.008), blk(), x,.71,-.28); } b.add(G.rbox(1.36,.06,.03,.006), blk(), 0,.66,-.56);
  b.add(G.box(1.54,.008,.008), rgb(), 0,.732,.076); b.add(G.rbox(.92,.004,.4,.0015), M('xl', () => ({ roughness:.95, map:canvasTex(1024,450,(x,w,h) => { x.fillStyle = '#14161c'; x.fillRect(0,0,w,h); x.strokeStyle = 'rgba(60,100,255,.5)'; x.lineWidth = 5; for (let i=0;i<9;i++) { x.beginPath(); x.moveTo(w*.55+i*34,h); x.quadraticCurveTo(w*.75+i*30,h*.5,w,h*.45-i*34); x.stroke(); } x.strokeStyle = '#2b4bd0'; x.lineWidth = 8; x.strokeRect(6,6,w-12,h-12); }) })), .02,.762,-.14);
  const add = (id,x,y,z,ry=0,s=1) => { const m = goodsModel(id); m.position.set(x,y,z); m.rotation.y = ry; m.scale.setScalar(s); g.add(m); };
  add('ecran_27',.06,.76,-.45,0,1.2); add('clavier_g',-.04,.765,-.12); add('souris_g',.34,.765,-.11,-.1); add('casque_g',.63,.76,-.33,-.5);
  const arc = new THREE.TorusGeometry(.012,.004,6,12); b.add(arc, rgb(), .06,.772,-.45,Math.PI/2);
  b.push(-.62,.76,-.37,.22); tower(b); b.pop();
  b.push(.66,.76,-.06); b.add(G.cyl(.034,.09,24,.038,true), P('#c23a2c',.3,0,{ side:THREE.DoubleSide }), 0,.045,0); b.add(G.cyl(.033,.004,24), P('#2a150a',.2), 0,.07,0); b.add(G.tor(.024,.006,18), P('#c23a2c',.3), .044,.048,0); b.pop();
  for (const [pts,c] of [[[[-.55,.76,-.56],[-.5,.6,-.6],[-.2,.3,-.59],[.0,.62,-.55]],'#0b0c0e'],[[[.06,.78,-.52],[.2,.73,-.63],[.35,.2,-.6],[.68,.04,-.55]],'#0b0c0e']]) b.add(tube(pts,.005,30), P(c,.6));
  b.push(.62,0,-.56,.15); b.add(G.rbox(.28,.036,.055,.012), white(), 0,.018,0); for (let i=0;i<3;i++) b.add(G.cyl(.019,.003,20), P('#cfccc2',.6), -.08+i*.058,.0365,0); b.add(G.rbox(.022,.008,.03,.003), P('#c4231c',.4,0,{ emissive:'#801008' }), .105,.039,0); b.pop();
}
// Le fauteuil est à part : celui qui essaie le poste le recule, s'assoit, puis avance avec
const SIEGE = [.02,0,.31];
function siege() { const c = new THREE.Group(), b = new Batch(); b.push(0,0,0,Math.PI+.16); chair(b); b.pop(); flushLight(b,c); c.position.set(...SIEGE); c.name = 'siege'; return c; }
// ---------- Borne d'arcade
const SIDE = [[-.36,.02],[.3,.02],[.33,.1],[.33,.78],[.385,.9],[.385,.945],[.1,1.07],[.035,1.5],[.22,1.62],[.22,1.86],[.19,1.89],[-.3,1.89],[-.36,1.78]];
function arcade(b) {
  const art = flip => M('arcSide'+flip, () => { const t = canvasTex(512,1280,(x,w,h) => { x.fillStyle = '#16278a'; x.fillRect(0,0,w,h); for (const [c,o,l] of [['#ff5a7a',0,60],['#ffd24a',80,34],['#5ac8ff',136,20]]) { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.moveTo(-60,h*.86-o); x.lineTo(w*.5,h*.55-o); x.lineTo(w*.34,h*.5-o); x.lineTo(w+60,h*.18-o); x.stroke(); } x.save(); x.translate(w*.62,h*.66); x.rotate(-Math.PI/2); x.font = `italic 700 150px ${F}`; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText('VORTEX',0,0); x.restore(); for (let i=0;i<160;i++) { x.fillStyle = 'rgba(255,255,255,.65)'; x.fillRect(rnd()*w,rnd()*h,3,3); } }); t.repeat.set(flip?-1/.76:1/.76,1/1.9); t.offset.set(flip?.39/.76:.37/.76,0); if (flip) t.wrapS = THREE.RepeatWrapping; return { map:t, roughness:.34 }; });
  const sh = new THREE.Shape(); SIDE.forEach(([x,y],i) => i ? sh.lineTo(x,y) : sh.moveTo(x,y)); const e = new THREE.ExtrudeGeometry(sh,{ depth:.028, bevelEnabled:false });
  for (const s of [-1,1]) { b.add(e, art(s>0), s>0?.35:-.322,0,0,0,-Math.PI/2); const loop = [...SIDE,SIDE[0]].map(([z,y]) => V(s*.336,y,z)), path = new THREE.CurvePath(); for (let i=1;i<loop.length;i++) path.add(new THREE.LineCurve3(loop[i-1],loop[i])); b.add(new THREE.TubeGeometry(path,220,.011,8), P('#e33a3f',.3)); }
  const body = P('#101116',.55); b.add(G.box(.6,.022,.56), blk(), 0,.011,-.035); b.add(G.box(.645,.86,.62), body, 0,.45,-.035); b.add(G.box(.645,.8,.34), body, 0,1.42,-.19); b.add(G.box(.645,.18,.05), body, 0,1.78,.17); b.add(G.box(.645,.05,.46), body, 0,1.86,-.09);
  b.add(G.box(.62,.012,.31), M('cpanel', () => ({ roughness:.3, map:canvasTex(512,256,(x,w,h) => { x.fillStyle = '#10153d'; x.fillRect(0,0,w,h); x.strokeStyle = '#ff5a7a'; x.lineWidth = 8; x.strokeRect(10,10,w-20,h-20); x.strokeStyle = 'rgba(90,200,255,.5)'; x.lineWidth = 3; for (let i=0;i<14;i++) { x.beginPath(); x.moveTo(i*40,h); x.lineTo(w/2+(i-7)*12,0); x.stroke(); } text(x,'1 JOUEUR',w*.26,h*.82,34,'#ffd24a'); }) })), 0,.957,.215,.4);
  b.add(G.box(.645,.07,.04), body, 0,.89,.36,.4);
  b.add(G.box(.62,.5,.03), P('#07080b',.6), 0,1.29,.03,-.18); b.add(G.plane(.52,.4), screenArt('arc',(x,w,h) => { x.fillStyle = '#05060f'; x.fillRect(0,0,w,h); const A = ['..#..#..','.######.','##.##.##','########','#.####.#','#.#..#.#']; for (let r=0;r<3;r++) for (let c=0;c<7;c++) { x.fillStyle = ['#ff5a7a','#ffd24a','#5affc0'][r]; A.forEach((l,j) => [...l].forEach((q,i) => q==='#' && x.fillRect(48+c*62+i*5,46+r*44+j*5,5,5))); } x.fillStyle = '#6fa0ff'; x.fillRect(236,250,40,10); x.fillRect(250,240,12,12); x.fillStyle = '#fff'; x.fillRect(255,190,3,14); x.font = `700 28px ${F}`; x.fillText('SCORE 02480',18,30); x.fillStyle = 'rgba(0,0,0,.3)'; for (let y=0;y<h;y+=4) x.fillRect(0,y,w,1.5); }), 0,1.29,.048,-.18);
  b.add(G.plane(.62,.2), M('marq', () => ({ emissive:'#fff', emissiveIntensity:.85, color:'#111', roughness:.2, emissiveMap:canvasTex(512,165,(x,w,h) => { const g = x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#e0301f'); g.addColorStop(1,'#7a1230'); x.fillStyle = g; x.fillRect(0,0,w,h); x.lineWidth = 12; x.strokeStyle = '#1a1030'; x.font = `italic 700 124px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.strokeText('VORTEX',w/2,h/2+6); x.fillStyle = '#ffe37a'; x.fillText('VORTEX',w/2,h/2+6); }) })), 0,1.755,.199);
  for (let i=-6;i<=6;i++) b.add(G.box(.012,.05,.004), P('#000',.9), i*.024,1.57,.085,-.65);
  for (const [x0,c] of [[-.17,'#c4231c']]) { b.add(G.cyl(.03,.006,24), blk(), x0,.978,.215,.4); b.add(G.cyl(.0075,.085,12), chrome(), x0,1.015,.232,.4); b.add(G.sph(.028,24), P(c,.18), x0,1.056,.25); }
  ['#ffd24a','#5affc0','#ff5a7a','#ffffff'].forEach((c,i) => { const X = .06+(i%2)*.075+(i>>1)*.02, z = .185+(i>>1)*.065, y = .972-(z-.215)*.42; b.add(G.cyl(.026,.008,24), chrome(), X,y,z,.4); b.add(G.cyl(.019,.018,24), P(c,.25), X,y+.008,z+.003,.4); });
  b.add(G.rbox(.3,.34,.02,.008), P('#2b2d33',.35,.7), 0,.46,.278); for (const x of [-.06,.06]) { b.add(G.rbox(.052,.08,.012,.006), chrome(), x,.53,.29); b.add(G.box(.006,.038,.002), M('slot',{ color:'#200', emissive:'#ff7a1a', emissiveIntensity:2.5 }), x,.53,.297); b.add(G.rbox(.05,.035,.012,.004), blk(), x,.44,.29); }
  b.add(G.cyl(.012,.006,16), chrome(), 0,.36,.29,Math.PI/2); b.add(G.box(.002,.011,.002), P('#000',.9), 0,.36,.2935); for (const x of [-.135,.135]) for (const y of [.31,.61]) b.add(G.cyl(.007,.004,10), chrome(), x,y,.29,Math.PI/2); b.add(G.rbox(.07,.045,.016,.008), chrome(), 0,.31,.288); b.add(G.box(.05,.026,.002), P('#050506',.9), 0,.308,.297); for (const x of [-.29,.29]) for (const [y,z] of [[.985,.147],[.924,.332]]) b.add(G.cyl(.008,.003,10), chrome(), x,y,z,.4); b.add(G.box(.645,.02,.012), chrome(), 0,.08,.278); b.add(G.box(.645,.06,.01), P('#2b2e36',.3,.8), 0,.04,.277);
}
// Néon : tube de verre, halo, plaque fumée et entretoises
function neon(b, g) {
  const letters = [-1,1].map(s => { const cx = s*.2, pts = Array.from({length:22},(_,i) => { const a = .7+i/21*4.75; return [cx+Math.cos(a)*.14,Math.sin(a)*.19]; }); pts.push([cx+.13,-.02],[cx+.01,-.02]); return pts; });
  const tubeM = M('neon2',{ color:'#8a0b2e', emissive:'#ff0840', emissiveIntensity:1.35, roughness:.25 });
  for (const pts of letters) { const l = pts.map(([x,y]) => [x,y,.04]); b.add(tube(l,.0105,110,false,10), tubeM); for (const i of [0,pts.length-1]) b.add(G.sph(.0125,10), P('#e9e9ee',.3), pts[i][0],pts[i][1],.04); for (const i of [2,9,16]) b.add(G.cyl(.005,.032,8), chrome(), pts[i][0],pts[i][1],.022,Math.PI/2); }
  const halo = new THREE.Mesh(G.plane(.9,.7), once('halo', () => new THREE.MeshBasicMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false, map:canvasTex(450,350,(x,w,h) => { x.lineCap = x.lineJoin = 'round'; for (const [blur,l,a] of [[70,34,.45],[28,18,.45],[9,9,.5]]) { x.shadowColor = `rgba(255,23,87,${a})`; x.shadowBlur = blur; x.strokeStyle = `rgba(255,23,87,${a*.55})`; x.lineWidth = l; for (const pts of letters) { x.beginPath(); pts.forEach(([X,Y],i) => x[i?'lineTo':'moveTo'](w/2+X*500,h/2-Y*500)); x.stroke(); } } x.shadowColor = 'transparent'; x.globalCompositeOperation = 'destination-in'; for (const horiz of [1,0]) { const g = x.createLinearGradient(0,0,horiz?w:0,horiz?0:h); g.addColorStop(0,'transparent'); g.addColorStop(.13,'#000'); g.addColorStop(.87,'#000'); g.addColorStop(1,'transparent'); x.fillStyle = g; x.fillRect(0,0,w,h); } }) }))); halo.position.z = .003; g.add(halo);
  b.add(G.rbox(.86,.52,.006,.003), M('acryl',{ color:'#0b0c11', transparent:true, opacity:.94, roughness:.9, envMapIntensity:.25 }), 0,0,.01); // fond noir mat : lisse, il virait au gris pâle sous les dalles
  for (const x of [-.4,.4]) for (const y of [-.23,.23]) b.add(G.cyl(.011,.018,16), chrome(), x,y,.012,Math.PI/2);
  // transformateur collé sous la plaque : le fil passe derrière, rien ne pend
  b.add(G.rbox(.085,.036,.022,.008), blk(), .24,-.276,.011); b.add(G.cyl(.0035,.002,8), M('wled',{ color:'#123', emissive:'#6fb4ff', emissiveIntensity:2 }), .268,-.276,.0225,Math.PI/2);
}
function poster(b, k, draw) {
  for (const x of [-.282,.282]) for (const y of [-.402,.402]) b.add(G.cyl(.008,.005,12), chrome(), x,y,.0235,Math.PI/2);
  b.add(G.rbox(.6,.84,.02,.004), blk(), 0,0,.012); b.add(G.plane(.572,.812), white(), 0,0,.0225); b.add(G.plane(.53,.77), print('po'+k,512,744,draw,{ roughness:.35 }), 0,0,.0232);
}
const gpuArt = (x,w,h) => { const g = x.createLinearGradient(0,0,w,h); g.addColorStop(0,'#0b0c0f'); g.addColorStop(1,'#15230a'); x.fillStyle = g; x.fillRect(0,0,w,h); x.strokeStyle = 'rgba(120,184,31,.35)'; x.lineWidth = 3; for (let i=0;i<9;i++) { x.beginPath(); x.moveTo(-40,470+i*22); x.lineTo(w+40,190+i*22); x.stroke(); }
  x.save(); x.translate(w/2,350); x.rotate(-.16); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 40; x.shadowOffsetY = 30; x.fillStyle = '#c9ccd2'; x.beginPath(); x.roundRect(-226,-88,452,176,22); x.fill(); x.shadowColor = 'transparent'; x.fillStyle = '#1b1d22'; x.beginPath(); x.roundRect(-216,-78,432,156,16); x.fill(); for (const X of [-142,0,142]) { x.fillStyle = '#08090b'; x.beginPath(); x.arc(X,0,66,0,7); x.fill(); x.strokeStyle = '#3b3f48'; for (let i=0;i<9;i++) { const a = i*.698; x.lineWidth = 17; x.beginPath(); x.moveTo(X+Math.cos(a)*16,Math.sin(a)*16); x.quadraticCurveTo(X+Math.cos(a+.35)*40,Math.sin(a+.35)*40,X+Math.cos(a+.55)*58,Math.sin(a+.55)*58); x.stroke(); } x.fillStyle = '#23262d'; x.beginPath(); x.arc(X,0,19,0,7); x.fill(); x.strokeStyle = '#78b81f'; x.lineWidth = 3; x.beginPath(); x.arc(X,0,68,0,7); x.stroke(); } x.fillStyle = '#d9a93c'; for (let i=0;i<16;i++) x.fillRect(-150+i*11,90,7,16); x.restore();
  logo(x,'Nvidor',w/2,82,66,{ align:'center' }); text(x,'GX 4090',w/2,588,124); text(x,'La puissance sans limite',w/2,668,38,'#9bd53a',600); text(x,'240 images/s',w/2,714,30,'#c9ccd2',600); };
const raceArt = (x,w,h) => { const g = x.createLinearGradient(0,0,0,h*.62); g.addColorStop(0,'#1c1d5c'); g.addColorStop(.6,'#8a3a7c'); g.addColorStop(1,'#ff9a5c'); x.fillStyle = g; x.fillRect(0,0,w,h); const sun = x.createLinearGradient(0,240,0,440); sun.addColorStop(0,'#fff0b0'); sun.addColorStop(1,'#ff6a5a'); x.fillStyle = sun; x.beginPath(); x.arc(w/2,380,130,0,7); x.fill(); x.fillStyle = '#8a3a7c'; for (let i=0;i<6;i++) x.fillRect(w/2-140,388+i*18,280,3+i);
  x.fillStyle = '#3a1f55'; x.beginPath(); x.moveTo(0,450); for (const [X,Y] of [[80,390],[150,440],[230,420],[330,452],[420,385],[512,440],[512,470],[0,470]]) x.lineTo(X,Y); x.fill(); x.fillStyle = '#14112a'; x.fillRect(0,455,w,h-455); x.strokeStyle = 'rgba(255,90,180,.55)'; x.lineWidth = 2; for (let i=0;i<9;i++) { x.beginPath(); x.moveTo(0,455+i*i*4.6); x.lineTo(w,455+i*i*4.6); x.stroke(); } x.fillStyle = '#22203c'; x.beginPath(); x.moveTo(w/2-22,455); x.lineTo(w/2+22,455); x.lineTo(w+30,h); x.lineTo(-30,h); x.fill(); x.fillStyle = '#ffe0a3'; for (let i=0;i<4;i++) x.fillRect(w/2-3-i,470+i*i*13,6+i*2,10+i*9);
  x.fillStyle = '#d92a20'; x.beginPath(); x.moveTo(128,640); x.quadraticCurveTo(136,590,180,586); x.lineTo(204,546); x.quadraticCurveTo(256,532,308,546); x.lineTo(332,586); x.quadraticCurveTo(378,590,384,640); x.fill(); x.fillStyle = '#1b2440'; x.beginPath(); x.moveTo(197,582); x.lineTo(214,554); x.quadraticCurveTo(256,546,298,554); x.lineTo(315,582); x.fill(); x.fillStyle = '#0b0a12'; x.fillRect(134,636,48,34); x.fillRect(330,636,48,34); x.fillStyle = '#ffcf6a'; x.fillRect(146,606,56,12); x.fillRect(310,606,56,12);
  x.font = `italic 700 158px ${F}`; x.textAlign = 'center'; x.fillStyle = '#ff2d78'; x.fillText('NITRO',w/2+6,168); x.fillStyle = '#fff'; x.fillText('NITRO',w/2,162); text(x,'Le vieux circuit rouvre',w/2,712,36,'#ffe0a3',600); };
function standGoods(b) {
  for (const x of [-.585,.585]) b.add(G.rbox(.03,1.52,.42,.008), oak(), x,.76,0); b.add(G.box(1.14,1.46,.012), P('#23262d',.75), 0,.75,-.2);
  for (const y of [.09,.38,.9,1.44]) { b.add(G.rbox(1.14,.026,.41,.004), oakX(), 0,y,0); b.add(G.box(1.14,.038,.008), P('#1530c8',.45), 0,y-.004,.209); }
  b.add(G.box(1.2,.15,.03), P('#1530c8',.5), 0,1.595,-.18); b.add(G.plane(1.1,.13), sign('acc',1.1,.13,'ACCESSOIRES','#1530c8','#fff',.35), 0,1.595,-.164);
  b.add(G.box(1.1,.008,.012), M('strip',{ color:'#fff', emissive:'#fff1d8', emissiveIntensity:2.2 }), 0,1.421,.17); b.add(G.box(1.17,.07,.38), blk(), 0,.035,-.01);
  for (let y=.17;y<1.4;y+=.085) b.add(G.box(1.135,.006,.003), P('#101216',.9), 0,y,-.1928);
  for (const x of [-.562,.562]) for (const y of [.09,.38,.9,1.44]) for (const z of [-.14,.14]) b.add(G.cyl(.007,.016,10), steel(), x,y-.02,z,0,0,Math.PI/2);
  for (const x of [-.6015,.6015]) for (const y of [.09,.38,.9,1.44]) for (const z of [-.14,.14]) b.add(G.cyl(.009,.003,12), P('#8a6b45',.55), x,y,z,0,0,Math.PI/2);
  // dos habillé : panneau de chêne, deux traverses et le même bandeau, pour ne pas montrer un mur noir depuis l'établi
  b.add(G.box(1.14,1.4,.008), oakX(), 0,.76,-.209); for (const y of [.48,1.04]) b.add(G.box(1.14,.05,.008), P('#1530c8',.45), 0,y,-.215); b.add(G.plane(1.1,.13), sign('acc',1.1,.13,'ACCESSOIRES','#1530c8','#fff',.35), 0,1.595,-.197, 0,Math.PI,0);
}
function standWall(b) {
  b.add(G.rbox(1.6,1.9,.03,.006), M('peg', () => ({ roughness:.6, map:(() => { const t = mapOf(256,256,(x,w) => { x.fillStyle = '#e4e4e0'; x.fillRect(0,0,w,w); for (let i=0;i<8;i++) for (let j=0;j<8;j++) { x.fillStyle = '#fff'; x.beginPath(); x.arc(16+i*32,17.5+j*32,4,0,7); x.fill(); x.fillStyle = '#35373c'; x.beginPath(); x.arc(16+i*32,16+j*32,3.6,0,7); x.fill(); } }); t.repeat.set(3,3.5); return t; })() })), 0,1.05,-.16);
  for (const x of [-.782,.782]) b.add(G.rbox(.035,2.1,.05,.008), blk(), x,1.05,-.16); b.add(G.rbox(1.6,.09,.4,.008), blk(), 0,.055,0);
  for (const y of [.6,1.22]) { b.add(G.rbox(1.56,.016,.26,.004), M('glassS',{ color:'#cfe6ea', transparent:true, opacity:.35, roughness:.05, metalness:.2, depthWrite:false }), 0,y,0); b.add(G.box(1.56,.022,.012), chrome(), 0,y,.13); for (const x of [-.72,-.24,.24,.72]) { b.add(G.box(.016,.02,.24), chrome(), x,y-.018,-.02); b.add(G.box(.016,.12,.012), chrome(), x,y-.07,-.135); } }
  const cards = [['HDMI','2 m','#1530c8'],['USB-C','1 m','#17181b'],['RJ45','5 m','#c4231c'],['DP 1.4','2 m','#17181b'],['JACK','1,5 m','#1530c8']], sheetM = print('blister',960,288,(g,W,h) => { const w = W/5; cards.forEach(([t,l,c],n) => { g.save(); g.translate(n*w,0); g.fillStyle = '#eef0f2'; g.fillRect(0,0,w,h); g.fillStyle = '#35373c'; g.beginPath(); g.roundRect(70,14,52,12,6); g.fill(); g.fillStyle = c; g.fillRect(0,40,w,58); text(g,t,w/2,71,44); g.strokeStyle = '#1b1c20'; g.lineWidth = 7; for (let i=0;i<4;i++) { g.beginPath(); g.ellipse(w/2,172,58-i*5,46-i*5,.12*i,0,7); g.stroke(); } g.fillStyle = '#9da1a6'; g.fillRect(50,212,26,34); g.fillRect(116,212,26,34); text(g,l,w/2,268,34,'#17181b'); g.restore(); }); });
  for (const [n,x] of [-.5,-.3,.1,.35,.55].entries()) { const face = G.plane(.094,.146), u = face.attributes.uv; for (let i=0;i<u.count;i++) u.setX(i,(u.getX(i)+n)/5); b.add(G.box(.098,.15,.003), white(), x,1.657,-.128); b.add(face, sheetM, x,1.657,-.1262); b.add(G.cyl(.005,.075,8), chrome(), x,1.72,-.124,Math.PI/2); b.add(G.sph(.0065,10), chrome(), x,1.72,-.087); }
  for (const x of [-.782,.782]) for (let y=.16;y<2;y+=.3) b.add(G.cyl(.008,.004,10), steel(), x,y,-.134,Math.PI/2);
  b.add(G.box(1.6,.18,.06), P('#1530c8',.5), 0,2.02,-.14); b.add(G.plane(1.5,.15), sign('gear',1.5,.15,'MATÉRIEL GAMING','#1530c8','#fff',.35), 0,2.02,-.108); b.add(G.box(1.56,.01,.02), M('strip',{ color:'#fff', emissive:'#fff1d8', emissiveIntensity:2.2 }), 0,1.925,-.12);
}
function tablePC(b) {
  const board = once('board', () => { rs = 9; const m = new THREE.MeshStandardMaterial({ roughness:.42, map:mapOf(512,512,(x,w) => { for (let i=0;i<10;i++) { const Y = i*51.2; let X = -rnd()*300; while (X<w) { const L = 180+rnd()*320; x.fillStyle = ['#b98d5b','#c29a69','#af8454','#bd9262'][rnd()*4|0]; x.fillRect(X,Y,L,52); x.fillStyle = 'rgba(60,35,15,.4)'; x.fillRect(X,Y,1.5,52); X += L; } x.fillStyle = 'rgba(60,35,15,.3)'; x.fillRect(0,Y,w,1); for (let k=0;k<70;k++) { x.fillStyle = k%3?'rgba(80,45,20,.16)':'rgba(255,230,190,.14)'; x.fillRect(rnd()*w,Y+rnd()*50,30+rnd()*120,1+rnd()); } } }) }); m.userData = { scale:.8 }; return m; });
  b.add(G.rbox(1.3,.045,.7,.012), board, 0,.782,0); for (const x of [-.57,.57]) for (const z of [-.28,.28]) { b.add(G.rbox(.048,.76,.048,.008), blk(), x,.38,z); b.add(G.cyl(.02,.012,12), chrome(), x,.006,z); }
  for (const z of [-.28,.28]) b.add(G.rbox(1.11,.055,.022,.004), blk(), 0,.73,z); for (const x of [-.57,.57]) { b.add(G.rbox(.022,.055,.53,.004), blk(), x,.73,0); b.add(G.rbox(.03,.03,.53,.005), blk(), x,.2,0); }
  b.add(G.rbox(1.12,.022,.5,.005), board, 0,.215,0);
  for (const x of [-.53,.53]) for (const z of [-.24,.24]) { const sx = Math.sign(x), sz = Math.sign(z); b.add(G.box(.075,.005,.075), steel(), x-sx*.02,.757,z-sz*.02); for (const [dx,dz] of [[0,.022],[.022,0]]) b.add(G.cyl(.006,.004,8), blk(), x-sx*(.02+dx),.753,z-sz*(.02+dz)); b.add(G.cyl(.005,.003,8), steel(), sx*.596,.73,sz*.28,0,0,Math.PI/2); }
  b.add(G.tor(.022,.005,20), blk(), -.45,.8055,-.24,Math.PI/2); b.add(G.cyl(.018,.002,20), P('#050506',.9), -.45,.8052,-.24); b.add(tube([[-.45,.76,-.24],[-.52,.6,-.27],[-.56,.3,-.3],[-.54,.02,-.31],[-.5,.008,-.33]],.0045,30), blk());
  const kraft = P('#a57c4f',.85), tape = P('#c9a871',.45);
  b.add(G.rbox(.3,.16,.24,.006), kraft, .27,.307,-.02,0,.14); b.add(G.box(.303,.002,.05), tape, .27,.3875,-.02,0,.14); b.add(G.box(.09,.06,.002), white(), .3,.3,.102,0,.14);
  for (let i=0;i<4;i++) b.add(G.tor(.075-i*.006,.006,28), blk(), -.22+i*.004,.232+i*.01,.02,Math.PI/2);
  const card = print('card',512,320,(x,w,h) => { x.fillStyle = '#fbfaf6'; x.fillRect(0,0,w,h); x.fillStyle = '#1530c8'; x.fillRect(0,0,w,74); text(x,'REBOOT',w/2,40,56); text(x,'PRÊT À JOUER',w/2,170,92,'#141518',700,468); text(x,'Monté et testé ici',w/2,254,46,'#55585f',600); });
  b.push(.48,.805,.24,-.3); b.add(G.box(.17,.106,.004), white(), 0,.05,0,-.28); b.add(G.plane(.162,.1), card, 0,.0505,.0028,-.28); b.add(G.box(.17,.106,.004), white(), 0,.05,-.03,.28); b.pop();
}
const BUILD = { stand_goods:standGoods, stand_wall:standWall, table_pc:tablePC, setup_game:setup, plant, cactus, rug, sofa, lamp, arcade, neon_sign:neon, poster_gpu:b => poster(b,'g',gpuArt), poster_race:b => poster(b,'r',raceArt) };
const proto = {};
// Ombres de contact : [x, z, largeur, profondeur], tenues dans l'emprise. La matière est verrouillée pour que le fantôme de pose ne la repeigne pas en vert.
const SHADE = { stand_goods:[[0,-.01,1.2,.44]], stand_wall:[[0,0,1.6,.4]], table_pc:[[0,0,1.26,.66],[-.57,-.28,.14,.14],[.57,-.28,.14,.14],[-.57,.28,.14,.14],[.57,.28,.14,.14]], setup_game:[[0,-.28,1.56,.72]], siege:[[0,0,.62,.6]], plant:[[0,0,.44,.44]], cactus:[[0,0,.31,.31]], sofa:[[0,0,1.68,.78]], lamp:[[0,0,.38,.38]], arcade:[[0,0,.68,.68]] };
let shadeMat;
function shade(id) {
  shadeMat ??= new THREE.MeshBasicMaterial({ map:softShade(), transparent:true, opacity:.75, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2 });
  const m = new THREE.Mesh(once('sh'+id, () => mergeGeometries(SHADE[id].map(([x,z,w,d]) => new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,.017,z)))), shadeMat); Object.defineProperty(m,'material',{ get:() => shadeMat, set:() => {} }); m.renderOrder = -1; m.name = 'contact'; return m;
}
// Chaque modèle n'est construit qu'une fois, fusionné par matière, puis copié
export function decorModel(id) {
  if (!proto[id]) { const g = new THREE.Group(), b = new Batch(); rs = 7; BUILD[id]?.(b,g);
    g.updateMatrixWorld(true); g.traverse(m => { if (!m.isMesh) return; const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld); if (!b.map.has(m.material)) b.map.set(m.material,[]); b.map.get(m.material).push(geo); }); // accessoires et halo posés : fusionnés avec le meuble
    const out = proto[id] = new THREE.Group(); flushLight(b,out); if (id==='setup_game') out.add(siege()); if (DECOR[id].flat) out.children.forEach(o => o.castShadow = false); }
  const g = proto[id].clone(); g.traverse(m => m.isMesh && cutShadows(m,m.userData.cut[0])); if (SHADE[id]) g.add(shade(id)); g.getObjectByName('siege')?.add(shade('siege')); g.userData = { id }; return g;
}
// Courant coupé : écrans, néons et ampoules s'éteignent (matières partagées par tous les meubles)
const GLOW = ['mrgb','mneon2','mbulb','mshade','mmarq','mslot','mstrip','mscrw','mscrarc','mfan0','mfan1','mfan2','mwled','sgacc','sggear'];
export function powerDecor(on) { for (const k of GLOW) { const m = C[k]; if (!m) continue; m.userData.max ??= m.emissiveIntensity; m.emissiveIntensity = on ? m.userData.max : 0; } if (C.halo) C.halo.opacity = on ? 1 : 0; }
// Article dans une case du présentoir
const priceTag = price => once('tag'+price, () => new THREE.MeshStandardMaterial({ roughness:.55, map:canvasTex(256,76,(x,w,h) => { x.fillStyle = '#f7f6f1'; x.fillRect(0,0,w,h); x.fillStyle = '#e8b81c'; x.fillRect(0,0,18,h); text(x,price+' €',w/2+8,h/2+3,62,'#141518'); }) }));
const addTag = (root,id,x,y,z,h) => { const q = new THREE.Mesh(G.plane(.092,h), priceTag(GOODS[id].sell)); q.position.set(x,y,z); q.userData.item = id; q.receiveShadow = true; root.add(q); };
// Présentoir entièrement vide : une étiquette à anneau orange sur chaque case, sans texte
const emptyTag = () => once('tagvide', () => new THREE.MeshStandardMaterial({ roughness:.55, map:canvasTex(256,76,(x,w,h) => { x.fillStyle = '#f7f6f1'; x.fillRect(0,0,w,h); x.strokeStyle = '#ff8a1f'; x.lineWidth = 15; x.beginPath(); x.arc(w/2,h/2,24,0,7); x.stroke(); }) }));
export function fillSlots(root, d, pics) { root.children.filter(c => c.userData.item).forEach(c => root.remove(c)); slotsOf(d.id).forEach(([x,y,z],i) => { const id = d.items?.[i], wall = d.id==='stand_wall'; if (!id && !d.items?.some(Boolean)) { const q = new THREE.Mesh(G.plane(.092,wall?.022:.028),emptyTag()); q.position.set(x,y-(wall?-.006:.003),wall?.1375:.214); q.userData.item = 'vide'; q.receiveShadow = true; root.add(q); return; } if (!id || !GOODS[id]) return; addTag(root,id,x, y-(wall?-.006:.003), wall?.1375:.214, wall?.022:.028); const o = goodsBox(id,pics(id)); o.scale.setScalar(o.userData.k); o.position.set(x,y+.014,z); o.rotation.y = ((i*37)%5-2)*.03; o.userData.item = id; o.userData.i = i; root.add(o); }); }
