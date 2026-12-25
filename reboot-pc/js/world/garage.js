// Le local, découpé en sections qu'on allume ou qu'on éteint selon les travaux.
// Pièce : x ±4,5 · z ±3,5 · hauteur 3,2 m. Façade en z = +3,5. Showroom : x −11,1 → −4,5.
import * as THREE from 'three';
import { Batch, bake } from './batch.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, blob, softShade, edgeShade, pineTex, retouche } from './textures.js';
import { prop, material } from '../core/assets.js';
import { tween, ease, wait } from '../core/tween.js';
import { sfx } from '../core/audio.js';
import { finish, flushLight, LG as G } from './finishes.js';

export const BENCH = { x:-.6, y:.92, z:-3.03, w:2.8, d:.8, pc:new THREE.Vector3(-1.05,.92,-2.98), screen:new THREE.Vector3(.22,.92,-3.16) };
const V3 = (...a) => new THREE.Vector3(...a);
export const COUNTER = { x:2.2, z:1.3, y:.98, client:[1.42,1.3,Math.PI/2], staff:[2.98,1.3,-Math.PI/2], pc:V3(2.2,.98,.86), till:V3(2.2,.98,1.78) };
export const SPOTS = { shelf:[[1.325,-2.12],[1.095,-1.24],[1.095,-.7]].map(([y,z]) => V3(4.12,y,z)), big:[[1.13,-2.3],[1.13,-1.5],[1.13,-.7],[.4,-2.3],[.4,-1.5],[.4,-.7]].map(([y,z]) => V3(4.1,y,z)), cases:[0,1,2,3,4,5].map(i => V3(-3.95,i<3?.158:.634,.05+i%3*.452)), box:V3(-1.75,0,2.55), wip:[.21,.55,.89,1.23].map(z => V3(4.225,.62,z)) /* PC à finir, debout côte à côte sous les PC de rêve */, window:[[2.1,3.12],[3.1,3.12]].map(([x,z]) => V3(x,.5,z)) };
const SMALL = ['screwdriver','adjustable_wrench','wall_clock','pipe_support_metal','pipe_thin_support_metal']; // trop petits pour une ombre utile
// Verre : il garde le reflet du ciel et de la pièce, mais plus les points éblouissants des lampes, qui flottaient en taches blanches sur la rue
const vitre = m => { m.onBeforeCompile = o => { o.fragmentShader = o.fragmentShader.replace('#include <aomap_fragment>','reflectedLight.directSpecular = vec3(0.);\n#include <aomap_fragment>'); }; m.customProgramCacheKey = () => 'vitre'; return m; };
export class Garage {
  constructor(scene, M, q) {
    this.scene = scene; this.M = M; this.colliders = []; this.root = new THREE.Group(); scene.add(this.root);
    this.demarque(); this.doorOpen = 0; this.powerOn = 0; this.sec = {}; this.glass = 0; this.q = q;
    this.mWall = M.wall.clone(); this.mFloor = M.floor.clone(); this.mBench = M.wood.clone(); this.mWall.userData = { scale:2.5 }; this.mFloor.userData = { scale:3.2 }; this.mBench.userData = { scale:1.5 };
    for (const n of ['base','sideA','frontA','junk','shelfA','desk0','street']) this.build(n);
    this.lights(q); this.pendant(); this.dust(); this.setGlassDoor(0);
  }
  // Marques et autocollants des modèles photo, recouverts ; le carton livré se distingue des vieux cartons du décor
  demarque() {
    const F = '"Barlow Condensed",sans-serif', de = (n,ref,paint) => retouche(material(n).map, ref, paint);
    const nom = (x,t,X,Y,h,c,max) => { x.fillStyle = c; x.font = `700 ${h}px ${F}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t,X,Y,max); };
    de('Television_01',1024,x => { x.fillStyle = '#b9b9b7'; x.fillRect(379,709,97,21); nom(x,'NOVAVOX',427,720,19,'#43464a',86); x.fillStyle = '#242322'; x.fillRect(509,744,27,108); x.save(); x.translate(522,798); x.rotate(-Math.PI/2); nom(x,'NOVAVOX',0,0,21,'#d9d9d6',96); x.restore(); });
    de('screwdriver',512,(x,c) => { x.save(); x.setTransform(1,0,0,1,0,0); const k = c.width/512; x.drawImage(c,88*k,344*k,112*k,22*k,88*k,318*k,112*k,22*k); x.restore(); });
    for (const n of ['plastic_broom','plastic_broom_bristles']) de(n,512,x => { x.fillStyle = '#f3ede0'; x.fillRect(363,408,30,60); });
    // coffret : les deux autocollants anglais passent en français (le modèle les lit à l'envers)
    de('power_box_01',1024,x => { const colle = (X,Y,w,h,fond,dessin) => { x.save(); x.translate(X+w/2,Y+h/2); x.rotate(Math.PI); x.fillStyle = fond; x.fillRect(-w/2,-h/2,w,h); dessin(w,h); x.restore(); };
      colle(89,532,80,36,'#e2c93a',w => { x.fillStyle = '#f4f2ea'; x.fillRect(-37,-15,74,30); nom(x,'DANGER',0,-8,13,'#17181b',w); nom(x,'Couper le courant',0,3,9,'#17181b',70); nom(x,'avant d’ouvrir',0,11,9,'#17181b',70); });
      colle(94,568,72,45,'#f2efe8',() => { ['EN CAS DE FUITE,','COUPER LE COURANT','IMMÉDIATEMENT'].forEach((t,i) => nom(x,t,0,-4+i*10,10,'#a3151a',66)); /* le haut de l'autocollant passe sous la platine */ }); });
    // vieux cartons : ternis. Le carton livré : ruban bleu au nom du magasin et bon de livraison, dessinés par-dessus sa photo
    const neuf = material('cardboard_box_01'), boite = new THREE.Box3(); this.vieux = neuf.clone(); this.vieux.color.multiply(new THREE.Color('#8f8a82'));
    prop('cardboard_box_01').traverse(m => { if (m.isMesh) { m.geometry.computeBoundingBox(); boite.union(m.geometry.boundingBox); } });
    const t = canvasTex(512,128,x => { x.fillStyle = '#1530c8'; x.fillRect(0,0,512,64); for (let X=86;X<512;X+=170) nom(x,'REBOOT PC',X,34,44,'#fff',140); x.fillStyle = '#f4f3ee'; x.fillRect(0,64,128,64); nom(x,'LIVRAISON',64,78,20,'#17181b',110); x.fillStyle = '#17181b'; for (let X=16,i=0;X<112;i++) { const w = 1+(i*7)%4; x.fillRect(X,92,w,22); X += w+2; } nom(x,'REBOOT PC',64,121,12,'#17181b',110); });
    const s = boite.getSize(new THREE.Vector3()), c = boite.getCenter(new THREE.Vector3()), v = n => `vec3(${n.x.toFixed(4)},${n.y.toFixed(4)},${n.z.toFixed(4)})`;
    this.coupe = { value:-1 }; /* fente du cutter, du fond (-.5) vers le joueur (.5) ; -1 : ruban intact */ neuf.onBeforeCompile = o => { o.uniforms.ruban = { value:t }; o.uniforms.coupe = this.coupe;
      o.vertexShader = 'varying vec3 bp, bn;\n'+o.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbp = position; bn = normal;');
      o.fragmentShader = 'varying vec3 bp, bn; uniform sampler2D ruban; uniform float coupe;\n'+o.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      if (!gl_FrontFacing) diffuseColor.rgb *= vec3(.8,.72,.62); else { vec3 q = (bp - ${v(c)}) / ${v(s)}; vec3 n = abs(normalize(bn)), aa = max(fwidth(q), vec3(1e-5)); /* bords fondus sur un pixel : ils faisaient un escalier */ float dz = abs(q.z);
        if (n.y > .6 || n.x > .6) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(ruban, vec2((n.y > .6 ? q.x : q.y)*1.3+.5, .75 + clamp(n.y > .6 || q.x < 0. ? -q.z : q.z, -.084, .084)*2.9)).rgb, clamp((.085-dz)/aa.z+.5, 0., 1.));
        if (n.y > .6 && q.x < coupe) diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.45,.52,.88), clamp((.005-dz)/aa.z+.5, 0., 1.)), vec3(.012), clamp((.003-dz)/aa.z+.5, 0., 1.));
        if (n.x > .6) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(ruban, vec2(clamp(q.x > 0. ? .4-q.z : q.z-.13, .002, .268)/.27*.25, clamp(q.y+.3, .003, .415)/.42*.5)).rgb, clamp(min((.135-abs(q.z-.265))/aa.z, (.21-abs(q.y+.09))/aa.y)+.5, 0., 1.)); }`); };
    neuf.customProgramCacheKey = () => 'livraison';
  }
  // Construit une section à la demande : décor fixe fusionné + objets mobiles
  build(n) {
    if (this.sec[n]) return this.sec[n]; const g = this.sec[n] = new THREE.Group(); this.root.add(g); this.cur = g; this.curN = n; const b = new Batch(), props = this.props = []; this.under = []; this.dirt = []; this.dirtTop = []; this['s_'+n](b); if (this.dirtTop.length) { const h = new THREE.Mesh(mergeGeometries(this.dirtTop), this.dirtMat); h.renderOrder = -1; h.name = 'crasse'; h.position.y = this.topY||0; g.add(h); (this.tops ??= []).push(h); } /* pénombre du haut : suit la tôle ou le faux plafond (renovate) */ if (this.dirt.length) { const d = new THREE.Mesh(mergeGeometries(this.dirt), this.dirtMat); d.renderOrder = -1; d.name = 'crasse'; g.add(d); } flushLight(b, g, [this.M.cream, this.M.blue, this.M.white]); /* petits détails sans ombre portée : on économise la passe d'ombres */ for (const p of props) { const bx = new THREE.Box3().setFromObject(p); if (bx.min.y > -.05 && bx.min.y < .03) this.under.push([(bx.min.x+bx.max.x)/2, (bx.min.z+bx.max.z)/2, bx.max.x-bx.min.x, bx.max.z-bx.min.z]); } this.contact(g,this.under); if (props.length) { g.add(bake(g, props)); props.forEach(p => p.removeFromParent()); } this.props = null; this.cur = null; return g;
  }
  show(n, on) { if (on) this.build(n); const g = this.sec[n]; if (g) g.visible = on; for (const c of this.colliders) if (c.sec === n) c.off = !on; }
  // Applique les travaux achetés
  renovate(s) {
    const u = s.use, front = u.front==='luxe' ? 'C' : u.front==='vitrine' ? 'B' : 'A'; this.front = front; this.show('junk',!s.up.clean); this.show('frontA',front==='A'); this.show('frontB',front==='B'); this.show('frontC',front==='C'); this.show('sideA',!s.up.showroom); this.show('sideB',!!s.up.showroom); this.show('room',!!s.up.showroom); this.roomMat ??= new THREE.MeshStandardMaterial({ color:'#fff', emissive:'#f4f7ff', emissiveIntensity:0 }); if (u.light==='light_rail') this.build('ceilB'); this.show('roomLed',!!s.up.showroom && u.light!=='light_rail'); this.show('roomRail',!!s.up.showroom && u.light==='light_rail');
    this.show('shelfA',!s.up.shelf_big); this.show('shelfB',!!s.up.shelf_big); this.show('shelfW',!!s.up.shelf_wip); this.show('desk0',!u.desk); this.show('deskA',u.desk==='desk_wood'); this.show('deskB',u.desk==='desk_luxe'); this.show('ceilA',u.light==='light_led'); this.show('ceilB',u.light==='light_rail'); /* le toit choisi remplace la plaque d'origine de l'éclairage, ou cache la tôle */ this.show('platA',u.light==='light_led' && !u.ceil); this.show('platB',u.light==='light_rail' && !u.ceil); this.show('platLed',!!s.up.showroom && u.light!=='light_rail' && !u.ceil); this.show('platRail',!!s.up.showroom && u.light==='light_rail' && !u.ceil); if (u.ceil) finish(this.mCeil ??= Object.assign(new THREE.MeshStandardMaterial(), { userData:{ scale:1.6 } }), u.ceil, this.M.roof); this.show('toit',!!u.ceil); this.show('toitRoom',!!u.ceil && !!s.up.showroom); this.lightKind = u.light||null; this.topY = u.light || u.ceil ? -.037 : .208; this.tops.forEach(o => o.position.y = this.topY);
    finish(this.mWall, u.wall||'wall_old', this.M.wall); finish(this.mFloor, u.floor||'floor_old', this.M.floor); finish(this.mBench, u.bench||'bench_old', this.M.wood); this.mWall.shadowSide = THREE.FrontSide; /* sinon le soleil fuit dans l'angle avant gauche */ this.tubes.forEach(t => t.g.visible = !u.light); this.shafts.forEach(o => o.visible = front==='A'); this.motes.visible = front==='A'; this.bounce.color.set(u.floor ? '#fff0dc' : '#ffc48a'); if (this.dirtMat) this.dirtMat.opacity = u.wall ? .3 : .85;
    if (this.signText !== s.shop) { this.signText = s.shop; for (const t of this.signs||[]) t(); } const ink = u.wall==='wall_blue'||u.wall==='wall_dark' ? '#e9e7e0' : '#1b2f9e'; this.brand.visible = !!u.wall; if (u.wall && this.inked !== ink+s.shop) { this.inked = ink+s.shop; this.brand.userData.paint(ink); } this.setPower(s.power); this.setDoor(s.door?1:0);
  }
  get shelfSpots() { return this.sec.shelfB?.visible ? SPOTS.big : SPOTS.shelf; }
  // Place un objet réel (modèle photo) dans le décor
  put(name,x,y,z,ry=0,sc=1,o={}) { const p = prop(name,name==='cardboard_box_01' ? { mats:{ [name]:this.vieux } } : o); p.position.set(x,y,z); p.rotation.set(o.rx||0,ry,o.rz||0); p.scale.setScalar(sc); if (SMALL.includes(name)) p.traverse(m => m.castShadow = false); this.cur.add(p); this.props.push(p); return p; }
  solid(x0,z0,x1,z1,y1=3,y0=0) { const c = new THREE.Box3(new THREE.Vector3(x0,y0,z0), new THREE.Vector3(x1,y1,z1)); c.sec = this.curN; this.colliders.push(c); return c; }
  s_base(b) {
    const { M } = this, w = this.mWall, T = .2; this.workshop(b); this.wallName();
    b.add(G.box(9,.1,7), this.mFloor, 0,-.05,0); b.add(G.box(9.4,.1,.4), M.floor, 0,-.052,3.7);
    { const f = new Batch(); f.add(G.box(9.4,3.4,T), w, 0,1.7,-3.6); f.flush(this.cur,false); } /* par Batch : lui seul met la brique à l'échelle, sinon elle s'étire sur 9 m */ /* rien derrière lui : sa propre ombre, sous le néon rasant, le couvrait de hachures */ this.solid(-4.7,-3.7,4.7,-3.5);
    b.add(G.box(T,3.4,7.4), w, 4.6,1.7,0); this.solid(4.5,-3.7,4.7,3.7);
    M.roof.shadowSide = THREE.FrontSide; b.add(G.box(9.8,.3,7.9), M.roof, 0,3.5,0); // épais, ombre prise sur le dessus : plus de filet de jour en haut des murs
    for (const z of [-2.6,-.9,.9,2.6]) b.add(G.box(9.2,.2,.12), M.wood, 0,3.24,z);
    for (const x of [-3,0,3]) b.add(G.box(.08,.1,7.2), M.wood, x,3.32,0);
    b.add(G.box(9,.12,.02), M.dark, 0,.06,-3.49);
    this.solid(-4.7,3.44,4.7,3.7); this.fuse();
    this.skirt(-4.5,-3.5,4.5,-3.5,0,1); this.skirt(4.5,-3.5,4.5,3.5,-1,0); this.corner(4.5,-3.5,-1,1); this.corner(-4.5,-3.5,1,1);
  }
  // Nom du magasin peint au-dessus de l'établi, une fois les murs refaits (le grand mur blanc était nu)
  wallName() {
    const t = canvasTex(1024,224,()=>{}), m = new THREE.Mesh(G.plane(2.5,.547), new THREE.MeshStandardMaterial({ map:t, transparent:true, depthWrite:false, roughness:.7, polygonOffset:true, polygonOffsetFactor:-2 })); m.position.set(-.75,2.66,-3.494); m.receiveShadow = true; m.visible = false; this.cur.add(m); this.brand = m;
    m.userData.paint = ink => { const x = t.image.getContext('2d'); x.clearRect(0,0,1024,224); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 150px "Barlow Condensed",sans-serif'; x.fillText(this.signText||'REBOOT',512,88,850 /* entre les deux tubes électriques : un nom long passait dessous */); x.fillRect(332,172,360,6); x.font = '600 34px "Barlow Condensed",sans-serif'; x.fillText('A T E L I E R',512,204); t.needsUpdate = true; };
  }
  s_sideA(b) { b.add(G.box(.2,3.4,7.4), this.mWall, -4.6,1.7,0); b.add(G.box(.02,.12,7), this.M.dark, -4.49,.06,0); this.solid(-4.7,-3.7,-4.5,3.7); this.skirt(-4.5,-3.5,-4.5,3.5,1,0); this.corner(-4.5,3.5,1,-1); }
  s_sideB(b) { b.add(G.box(.2,3.4,4.95), this.mWall, -4.6,1.7,-1.225); b.add(G.box(.2,3.4,.45), this.mWall, -4.6,1.7,3.475); b.add(G.box(.2,.8,2), this.mWall, -4.6,3,2.25); for (const z of [1.27,3.23]) b.add(G.box(.26,2.64,.05), this.M.dark, -4.6,1.3,z); b.add(G.box(.26,.05,2), this.M.dark, -4.6,2.6,2.25); b.add(G.box(.1,.1,2), this.mFloor, -4.55,-.05,2.25); /* s’arrête où commence le sol du showroom : les deux scintillaient */ this.solid(-4.7,-3.7,-4.5,1.27); this.solid(-4.7,3.23,-4.5,3.7); this.skirt(-4.5,-3.5,-4.5,1.25,1,0); this.skirt(-4.5,3.25,-4.5,3.5,1,0); this.corner(-4.5,3.5,1,-1); }
  // Façade d'origine : rideau x −2,1→0,9 (2,6 m) · fenêtre x 2,1→3,7
  s_frontA(b) {
    const { M } = this, w = this.mWall, T = .2;
    b.add(G.box(2.6,3.4,T), w, -3.4,1.7,3.6); b.add(G.box(1.2,3.4,T), w, 1.5,1.7,3.6); b.add(G.box(3,.8,T), w, -.6,3,3.6);
    b.add(G.box(1,3.4,T), w, 4.2,1.7,3.6); b.add(G.box(1.6,1.2,T), w, 2.9,.6,3.6); b.add(G.box(1.6,1.0,T), w, 2.9,2.9,3.6);
    for (const x of [-2.1,.9]) b.add(G.box(.09,2.6,.3), M.rust, x,1.3,3.56);
    b.add(G.box(3.2,.42,.38), M.rust, -.6,2.78,3.3);
    for (const x of [2.1,2.63,3.17,3.7]) b.add(G.box(.05,1.2,.08), M.rust, x,1.8,3.6);
    for (const y of [1.2,1.8,2.4]) b.add(G.box(1.65,.05,.08), M.rust, 2.9,y,3.6);
    b.add(G.box(1.75,.05,.3), M.wood, 2.9,1.19,3.5);
    for (const [x,y] of [[2.365,1.5],[2.9,1.5],[3.435,1.5],[2.365,2.1],[2.9,2.1],[3.435,2.1]]) b.add(G.box(.5,.56,.008), vitre(M.glassy), x,y,3.6); /* six carreaux ; le reflet des lampes y flottait en boule blanche */
    b.add(G.box(9.8,.26,.5), M.rust, 0,3.44,3.85); this.doorway(b);
    this.skirt(-4.5,3.5,-2.15,3.5,0,-1); this.skirt(.95,3.5,4.5,3.5,0,-1);
    // caisson du rideau : joues boulonnées et lèvre ; montants vissés ; seuil métal
    for (const x of [-2.2,1]) { b.add(G.rbox(.03,.46,.41,.006), M.dark, x,2.78,3.3); for (const y of [2.62,2.94]) for (const z of [3.16,3.44]) this.screw(b,x+(x<0?-.017:.017),y,z,.008,0,Math.PI/2); }
    b.add(G.box(3.2,.012,.02), M.dark, -.6,2.575,3.118); for (let x=-2.0;x<.9;x+=.36) { this.screw(b,x,2.93,3.108,.007); this.screw(b,x,2.63,3.108,.007); }
    for (const x of [-2.1,.9]) for (let y=.18;y<2.5;y+=.46) this.screw(b,x,y,3.408,.009);
    b.add(G.rbox(2.91,.008,.14,.003), M.dark, -.6,.004,3.48); /* acier brossé sombre : au soleil, l'inox faisait une barre blanche */ for (let x=-1.9;x<.8;x+=.45) this.screw(b,x,.0085,3.45,.006,0);
    // interrupteur entre la porte et la fenêtre, goulotte jusqu'au plafond
    b.add(G.rbox(.082,.082,.014,.006), M.white, 1.3,1.15,3.493); b.add(G.rbox(.034,.05,.008,.003), M.white, 1.3,1.15,3.484,.09); b.add(G.box(.014,1.99,.01), M.white, 1.3,2.19,3.495);
    // fenêtre : crémone, nez de rebord, paumelles
    b.add(G.rbox(.026,.12,.012,.004), M.steel, 2.63,1.72,3.555); b.add(G.cyl(.011,.02,10), M.steel, 2.63,1.76,3.545,Math.PI/2); b.add(G.rbox(.016,.1,.018,.006), M.black, 2.63,1.72,3.53);
    { const nez = G.rbox(1.78,.056,.05,.012).clone(), u = nez.attributes.uv; for (let i=0;i<u.count;i++) u.setY(i,.4+u.getY(i)*.035); b.add(nez, M.wood, 2.9,1.19,3.355); } /* veines à l’échelle : toute la photo était écrasée dans 3 cm, en pointillés */ this.solid(2,3.33,3.79,3.5,1.22,1.16).soft = true; /* rebord : le PC porté s’y arrête */ for (const x of [2.13,3.67]) for (const y of [1.45,2.15]) b.add(G.cyl(.008,.09,8), M.dark, x,y,3.552);
  }
  // Vitrines : verre, porte battante, enseigne au nom du magasin
  glassFront(b, o) {
    const { M } = this, F = o.frame, w = o.band; const pane = (x0,x1,y0,y1) => { b.add(G.box(x1-x0,y1-y0,.012), o.glass, (x0+x1)/2,(y0+y1)/2,3.6); };
    b.add(G.box(9.4,3.4-o.top,.24), w, 0,(3.4+o.top)/2,3.62); for (const x of [-4.55,4.55]) b.add(G.box(.3,3.4,.24), w, x,1.7,3.62);
    if (o.sill) { b.add(G.box(3.2,o.sill,.22), w, -2.8,o.sill/2,3.61); b.add(G.box(4.4,o.sill,.22), w, 2.2,o.sill/2,3.61); }
    for (const x of o.bars) b.add(G.box(.055,o.top-o.sill,.09), F, x,(o.top+o.sill)/2,3.6); b.add(G.box(9.1,.06,.1), F, 0,o.top-.03,3.6); for (const [x,l] of [[-2.8,3.1],[2.2,4.3]]) b.add(G.box(l,.06,.1), F, x,o.sill+.03,3.6); b.add(G.box(1.2,.06,.1), F, -.6,2.3,3.6);
    const X = [-4.4,...o.bars,4.4].sort((p,q) => p-q); for (let i=0;i<X.length-1;i++) { if (X[i]>=-1.25 && X[i+1]<=.05) { pane(-1.2,0,2.33,o.top-.06); continue; } pane(X[i],X[i+1],o.sill+.06,o.top-.06); }
    const d = new THREE.Group(), db = new Batch(); db.add(G.box(1.14,2.2,.012), o.glass, .59,1.14,0); for (const x of [.03,1.15]) db.add(G.box(.05,2.26,.045), F, x,1.14,0); for (const y of [.05,2.24]) db.add(G.box(1.14,.07,.045), F, .59,y,0); for (const z of [-.05,.05]) { db.add(G.cyl(.012,.5,12), o.handle, 1.05,1.1,z); for (const y of [.9,1.3]) db.add(G.cyl(.008,.05,8), o.handle, 1.05,y,z/2, Math.PI/2); } db.flush(d); d.position.set(-1.19,0,3.6); this.cur.add(d); for (const x of [-1.199,-.001]) b.add(G.box(.032,2.25,.03), M.black, x,1.135,3.6); /* joints : 3 cm de jour laissaient passer un trait de soleil */ (this.leaves ??= []).push(d);
    // panneau ouvert / fermé
    const st = canvasTex(256,128,()=>{}), sg = new THREE.Mesh(G.box(.3,.15,.006), new THREE.MeshStandardMaterial({ map:st, roughness:.5 })); sg.position.set(.59,1.62 /* juste sous les yeux : on voit la main la toucher par en dessous, le mot reste lisible */,-.012); d.add(sg); (this.openSigns ??= []).push(on => { const x = st.image.getContext('2d'); x.fillStyle = on?'#1530c8':'#c5341d'; x.fillRect(0,0,256,128); x.fillStyle = '#fff'; x.font = '700 78px "Barlow Condensed",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(on?'OUVERT':'FERMÉ',128,70); st.needsUpdate = true; });
    // enseigne extérieure + lettres collées sur la vitre (à l'envers vues de l'intérieur, comme en vrai)
    const sign = canvasTex(2048,256,()=>{}), m = new THREE.MeshStandardMaterial({ map:sign, roughness:.5, emissiveMap:sign, emissive:'#fff', emissiveIntensity:o.lit }), p = new THREE.Mesh(G.plane(5.4,.62), m); p.position.set(0,(3.4+o.top)/2+.02,3.75); this.cur.add(p);
    const vin = canvasTex(1024,256,()=>{}), vm = new THREE.Mesh(G.plane(o.vin[1],o.vin[1]/4), new THREE.MeshStandardMaterial({ map:vin, transparent:true, side:2, roughness:.6, depthWrite:false })); vm.position.set(o.vin[0],1.95,3.612); this.cur.add(vm);
    const paint = () => { const x = sign.image.getContext('2d'); x.fillStyle = o.signBg; x.fillRect(0,0,2048,256); x.fillStyle = o.signFg; x.font = '700 200px "Barlow Condensed",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(this.signText||'REBOOT',1024,140); sign.needsUpdate = true; const v = vin.image.getContext('2d'); v.clearRect(0,0,1024,256); v.fillStyle = o.vinyl; v.textAlign = 'center'; v.font = '700 130px "Barlow Condensed",sans-serif'; v.fillText('PC SUR MESURE',512,120); v.font = '600 74px "Barlow Condensed",sans-serif'; v.fillText('MONTAGE · RÉPARATION',512,212); vin.needsUpdate = true; }; (this.signs ??= []).push(paint); paint();
    // banquette d'exposition derrière la vitre
    b.add(G.rbox(2.3,.46,.62,.01), o.ledge, 2.6,.23,3.14); b.add(G.rbox(2.34,.04,.66,.008), o.ledgeTop, 2.6,.48,3.14); b.add(G.box(2.2,.05,.5), M.black, 2.6,.025,3.14); b.add(G.box(2.32,.012,.632), M.black, 2.6,.455,3.14); for (const x of [2.46,3.46]) { b.add(G.tor(.022,.005,20), M.black, x,.5005,3.27,Math.PI/2); b.add(G.cyl(.018,.002,20), M.black, x,.5002,3.27); } /* passe-câbles des PC exposés */ this.under.push([2.6,3.14,2.3,.62]); this.solid(1.44,2.8,3.78,3.5,.5);
  }
  s_frontB(b) { const { M } = this, frame = new THREE.MeshStandardMaterial({ color:'#23262b', roughness:.42, metalness:.7 }), band = new THREE.MeshStandardMaterial({ color:'#1b2f9e', roughness:.55 }), glass = vitre(new THREE.MeshPhysicalMaterial({ color:'#eaf4f6', transparent:true, opacity:.1, roughness:.03, envMapIntensity:1.3, depthWrite:false })); this.glassFront(b, { frame, band, glass, handle:M.steel, sill:.42, top:2.68, bars:[-2.85,-1.24,.04,1.5,2.95], lit:.12, signBg:'#1b2f9e', signFg:'#ffffff', vinyl:'rgba(255,255,255,.92)', vin:[.77,1.34] /* entre deux montants */, ledge:M.white, ledgeTop:new THREE.MeshStandardMaterial({ color:'#3a3d42', roughness:.85 }) /* acier au soleil = tache brûlée */ }); }
  s_frontC(b) { const gold = new THREE.MeshStandardMaterial({ color:'#c59a4e', roughness:.42, metalness:1 }) /* brossé : poli, le reflet des lampes y éclatait en grande tache blanche */, band = new THREE.MeshStandardMaterial({ color:'#0e0f12', roughness:.3, metalness:.3 }), glass = vitre(new THREE.MeshPhysicalMaterial({ color:'#f2f6f6', transparent:true, opacity:.08, roughness:.02, envMapIntensity:1.6, depthWrite:false })); this.glassFront(b, { frame:gold, band, glass, handle:gold, sill:.06, top:2.86, bars:[-1.24,.04,2.2], lit:1.1, signBg:'#0e0f12', signFg:'#f3cf8a', vinyl:'rgba(232,196,128,.95)', vin:[1.12,1.9], ledge:band, ledgeTop:new THREE.MeshStandardMaterial({ color:'#8c6c37', roughness:.62, metalness:.7 }) /* or satiné : poli, il devenait une tache blanche au soleil */ }); }
  s_room(b) {
    const { M } = this, w = this.mWall; b.add(G.box(6.5,.1,7.14), this.mFloor, -7.85,-.05,.07); /* jusque sous le châssis : un filet de trottoir clair passait entre les deux */ b.add(G.box(6.6,3.4,.2), w, -7.9,1.7,-3.6); b.add(G.box(.2,3.4,7.4), w, -11.2,1.7,0); this.solid(-11.3,-3.7,-4.5,-3.5); this.solid(-11.3,-3.7,-11.1,3.7); this.solid(-11.3,3.44,-4.5,3.7);
    const F = new THREE.MeshStandardMaterial({ color:'#23262b', roughness:.42, metalness:.7 }), glass = vitre(new THREE.MeshPhysicalMaterial({ color:'#eaf4f6', transparent:true, opacity:.1, roughness:.03, envMapIntensity:1.3, depthWrite:false })); b.add(G.box(6.7,.6,.24), F, -7.9,3.08,3.62); for (const x of [-11.1,-9.5,-7.9,-6.3,-4.75]) b.add(G.box(.07,2.8,.1), F, x,1.4,3.6); b.add(G.box(6.4,.1,.1), F, -7.9,.05,3.6); for (let i=0;i<4;i++) b.add(G.box(1.55,2.68,.012), glass, -10.3+i*1.6,1.44,3.6);
    b.add(G.box(6.4,.12,.02), M.dark, -7.9,.06,-3.49); b.add(G.box(.02,.12,7), M.dark, -11.09,.06,0);
    this.skirt(-11.1,-3.5,-4.5,-3.5,0,1,3.155); this.skirt(-11.1,-3.5,-11.1,3.5,1,0,3.155); this.skirt(-4.7,-3.5,-4.7,1.25,-1,0,3.155); this.corner(-11.1,-3.5,1,1); this.corner(-4.7,-3.5,-1,1); this.corner(-11.1,3.5,1,-1);
    this.outlet(b,-10.45,.32,-3.5,0,2); this.outlet(b,-5.1,.32,-3.5,0,2); this.outlet(b,-11.1,.32,2.9,Math.PI/2,2);
    this.roomL = [-9.2,-6.4].map(x => { const l = new THREE.PointLight('#eef2ff',0,9,1.6); l.position.set(x,2.55,-.2); this.cur.add(l); return l; });
  }
  // Plafond du showroom : suit l'éclairage acheté, comme la grande salle
  s_roomLed(b) { for (const x of [-9.6,-7.85,-6.1]) for (const z of [-1.8,1.2]) b.add(G.box(1.1,.02,.3), this.roomMat, x,3.15,z); }
  s_roomRail(b) { const { M } = this;
    for (const x of [-9.9,-6.1]) { b.add(G.box(.035,.052,5.6), M.dark, x,3.136,0); /* rail plaqué au plafond, il flottait 2 cm dessous */ for (let z=-2.4;z<2.6;z+=1.2) { const t = x<-8?.3:-.3; b.add(G.cyl(.038,.13,18), M.black, x,3.045,z,.35,0,t); b.add(G.cyl(.031,.006,18), this.ledB, x+(x<-8?-.02:.02),2.98,z+.022,.35,0,t); } }
    for (const [w,d,x,z] of [[6.1,.03,-7.9,-3.3],[6.1,.03,-7.9,3.2],[.03,6.5,-10.9,-.05],[.03,6.5,-4.9,-.05]]) b.add(G.box(w,.02,d), this.ledC, x,3.145,z); }
  // Ombres de contact d'une section, fusionnées : [x, z, largeur, profondeur, angle, hauteur]
  contact(g, list) {
    if (!list.length) return; this.shadeMat ??= new THREE.MeshBasicMaterial({ map:softShade(), transparent:true, opacity:.75, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2 });
    const m = new THREE.Mesh(mergeGeometries(list.map(([x,z,w,d,ry=0,y=.0025]) => new THREE.PlaneGeometry(w*1.3+.07,d*1.3+.07).rotateX(-Math.PI/2).rotateY(ry).translate(x,y,z))), this.shadeMat); m.renderOrder = -2; m.name = 'contact'; g.add(m);
  }
  // Crasse et pénombre au pied des murs et dans les angles : [départ, long de l'arête, vers la surface]
  grime(list, to=this.dirt) {
    this.dirtMat ??= new THREE.MeshBasicMaterial({ map:edgeShade(), transparent:true, opacity:.9, depthWrite:false, side:2, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1 });
    const geos = list.map(([p,u,v]) => { const P = V3(...p), U = V3(...u), W = V3(...v), l = U.length()/1.6, q = [P, P.clone().add(U), P.clone().add(U).add(W), P.clone().add(W)], uv = [[0,0],[l,0],[l,1],[0,1]], i = [0,1,2,0,2,3], g = new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(i.flatMap(k => q[k].toArray()),3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(i.flatMap(k => uv[k]),2)); return g; });
    to.push(...geos); // fusionnés en un seul appel par section (build)
  }
  // Un pan de mur droit : de A à B (au sol), n = direction vers la pièce. Bande au sol, au pied et en haut du mur.
  skirt(ax,az,bx,bz,nx,nz,top=3.14) { const u = [bx-ax,0,bz-az]; this.grime([[[ax+nx*.002,.0018,az+nz*.002],u,[nx*.34,0,nz*.34]], [[ax+nx*.022,.002,az+nz*.022],u,[0,.46,0]]]); const P = [[[ax+nx*.004,top,az+nz*.004],u,[0,-.3,0]]]; if (top>3.14) this.grime(P); else this.grime(P,this.dirtTop); }
  corner(x,z,nx,nz) { this.grime([[[x+nx*.004,0,z+nz*.004],[0,3.34,0],[nx*.32,0,0]], [[x+nx*.004,0,z+nz*.004],[0,3.34,0],[0,0,nz*.32]]]); }
  // Prise de courant à la française ; ry : direction vers laquelle elle regarde
  outlet(b,x,y,z,ry=0,n=1) { const M = this.M; b.push(x,y,z,ry); b.add(G.rbox(.082*n+.004,.086,.014,.006), M.white, 0,0,.007);
    for (let i=0;i<n;i++) { const X = (i-(n-1)/2)*.08; b.add(G.tor(.027,.0022,24), M.white, X,0,.0145); for (const s of [-1,1]) b.add(G.cyl(.0036,.002,10), M.black, X+s*.0095,0,.0156,Math.PI/2); b.add(G.cyl(.0032,.008,10), M.steel, X,.0115,.019,Math.PI/2); } b.pop(); }
  cable(b,pts,r,m,seg=24) { b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p)),false,'catmullrom',.15),seg,r,r<.005?4:5), m); b.map.get(m).at(-1).userData.tiny = true; }
  screw(b,x,y,z,r=.006,rx=Math.PI/2,rz=0) { b.add(new THREE.CylinderGeometry(r,r,.004,14), this.M.steel, x,y,z,rx,0,rz); /* tête ronde : une fente sur six pans, de près, faisait un hexagone découpé */ const e = .0052, L = r*1.5, l = r*.28; /* fente à fleur des deux côtés : la vis peut regarder dans les deux sens */ if (rx) b.add(G.box(L,l,e), this.M.black, x,y,z,0,0,.7); else if (rz) b.add(G.box(e,l,L), this.M.black, x,y,z,.7); else b.add(G.box(L,e,l), this.M.black, x,y,z,0,.7); }
  ceiling(b, m) { b.add(G.box(9.1,.03,7.1), m, 0,3.12,0); } // entre de 5 cm dans les murs : bord à bord, la jointure se voyait en pointillés
  s_toit(b) { this.ceiling(b, this.mCeil); }
  s_toitRoom(b) { b.add(G.box(6.7,.08,7.4), this.mCeil, -7.9,3.2,0); }
  s_platB(b) { this.ceiling(b, new THREE.MeshStandardMaterial({ color:'#15171b', roughness:.9 })); }
  s_platLed(b) { b.add(G.box(6.7,.08,7.4), new THREE.MeshStandardMaterial({ color:'#e8e8e6', roughness:.9 }), -7.9,3.2,0); }
  s_platRail(b) { b.add(G.box(6.7,.08,7.4), new THREE.MeshStandardMaterial({ color:'#15171b', roughness:.9 }), -7.9,3.2,0); }
  s_platA(b) { const t = canvasTex(512,512,x => { x.fillStyle = '#e9e9e6'; x.fillRect(0,0,512,512); x.fillStyle = '#c4c4c0'; for (const a of [0,508]) { x.fillRect(a,0,4,512); x.fillRect(0,a,512,4); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; const dalle = G.box(9.1,.03,7.1), P = dalle.attributes.position, uv = dalle.attributes.uv; for (let i=0;i<P.count;i++) uv.setXY(i,(P.getX(i)+4.2)/1.2,(P.getZ(i)+3)/1.2); b.add(dalle, new THREE.MeshStandardMaterial({ map:t, roughness:.92 }), 0,3.12,0); /* joints peints dans la dalle : en relief, ils se voyaient en pointillés de loin */ }
  s_ceilA(b) { this.ledA = new THREE.MeshStandardMaterial({ color:'#fff', emissive:'#f5f8ff', emissiveIntensity:0 }); for (const [x,z] of [[-.6,-2.35],[-2.95,.65],[1.85,.65],[-.55,1.8]]) b.add(G.box(1.14,.012,.56), this.ledA, x,3.092,z); }
  s_ceilB(b) { const { M } = this; this.ledB = new THREE.MeshStandardMaterial({ color:'#fff', emissive:'#fff3df', emissiveIntensity:0 }); this.ledC = new THREE.MeshStandardMaterial({ color:'#222', emissive:'#2a5cff', emissiveIntensity:0 }); for (const x of [-2.6,2.2]) { b.add(G.box(.035,.042,5.6), M.dark, x,3.086,0); for (let z=-2.4;z<2.6;z+=1.2) { b.add(G.cyl(.038,.13,18), M.black, x,3,z,.35,0,x<0?.3:-.3); b.add(G.cyl(.031,.006,18), this.ledB, x+(x<0?-.02:.02),2.935,z+.022,.35,0,x<0?.3:-.3); } } for (const [w,d,x,z] of [[8.6,.03,0,-3.3],[8.6,.03,0,3.2],[.03,6.5,-4.3,-.05],[.03,6.5,4.3,-.05]]) b.add(G.box(w,.02,d), this.ledC, x,3.09,z); }
  // Comptoirs
  desk(b, body, top, extra) { const C = COUNTER; b.add(G.rbox(.56,.045,1.72,.008), top, C.x,C.y-.0225,C.z); body(C); this.solid(C.x-.27,C.z-.84,C.x+.27,C.z+.84,.98); const T = C.till, M = this.M; // caisse, terminal de carte
    b.push(T.x+.05,T.y,T.z,Math.PI/2-.15); b.add(G.rbox(.3,.09,.3,.01), M.black, 0,.045,0); b.add(G.rbox(.32,.22,.02,.006), M.black, 0,.24,-.02,-.3); this.tillMat ??= new THREE.MeshStandardMaterial({ color:'#0a0b10', emissive:'#fff', emissiveMap:canvasTex(256,170,(x,w,h)=>{ x.fillStyle='#1530c8'; x.fillRect(0,0,w,h); x.fillStyle='#fff'; x.font='700 60px "Barlow Condensed",sans-serif'; x.textAlign='center'; x.fillText('REBOOT',w/2,80); x.font='600 30px "Barlow Condensed",sans-serif'; x.fillText('Caisse prête',w/2,124); }), emissiveIntensity:0 }); b.add(G.box(.29,.19,.002), this.tillMat, 0,.245,-.008,-.3); this.tillDetail(b); b.pop();
    // terminal de carte : socle, écran (il était noyé dans le boîtier) et clavier
    b.push(T.x-.16,T.y,T.z-.32,-Math.PI/2+.3); b.add(G.rbox(.085,.018,.1,.006), M.dark, 0,.009,.01); b.add(G.rbox(.075,.03,.155,.008), M.black, 0,.03,0,.3); b.add(G.box(.058,.002,.05), this.tillMat, 0,.0586,-.037,.3); b.add(G.plane(.062,.07), this.padMat, 0,.0345,.0385,-Math.PI/2+.3); b.add(G.box(.04,.002,.004), M.steel, 0,.0525,-.072,.3); b.pop(); extra?.(C); }
  // Détails de la caisse (repère de la caisse : +z côté vendeur)
  tillDetail(b) { const { M } = this; this.padMat ??= new THREE.MeshStandardMaterial({ roughness:.5, map:canvasTex(192,216,(x,w,h) => { x.fillStyle='#17181b'; x.fillRect(0,0,w,h); const keys=['1','2','3','4','5','6','7','8','9','✕','0','✓']; x.font='600 30px "Barlow Condensed",sans-serif'; x.textAlign='center'; x.textBaseline='middle'; keys.forEach((k,i) => { const X=8+(i%3)*62, Y=6+(i/3|0)*52; x.fillStyle=i===9?'#a8322a':i===11?'#23834a':'#3a3d43'; x.beginPath(); x.roundRect(X,Y,52,42,8); x.fill(); x.fillStyle='#f0f0ee'; x.fillText(k,X+26,Y+23); }); }) });
    b.add(G.rbox(.12,.01,.09,.004), M.dark, 0,.095,-.03); b.add(G.box(.045,.09,.022), M.black, 0,.13,-.03); // pied de l'écran (il flottait)
    b.add(G.plane(.13,.075), this.padMat, -.06,.0912,.085,-Math.PI/2); b.add(G.box(.27,.003,.002), M.steel, 0,.062,.1505); b.add(G.cyl(.008,.004,14), M.steel, .1,.036,.1505,Math.PI/2); b.add(G.box(.08,.006,.002), M.rubber, -.02,.036,.1505);
    b.add(G.plane(.13,.05), this.tillMat, 0,.236,-.0312,-.3,Math.PI); // petit afficheur côté client
    b.add(G.rbox(.085,.07,.1,.008), M.black, .215,.035,.02); b.add(G.box(.064,.002,.012), M.steel, .215,.0708,.0); b.add(G.box(.055,.05,.0008), M.white, .215,.095,-.004,-.22); }
  s_desk0(b) { const { M } = this; this.desk(b, C => { b.add(G.box(.02,.42,.8), M.wood, C.x-.21,.7,C.z,0,0,0,3);
    // caisses : joints des planches, cerclages, coins en tôle vissés, marquage au pochoir ; plateau : joints et têtes de vis
    const stencil = this.stencilMat ??= new THREE.MeshStandardMaterial({ transparent:true, depthWrite:false, roughness:.9, polygonOffset:true, polygonOffsetFactor:-2, map:canvasTex(256,128,(x,w,h) => { x.fillStyle = x.strokeStyle = 'rgba(16,10,6,.82)'; x.lineWidth = 7; x.strokeRect(8,8,w-16,h-16); x.font = '700 54px "Barlow Condensed",sans-serif'; x.textAlign = 'center'; x.fillText('FRAGILE',w/2,62); x.font = '600 30px "Barlow Condensed",sans-serif'; x.fillText('HAUT ↑ · LOT 07',w/2,104); x.globalCompositeOperation = 'destination-out'; for (let i=0;i<260;i++) x.fillRect((i*97)%w,(i*53)%h,3+i%5,2); }) });
    for (const z of [-.6,.6]) { this.under.push([C.x,C.z+z,.52,.5]);
      // chaque caisse est posée un peu de travers : tout ce qui est cloué dessus tourne avec elle (des barres droites dépassaient dans le vide)
      for (const [dx,y,w,h,d,ry,uv,bands,jh] of [[0,.235,.5,.47,.48,z*.09,z,[.03,.44],.39],[.005,.71,.46,.475,.44,-z*.06,z+2,[.51,.915],.355]]) { const hw = w/2, hd = d/2;
        b.push(C.x+dx,0,C.z+z,ry); b.add(G.box(w,h,d), M.wood, 0,y,0,0,0,0,uv);
        for (const s of [-1,1]) { for (const k of [-.12,0,.12]) b.add(G.box(.002,jh,.005), M.dark, s*(hw+.001),y,k); b.add(G.box(.005,jh,.002), M.dark, 0,y,s*(hd+.001)); }
        for (const Y of bands) { b.add(G.box(w+.005,.045,d+.005), M.dark, 0,Y,0); for (const s of [-1,1]) for (const e of [-1,1]) { b.add(G.rbox(.012,.06,.035,.003), M.rust, s*(hw+.002),Y,e*(hd-.016)); this.screw(b,s*(hw+.0095),Y,e*(hd-.016),.006,0,Math.PI/2); } }
        if (y<.4) b.add(G.plane(.26,.13), stencil, -hw-.002,.245,0,0,-Math.PI/2);
        b.pop(); } }
    for (const x of [-.09,.09]) b.add(G.box(.004,.0008,1.71), M.dark, C.x+x,C.y+.0002,C.z); for (const x of [-.18,0,.18]) for (const z of [-.82,.0,.82]) b.add(new THREE.CircleGeometry(.006,8), M.dark, C.x+x,C.y+.0009,C.z+z,-Math.PI/2); this.under.push([C.x,C.z,.56,1.72]); }, M.wood); }
  s_deskA(b) { const { M } = this, oak = new THREE.MeshStandardMaterial(); oak.userData = { scale:1.5 }; finish(oak,'oak'); const dark = new THREE.MeshStandardMaterial({ color:'#22252a', roughness:.55 }); this.desk(b, C => { this.under.push([C.x,C.z,.5,1.64]); b.add(G.rbox(.48,.86,1.62,.01), oak, C.x,.51,C.z); b.add(G.box(.44,.08,1.58), dark, C.x,.04,C.z); for (const z of [-.54,0,.54]) b.add(G.box(.004,.8,.006), dark, C.x-.243,.51,C.z+z); b.add(G.box(.012,.05,.9), M.steel, C.x-.25,.55,C.z); }, oak); }
  s_deskB(b) { const mb = new THREE.MeshPhysicalMaterial({ clearcoat:.1, clearcoatRoughness:.45, specularIntensity:.45 }); mb.userData = { scale:1.5 }; finish(mb,'marble_black'); const gold = new THREE.MeshStandardMaterial({ color:'#c59a4e', roughness:.28, metalness:1 }); this.deskLed = new THREE.MeshStandardMaterial({ color:'#333', emissive:'#ffcf8a', emissiveIntensity:0 }); this.desk(b, C => { this.under.push([C.x,C.z,.46,1.6]); b.add(G.rbox(.5,.84,1.66,.006), mb, C.x,.52,C.z); b.add(G.box(.4,.1,1.56), gold, C.x,.05,C.z); b.add(G.box(.01,.018,1.66), this.deskLed, C.x-.252,.9,C.z); b.add(G.box(.01,.018,1.66), this.deskLed, C.x-.252,.12,C.z); for (const z of [-.42,.42]) b.add(G.box(.006,.76,.012), gold, C.x-.252,.51,C.z+z); }, mb); }
  s_shelfA(b) {
    this.put('steel_frame_shelves_03',4.12,0,-1.6,-Math.PI/2); this.solid(3.74,-2.68,4.5,-.27,2.3); this.put('cardboard_box_01',4.12,2.318,-.48,1.7,.85); this.pickSign(b);
  }
  s_shelfB(b) { const { M } = this, w = new THREE.MeshStandardMaterial(); w.userData = { scale:1.5 }; finish(w,'oak'); for (const z of [-2.72,-1.9,-1.1,-.28]) for (const x of [3.83,4.44]) b.add(G.rbox(.035,1.98,.035,.004), M.dark, x,.99,z); for (const y of [.38,1.11,1.84]) { b.add(G.rbox(.66,.035,2.5,.005), w, 4.13,y,-1.5); b.add(G.box(.02,.03,2.46), M.dark, 3.8,y-.03,-1.5); } for (const z of [-2.72,-1.9,-1.1,-.28]) for (const x of [3.83,4.44]) { b.add(G.cyl(.026,.012,12), M.rubber, x,.006,z); if (x<4) for (const y of [.38,1.11,1.84]) { this.screw(b,x-.019,y,z,.007,0,Math.PI/2); b.add(G.box(.05,.05,.006), M.dark, x+.03,y-.038,z,0,0,Math.PI/4); } }
    for (const [z,s] of [[-2.31,1],[-1.5,1],[-1.5,-1],[-.69,-1]]) b.add(G.box(.008,.012,1.57), M.dark, 4.462,1.02,z,s*1.036); // contreventement, dans la largeur de chaque travée
    for (const y of [.38,1.11,1.84]) for (const [z,m] of [[-2.31,M.blue],[-1.5,M.red],[-.69,M.cream]]) { b.add(G.rbox(.006,.028,.13,.002), M.white, 3.797,y,z); b.add(G.box(.002,.022,.035), m, 3.7935,y,z-.04); }
    this.under.push([4.13,-1.5,.7,2.52]);
    for (const [z,r] of [[-2.3,.2],[-1.55,1.4],[-.8,.4]]) this.put('cardboard_box_01',4.13,1.86,z,r,.8); this.solid(3.74,-2.76,4.5,-.24,2.3); this.pickSign(b); }
  // Étagère basse des PC à finir : un plateau à hauteur de hanche, une planche dessous, cadre en acier. Sous les PC de rêve, elle n'en cache aucun
  s_shelfW(b) {
    const { M } = this, w = new THREE.MeshStandardMaterial(); w.userData = { scale:1.5 }; finish(w,'oak'); w.color.set('#7d6a58'); const Z = [.02,.72,1.42], X = [4.0,4.45], C = 4.225;
    for (const z of Z) for (const x of X) { b.add(G.rbox(.03,.6,.03,.003), M.dark, x,.31,z); b.add(G.cyl(.022,.012,12), M.rubber, x,.006,z); }
    b.add(G.rbox(.5,.032,1.46,.005), w, C,.604,.72); b.add(G.rbox(.44,.024,1.4,.004), w, C,.2,.72);
    for (const y of [.572,.176]) { for (const x of X) b.add(G.box(.018,.032,1.4), M.dark, x,y,.72); for (const z of Z) b.add(G.box(.44,.032,.018), M.dark, C,y,z); for (const z of Z) this.screw(b,3.984,y,z,.006,0,Math.PI/2); }
    b.add(G.box(.012,.05,1.44), M.dark, 4.468,.66,.72); // butée au fond : rien ne raye le mur
    this.wipMat ??= new THREE.MeshStandardMaterial({ roughness:.5, metalness:.3, map:canvasTex(512,96,(x,W,H) => { x.fillStyle = '#1b36b8'; x.fillRect(0,0,W,H); x.strokeStyle = '#e8e8e4'; x.lineWidth = 4; x.strokeRect(8,8,W-16,H-16); x.fillStyle = '#eeeeea'; x.font = '700 62px "Barlow Condensed",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('PC À FINIR',W/2,H/2+4); }) });
    b.add(G.box(.006,.085,.453), this.wipMat, 3.972,.565,.72); this.put('cardboard_box_01',4.23,.212,.34,.12,.62); this.put('cardboard_box_01',4.24,.212,1.12,1.7,.55); this.under.push([C,.72,.48,1.44]); this.solid(3.98,0,4.5,1.44,1.1);
  }
  workshop(b) {
    const { M } = this, B = BENCH;
    b.add(G.rbox(B.w,.055,B.d,.006), this.mBench, B.x,B.y-.0275,B.z); b.add(G.box(B.w,.045,.02), M.rust, B.x,B.y-.03,B.z+B.d/2+.008);
    for (const x of [-1,1]) { for (const z of [-1,1]) b.add(G.box(.06,.865,.06), M.rust, B.x+x*(B.w/2-.08),.4325,B.z+z*(B.d/2-.07)); b.add(G.box(.05,.05,B.d-.16), M.rust, B.x+x*(B.w/2-.08),.3,B.z); }
    b.add(G.box(B.w-.2,.06,.04), M.rust, B.x,.83,B.z+B.d/2-.07); b.add(G.box(B.w-.16,.028,B.d-.16), M.wood, B.x,.24,B.z,0,0,0,.7);
    this.solid(B.x-B.w/2,B.z-B.d/2-.1,B.x+B.w/2,B.z+B.d/2,.92);
    b.add(G.rbox(.86,.005,.58,.002), M.mat, B.pc.x,B.y+.0025,-2.95);
    this.put('metal_tool_chest',1.32,0,-3.2,-.08); this.solid(.93,-3.5,1.7,-2.95,.7);
    this.put('cardboard_box_01',-1.55,.255,-3.05,.1); this.put('cardboard_box_01',-.95,.255,-3.05,-1.45); this.put('metal_jerrycan',.35,.254,-3.05,.3,.95);
    // panneau à outils
    b.add(G.box(1.9,.86,.02), M.wood, -.75,1.72,-3.487);
    [-1.52,-1.38,-1.24].forEach((x,i) => { this.put('screwdriver',x,1.78,-3.462,i*2,1.25,{rx:Math.PI}); b.add(G.cyl(.004,.03,8), M.steel, x+.012,1.76,-3.46,Math.PI/2); });
    [-1.06,-.92,-.78].forEach((x,i) => { this.put('adjustable_wrench',x,1.7,-3.46,0,1-.13*i,{rz:Math.PI}); b.add(G.cyl(.004,.04,8), M.steel, x,1.87-.02*i,-3.46,Math.PI/2); });
    const grip = new THREE.MeshStandardMaterial({ color:'#1c1d20', roughness:.8 }), ash = new THREE.MeshStandardMaterial({ color:'#c59a62', roughness:.42 });
    // outil découpé dans la tôle : profil [x,y], épaisseur d, arêtes cassées
    const forged = (pts,d,bev=.0016) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x,y]) => new THREE.Vector2(x,y))),{ depth:d, bevelThickness:bev, bevelSize:bev, bevelSegments:1 }).translate(0,0,-d/2);
    const before = new Map([...b.map].map(([m,l]) => [m,l.length])); // ces outils sont à 2 cm du panneau : ni ombre portée ni passe d'occlusion
    // marteau : manche en frêne galbé, gaine, tête à panne fendue
    const turned = pts => new THREE.LatheGeometry(pts.map(([r,y]) => new THREE.Vector2(r,y)),10).scale(1,1,.72);
    b.push(-.5,1.76,-3.455); b.add(turned([[0,-.09],[.0135,-.09],[.0118,-.01],[.0118,.06],[.0145,.09],[.0145,.11],[0,.11]]), ash);
    b.add(turned([[0,-.188],[.0165,-.187],[.0192,-.176],[.0162,-.135],[.0172,-.105],[.0142,-.084],[0,-.084]]), grip);
    b.add(G.rbox(.036,.036,.028,.006), M.steel, .006,.108,0); b.add(G.cyl(.0115,.022,14), M.steel, .032,.108,0,0,0,Math.PI/2); b.add(G.cyl(.0165,.022,16), M.steel, .052,.108,0,0,0,Math.PI/2);
    for (const z of [-.008,.008]) b.add(forged([[-.01,.124],[-.032,.122],[-.05,.11],[-.064,.086],[-.058,.085],[-.043,.101],[-.028,.103],[-.01,.092]],.006), M.steel, 0,0,z);
    for (const x of [-.022,.022]) b.add(G.cyl(.004,.032,8), M.steel, x,.085,-.01,Math.PI/2);
    b.pop();
    // pinces : un bec long et une pince coupante, deux mâchoires croisées sur un axe
    for (const [x,tip,m] of [[-.26,[[.001,.07],[.004,.069],[.0095,.014]],M.red],[-.08,[[.001,.038],[.0065,.036],[.0125,.016]],M.blue]]) { b.push(x,1.78,-3.455);
      for (const s of [-1,1]) { b.add(forged([[.001,.012],...tip,[.011,-.004],[.0165,-.03],[.0165,-.052],[.0105,-.052],[.009,-.028],[.001,-.012]].map(([X,y]) => [s*X,y]),.006), M.steel, 0,0,s*.0002);
        b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.013,-.03],[.019,-.058],[.022,-.088],[.016,-.118]].map(([X,y]) => V3(s*X,y,0))),10,.0062,6), m); b.add(new THREE.IcosahedronGeometry(.0062,0), m, s*.016,-.118,0); }
      b.add(G.cyl(.0072,.012,14), M.dark, 0,0,0,Math.PI/2); b.add(G.box(.009,.0016,.001), M.steel, 0,0,.0064,0,0,.6); b.add(G.cyl(.004,.024,8), M.steel, 0,-.019,-.01,Math.PI/2); b.pop(); }
    // câble enroulé : des spires qui ne se superposent pas, tenues par un scratch, pendues à un clou
    for (let i=0;i<5;i++) b.add(new THREE.TorusGeometry(.064+((i*7)%5-2)*.0028,.0038,3,30), M.black, .08+((i*3)%5-2)*.0028,1.598+((i*2)%3-1)*.003,-3.465+i*.0042, ((i%3)-1)*.04,((i%2)-.5)*.06);
    b.add(G.rbox(.02,.034,.032,.005), M.blue, .017,1.592,-3.456,0,0,.1); b.add(G.cyl(.0045,.032,8), M.steel, .08,1.664,-3.462,Math.PI/2);
    this.cable(b,[[.131,1.562,-3.45],[.146,1.53,-3.448],[.141,1.492,-3.452]],.0034,M.black,10); b.add(G.rbox(.016,.024,.008,.002), M.black, .141,1.479,-3.452); b.add(G.box(.009,.011,.005), M.steel, .141,1.462,-3.452);
    for (const [m,l] of b.map) for (const g of l.slice(before.get(m)||0)) g.userData.tiny = true;
    this.horloge = this.put('wall_clock',.62,2.2,-3.495,0,1.05); this.props.pop(); /* hors du décor fusionné : ses aiguilles tournent */
    // étagères
    for (const z of [-2.52,-1.55]) this.put('worn_metal_rack',-4.17,0,z,Math.PI/2); this.solid(-4.5,-3.02,-3.86,-1.05,2);
    for (const [y,z,r,k] of [[1.905,-2.7,.2,.9],[1.905,-1.5,1.4,1]]) this.put('cardboard_box_01',-4.17,y,z,r,k);
    this.wiring(b); this.benchDetail(b);
    this.pickMat = new THREE.MeshStandardMaterial({ roughness:.5, metalness:.3, map:canvasTex(1024,160,(x,w,h)=>{ x.fillStyle='#1b36b8'; x.fillRect(0,0,w,h); x.strokeStyle='#e8e8e4'; x.lineWidth=5; x.strokeRect(12,12,w-24,h-24); x.fillStyle='#eeeeea'; x.font='700 88px "Barlow Condensed",sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('VENTE ET RETRAITS',w/2,h/2+5); for(let i=0;i<240;i++){ x.fillStyle=i%3?'rgba(90,50,25,.35)':'rgba(20,15,10,.3)'; const e=Math.random(); x.fillRect(e<.5?Math.random()*w:Math.random()<.5?Math.random()*30:w-Math.random()*30,Math.random()*h,1+Math.random()*7,1+Math.random()*4);} }) });
    // palette des boîtiers neufs : semelles, neuf dés, traverses, planches clouées
    const pine = this.pineMat ??= new THREE.MeshStandardMaterial({ map:pineTex(), roughness:.82 }); pine.userData = { scale:.9 };
    for (const x of [-4.36,-4.05,-3.74]) b.add(G.rbox(.11,.022,1.4,.004), pine, x,.011,.5,0,0,0,x);
    for (const x of [-4.36,-4.05,-3.74]) for (const z of [-.13,.5,1.13]) { b.add(G.rbox(.1,.094,.14,.008), pine, x,.069,z,0,0,0,x+z); this.screw(b,x+(x<-4?0:.051),.075,z+(x<-4?.071:0),.005,x<-4?Math.PI/2:0,x<-4?0:Math.PI/2); }
    for (const z of [-.13,.5,1.13]) b.add(G.rbox(.74,.022,.145,.004), pine, -4.05,.127,z,0,0,0,z+2);
    for (const [i,x] of [-4.36,-4.205,-4.05,-3.895,-3.74].entries()) { b.add(G.rbox(.118,.022,1.4,.005), pine, x,.149,.5,0,0,0,i*.7); for (const z of [-.13,.5,1.13]) for (const d of [-.032,.032]) b.add(new THREE.CircleGeometry(.0045,6), M.dark, x+d,.1603,z,-Math.PI/2); /* têtes de clous à fleur */ }
    this.solid(-4.5,-.21,-3.68,1.21,.5);
    this.put('metal_stool_01',1.72,0,-2.75,.4,.82); this.solid(1.54,-2.93,1.9,-2.57,.72);
    this.under.push([-4.05,.5,.74,1.4],[B.x,B.z,B.w*.9,B.d*.8],[B.pc.x,-2.95,.8,.52,0,B.y+.0062]); for (const x of [-1,1]) for (const z of [-1,1]) this.under.push([B.x+x*(B.w/2-.08),B.z+z*(B.d/2-.07),.09,.09]);
    for (const x of [-1.55,-.95]) this.under.push([x,-3.05,.4,.3,x<-1?.1:-1.45,.2555]);
  }
  // Prises, multiprise et câbles des appareils de l'établi (ils marchaient sans rien)
  wiring(b) {
    const { M } = this, Y = BENCH.y;
    this.outlet(b,.36,1.09,-3.5,0,1); this.outlet(b,-1.86,1.09,-3.5,0,1);
    for (const x of [.36,-1.86]) { b.add(G.cyl(.011,1.98,10), M.white, x,2.135,-3.486); for (const y of [1.5,2.1,2.68]) b.add(G.rbox(.04,.018,.02,.004), M.dark, x,y,-3.486); b.add(G.rbox(.07,.07,.035,.008), M.dark, x,3.1,-3.48); }
    b.push(.5,Y,-3.385); b.add(G.rbox(.26,.034,.052,.012), M.white, 0,.017,0); for (let i=0;i<3;i++) { b.add(G.tor(.018,.0016,20), M.black, -.075+i*.058,.0345,0,Math.PI/2); for (const s of [-1,1]) b.add(G.cyl(.0032,.002,8), M.black, -.075+i*.058+s*.0095,.0362,0); } b.add(G.rbox(.022,.008,.03,.003), M.red, .1,.037,0); b.pop();
    for (const [i,x] of [[0,.425],[1,.483]]) b.add(G.rbox(.036,.026,.036,.008), i?M.black:M.dark, x,Y+.048,-3.385);
    this.cable(b,[[.22,1.04,-3.215],[.23,.96,-3.3],[.3,Y+.008,-3.36],[.39,Y+.03,-3.35],[.425,Y+.072,-3.385]],.0042,M.black);
    this.cable(b,[[.7,Y+.05,-3.3],[.66,Y+.008,-3.37],[.57,Y+.008,-3.43],[.5,Y+.03,-3.425],[.483,Y+.072,-3.385]],.0038,M.black);
    this.cable(b,[[.37,Y+.018,-3.385],[.31,Y+.008,-3.41],[.33,Y+.04,-3.455],[.36,1.02,-3.466],[.36,1.078,-3.47]],.0055,M.white);
    this.cable(b,[[-1.85,Y+.02,-3.19],[-1.76,Y+.006,-3.3],[-1.79,Y+.006,-3.42],[-1.86,.99,-3.462],[-1.86,1.075,-3.47]],.0038,M.black);
    b.add(G.rbox(.034,.034,.026,.008), M.black, -1.86,1.088,-3.474); b.add(G.rbox(.034,.034,.026,.008), M.white, .36,1.088,-3.474);
    // la caisse : câble derrière le comptoir, passe-câble au sol jusqu'au mur
    this.outlet(b,4.5,.3,1.62,-Math.PI/2,2);
    this.cable(b,[[2.36,1.02,1.73],[2.47,.99,1.72],[2.505,.9,1.7],[2.5,.4,1.69],[2.495,.05,1.68],[2.58,.012,1.645],[2.7,.012,1.63]],.0045,M.black,44);
    b.add(G.rbox(1.72,.014,.075,.006), M.black, 3.55,.007,1.63); this.cable(b,[[4.4,.012,1.63],[4.445,.1,1.63],[4.465,.26,1.62],[4.475,.3,1.585]],.0045,M.black);
  }
  benchDetail(b) {
    const { M } = this, B = BENCH;
    for (const x of [-1,1]) for (const z of [-1,1]) { const X = B.x+x*(B.w/2-.08), Z = B.z+z*(B.d/2-.07); b.add(G.rbox(.1,.008,.1,.003), M.dark, X,.004,Z); b.add(G.cyl(.011,.008,6), M.steel, X+x*.03,.012,Z+z*.03); if (z>0) { this.screw(b,X,.83,Z+.042,.008); this.screw(b,X,.3,Z+.032,.008); } }
    for (let x=-1.3;x<=1.31;x+=.433) this.screw(b,B.x+x,B.y-.03,B.z+B.d/2+.019,.007);
    // bracelet antistatique : spirale du tapis à la barre avant
    const pts = []; for (let i=0;i<=90;i++) { const t = i/90, a = i*.9; pts.push([B.pc.x-.36+Math.cos(a)*.008, B.y-.02-Math.sin(Math.PI*t)*.16+Math.sin(a)*.008, B.z+B.d/2+.022+t*.0]); pts[i][0] += -t*.2; }
    this.cable(b,pts,.0022,M.black,130); b.add(G.rbox(.024,.012,.02,.004), M.black, B.pc.x-.36,B.y+.003,B.z+B.d/2+.018); b.add(G.tor(.03,.007,24), M.black, B.pc.x-.56,B.y-.052,B.z+B.d/2+.024); b.add(G.cyl(.008,.012,12), M.steel, B.pc.x-.56,B.y-.022,B.z+B.d/2+.022,Math.PI/2);
    // tableau à outils : cadre vissé, silhouettes peintes, niveau à bulle posé dessus
    const wood = M.rust; // cadre en cornière
    for (const y of [1.29,2.15]) b.add(G.rbox(1.96,.05,.034,.008), wood, -.75,y,-3.475); for (const x of [-1.705,.205]) b.add(G.rbox(.05,.91,.034,.008), wood, x,1.72,-3.475);
    for (const x of [-1.705,.205]) for (const y of [1.29,2.15]) this.screw(b,x,y,-3.456,.01);
    // niveau à bulle : semelle alu, trois fioles (celle du milieu avec sa bulle et ses deux repères)
    const vial = new THREE.MeshStandardMaterial({ color:'#b9d63c', roughness:.12 });
    b.add(G.rbox(.5,.042,.026,.006), M.red, -1.25,2.196,-3.475); b.add(G.box(.5,.005,.027), M.steel, -1.25,2.1768,-3.475); b.add(G.rbox(.064,.022,.027,.005), M.black, -1.25,2.197,-3.474);
    b.add(G.cyl(.0062,.046,10), vial, -1.25,2.197,-3.4615,0,0,Math.PI/2); b.add(G.sph(.004,8), M.white, -1.247,2.1985,-3.457); for (const x of [-.009,.009]) b.add(G.box(.0016,.013,.001), M.black, -1.25+x,2.197,-3.4552);
    for (const x of [-.17,.17]) { b.add(G.cyl(.012,.004,14), M.black, -1.25+x,2.196,-3.4615,Math.PI/2); b.add(G.cyl(.007,.002,12), vial, -1.25+x,2.196,-3.459,Math.PI/2); }
    for (const x of [-1.49,-1.01]) b.add(G.box(.02,.043,.028), M.black, x,2.196,-3.475);
    const art = canvasTex(950,430,(x) => { const at = (X,Y) => [(X+1.7)*500, (2.15-Y)*500]; x.strokeStyle = 'rgba(236,233,222,.4)'; x.lineWidth = 3; x.setLineDash([11,5]); const box = (X,Y,w,h,r=10) => { const [a,b2] = at(X,Y); x.beginPath(); x.roundRect(a-w*250,b2-h*250,w*500,h*500,r); x.stroke(); };
      for (const X of [-1.52,-1.38,-1.24]) box(X,1.775,.07,.36); for (const X of [-1.06,-.92,-.78]) box(X,1.71,.085,.35); box(-.5,1.72,.06,.4); box(-.5,1.868,.15,.075); for (const X of [-.26,-.08]) box(X,1.755,.085,.23); const [cx,cy] = at(.08,1.6); x.beginPath(); x.arc(cx,cy,46,0,7); x.stroke(); });
    const dec = this.boardMat ??= new THREE.MeshStandardMaterial({ map:art, transparent:true, depthWrite:false, roughness:.8, polygonOffset:true, polygonOffsetFactor:-2 }); b.add(G.plane(1.9,.86), dec, -.75,1.72,-3.4755);
  }
  pickSign(b) { const M = this.M; b.add(G.box(.012,.26,1.66), this.pickMat, 4.476,2.62,-1.6); for (const y of [2.53,2.71]) for (const z of [-2.38,-.82]) { b.add(G.cyl(.014,.03,12), M.steel, 4.485,y,z,0,0,Math.PI/2); b.add(G.cyl(.01,.004,12), M.steel, 4.468,y,z,0,0,Math.PI/2); } }
  s_junk(b) {
    const { M } = this; this.decals();
    for (const [x,z] of [[-4.42,-3.42],[4.42,2.95]]) { this.put('pipe_200cm_metal',x,.8,z,0,.8); this.put('pipe_valve_small_1_metal',x,1.76,z,x<0?.8:-2.4,.8); this.put('pipe_200cm_metal',x,2.72,z,0,.8); b.add(G.cyl(.062,.012,20), M.dark, x,.006,z); /* du sol à la tôle : ils s’arrêtaient dans le vide aux deux bouts */ for (const y of [.5,1.5,2.7]) this.put('pipe_support_metal',x,y,z,x<0?.8:-2.4,.8); }
    for (let i=0;i<4;i++) this.put('pipe_thin_200cm_metal',-3.27+i*2.22,2.78,-3.43,0,1.11); /* d’un mur à l’autre */ for (const x of [-4,-1.9,.2,2.3]) this.put('pipe_thin_support_metal',x,2.78,-3.43);
    this.put('Barrel_01',4.05,0,.32,-1.3); this.put('Barrel_01',4.08,0,.95,2.2); this.solid(3.74,.02,4.5,1.25,.87);
    [[4,.08,2.72,0],[4.02,.24,2.75,1],[3.97,.4,2.7,2]].forEach(([x,y,z,r]) => this.put('old_tyre',x,y,z,0,1,{rx:Math.PI/2,rz:r})); this.put('old_tyre',3.3,.29,3.363,0,1,{rx:-.22}); this.solid(3.65,2.4,4.4,3.1,.5); this.solid(3,3.2,3.62,3.5,.6);
    [[-4.12,0,2.5,.1,1.25],[-4.1,.43,2.48,-.35,1.05],[-3.55,0,2.95,.7,1.1],[-4.15,.79,2.5,.5,.75]].forEach(([x,y,z,r,k]) => this.put('cardboard_box_01',x,y,z,r,k)); this.solid(-4.4,2.1,-3.8,3.5,1); /* jusqu’au mur : la fente de 50 cm derrière la pile laissait passer le corps, pas le PC porté */ this.solid(-3.85,2.6,-3.2,3.5,.4);
    this.put('wooden_ladder',2.35,0,-3.0,.35,1.05); this.solid(1.9,-3.4,2.8,-2.7,1.2);
    for (let i=0;i<3;i++) b.add(G.box(.14,2.1-i*.25,.025), M.wood, 3.02+i*.15,1.05-i*.125,-3.38+i*.02,-.07,0,.03*i,i); this.solid(2.94,-3.5,3.44,-3.27,2.1); /* planches : la tête du joueur entrait dedans */
    b.add(G.rbox(.72,.48,.44,.008), M.wood, 3.85,.24,-3.2,0,0,0,2); this.put('Television_01',3.85,.48,-3.18,-.12,1.05); this.solid(3.42,-3.5,4.3,-2.96,1);
    this.put('plastic_broom',1.9,0,-2.95,.2,1.05); this.put('metal_jerrycan',3.45,0,-.02,-.6,1); this.solid(3.25,-.2,3.74,.16,.5); this.solid(-4.5,-3.5,-4.28,-3.3,2.9); /* jerrican et tuyau du coin : partent avec le débarras */ /* sac en polyéthylène mat : lisse comme un miroir, il avait l'air d'une coulée de goudron */ this.put('trashbag',-2.95,0,3.14,.6,.9).traverse(m => { if (m.isMesh) m.material = this.bagMat ??= Object.assign(m.material.clone(), { roughness:2.4, envMapIntensity:.55 }); }); this.solid(-3.3,2.9,-2.8,3.4,.4);
    const taken=this.props.map(p => new THREE.Box3().setFromObject(p).expandByScalar(.03)); // pas de gravat planté dans un objet
    // gravats : quatre éclats irréguliers et aplatis, en petits tas au pied des murs
    let seed = 3; const rnd = () => (seed = (seed*16807)%2147483647)/2147483647;
    const bits = [0,1,2,3].map(n => { const g = new THREE.IcosahedronGeometry(1,0), p = g.attributes.position, seen = {}; for (let i=0;i<p.count;i++) { const k = `${p.getX(i).toFixed(2)} ${p.getY(i).toFixed(2)} ${p.getZ(i).toFixed(2)}`, f = seen[k] ??= .5+rnd()*.85; p.setXYZ(i,p.getX(i)*f*(1+n*.12),p.getY(i)*f*(.34+rnd()*.02),p.getZ(i)*f*(1.25-n*.14)); } g.computeVertexNormals(); return g; });
    for (const [cx,cz,ax] of [[-3.3,-3.42,1],[-2.5,-3.4,1],[1.95,-3.42,1],[2.6,-3.4,1],[4.42,-2.3,0],[4.42,1.7,0],[4.4,2.45,0],[-4.42,1.55,0],[-4.42,-.6,0],[-4.4,3.25,0],[1.5,3.4,1],[-2.55,3.4,1]]) for (let i=0;i<8;i++) {
      const out = rnd()**2*.14, along = (rnd()-.5)*.55, s = i<2 ? .016+rnd()*.012 : .004+rnd()*.008, x = ax ? cx+along : cx-Math.sign(cx)*out, z = ax ? cz-Math.sign(cz)*out : cz+along, kind = rnd()*4|0, turn = rnd()*6.3;
      if (taken.some(t => t.containsPoint(V3(x,s*.3,z))) || this.colliders.some(c => c.sec==='base' && x>c.min.x-s && x<c.max.x+s && z>c.min.z-s && z<c.max.z+s)) continue; b.add(bits[kind].clone().scale(s,s,s).rotateY(turn).translate(x,s*.22,z), kind%2 ? M.floor : M.brick); }
    // papier qui a vécu : piqûres, plis (un flanc clair, un flanc sombre) et bords salis, sans traits tracés
    const poster = (x,w,h,f) => { f(x,w,h); let n = 17; const r = () => (n = (n*16807)%2147483647)/2147483647, spot = (X,Y,R,c) => { const g = x.createRadialGradient(X,Y,0,X,Y,R); g.addColorStop(0,c); g.addColorStop(1,'rgba(90,66,40,0)'); x.fillStyle = g; x.fillRect(X-R,Y-R,R*2,R*2); };
      for (let i=0;i<60;i++) spot(r()*w,r()*h,2+r()*r()*46,`rgba(96,68,36,${.06+r()*.14})`); for (let i=0;i<2600;i++) { x.fillStyle = i%2 ? 'rgba(255,255,255,.09)' : 'rgba(60,44,28,.1)'; x.fillRect(r()*w,r()*h,1.5,1.5); }
      for (const [X,Y,W,H] of [[w/2-9,0,18,h],[0,h/2-9,w,18]]) { const g = x.createLinearGradient(X,Y,H>W?X+W:X,H>W?Y:Y+H); for (const [k,c] of [[0,'rgba(255,255,255,0)'],[.45,'rgba(255,250,235,.2)'],[.55,'rgba(40,26,12,.22)'],[1,'rgba(40,26,12,0)']]) g.addColorStop(k,c); x.fillStyle = g; x.fillRect(X,Y,W,H); }
      for (const [x0,y0,x1,y1] of [[0,0,26,0],[w,0,w-26,0],[0,0,0,26],[0,h,0,h-34]]) { const g = x.createLinearGradient(x0,y0,x1,y1); g.addColorStop(0,'rgba(70,46,22,.34)'); g.addColorStop(1,'rgba(70,46,22,0)'); x.fillStyle = g; x.fillRect(0,0,w,h); } };
    const F='"Barlow Condensed",sans-serif';
    // affiche et calendrier sur une même planche d'images : un seul appel de dessin pour les deux
    const sheet = new THREE.MeshStandardMaterial({ roughness:.85, map:canvasTex(896,704,(x)=>{ x.fillStyle = '#8d9096'; x.fillRect(496,600,200,104); x.fillStyle = '#7d2015'; x.fillRect(696,600,200,104); for (const [X,W,H,f] of [[0,496,704,(x,w,h)=>{ x.fillStyle='#c4432b'; x.fillRect(0,0,w,h); x.fillStyle='#e3d9c2'; x.beginPath(); x.arc(w/2,300,170,0,7); x.fill(); x.fillStyle='#1b1b1d'; x.fillRect(120,230,256,150); x.fillStyle='#86c5b0'; x.fillRect(138,246,220,112); x.fillStyle='#1b1b1d'; x.fillRect(210,380,76,34); x.fillRect(160,410,176,16); x.fillStyle='#e3d9c2'; x.textAlign='center'; x.font=`700 104px ${F}`; x.fillText('LAN 2004',w/2,570); x.font=`600 40px ${F}`; x.fillText('Apportez votre tour !',w/2,630); }],[496,400,560,(x,w,h)=>{ x.fillStyle='#ddd6c4'; x.fillRect(0,0,w,h); x.fillStyle='#26409c'; x.fillRect(0,0,w,130); x.fillStyle='#eee'; x.textAlign='center'; x.font=`700 72px ${F}`; x.fillText('JUIN',w/2,92); x.fillStyle='#333'; x.font=`600 36px ${F}`; for(let i=0;i<30;i++) x.fillText(i+1,50+(i%7)*50,200+(i/7|0)*66); x.strokeStyle='#c4432b'; x.lineWidth=6; x.beginPath(); x.arc(200,320,28,0,7); x.stroke(); }]]) { x.save(); x.translate(X,0); x.beginPath(); x.rect(0,0,W,H); x.clip(); poster(x,W,H,f); x.restore(); } }) });
    const part = (w,h,X,W,H) => { const g = G.plane(w,h), u = g.attributes.uv; for (let i=0;i<u.count;i++) u.setXY(i,(X+u.getX(i)*W)/896,1-(1-u.getY(i))*H/704); return g; };
    b.add(part(.62,.88,0,496,704), sheet, -4.485,1.75,1.9,0,Math.PI/2); b.add(part(.46,.64,496,400,560), sheet, 1.05,1.62,-3.485);
    // punaises de l'affiche, clou et spirale du calendrier : ils prennent leur teinte dans un coin libre de la planche (aucun dessin en plus)
    const dab = (g,X) => { const u = g.attributes.uv; for (let i=0;i<u.count;i++) u.setXY(i,X/896,1-650/704); return g; };
    for (const y of [1.34,2.16]) for (const z of [1.62,2.18]) { b.add(dab(G.cyl(.011,.004,8),796), sheet, -4.483,y,z,0,0,Math.PI/2); b.add(dab(G.cyl(.004,.006,6),596), sheet, -4.48,y,z,0,0,Math.PI/2); }
    for (let x=.85;x<1.26;x+=.05) b.add(dab(new THREE.TorusGeometry(.009,.0014,3,8),596), sheet, x,1.94,-3.482,0,Math.PI/2);
    b.add(dab(G.cyl(.0045,.016,6),596), sheet, 1.05,1.975,-3.482,Math.PI/2); for (const s of [-1,1]) b.add(dab(G.box(.066,.0022,.0022),596), sheet, 1.05+s*.03,1.961,-3.48,0,0,-s*.45);
  }
  // Rue vue de l'intérieur : simple décor, on n'y va pas
  s_street(b) {
    const { M } = this;
    b.add(G.box(60,.1,7), M.asphalt, 0,-.13,11); b.add(G.box(60,.1,4), M.floor, 0,-.08,5.6); b.add(G.box(60,.12,.16), M.floor, 0,-.07,7.55); b.add(G.box(60,.12,3), M.floor, 0,-.08,16);
    const line = new THREE.MeshStandardMaterial({ color:'#d8d6cd', roughness:.9 }); for (let x=-27;x<28;x+=4) b.add(G.box(1.8,.004,.13), line, x,-.077,11);
    const P = this.panes(), doors = ['#2f4a3c','#1c2f55','#5a2a1c','#33343a'].map(c => new THREE.MeshStandardMaterial({ color:c, roughness:.45 }));
    // trois intérieurs côte à côte dans la même image : les fenêtres allumées ne sont plus toutes la même
    const pane = r => { const i = r<.34?0:r<.5?1:r<.62?2:r<.78?3:4, g = G.plane(.94,1.24); if (i<4) return [g,P[i]]; const c = g.clone(), u = c.attributes.uv, k = Math.floor(r*997)%3; for (let j=0;j<u.count;j++) u.setX(j,(u.getX(j)+k)/3); return [c,this.litMat]; };
    [[-25,10,8,M.wall],[-15,9,7,M.brick],[-5.5,9.6,8.4,M.wall],[4.5,10,6.6,M.brick],[15,10.6,9,M.wall],[25.5,10,7,M.brick]].forEach(([x,w,h,m],n) => { b.add(G.box(w,h+.2,4), m, x,h/2-.1,19.4); /* descend sous le trottoir : un filet de ciel passait dessous */ b.add(G.box(w+.3,.25,4.4), M.dark, x,h,19.4); b.add(G.cyl(.05,h,8), M.dark, x-w/2+.22,h/2,17.34);
      for (let i=0;i<Math.floor(w/2.4);i++) for (let y=1.4;y<h-1.2;y+=2.4) { const wx=x-w/2+1.4+i*2.4;
        if (y<2 && i===(n+1)%3) { b.add(G.box(1.24,2.36,.1), M.cream, wx,1.18,17.39); b.add(G.box(1.04,2.24,.1), doors[n%4], wx,1.12,17.36); b.add(G.sph(.035,10), M.steel, wx+.36,1.05,17.29); b.add(G.box(1.5,.1,.5), M.dark, wx,2.5,17.2); continue; }
        const r = Math.abs(Math.sin(wx*12.9898+y*78.233)*43758.5453)%1; // rideaux, stores, pièces allumées : chaque fenêtre diffère
        b.add(G.box(1.1,1.4,.1), M.cream, wx,y+.3,17.39); b.add(...pane(r), wx,y+.3,17.335, 0,Math.PI,0); b.add(G.box(.035,1.24,.02), M.cream, wx,y+.3,17.325); b.add(G.box(.94,.035,.02), M.cream, wx,y+.6,17.325); b.add(G.box(1.3,.08,.25), M.cream, wx,y-.45,17.34); } });
    // deux immeubles en retour ferment la perspective : la rue ne s'arrête plus sur le vide
    for (const s of [-1,1]) { const X = s*31.6; b.add(G.box(3,s<0?8.4:9.4,18), s<0?M.brick:M.wall, X,s<0?4.2:4.7,12.5); b.add(G.box(3.4,.25,18.4), M.dark, X,s<0?8.4:9.4,12.5);
      for (let i=0;i<7;i++) for (let y=1.7;y<7;y+=2.4) { const z = 5+i*2.4, r = Math.abs(Math.sin(z*12.9898+y*78.233+s)*43758.5453)%1; b.add(G.box(.1,1.4,1.1), M.cream, X-s*1.51,y,z); b.add(...pane(r), X-s*1.57,y,z, 0,-s*Math.PI/2,0); } }
    b.add(G.box(9,3.8,.2), M.brick, 9.2,1.86,3.64); b.add(G.box(9,3.8,.2), M.brick, -15.7,1.86,3.64); /* un peu plus bas que la façade : les deux dessus au même niveau scintillaient */ 
    // les vitres des lanternes prennent la matière des fenêtres : elles s'allument le soir avec elles, sans dessin en plus
    for (const x of [-3.6,6.2]) this.put('street_lamp_01',x,-.02,7.35,0,1.05).traverse(m => { if (!m.isMesh || !m.material.transparent) return; m.geometry = m.geometry.clone(); const u = m.geometry.attributes.uv; for (let j=0;j<u.count;j++) u.setXY(j,.17,.7); m.material = this.litMat; });
    this.put('trash_can',5.5,-.03,4.25,.5);
  }
  // Vitres de l'immeuble d'en face : reflet du ciel, rideaux, stores ; la dernière s'allume le soir
  panes() {
    const glass = (x,w,h,paint) => { const g = x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#8ea6bb'); g.addColorStop(.45,'#3b4a5a'); g.addColorStop(1,'#141a22'); x.fillStyle = g; x.fillRect(0,0,w,h); paint?.(x,w,h); x.fillStyle = 'rgba(255,255,255,.10)'; x.beginPath(); x.moveTo(w*.15,h); x.lineTo(w*.55,0); x.lineTo(w*.78,0); x.lineTo(w*.38,h); x.fill(); };
    const tex = paint => canvasTex(128,170,(x,w,h) => glass(x,w,h,paint)), glassAt = n => canvasTex(128*n,170,(x,w,h) => { for (let i=0;i<n;i++) { x.save(); x.translate(i*128,0); glass(x,128,h); x.restore(); } });
    const drape = c => (x,w,h) => { for (const [x0,s] of [[0,1],[w,-1]]) { x.fillStyle = c; x.beginPath(); x.moveTo(x0,0); x.lineTo(x0+s*w*.42,0); x.quadraticCurveTo(x0+s*w*.16,h*.55,x0+s*w*.3,h); x.lineTo(x0,h); x.fill(); x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 4; for (let k=1;k<4;k++) { x.beginPath(); x.moveTo(x0+s*k*w*.09,0); x.quadraticCurveTo(x0+s*k*w*.04,h*.55,x0+s*k*w*.075,h); x.stroke(); } } };
    const blind = (x,w,h) => { x.fillStyle = '#c4c0b4'; x.fillRect(0,0,w,h*.66); x.fillStyle = 'rgba(0,0,0,.3)'; for (let y=6;y<h*.66;y+=9) x.fillRect(0,y,w,2.5); };
    const mat = (map,o={}) => new THREE.MeshStandardMaterial({ map, roughness:.16, metalness:.15, envMapIntensity:.8, ...o });
    const lampe = (x,w,h) => { const g = x.createRadialGradient(w*.6,h*.3,8,w*.5,h*.45,h*.8); g.addColorStop(0,'#ffe2ab'); g.addColorStop(1,'#8a4f22'); x.fillStyle = g; x.fillRect(0,0,w,h); drape('#a5602c')(x,w,h); x.fillStyle = 'rgba(40,18,8,.75)'; x.fillRect(w*.18,h*.72,w*.5,h*.28); x.fillRect(w*.7,h*.52,6,h*.48); x.beginPath(); x.moveTo(w*.62,h*.55); x.lineTo(w*.84,h*.55); x.lineTo(w*.78,h*.45); x.lineTo(w*.68,h*.45); x.fill(); };
    const tire = (x,w,h) => { x.fillStyle = '#c9793a'; x.fillRect(0,0,w,h); for (let X=4;X<w;X+=13) { const g = x.createLinearGradient(X,0,X+13,0); g.addColorStop(0,'rgba(60,20,5,.55)'); g.addColorStop(.5,'rgba(255,205,140,.35)'); g.addColorStop(1,'rgba(60,20,5,.55)'); x.fillStyle = g; x.fillRect(X,0,13,h); } x.fillStyle = 'rgba(40,14,4,.6)'; x.fillRect(w*.49,0,3,h); };
    const store = (x,w,h) => { x.fillStyle = '#e9d6b0'; x.fillRect(0,0,w,h); x.fillStyle = 'rgba(90,60,30,.35)'; for (let y=5;y<h*.7;y+=9) x.fillRect(0,y,w,3); x.fillStyle = '#5b3a1c'; x.fillRect(0,h*.7,w,h*.3); x.fillStyle = 'rgba(30,18,8,.8)'; x.beginPath(); x.arc(w*.3,h*.78,13,0,7); x.fill(); x.fillRect(w*.22,h*.82,22,h*.18); };
    const room = canvasTex(384,170,(x,w,h) => [lampe,tire,store].forEach((f,i) => { x.save(); x.translate(i*128,0); x.beginPath(); x.rect(0,0,128,h); x.clip(); f(x,128,h); x.restore(); }));
    this.litMat = mat(glassAt(3), { emissive:'#fff', emissiveMap:room, emissiveIntensity:0 });
    return [mat(tex()), mat(tex(drape('#d8cdb4')),{ roughness:.3 }), mat(tex(drape('#7c3b34')),{ roughness:.3 }), mat(tex(blind),{ roughness:.35 }), this.litMat];
  }
  decals() {
    const put = (t,x,z,s,o={}) => { const m = new THREE.Mesh(G.plane(s,s*.8), new THREE.MeshStandardMaterial({ map:t, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, ...o })); m.rotation.x=-Math.PI/2; m.position.set(x,.004,z); m.receiveShadow=true; this.cur.add(m); };
    put(blob(.55,'#1c1713'),-2.2,1.4,1.4,{ roughness:.35, opacity:.8 }); put(blob(.8,'#4a2a18'),3.6,.9,1.5,{ roughness:.8, opacity:.7 });
    put(blob(.33,'#1a1e20',.25),.9,2,1.3,{ roughness:.3, metalness:0, opacity:.35 });
    const web = canvasTex(512,512,(x) => { let n = 9; const r = () => (n = (n*16807)%2147483647)/2147483647, at = (a,d) => [Math.cos(a)*d,Math.sin(a)*d], silk = (o,l) => { x.strokeStyle = `rgba(226,222,212,${o})`; x.lineWidth = l; x.beginPath(); };
      // rayons inégaux, spirale affaissée et trouée, fils lâches, poussière prise dedans
      const A = []; for (let a=.02;a<1.56;a+=.09+r()*.13) A.push(a); const L = A.map(() => 330+r()*170);
      A.forEach((a,i) => { silk(.3+r()*.35,.8+r()*.8); x.moveTo(0,0); x.quadraticCurveTo(...at(a+(r()-.5)*.1,L[i]*.5),...at(a,L[i])); x.stroke(); });
      for (let d=34;d<470;d+=13+r()*21) for (let i=0;i<A.length-1;i++) { if (r()<.2 || d>Math.min(L[i],L[i+1])) continue; const d0 = d*(.93+r()*.14), d1 = d*(.93+r()*.14); silk(.1+r()*.35,.6+r()*.6); x.moveTo(...at(A[i],d0)); x.quadraticCurveTo(...at((A[i]+A[i+1])/2,(d0+d1)*(.4+r()*.06)),...at(A[i+1],d1)); x.stroke(); }
      for (let i=0;i<12;i++) { const [X,Y] = at(r()*1.55,60+r()*330); silk(.12+r()*.25,.6); x.moveTo(X,Y); x.bezierCurveTo(X+r()*30,Y+20+r()*60,X-20+r()*40,Y+50+r()*60,X+(r()-.5)*70,Y+40+r()*120); x.stroke(); }
      for (let i=0;i<70;i++) { const [X,Y] = at(r()*1.55,r()*r()*400), R = 3+r()*13, g = x.createRadialGradient(X,Y,0,X,Y,R); g.addColorStop(0,`rgba(190,180,164,${.12+r()*.3})`); g.addColorStop(1,'rgba(190,180,164,0)'); x.fillStyle = g; x.fillRect(X-R,Y-R,R*2,R*2); } });
    const webs = [[-4.12,2.8,-3.47,0,.8],[4.47,2.85,-3.1,-Math.PI/2,.7]].map(([x,y,z,ry,s]) => G.plane(s,s).rotateY(ry).translate(x,y,z));
    this.cur.add(new THREE.Mesh(mergeGeometries(webs),new THREE.MeshBasicMaterial({map:web,transparent:true,opacity:.55,depthWrite:false,side:2})));
  }
  lights(q) {
    const s = this.scene;
    this.sunDir = new THREE.Vector3(.27,.52,.82).normalize();
    this.sun = new THREE.DirectionalLight('#ffd7a3', 5.2); this.sun.position.copy(this.sunDir).multiplyScalar(18); this.sun.castShadow = q.shadows;
    this.sun.shadow.mapSize.set(q.shadowSize,q.shadowSize); const c = this.sun.shadow.camera; c.left=-9; c.right=9; c.top=9; c.bottom=-7; c.near=2; c.far=34; this.sun.shadow.bias=-.0004; this.sun.shadow.normalBias=.025; s.add(this.sun);
    this.hemi = new THREE.HemisphereLight('#a8c4e6','#5a4a3a',.5); s.add(this.hemi);
    // rebond du soleil sur le sol
    this.bounce = new THREE.PointLight('#ffc48a',2.2,7,1.6); this.bounce.position.set(-.6,.6,1.8); s.add(this.bounce);
    // néons
    this.tubes = [[-.6,-2.35],[-2.6,.9],[2.3,.4]].map(([x,z],i) => { const g=new THREE.Group(); g.position.set(x,2.92,z);
      const mat=new THREE.MeshStandardMaterial({color:'#eef4ff',emissive:'#dce9ff',emissiveIntensity:0});
      for(const zz of [-.055,.055]) { const n=prop('neon',{ mats:{ mounted_fluorescent_lights_glass:mat } }); n.scale.set(1.45,1.45,1.45); n.position.set(0,.04,zz); g.add(n); } { const c=new Batch(); for(const x2 of [-.55,.55]) c.add(G.cyl(.004,.36,6),this.M.dark,x2,.25,0); c.flush(g,false); } s.add(g);
      let l; if(i===0){ l=new THREE.SpotLight('#e6eeff',0,9,1.25,.7,1.7); l.position.set(x,2.86,z); l.target.position.set(x-.1,0,z-.35); s.add(l.target); l.castShadow=q.shadows; l.shadow.mapSize.set(q.shadowSize/2,q.shadowSize/2); l.shadow.bias=-.0006; l.shadow.normalBias=.012; l.shadow.radius=3; l.shadow.camera.near=.3; l.userData.max=15; } else { l=new THREE.PointLight('#e2ecff',0,8.5,1.7); l.position.set(x,2.7,z); l.userData.max=6.5; }
      s.add(l); return { mat, l, k:0, g }; });
    // lampe d'atelier
    this.lampMat=material('desk_lamp_arm_01_light').clone(); this.lampMat.emissive.set('#ffdda6'); this.lampMat.emissiveIntensity=0; { const p=prop('desk_lamp_arm_01',{ mats:{ desk_lamp_arm_01_light:this.lampMat } }); p.position.set(-1.85,.93,-3.1); p.rotation.y=1.25; p.scale.setScalar(.86); this.root.add(p); }
    this.lamp=new THREE.SpotLight('#ffd9a0',0,3,.85,.7,1.6); this.lamp.position.set(-1.4,1.47,-3.2); this.lamp.target.position.set(-1.02,.92,-2.95); s.add(this.lamp,this.lamp.target);
    // ciel
    const sky=this.sky=new THREE.Mesh(new THREE.SphereGeometry(60,24,14),new THREE.MeshBasicMaterial({side:2,fog:false,toneMapped:true,map:canvasTex(64,512,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#5d8fc4');g.addColorStop(.36,'#a9c6dc');g.addColorStop(.5,'#ffe3bd');g.addColorStop(1,'#d8b48c');x.fillStyle=g;x.fillRect(0,0,w,h);})})); sky.material.color.setScalar(1.5); s.add(sky);
    // rais de lumière
    this.shafts=[]; const d=this.sunDir.clone().negate();
    const shaft=(x0,x1,y0,y1,z,len,a)=>{ const pos=[],al=[],uu=[],q0=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]; for(let i=0;i<4;i++){const [ax,ay]=q0[i],[bx,by]=q0[(i+1)%4]; const A=[ax,ay,z],B=[bx,by,z],C=[bx+d.x*len,by+d.y*len,z+d.z*len],D=[ax+d.x*len,ay+d.y*len,z+d.z*len]; pos.push(...A,...B,...C,...A,...C,...D); al.push(1,1,0,1,0,0); uu.push(0,1,1,0,1,0);} const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('al',new THREE.Float32BufferAttribute(al,1)); g.setAttribute('bord',new THREE.Float32BufferAttribute(uu,1));
      const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:2,blending:THREE.AdditiveBlending,uniforms:{k:{value:a}},vertexShader:'attribute float al,bord;varying float v,b;void main(){b=bord;vec4 p=modelViewMatrix*vec4(position,1.);v=al*smoothstep(.25,2.2,-p.z);/* dans le rai, pas de voile blanc devant les yeux */gl_Position=projectionMatrix*p;}',fragmentShader:'varying float v,b;uniform float k;void main(){gl_FragColor=vec4(vec3(1.,.8,.52)*k*v*v*smoothstep(0.,.42,b)*smoothstep(0.,.42,1.-b)*1.5,1.);}'}); const o=new THREE.Mesh(g,m); s.add(o); this.shafts.push(o); return o; };
    shaft(2.13,2.6,1.23,2.37,3.5,3.6,.03); shaft(2.66,3.14,1.23,2.37,3.5,3.6,.03); shaft(3.2,3.67,1.23,2.37,3.5,3.6,.03);
    this.doorShaft=shaft(-2.05,.85,.02,2.55,3.45,4.2,0);
  }
  doorway(b) {
    // Le rideau monte et disparaît dans le caisson (plan de coupe).
    const mat=this.M.door.clone(); mat.clippingPlanes=[new THREE.Plane(new THREE.Vector3(0,-1,0),2.62)]; mat.clipShadows=true; mat.side=2; mat.userData={};
    const g=G.box(3,2.62,.05), u=g.attributes.uv; for(let i=0;i<u.count;i++) u.setXY(i,u.getX(i)*1.4,u.getY(i)*1.22);
    this.door=new THREE.Mesh(g,mat); this.door.position.set(-.6,1.31,3.56); this.door.castShadow=this.door.receiveShadow=true; this.cur.add(this.door);
    const bar=new THREE.Mesh(G.box(3,.07,.08),this.M.rust); bar.position.y=-1.29; bar.castShadow=true; this.door.add(bar);
    const d=new Batch(), M=this.M; // détails de la porte fusionnés : un seul appel de rendu par matière
    d.add(G.rbox(2.98,.014,.092,.006),M.rubber,0,-1.317,0); d.add(G.cyl(.026,.016,48),M.steel,0,-1.29,-.046,Math.PI/2); d.add(G.box(.004,.018,.003),M.black,0,-1.29,-.055); for (const x of [-1.35,-.9,-.45,.45,.9,1.35]) d.add(G.cyl(.007,.006,8),M.steel,x,-1.29,-.042,Math.PI/2); for (const m of flushLight(d,this.door)) m.castShadow=false;
    const hd=new THREE.Group(), h=new Batch(); hd.position.set(0,-1,-.075); h.add(G.cyl(.014,.52,28),this.M.steel,0,0,0,0,0,Math.PI/2); for(const x of [-.23,.23]) h.add(G.rbox(.03,.05,.055,.006),this.M.steel,x,0,.03); h.flush(hd,false); this.door.add(hd); const hd2=hd.clone(); hd2.position.x=1.18; this.door.add(hd2); /* seconde poignée sous la sangle : la fermeture finit dessus */
    // sangle de tirage : une seule anse de toile sombre boulonnée à la barre ; les mains l'attrapent en bas, des deux côtés, pour refermer
    const cloth=new THREE.MeshStandardMaterial({color:'#2e2823',roughness:.96,clippingPlanes:mat.clippingPlanes}), st=new THREE.Group(), q=new Batch(); this.strapX=1.18; st.position.set(this.strapX,0,-.075); /* contre le montant : les clients passent au milieu, le plus grand (1,95 m) ne la touche jamais */
    q.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-.17,-1.3],[-.171,-1.67],[-.168,-1.95],[-.14,-2.035],[-.06,-2.06],[.06,-2.06],[.14,-2.035],[.168,-1.95],[.171,-1.67],[.17,-1.3]].map(([x,y])=>new THREE.Vector3(x,y,0))),48,.014,6).scale(1,1,.28),cloth,0,0,0);
    for(const x of [-.17,.17]) q.add(G.rbox(.05,.055,.05,.008),M.steel,x,-1.29,.02);
    q.flush(st,false); this.door.add(st); this.straps=[st];
    // coulisses en U contre les montants : le rideau y glisse jusqu'au coffre
    for(const [x,f] of [[-2.02,1],[.82,-1]]){ b.add(G.box(.072,2.57,.01),M.dark,x,1.285,3.499); b.add(G.box(.01,2.57,.05),M.dark,x+f*.031,1.285,3.522); for(let y=.25;y<2.5;y+=.55) b.add(G.cyl(.008,.005,8),M.steel,x-f*.012,y,3.492,Math.PI/2); }
  }
  // Porte vitrée : k de 0 (fermée) à 1 (ouverte vers l'extérieur)
  setGlassDoor(k) { this.glass=k; this.leaves?.forEach(d => d.rotation.y=-k*1.45); }
  setDoor(k) { this.doorOpen=k; if(this.front && this.front!=='A') { this.openSigns.forEach(f=>f(k>.5)); this.bounce.intensity=2.2; return; } this.door.position.y=1.325+k*2.505; if(this.doorShaft) this.doorShaft.material.uniforms.k.value=.007*k; this.bounce.intensity=.1+k*2.2; /* rideau baissé, pas de soleil au sol : une tache orange y restait */ for(const s of this.straps) s.visible=k>.3; }
  get handleY() { return .325+this.doorOpen*2.505; }
  fuse() {
    const g=new THREE.Group(), M=this.M, add=(geo,m,x,y,z,rx=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.x=rx;o.castShadow=true;g.add(o);return o}; g.position.set(4.46,1.5,1.95); g.rotation.y=-Math.PI/2;
    const pb=prop('power_box_01'); pb.scale.setScalar(1.25); pb.position.set(.06,0,.06); g.add(pb);
    // platine : tôle peinte, rail, disjoncteurs modulaires à manette, interrupteur général à pivot, voyant serti, étiquettes, vis
    // platine imprimée (repères, étiquettes, sigle) : une seule image
    const F='"Barlow Condensed",sans-serif', plate=new THREE.MeshStandardMaterial({ roughness:.55, map:canvasTex(600,840,(x,w,h)=>{ const at=(X,Y)=>[300+X*2000, 420-Y*2000], box=(X,Y,W,H,c)=>{ const [a,b2]=at(X,Y); x.fillStyle=c; x.fillRect(a-W*1000,b2-H*1000,W*2000,H*2000); }, say=(t,X,Y,px,c='#111',weight=700,max)=>{ const [a,b2]=at(X,Y); x.fillStyle=c; x.font=`${weight} ${px}px ${F}`; x.textAlign='center'; x.textBaseline='middle'; x.fillText(t,a,b2,max); };
      x.fillStyle='#cfc9b8'; x.fillRect(0,0,w,h); box(0,-.186,.25,.028,'#f2f1ec'); ['PRISES','ÉCLAIRAGE','ÉTABLI','VITRINE','COMPTOIR','RIDEAU'].forEach((t,i)=>say(t,-.1+i*.04,-.186,26,'#1b1c20',600,70));
      box(0,-.05,.2,.044,'#e8c23a'); say('COURANT',0,-.05,76); /* sous le levier baissé */ for (const [t,y] of [['I',.16],['O',.04]]) { box(-.072,y,.028,.028,'#f2f1ec'); say(t,-.072,y,46); }
      const [a,b2]=at(-.103,.165); x.fillStyle='#e8b81c'; x.strokeStyle='#111'; x.lineWidth=7; x.beginPath(); x.moveTo(a,b2-44); x.lineTo(a+50,b2+40); x.lineTo(a-50,b2+40); x.closePath(); x.fill(); x.stroke(); say('⚡',-.103,.158,50); }) });
    const b=new Batch();
    b.add(G.rbox(.3,.42,.012,.004), M.white, 0,0,.086); b.add(G.plane(.292,.412), plate, 0,0,.0925); for (const x of [-.135,.135]) for (const y of [-.195,.195]) { b.add(G.cyl(.0075,.004,10), M.steel, x,y,.094,Math.PI/2); b.add(G.box(.01,.0016,.001), M.black, x,y,.0965,0,0,.7); }
    b.add(G.box(.27,.035,.006), M.steel, 0,-.12,.095);
    for (let i=0;i<6;i++) { const x=-.1+i*.04; b.add(G.rbox(.0365,.092,.03,.003), M.white, x,-.12,.11); b.add(G.rbox(.022,.038,.008,.002), M.white, x,-.118,.126); b.add(G.rbox(.012,.02,.016,.003), i?M.black:M.red, x,-.108,.135,-.35); for (const y of [-.158,-.082]) b.add(G.cyl(.004,.002,8), M.black, x,y,.1255,Math.PI/2); }
    b.add(G.rbox(.1,.085,.018,.008), M.dark, 0,.1,.099); for (const x of [-.036,.036]) b.add(G.cyl(.013,.014,16), M.steel, x,.1,.113,0,0,Math.PI/2);
    b.add(G.cyl(.017,.01,18), M.steel, .1,.165,.095,Math.PI/2);
    for (const m of flushLight(b,g)) m.castShadow=false;
    this.lever=new THREE.Group(); this.lever.position.set(0,.1,.11); const l=new Batch(); for (const [geo,m,y] of [[G.rbox(.03,.085,.014,.004),M.steel,.038],[G.rbox(.052,.082,.036,.012),M.red,.115],[G.rbox(.056,.012,.04,.004),M.black,.076]]) l.add(geo,m,0,y,0); flushLight(l,this.lever); g.add(this.lever); this.lever.rotation.x=2.2;
    this.led=new THREE.MeshStandardMaterial({color:'#300',emissive:'#ff2a12',emissiveIntensity:3}); add(G.sph(.012),this.led,.1,.165,.101);
    this.cur.add(g); this.fusePos=new THREE.Vector3(4.34,1.55,1.95); this.solid(4.2,1.72,4.5,2.18,1.8,1.2); this.solid(4.08 /* le joueur se tient à 3,74 pour le levier : la butée ne doit pas l'en écarter */,1.63,4.2,1.73,1.8,1.2); this.solid(3.7,1.63,4.08,1.73,1.8,1.2).soft = true; /* la porte entière, pour le PC porté seulement */ // coffret, et sa porte ouverte qui dépasse de 50 cm : la tête ne passe plus dedans
    const c=new THREE.Mesh(G.cyl(.018,1.6,10),M.dark); c.position.set(4.47,2.55,1.95); this.cur.add(c);
  }
  setTube(i,k) { const t=this.tubes[i], K=this.lightKind; t.k=k; t.mat.emissiveIntensity=k*4.5; t.l.intensity=t.l.userData.max*k*(K==='light_led'?1.15:K?1.2:1); t.l.color.set(K==='light_rail'?'#ffe9cc':K?'#f3f6ff':i?'#e2ecff':'#e6eeff'); if(i===0){ if(this.ledA) this.ledA.emissiveIntensity=k*1.8; if(this.ledB) this.ledB.emissiveIntensity=k*6; if(this.ledC) this.ledC.emissiveIntensity=k*2.2; if(this.deskLed) this.deskLed.emissiveIntensity=k*2; if(this.tillMat) this.tillMat.emissiveIntensity=k*.9; if(this.roomMat) this.roomMat.emissiveIntensity=k*1.9; if(this.roomL){ this.roomL.forEach(l=>{ l.intensity=k*4.6; l.color.set(K==='light_rail'?'#ffe9cc':'#eef2ff'); }); } } }
  setPower(on) { this.powerOn=+on; if (this.mCeil) this.mCeil.emissiveIntensity = on ? 2.2 : 0; this.lever.rotation.x=on?.35:2.2; this.led.emissive.set(on?'#35ff5a':'#ff2a12'); this.tubes.forEach((_,i)=>this.setTube(i,+on)); this.lamp.intensity=on?.6:0; this.pendL.intensity=on?2:0; /* à 70 cm du front du client : plus fort, son visage était brûlé */ this.pendMat.emissiveIntensity=on?5:0; this.lampMat.emissiveIntensity=on?4:0; this.env0=on?(this.lightKind?.8:.62):.5; this.hemi0=on?(this.front!=='A'?.3:.12):.32; this.daylight(this.dayK??.35); }
  // Lampe suspendue au-dessus du comptoir : elle éclaire le visage des clients
  pendant() { const g=new THREE.Group(), { M }=this, y=2.16, pts=[[.02,.16],[.045,.155],[.06,.12],[.15,.03],[.172,0]].map(p=>new THREE.Vector2(...p)), shade=new THREE.Mesh(new THREE.LatheGeometry(pts,40),new THREE.MeshStandardMaterial({color:'#16181c',roughness:.38,metalness:.55,side:THREE.DoubleSide,transparent:true})); this.pendMat=new THREE.MeshStandardMaterial({color:'#fff4dd',emissive:'#ffd9a0',emissiveIntensity:0}); const bulb=new THREE.Mesh(G.sph(.042),this.pendMat), haut=3.36-y-.15 /* jusqu’à la tôle : sans faux plafond, le fil s’arrêtait 10 cm trop bas */, cord=new THREE.Mesh(G.cyl(.004,haut,6),M.dark); bulb.position.y=.03; cord.position.y=haut/2+.15; shade.onBeforeRender=(r,s,c)=>{ const e=c.matrixWorld.elements, d=Math.hypot(e[12]-g.position.x,e[13]-y-.08,e[14]-g.position.z); shade.material.opacity=Math.max(0,Math.min(1,(d-.5)/.35)); bulb.visible=cord.visible=d>.6; }; /* vue 3e : la caméra entrait dedans, l’abat-jour noir bouchait tout l’écran */ this.pendL=new THREE.PointLight('#ffd7a6',0,4.2,.8); this.pendL.position.y=-.06; g.add(shade,bulb,cord,this.pendL); g.position.set(COUNTER.x-.12,y,COUNTER.z-.1); this.root.add(g); }
  // Lumière du jour, k de .1 (ouverture) à .85 (dernier client parti) : le matin est clair et frais, puis le soir tombe pour de bon, soleil orange, ciel éteint, fenêtres allumées
  daylight(k) { this.dayK=k; this.dayTo=null; const am=k<.42, w=am?Math.max(0,(.42-k)/.58-.25)/.75:Math.max(0,Math.min(1,(k-.46)/.39)), d=w*w; this.sun.color.setRGB(am?1-.12*w:1, am?.86+.03*w:.86-.34*d, am?.68+.22*w:.68-.46*d); this.sun.intensity=5.2*(1-(am?.62:.6)*d); this.hemi.intensity=this.hemi0*(1-(am?.4:.5)*w); this.scene.environmentIntensity=this.env0*(1-(am?.22:.36)*w); this.sky?.material.color.setRGB(1.5*(1-(am?.3:.5)*w),1.5*(1-(am?.22:.68)*w),1.5*(1-(am?.08:.7)*w)); if (this.litMat) this.litMat.emissiveIntensity = k > .5 ? 1.4*w+.05 : 0; }
  // Un client s'en va : l'heure avance en quelques secondes, sans saut de lumière
  dusk(dt) { const k=this.dayK+Math.min(this.dayTo-this.dayK,dt*.02), to=this.dayTo; this.daylight(k); if (k<to) this.dayTo=to; }
  // L'horloge du mur suit la journée comme l'ordinateur juste dessous (t en heures). Les aiguilles sont deux morceaux du modèle : [premier point, dernier, angle d'origine]
  clock(t) {
    const m = this.horloge?.children[0]; if (!m || this.clockT===t) return; this.clockT = t; const a = m.geometry.attributes.position, p0 = this.clock0 ??= a.array.slice();
    for (const [i0,i1,from,to] of [[134,153,-57.3,t%12*30],[0,19,57.5,t%1*360]]) { const r = (to-from)*Math.PI/180, c = Math.cos(r), s = Math.sin(r); for (let i=i0*3;i<=i1*3;i+=3) { a.array[i] = p0[i]*c+p0[i+1]*s; a.array[i+1] = p0[i+1]*c-p0[i]*s; } }
    a.needsUpdate = true;
  }
  leverTip() { return this.lever.localToWorld(new THREE.Vector3(0,.11,.01)); }
  async powerUp() {
    await tween(420,t=>this.lever.rotation.x=2.2-1.85*t,ease.in); sfx.breaker(); await wait(350);
    await Promise.all(this.tubes.map(async(_,i)=>{ await wait(i*420); for(const [k,ms] of [[.7,60],[0,140],[.4,50],[0,260],[.9,70],[.2,90],[1,60]]){ this.setTube(i,k); if(k)sfx.neon(); await wait(ms); } })); this.setPower(true);
  }
  // Le levier redescend, tout s'éteint d'un coup
  async powerDown() { await tween(360,t=>this.lever.rotation.x=.35+1.85*t,ease.in); sfx.breaker(); this.setPower(false); }
  // Poussière : seulement dans les rais de la fenêtre et sous les vieux néons, très fine. Mélange normal : sur un mur clair elle ne se voit pas.
  dust() {
    const map=canvasTex(32,32,(x)=>{const r=x.createRadialGradient(16,16,0,16,16,16);r.addColorStop(0,'#fff');r.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=r;x.fillRect(0,0,32,32)});
    const make=(n,color,opacity,place)=>{ const p=new Float32Array(n*3),seed=Array.from({length:n},()=>[Math.random(),Math.random(),Math.random()]); const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(p,3));
      const m=new THREE.PointsMaterial({size:.006,color,transparent:true,opacity,depthWrite:false,map}); m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\ngl_PointSize = min( gl_PointSize, 3.0 );')};
      const o=new THREE.Points(g,m); o.frustumCulled=false; o.userData={seed,place}; this.scene.add(o); return o; };
    const d=this.sunDir.clone().negate(), W=[[2.13,.47],[2.66,.48],[3.2,.47]];
    this.motes=make(90,'#ffe3b4',.5,(i,[a,b,c],t,v)=>{ const [x0,w]=W[i%3], k=((c+t*(.004+.002*(i%4)))%1)*3.2; v.set(x0+a*w+d.x*k, 1.23+((b+t*.006)%1)*1.14+d.y*k, 3.5+d.z*k); if (v.y<.02) v.y=.02; });
    this.motesT=make(72,'#eef4ff',.3,(i,[a,b,c],t,v)=>{ const [x,z]=[[-.6,-2.35],[-2.6,.9],[2.3,.4]][i%3]; v.set(x+(a-.5)*1.3+Math.sin(t*.2+i)*.04, 2.82-((b+t*(.008+.003*(i%3)))%1)*.6, z+(c-.5)*.5+Math.cos(t*.17+i)*.04); });
    this.drift(0);
  }
  drift(t) { const v=this.mv??=new THREE.Vector3(); for (const o of [this.motes,this.motesT]) { if (!o.visible) continue; const a=o.geometry.attributes.position, {seed,place}=o.userData; for(let i=0;i<a.count;i++){ place(i,seed[i],t,v); a.setXYZ(i,v.x,v.y,v.z); } a.needsUpdate=true; } }
  update(dt,t=0) { if (this.dayTo>this.dayK) this.dusk(dt); this.motesT.visible=!!this.powerOn && !this.lightKind; this.drift(t); if(this.ledC?.emissiveIntensity) this.ledC.emissive.setHSL((t*.02)%1,.85,.5); if(!this.powerOn) this.led.emissiveIntensity=Math.sin(t*5)>0?4:.3; }
}
