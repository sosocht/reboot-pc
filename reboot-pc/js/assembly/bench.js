// L'établi : transforme les gestes du joueur en appels aux règles, puis anime le résultat.
import { de } from '../data/people.js';
import * as THREE from 'three';
import * as R from './rules.js';
import * as Mo from './models.js';
import { CATALOG, SLOT_INFO, TRAY, LAPTRAY, CABLES, idsFor, lapFor, fullName } from '../data/catalog.js';
import { tween, ease, wait, until } from '../core/tween.js';
import { sfx, loop } from '../core/audio.js';
import { scrap } from '../core/assets.js';
import { BENCH } from '../world/garage.js';
import { logoURL } from './brands.js';
import { Arms } from './arms.js';
import { lapBench } from './lapbench.js';
import * as O from '../shop/orders.js';
import { pcInfo } from '../ui/pcinfo.js';
import { $, el, show } from '../ui/ui.js';
import { eur, rem } from '../ui/dom.js';

const LIE = BENCH.y+.114, STAND = BENCH.y+.243, HOVER = .17;
// Ventirad et ventilo sont déjà hauts : tenus plus près, sinon ils sortent par le haut de l'image
const HOVER_OF = { cooler:.085, fan:.07, lmb:.11, lbat:.11, lfan:.11, lgpu:.1, lram:.1 }, hov = slot => HOVER_OF[slot] ?? HOVER;
const PLUGPOS = new THREE.Vector3();
// Vis sur le flanc du boîtier : où se place la vue, et de combien on se décale pour que le bras arrive
export const FLANK = { th:-.3, el:.9, r:.62, step:.2, dx:-.13, dy:0, dz:0 }; /* la main à gauche de la vis reste à droite de la fiche « Ton PC » */
// Où sont rangés les outils et les pièces sur l'établi, et où l'on couche la vitre du boîtier
const REST = { driver:new THREE.Vector3(-.75,BENCH.y+.017,-2.95), tube:new THREE.Vector3(-.71,BENCH.y+.013,-2.9), can:new THREE.Vector3(-.69,BENCH.y+.1835,-3.24) };
const BIN = new THREE.Vector3(-.43,BENCH.y,-2.9), RIM = LIE+.16, GLASS = new THREE.Vector3(-1.57,BENCH.y+.009,-2.9), FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2), ID = new THREE.Quaternion(), BINTURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),.72);
// Pièces collées à la paroi arrière : on les décolle vers l'intérieur avant de les soulever (le rebord du haut dépasse de quelques millimètres)
const INSET = { motherboard:.01, fan:.008, gpu:.007, psu:.006 };
// Bruit d'une pièce au moment exact où elle se pose ou s'enclenche (clips), et quand on la libère
const SEAT = { motherboard:['put'], cpu:['clip','cpu'], cooler:['put','metal'], ram:['clip','ram'], ssd:['clip','ssd'], psu:['put','heavy'], gpu:['clip','gpu'], fan:['put','metal'], lmb:['put'], lbat:['put','metal'], lfan:['put','metal'], lram:['clip','ram'], lgpu:['clip','ssd'] };
// Hauteur du passage du tournevis d'une vis à l'autre (par-dessus le ventirad)
const HIGH = { cooler:.24, motherboard:.18 };
const CLICKS = ['cpu','ram','ssd','gpu','lram'], seat = slot => { const [f,k] = SEAT[slot] || ['put']; sfx[f](k); };
const RANK = { ok:0, warn:1, bad:2 }, USB = new THREE.Vector3(.118,.2262,.05);
const dir = (x,y,z) => new THREE.Vector3(x,y,z).normalize();
const UP = new THREE.Vector3(0,1,0), X = new THREE.Vector3(1,0,0);
// Aucune correction du bras
const POSE = { phi:0, psi:0, yaw:0, lift:0, fwd:0, rise:0 };
// Cercle de contrôle autour d'un membre : [x, y] en rayons, et la hauteur qu'il faut au-dessus de l'obstacle
const RING = [[0,0,1],[.7,0,.7],[-.7,0,.7],[0,.7,.7],[0,-.7,.7],[.97,0,.15],[-.97,0,.15],[0,.97,.15],[0,-.97,.15]];
const BOW_OUT = [new THREE.Vector3(0,-.2,.3), new THREE.Vector3(0,-.1,.14)], BOW_IN = [BOW_OUT[1], BOW_OUT[0]];
// Carte en biais dans le bac : elle en sort et y rentre tout droit par le haut
const NESTOUT = [new THREE.Vector3(0,0,.3), new THREE.Vector3(0,-.1,.14)], NESTIN = [NESTOUT[1], NESTOUT[0]]; /* hors de son encoche, une petite pièce monte droit */
const UPFIRST = new THREE.Vector3(0,0,.46), LONG_OUT = [UPFIRST, BOW_OUT[1]], LONG_IN = [BOW_OUT[1], UPFIRST];
// Grande ou épaisse, elle toucherait les parois du bac en partant de côté
const wide = b => b.max.x-b.min.x > .25 || b.max.z-b.min.z > .07;
// Petit nuage de particules (air et poussière) : une réserve de sprites réutilisés
function puffs(scene) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.5,'rgba(255,255,255,.45)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0,0,64,64); const map = new THREE.CanvasTexture(c);
  const L = Array.from({ length:110 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent:true, depthWrite:false })); s.visible = false; scene.add(s); return { s, v:new THREE.Vector3(), t:1, life:1 }; }); let n = 0;
  return {
    add(pos, vel, color, size, grow, alpha, life) { const p = L[n = (n+1)%L.length]; p.s.position.copy(pos); p.v.copy(vel); p.s.material.color.set(color); p.size = size; p.grow = grow; p.alpha = alpha; p.life = life; p.t = 0; },
    update(dt) { for (const p of L) { if (p.t >= p.life) { p.s.visible = false; continue; } p.t += dt; const k = Math.min(1,p.t/p.life); p.s.visible = true; p.s.position.addScaledVector(p.v, dt); p.v.multiplyScalar(Math.exp(-dt*3.2)); p.v.y += dt*.04; p.s.scale.setScalar(p.size+p.grow*k); p.s.material.opacity = p.alpha*(1-k); } },
    clear() { for (const p of L) { p.t = p.life; p.s.visible = false; } },
  };
}
// Limites de la vue. De face, la caméra est à la place des yeux : elle ne peut ni reculer dans la tête ni descendre dans le ventre.
// De côté ou tout en haut, elle est hors du corps : on voit la personne entière.
// Passage du tournevis d'une main à l'autre : devant soi, couché, une main à chaque bout du manche
const PASS = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(-1,0,0)) /* même axe que les poings : de travers, le manche ressortait par le dos de la main */, PASSZ = new THREE.Vector3(0,0,1).applyQuaternion(PASS), MEET = new THREE.Vector3(BENCH.pc.x+.05,LIE+.28,BENCH.pc.z+.14);
const GRIP = { L:new THREE.Vector3(.02,0,.17), R:new THREE.Vector3(-.02,0,.17) }; // où tombe la base du majeur sur le manche
const PENCHE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),.8); // seringue penchée : la main sur le côté, on voit le bec
const EYES = .96, soft = (x,a,b) => { const k = Math.max(0,Math.min(1,(x-a)/(b-a))); return k*k*(3-2*k); };
export class Bench {
  constructor(g) { this.g = g; this.arms = new Arms(this); this.binPos = BIN; this.active = false; this.phase = 'build'; this.busy = false; this.hand = null; this.spots = []; this.cam = { th:.12, el:1.08, r:1.0, tx:BENCH.pc.x, ty:LIE, tz:BENCH.pc.z }; this.goalCam = { ...this.cam }; this.blend = 0; this.sideK = 0;
    this.ghostMat = new THREE.MeshBasicMaterial({ color:'#4f7bff', transparent:true, opacity:.4, depthWrite:false }); this.driver = Mo.screwdriver(); this.tube = Mo.syringe();
    this.can = Mo.airCan(); const bin = Mo.partsBin(); bin.position.copy(BIN); g.scene.add(this.driver, this.tube, this.can, bin); this.away(); this.key3 = Mo.usbKey(); this.puff = puffs(g.scene); this.peek = 0; this.tools(); this.siteWire(); addEventListener('pointerdown',() => this.mouse = true); for (const e of ['pointerup','pointercancel','blur']) addEventListener(e,() => this.mouse = false); }
  // ---------- Les objets voyagent vraiment : du rangement à la main, de la main au PC, et retour
  away() { for (const k in REST) { const o = this[k]; o.position.copy(REST[k]); o.quaternion.identity(); o.userData.mv = null; } this.held = this.pick2 = this.use = this.virt = null; /* place prévue oubliée : quitter pendant le rangement laissait le tournevis suspendu dans le boîtier */ this.useT = 0; this.inL = false; }
  // Avance d'une image vers P, Q en suivant la courbe d'un geste humain. rim : hauteur à franchir. Vrai quand il est arrivé
  // n : pour un outil, direction d'où il arrive sur sa cible (l'axe de la vis) : il repart et arrive dans cet axe, sans couper le boîtier
  // bow : pour une pièce, les deux poignées de la courbe (elle sort du bac par le haut avant d'aller vers le boîtier)
  glide(o, P, Q, dt, { up='y', rim, tag='', slow=1, n, high=0, bow }={}) {
    let m = o.userData.mv; if (!m) m = o.userData.mv = { k:1, G:o.position.clone(), P:o.position.clone(), Q:o.quaternion.clone(), tag:'' };
    if (m.G.distanceTo(P) > .012 || m.tag !== tag) { m.P.copy(o.position); m.Q.copy(o.quaternion); m.k = 0; m.tag = tag; const d = m.P.distanceTo(P); m.up = Math.min(.05,d*.2); if (rim!=null && d > .12) m.up = Math.max(m.up,(rim-(m.P[up]+P[up])/2)*1.12); m.T = (.26+d*.85+m.up*.7)*slow;
      if (n) { const from = m.n || UP, h = Math.max(high, Math.min(.2,.05+d*.4)); m.c0 = from.clone().multiplyScalar(h); m.c1 = n.clone().multiplyScalar(h); if (d > .27) { /* d'une vis à l'autre (23 cm) : pas de grand détour qui sort de l'image */ m.c0.y = Math.max(m.c0.y+(from.y < .5 ? .14 : 0), this.b?.panel ? .18 : .38); m.c1.y = Math.max(m.c1.y+(n.y < .5 ? .12 : 0), this.b?.panel ? .14 : .32) /* vitre fermée : rien à enjamber */; const go = tag==='use'; m.c0.z += go ? .24 : .1; m.c1.z += go ? .1 : .24; if (go && this.flank) { m.c0.set(0,.04,.03); m.c1.y = .16; m.c1.z = .03; } /* vis du flanc : tout droit par-dessus le bord ; plus haut, il passait sous le nez */ } /* il passe devant soi, pas sous le nez : la main reste dans l'image */ m.n = n.clone(); m.T = (.24+d*.7+h*.4)*slow; } else if (bow && d > .12) { m.c0 = bow[0]; m.c1 = bow[1]; } else m.c0 = null; }
    m.G.copy(P); m.k = Math.min(1,m.k+dt/m.T); const e = ease.body(m.k), f = 1-e;
    if (m.c0) o.position.copy(m.P).multiplyScalar(f*f*(f+3*e)).addScaledVector(m.c0,3*f*f*e).addScaledVector(P,e*e*(e+3*f)).addScaledVector(m.c1,3*f*e*e);
    else { o.position.lerpVectors(m.P,P,e); o.position[up] += Math.sin(Math.PI*e)*m.up; }
    // Vu par ses yeux, rien ne passe juste sous le nez : ce qui s'approche trop de la caméra est retenu en douceur, sans rien changer au départ ni à l'arrivée
    if (!this.sideK && this.phase==='build' && m.k < 1) { const E = this.g.camera.matrixWorld.elements, F = new THREE.Vector3(-E[8],-E[9],-E[10]), far = p => (p===o.position || up==='z' ? o.parent.localToWorld(p.clone()) : p.clone()).sub(this.g.camera.position).dot(F), lim = Math.min(far(m.P),far(P))-.27, d = far(o.position); if (d < lim) { F.multiplyScalar((lim-d)*.65); if (up==='z') F.applyQuaternion(o.parent.getWorldQuaternion(new THREE.Quaternion()).invert()); const z0 = o.position.z, B = up==='z' && (this.hand?.obj===o ? this.hand : this.back)?.box; o.position.add(F); if (B) o.position.z = Math.max(o.position.z, Math.min(z0,.122-B.min.z)); /* tenue loin des yeux, mais jamais jusque dans les parois du boîtier */ } }
    o.quaternion.slerpQuaternions(m.Q,Q,tag==='take' ? Math.max(0,e-.4)/.6 : tag==='back' ? Math.min(1,e/.6) : e);
    // Tournevis qui change de côté : c'est le manche, donc la main, qu'on tient loin de l'œil (sinon elle remplit tout l'écran)
    if (o===this.driver && !this.sideK && m.k < 1) { const M = this.g.camera.matrixWorld.elements, F = new THREE.Vector3(-M[8],-M[9],-M[10]), C = this.g.camera.position, far = (p,q) => new THREE.Vector3(0,0,.168).applyQuaternion(q).add(p).sub(C).dot(F), d = far(o.position,o.quaternion), lim = Math.min(.6,far(m.P,m.Q),far(P,Q)); if (d < lim) o.position.addScaledVector(F, F.y < 0 ? Math.min(lim-d, Math.max(0,(o.position.y-BENCH.y-.12)/-F.y)) /* vue rapprochée du flanc : tournevis et main passaient sous le plateau */ : lim-d); const low = Math.min(0,new THREE.Vector3(0,0,.168).applyQuaternion(o.quaternion).y)+o.position.y-BENCH.y-.04; if (low < 0) o.position.y -= low; /* ni la pointe ni le manche sous le plateau */ }
    return m.k >= 1; // en biais tant qu'elle est entre les parois du bac
  }
  local(p) { return this.v.worldToLocal(p.clone()); }
  // Outil voulu en main : la main va le chercher, il suit la main, puis il retourne à sa place
  work(dt) {
    const h = this.hand, A = this.g.player.avatar; this.useT -= dt;
    let want = this.lockTool || (this.useT > 0 ? this.use : null); if (h?.slot==='paste') { want = 'tube'; if (!this.pasting) this.aim = { P:this.v.localToWorld(this.anchor('paste').clone().add(new THREE.Vector3(0,0,.05+Math.sin(this.g.time*2.4)*.004))), Q:this.v.getWorldQuaternion(new THREE.Quaternion()).multiply(PENCHE) }; } else if (this.blowOn) want = 'can'; this.pasting = false; this.ready = false;
    if (this.held && this.held !== want) { const k = this.held; if (k==='driver' && this.inL) /* la main gauche attend la droite et lui passe le tournevis */ this.glide(this[k],MEET,PASS,dt,{ n:UP, tag:'meet', slow:.6 }); else if (this.glide(this[k],REST[k],ID,dt,{ n:k==='can'?null:UP, tag:'rest', slow:this.wrapping || this.hurry || this.b?.panel && !this.lockTool ? .4 : .8 })) { this.held = null; sfx.tap(); } }
    else if (this.held) { if (this.aim) { const lag = this.held==='driver' && this[this.held].userData.mv?.k < 1 && A.bones?.['Bip01_'+(this.inL?'L':'R')+'_Finger2']?.getWorldPosition(PLUGPOS).distanceTo(this.driver.localToWorld(new THREE.Vector3(0,0,this.inL ? .168 : this.rz ?? .168))) > .08; if (this.held==='driver' && this.passing) /* devant soi, la main attend que l'autre ait pris le manche */ this.glide(this.driver,this.peekTo?.at && this.peek > .1 && !this.flank ? new THREE.Vector3(this.peekTo.at.x+.11,LIE+.2,Math.min(MEET.z,this.peekTo.at.z+.09)) /* la vue est près de la vis : plus bas, les mains sortaient de l'image */ : MEET,PASS,dt*(lag ? .35 : 1),{ n:UP, tag:'meet', slow:.5 }); else this.ready = this.glide(this[this.held],this.aim.P,this.aim.Q,dt*(lag ? .35 : this.flank && !this.ownView && this.peek < .6 ? .6 : 1) /* le tournevis n'avance pas sans la main, ni plus vite que la vue */,{ n:this.held==='can'?null:this.aim.n||UP, high:this.aim.high, slow:this.held==='can' ? .7 : .42, rim:this[this.held].userData.mv?.k < 1 ? this.held==='can' ? LIE+.3 : RIM : null, tag:'use' }); } }
    else if (want) { if (this.pick2 !== want) { this.pick2 = want; this.pickT = 0; } this.pickT += dt; if (this.pickT > .08 && (A.there && (want!=='driver' || !A.bones?.Bip01_R_Finger2 || A.bones.Bip01_R_Finger2.getWorldPosition(PLUGPOS).distanceTo(this.driver.localToWorld(new THREE.Vector3(0,0,.17))) < .08) || this.pickT > 1.1)) { /* la main d'abord : sinon l'outil s'envole tout seul */ this.held = want; this.pick2 = null; const m = this[want].userData.mv; if (m) m.tag = 'rest'; sfx.pick(); } }
    if (!want) this.pick2 = null; if (this.held !== 'driver') this.inL = false;
    // Pièce tirée du bac, ou rendue au bac
    if (h?.obj && !h.in) { if (!h.go) { h.t = (h.t||0)+dt; if (h.t > .12 && (A.there || h.t > .8) /* au bout du bras, la main est « presque » arrivée : ne pas l'attendre plus */) { h.go = true; sfx.pick(); } } else h.in = this.glide(h.obj,this.hover(h),ID,dt,{ up:'z', rim:.2, tag:'take', bow:wide(h.box) && !(h.slot==='cooler' && h.box.max.x-h.box.min.x > .34) /* radiateur 360 : déjà posé sur le rebord, inutile de le lever sous le nez */ ? LONG_OUT : Mo.NEST[h.slot] ? NESTOUT : BOW_OUT }); }
    this.tidy(); const B = this.back; if (B) { B.t = (B.t||0)+dt; if (this.glide(B.o,B.to,this.binQ(B.box),dt,{ up:'z', rim:.2, tag:'back', bow:wide(B.box) && !(B.slot==='cooler' && B.box.max.x-B.box.min.x > .34) ? LONG_IN : Mo.NEST[B.slot] ? NESTIN : BOW_IN })) { this.back = null; this.lay(B.o); sfx.put(['psu','cooler','fan'].includes(B.slot) ? 'metal' : undefined); B.res?.(); } }
    this.glass();
  }
  // Rendue au bac, la pièce y reste, bien visible, jusqu'à ce qu'on en prenne une autre : elle s'enfonçait dans la mousse et s'effaçait
  lay(o) { this.clear(); this.g.scene.attach(this.laid = o); this.laidBox = new THREE.Box3().setFromObject(o); }
  // Rangée dès qu'on ne la regarde plus : la place est libre pour la suivante
  tidy() { if (!this.laid) return; const c = this.g.camera, F = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)); if (!F.intersectsBox(this.laidBox)) this.clear(); }
  clear() { scrap(this.laid); this.laid = null; }
  // Une pièce dans le bac : les petites dans leur encoche, les grosses posées sur la mousse
  // Une carte plus longue que le bac (34 cm à l'intérieur) s'y range en biais, sinon ses bouts sortent à travers les parois
  binQ(box) { return box.max.x-box.min.x > .33 ? BINTURN : ID; }
  binAt(box, slot) { const N = Mo.NEST[slot] || [0,0,0,0,0], big = box.max.x-box.min.x > .34 && box.max.y-box.min.y > .15 /* radiateur plus long que le bac : posé en travers du rebord */, p = this.local(new THREE.Vector3(BIN.x+N[0],BENCH.y+(big ? Mo.BIN_H+.001 : Mo.FOAM-N[4]+.0005),BIN.z-N[1])), c = box.getCenter(new THREE.Vector3()).applyQuaternion(this.binQ(box)); p.x -= c.x; p.y -= c.y; p.z -= box.min.z; return p; }
  hover(h) { const a = this.anchor(h.slot); return new THREE.Vector3(a.x+(h.shake||0)+(INSET[h.slot]||0)*Math.min(1,h.lift/.03), a.y-(h.slot==='fan' && ['aio','loop'].includes(CATALOG[this.v.parts.cooler?.userData.id]?.kind) ? .035*Math.min(1,h.lift/.03) : 0) /* il contourne le radiateur du toit */, a.z+h.lift+(this.busy?0:Math.sin(this.g.time*2.4)*.004)); }
  // La vitre ouverte reste couchée sur l'établi, à gauche
  glass() { if (this.lap) return this.lapGlass(); const v = this.v, b = this.b; if (!v || !b || b.panel || this.onPanel) return; const p = v.panel; v.updateMatrixWorld(true); p.visible = true; p.position.copy(this.local(GLASS)); p.quaternion.copy(v.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(FLAT)); }
  tool3(id) { this.use = id; this.useT = .4; }
  // Outils de réparation : boutons à droite, toujours là sur un PC ouvert
  tools() {
    const box = el('div'); box.id = 'bTools'; const add = (id,txt,run) => { const b = el('button','',txt); b.id = id; b.onclick = run; box.append(b); return b; };
    this.bCheck = add('tCheck','Vérifier', () => this.tool('check')); this.bBlow = add('tBlow','Souffler', () => this.tool('blow')); this.bUsb = add('tUsb','Clé USB', () => this.usbInstall()); $('bench').append(box);
  }
  tool(m) {
    const b = this.b; if (this.busy || this.phase!=='build' || b.panel) return; sfx.tap(); this.recentre(); this.dropHand(); this.mode = this.mode===m ? null : m;
    if (this.mode==='check' && !R.partsOf(this.b).some(x => b.parts[x])) { this.mode = null; this.ui.say('Il n’y a rien à vérifier.'); }
    else if (this.mode) this.ui.say(m==='check' ? 'Touche une pièce pour la bouger à la main.' : 'Maintiens un repère pour souffler.','tip');
    this.refresh();
  }
  // ---------- L'ordinateur d'à côté : toucher son écran, ou le bouton « Ordinateur », ouvre le site ; on revient à l'établi tel quel
  siteWire() {
    const cv = this.g.renderer?.domElement, b = this.bSite = el('button','','Ordinateur'); b.id = 'bSite'; b.onclick = () => this.openSite(); $('bRemove')?.after(b);
    if (!cv) return; const ray = new THREE.Raycaster(), at = new THREE.Vector2(); let from = null;
    const hit = e => { const M = this.g.monitor; if (!M || this.g.mode!=='bench' || !this.active || this.auto) return false; const scr = this.scr ??= M.g.children.find(o => o.material===M.mat); if (!scr) return false; const r = cv.getBoundingClientRect(); at.set((e.clientX-r.left)/r.width*2-1, 1-(e.clientY-r.top)/r.height*2); ray.setFromCamera(at,this.g.camera); const on = ray.intersectObject(scr)[0]; return !!on && !(this.v && ray.intersectObject(this.v,true).some(x => x.distance < on.distance && x.object.visible)); };
    // liste ou résultat ouverts : ce toucher-là les ferme (comme partout), il n'ouvre rien de plus
    cv.addEventListener('pointerdown', e => from = !e.button && $('picker').hidden && $('result').hidden ? { x:e.clientX, y:e.clientY, t:performance.now() } : null, true);
    cv.addEventListener('click' /* au relâché, le « clic » du téléphone tombait ensuite sur l'ordinateur tout juste ouvert et y ouvrait une fiche */, e => { const f = from; from = null; if (f && Math.hypot(e.clientX-f.x,e.clientY-f.y) < 9 && performance.now()-f.t < 350 && performance.now()-(this.g.shutAt||0) > 420 && !this.testing && hit(e)) this.openSite(); });
    cv.addEventListener('pointermove', e => { if (e.pointerType==='mouse') cv.style.cursor = !e.buttons && hit(e) ? 'pointer' : ''; });
  }
  openSite() {
    const g = this.g; if (g.mode!=='bench' || !this.active || this.auto || this.wrapping || this.testing) return;
    if (this.busy) { this.wantSite = true; return; } this.wantSite = false; /* en plein geste : il se finit d'abord, comme pour la croix */
    if (!g.state.power) return this.ui.say('L’ordinateur n’a plus de courant.','bad');
    this.guard(); for (const s of this.spots) if (s.down) { s.down = s.on = false; s.idle?.(); } this.g.renderer.domElement.style.cursor = ''; loop('blow',false); sfx.tap(); this.ui.picker(null); this.stale = true; g.openDesk();
  }
  // Depuis l'ordinateur, « Placer un meuble » et le balayage déplacent le joueur : pas tant qu'il travaille à l'établi
  guard() {
    if (this.guarded) return; this.guarded = true; const g = this.g;
    for (const [o,k,why] of [[g.placer,'start','Quitte d’abord l’établi pour placer un meuble.'],[g,'cleanUp']]) { const f = o[k].bind(o); o[k] = (...a) => { if (!this.active) return f(...a); if (why) this.ui.say(why,'bad'); }; }
  }
  // Retour de l'ordinateur : le stock et les commandes ont pu changer
  resume() { this.stale = false; const h = this.hand; if (h?.obj && !h.own && !(this.g.state.stock[h.id] > 0)) this.dropHand(); this.refresh(); }
  th(id) { return this.g.thumbs?.[id] || this.g.thumb(id); }
  order() { return this.g.order?.(this.b) || null; }
  get repair() { const o = this.order(); return !!o && o.kind!=='build'; }
  get b() { return this.g.state.build; } get lap() { return !!this.v?.lap; } get onSide() { return this.phase==='test' && !this.lap; } /* gros PC en test : il s'écarte, on le voit de loin */ anchor(slot) { return (this.v?.anchors || Mo.ANCHOR)[slot]; } get v() { return this.g.view; } get ui() { return this.g.ui; }
  // slide : décalage du PC sur l'établi quand on vient de l'échanger (il attend à gauche du tapis)
  pose(k) { const v = this.v; if (!v) return; if (v.lap) return this.lapPose(k); v.position.set(BENCH.pc.x+(this.slide||0), LIE+(STAND-LIE)*k+Math.sin(k*Math.PI)*.1, BENCH.pc.z); v.rotation.set(-Math.PI/2*(1-k),0,0); this.standK = k; if (!this.onPanel) this.glass(); }
  // Poste de travail du personnage : devant le PC, ou sur le côté pendant le test
  station(test) { return test ? [-1.66,-2.29,2.5] /* plus près, ses mains pendantes entraient dans la table et la vitre couchée */ : [BENCH.pc.x+.02+(this.slide||0),-2.42,Math.PI]; }
  stand(test) { const p = this.g.player, [x,z,f] = this.station(test); p.bend(test?0:.03, test?0:.4, 600); return p.goTo(x,z,f); }
  // stay : geste automatique (échange) : ni interface ni pastille, et la vue va droit sur le PC, même posé de côté
  // Pas de côté devant la table : avant-bras levés. Pendants, les mains et les coudes traversaient le plateau
  sideStep(test) { const k = this.parting = {}; return this.stand(test).then(r => { if (this.parting===k) this.parting = null; return r; }); }
  enter(stay) { const pl = this.g.player; this.parting = null; this.auto = !!stay; this.wrapping = this.wantOut = this.wantSite = this.stale = this.leaving = false; this.busy = this.turning = this.onPanel = false; this.nearing = this.letting = false; if (this.laid && !this.g.state.stock[this.laid.userData.id]) this.clear(); /* pièce partie ailleurs entre-temps */ this.press = this.poke = this.moving = this.plugging = this.lockTool = this.unsc = this.usb = null; this.endBack(); pl.busy = true; pl.hands(() => this.handsNow()); this.stand(false); this.arms.k = 0; /* resté à 1 depuis la dernière fois : vues de dos, les épaules s'étiraient */ this.active = true; this.phase = 'build'; this.hand = null; this.mode = null; this.holdK = {}; this.away(); this.screen(); const sac = this.lap && this.standK===1; this.pose(sac ? 1 : 0); this.frame('build', true); if (this.auto) { this.busy = true; this.cam.tx = this.goalCam.tx += this.slide||0; } this.g.camera.getWorldPosition(this.from = new THREE.Vector3()); this.fromQ = this.g.camera.quaternion.clone(); this.fromFov = this.g.camera.fov; this.blend = 0; tween(750, k => this.blend = k); if (!this.auto) this.ui.bench(true); this.refresh(); if (this.auto) return; if (!this.b) this.chooseCase(); else if (this.slide) this.toMat().then(() => sac && this.active && !this.wrapping && this.unpack()); else if (sac) this.unpack(); }
  // Tire le PC posé à côté jusqu'au milieu du tapis, à deux mains
  async toMat() { this.busy = this.turning = true; this.refresh(); const s0 = this.slide; await wait(350); if (this.wrapping) return; this.g.player.goTo(BENCH.pc.x+.02,-2.42,Math.PI); await tween(850, k => { if (this.wrapping) return; this.slide = s0*(1-k); this.pose(this.lap ? this.standK : 0); }, ease.body); if (this.wrapping) return; this.slide = 0; this.pose(this.lap ? this.standK : 0); sfx.put('heavy'); this.busy = this.turning = false; this.refresh(); }
  // Demandé en plein geste : le geste se finit, puis on part. Pièce ou outil en main : on les repose d'abord, ils disparaissaient d'un coup
  async exit() {
    if (this.busy) { if (this.active && !this.auto && !this.wrapping && this.phase==='build') this.wantOut = true; return; } const calm = () => !this.held && !this.back; this.wantOut = false;
    if (this.active && (this.hand || !calm())) { this.dropHand(); this.mode = null; this.lockTool = null; this.leaving = this.busy = true; this.ui.picker(null); this.refresh(); const v = this.v; await until(() => calm() || !this.leaving, 2600); if (!this.leaving) return; this.leaving = this.busy = false; if (!this.active || this.wrapping || this.v!==v) return; }
    for (const s of R.screwsOf(this.b)) if (this.b?.parts[s] && !this.b.parts[s].secured) this.v?.unscrew(s); /* vis à moitié serrées : retirées */ this.tipS = null; this.dropHand(true); this.away(); this.v?.run(false); loop('fan',false); loop('load',false); this.quiet(); this.screen(); if (this.lap) { this.v.show('off'); this.pose(0); } else if (this.b && this.standK) this.pose(0); this.active = false; this.ui.bench(false); this.ui.result(null); this.ui.spots([]); this.release(); this.g.player.pitch = -.6; /* on regarde le PC qu'on vient de poser, pas le panneau à outils */ this.g.leaveBench(); }
  // Bureau de l'ordinateur du magasin quand aucun test n'est en cours
  screen() { this.g.monitor.draw(this.cord ? 'nosignal' : 'desk', { name:this.g.state.shop || 'REBOOT' }); } /* relié au PC testé : éteint, il n'envoie rien */
  quiet() { loop('blow',false); this.puff.clear(); this.blowOn = false; this.away(); this.mode = null; this.poke = null; if (this.usb) { this.v?.remove(this.usb); this.usb = null; } this.usbOff = false; }
  // Une autre partie est chargée en plein test : bruits, câble et écouteurs s’arrêtent avec l’ancienne
  halt() { this.unskip?.(); for (const n of ['fan','load','blow']) loop(n,false); this.cords(false); this.blowOn = false; this.clear(); }
  release() { const p = this.g.player; p.hands(null); p.auto = null; p.bend(0,0,350); p.busy = false; }
  frame(kind, now) { const c = this.lap ? this.lapFrame(kind) : kind==='wrap' ? { th:.28, el:.55, r:1.3, tx:BENCH.pc.x+(this.slide||0), ty:BENCH.y+.18, tz:-2.98 } : kind==='lift' ? { th:.85, el:.5, r:1.5, tx:BENCH.pc.x+.05, ty:BENCH.y+.2, tz:-2.85 } /* de côté : de dos, il cachait le PC qu'il redresse */ : kind==='test' ? { th:.06, el:.24, r:1.74, tx:-.36, ty:BENCH.y+.27, tz:-3.02 } : kind==='low' ? { th:-.35, el:.62, r:.85, tx:BENCH.pc.x, ty:LIE, tz:BENCH.pc.z } : { th:.1, el:1.14, r:.94, tx:BENCH.pc.x, ty:LIE, tz:BENCH.pc.z }; this.goalCam = c; if (now) this.cam = { ...c }; }

  // ---------- Actions disponibles
  refresh() {
    const b = this.b, ui = this.ui; if (!this.active) return; if (this.wantOut && !this.busy) return void this.exit(); /* la croix, cliquée pendant le geste */ if (this.wantSite && !this.busy) { this.wantSite = false; setTimeout(() => this.openSite()); } if (this.mode==='blow' && b && !b.dust) this.mode = null; /* plus de poussière : la bombe se pose */ if (this.auto) { this.spots = []; ui.spots([]); this.v?.setDust(b); return; } if (!b) return this.empty(); let s = [];
    const at = (x,y,z) => () => this.v.localToWorld(PLUGPOS.set(x,y,z)), at3 = p => at(p.x,p.y,p.z);
    if (this.phase === 'test') s = this.busy ? [] : [{ id:'power', label:'Allumer', pos:this.lap ? at3(this.lapPower()) : at(.162,.235,.05), run:() => this.test() }];
    else if (!this.busy) {
      if (!b.panel && !this.hand && this.mode==='check') s = R.partsOf(this.b).filter(x => b.parts[x]).map(x => ({ id:'ck'+x, label:SLOT_INFO[x].label, pos:at3(this.center(x)), run:() => this.check(x) }));
      else if (!b.panel && !this.hand && this.mode==='blow') s = Mo.dustZones(b).filter(([z],i,Z) => !(b.blown?.[z] > .99) || Z.every(([y]) => b.blown?.[y] > .99)).map(([z,p]) => ({ /* une zone propre n'a plus de rond */ id:'bl'+z, label:Mo.dustName(z), hold:1700, tool:true, pos:at3(p), k:this.holdK['bl'+z]||0, prog:k => this.blowProg(z,k), run:() => this.blowDone(z), idle:() => loop('blow',false) }));
      else if (b.panel) s.push({ id:'panel', label:this.lap ? 'Enlever le capot' : 'Ouvrir le boîtier', hold:this.lap ? 2000 : 1100, tool:true, pos:this.lap ? at(0,0,-.08) : at(0,-.03,.118), prog:k => this.openProg(k) /* au milieu de la vitre, là où on regarde */, run:() => this.openPanel() });
      else if (this.hand) { const h = this.hand, p = this.anchor(h.slot); const q = this.center(h.slot); s.push(h.slot==='paste' ? { id:'paste', label:'Mettre la pâte', hold:1100, tool:true, pos:at3(p.clone().add(new THREE.Vector3(0,this.lap ? -.05 : -.075,.01))) /* sous le processeur : on voit la seringue travailler */, prog:k => this.pasteProg(k), run:() => this.pasteDone() } : { id:'put', label:'Poser', pos:at3(q), run:() => this.place() }); }
      else if (this.mode === 'remove') s = R.partsOf(this.b).filter(x => b.parts[x]).map(x => ({ id:'rm'+x, label:SLOT_INFO[x].label, minus:true, pos:at3(this.center(x)), run:() => this.takeOff(x) }));
      else { for (const x of R.screwsOf(this.b)) if (b.parts[x] && !b.parts[x].secured) s.push({ id:'sc'+x, label:'Visser', hold:200+340*this.v.parts[x].userData.screws.length, tool:true, pos:() => { const u = this.v.parts[x].userData.screws; return this.v.localToWorld(PLUGPOS.copy(u[Math.min(u.length-1,(this.holdK[x]||0)*u.length|0)])); } /* le rond suit la vis qu'on serre */, k:this.holdK[x]||0, prog:k => this.screwProg(x,k), run:() => this.screwDone(x), idle:() => this.fall(x) });
        if (this.mode === 'cables') for (const c of this.loose(b)) s.push({ id:'cb'+c, label:CABLES[c]?.label || 'Lumières', plug:true, pos:at3(this.v.portPos(c)), run:() => this.plugIn(c) }); }
    }
    const sc = s.filter(x => x.id.startsWith('sc')); if (sc.length > 1) sc.forEach(x => { const l = SLOT_INFO[x.id.slice(2)].label; x.label = `Visser : ${/^[A-Z]{2}/.test(l) ? l : l.toLowerCase()}`; });
    // Deux ronds ne se recouvrent jamais : le plus bas s'écarte sur le plan du boîtier
    if (!this.hand && (this.mode==='check' || this.mode==='remove')) { const P = s.map(x => this.center(x.id.slice(2))); for (let n=0;n<12;n++) for (let i=0;i<P.length;i++) for (let j=i+1;j<P.length;j++) { const dx = P[j].x-P[i].x || .001, dy = P[j].y-P[i].y, d = Math.hypot(dx,dy); if (d >= .085) continue; const m = P[i].z < P[j].z ? P[i] : P[j], e = (m===P[j] ? 1 : -1)*(.086-d)/d; m.x += dx*e; m.y += dy*e; } s.forEach((x,i) => { x.base = this.center(x.id.slice(2)); x.at = P[i]; x.pos = () => this.v.localToWorld(PLUGPOS.copy(x.at)); }); }
    this.spots = s; ui.spots(s); this.dangling(b);
    // En réparation, rien ne doit montrer la panne : ni pastille, ni coche, ni compteur
    const p = R.progress(b), left = R.availableCables(b).length, fix = this.repair;
    ui.tray((this.lap ? LAPTRAY : TRAY).map(slot => { if (slot==='case' || slot==='laptop') return { slot, label:SLOT_INFO[slot].label, thumb:this.th(b.caseId), done:true }; const cab = slot==='cables', part = b.parts[slot], ready = R.slotReady(b,slot); return { slot, label:SLOT_INFO[slot].label, thumb:this.th(part?.id || (cab?'cables':slot==='paste'?'paste':idsFor(slot)[0])),
      done: cab ? !fix && Object.keys(b.cables).length===Object.keys(CABLES).length : slot==='paste' ? b.paste && !(fix && (b.parts.cooler || b.parts.lfan)) : !!part && part.secured, warn:!!part && !part.secured, badge: cab && left && !fix ? left : 0, active:this.hand?.slot===slot || this.mode===slot, locked:!ready.ok && !part && !(slot==='paste'&&(b.paste || (fix && (b.parts.cooler || b.parts.lfan)))) }; }), { phase:this.phase, busy:this.busy, out:this.leaving || this.wantOut, remove:this.mode==='remove', hand:!!this.hand, tested:b.tested, done:p.done, total:p.total, panel:b.panel });
    $('bench').classList.toggle('fixing', fix);
    const open = !b.panel, build = this.phase==='build'; this.bCheck.hidden = !(build && open && R.partsOf(this.b).some(x => b.parts[x])); this.bBlow.hidden = !(build && open && b.dust); /* rien à vérifier ni à souffler sur un PC neuf et vide */ this.bUsb.hidden = !(!build && open) || this.lap;
    for (const [e,m] of [[this.bCheck,'check'],[this.bBlow,'blow']]) { e.classList.toggle('on', this.mode===m); e.setAttribute('aria-pressed', this.mode===m); e.disabled = this.busy; } this.bUsb.disabled = this.busy;
    this.blowOn = build && open && this.mode==='blow' && !this.hand; if (!this.blowOn) loop('blow',false);
    this.v.setDust(b); this.info();
    this.g.goals();
  }
  // Vus sous un angle, des repères éloignés sur le boîtier tombent au même endroit de l'écran : on les écarte là où on clique
  spread(cam) {
    const S = this.spots; if (!S.length || !this.v) return;
    for (const s of S) if (!s.base && !s.raw) { s.raw = s.pos; s.at = new THREE.Vector3(); s.pos = () => this.v.localToWorld(PLUGPOS.copy(s.at)); } cam.updateMatrixWorld(); this.v.updateMatrixWorld(true);
    const w = innerWidth/2, h = innerHeight/2, D = (this.g.input.touch ? 4.2 : 3.4)*rem() /* au doigt, les zones à toucher font 4 rem */, P = S.map(s => { const p = (s.base ? this.v.localToWorld(s.base.clone()) : s.raw().clone()).project(cam); return { x:p.x*w, y:p.y*h, z:p.z }; });
    // Jamais sous la fiche « Ton PC », la barre du bas ni hors de l'écran : un rond caché ne se clique pas
    const side = $('pcinfo').getBoundingClientRect(), dock = $('tray').parentElement.getBoundingClientRect(), m = 1.5*rem(), keep = p => { let X = p.x+w, Y = h-p.y; X = Math.max(m,Math.min(2*w-m,X)); if (dock.height) Y = Math.min(dock.top-m,Y); Y = Math.max(3*m,Y); if (side.width && Y < side.bottom+m) X = Math.max(side.right+m,X); const tb = $('bTools')?.getBoundingClientRect(); if (tb?.width && X > tb.left-m && Y > tb.top-m && Y < tb.bottom+m) X = tb.left-m; p.x = X-w; p.y = h-Y; };
    P.forEach(keep);
    for (let n=0;n<16;n++) for (let i=0;i<P.length;i++) for (let j=i+1;j<P.length;j++) { const dx = P[j].x-P[i].x, dy = P[j].y-P[i].y || -.5, d = Math.hypot(dx,dy); if (d >= D) continue; const k = (D-d)/2/d; P[i].x -= dx*k; P[i].y -= dy*k; P[j].x += dx*k; P[j].y += dy*k; keep(P[i]); keep(P[j]); }
    S.forEach((s,i) => s.at.copy(this.v.worldToLocal(new THREE.Vector3(P[i].x/w,P[i].y/h,P[i].z).unproject(cam))));
  }
  // Ventilateur monté mais pas branché : son petit câble pend, prise à l'air, au lieu de rien du tout
  dangling(b) {
    const v = this.v, on = !!(v && b?.parts.fan && !b.cables.sysfan && !b.panel && v.parts.fan); if (this.wire && (!on || this.wire.parent !== v)) { this.wire.removeFromParent(); this.wire.children.forEach(m => m.geometry.dispose()); this.wire = null; }
    if (!on || this.wire) return; const c = new THREE.CatmullRomCurve3([[-.181,.0695,.002],[-.166,.071,.022],[-.151,.062,.026],[-.147,.043,.009]] /* il part du coin du cadre, comme le câble branché, pas du milieu des pales */.map(p => new THREE.Vector3(...p)));
    const g = this.wire = new THREE.Group(), tube = new THREE.Mesh(new THREE.TubeGeometry(c,28,.0024,7), Mo.K.cable), plug = new THREE.Mesh(new THREE.BoxGeometry(.012,.017,.007), this.plugMat ??= new THREE.MeshStandardMaterial({ color:'#f1efe8', roughness:.5 }));
    plug.position.copy(c.getPoint(1)); plug.quaternion.setFromUnitVectors(UP, c.getTangent(1)); tube.castShadow = plug.castShadow = true; g.add(tube,plug); v.add(g);
  }
  // Établi vide : la première case est le boîtier, les autres attendent
  empty() { this.spots = []; this.ui.spots([]); this.ui.tray(TRAY.map(slot => ({ slot, label:SLOT_INFO[slot].label, thumb:this.th(slot==='cables' || slot==='paste' ? slot : idsFor(slot)[0]), active:slot==='case', locked:slot!=='case' })), { phase:'build', empty:true }); $('bench').classList.remove('fixing'); this.bCheck.hidden = this.bBlow.hidden = this.bUsb.hidden = true; this.info(); this.g.goals(); }
  chooseCase() { this.tip('case'); this.g.chooseCase(id => this.newCase(id), () => this.chooseCase()); }
  // Va chercher le boîtier choisi sur la palette ; s'il y en a déjà un, vide, il le repose d'abord
  async newCase(id) { const g = this.g; if (this.busy) return; if (!this.b) { this.exit(); return g.bringCase(id); } const { order, mine } = this.b; await this.wrap(); await g.pickUp(); await g.putCase(); return g.bringCase(id,{ order, mine }); }
  loose(b) { return [...R.availableCables(b), ...(b.rgbOff && !b.panel ? ['rgb'] : [])]; }
  // Fiche « Ton PC » : ce que veut le client. En réparation, seulement ce qu'il raconte.
  info() { show($('pcinfo'),!!this.b); if (!this.b) return; const b = this.b, o = this.order(); pcInfo(b, !o ? null : o.kind==='build' ? { title:`Pour ${o.name}`, lines:O.checkNeeds(o.need,b), deal:{ lines:[['Boîtier et pièces',O.buyCost(b)]], label:`payés par ${o.name}`, total:o.price, max:o.price-60 } } : { title:`${this.lap ? 'Portable' : 'PC'} ${de(o.name)}`, say:o.say, lines:R.asks(b), deal:o.kind==='return' ? { lines:[['Tes pièces neuves',O.spent(b)]], label:'sous garantie', total:0 } : { lines:[['Main-d’œuvre',o.price],['Pièces neuves',O.billed(b)]], label:`payés par ${o.name}`, total:o.price+O.billed(b) } }, O.canAssign(this.g.state,b) ? () => { if (!this.busy) { this.dropHand(); this.g.whoFor(); } } : null); }
  center(slot) { if (this.lap) return this.lapCenter(slot); const p = Mo.ANCHOR[slot].clone(), id = this.hand?.id || this.b.parts[slot]?.id; if (slot==='gpu') p.add(new THREE.Vector3(CATALOG[id].length/2000,-.02,.1)); else if (slot==='motherboard') p.add(new THREE.Vector3(0,0,.01)); else if (slot==='cooler') p.z += CATALOG[id].kind==='tower'?.15:.06; else if (slot==='psu') p.z += .078; else if (slot==='ram') p.z += .04; return p; }

  // Vue laissée de travers (tournée loin, rasante ou trop près) : au geste suivant elle revient sur le travail, sinon les ronds flottent devant les parois
  recentre() { const q = this.goalCam; if (this.phase==='build' && (Math.abs(q.th-.1) > .6 || q.el < .85 || q.r < .65)) this.frame('build'); }
  // ---------- Choix dans la barre du bas
  pick(slot) {
    const b = this.b, ui = this.ui; if (this.busy || this.phase !== 'build') return; sfx.tap(); this.recentre();
    if (slot==='laptop') { this.dropHand(); this.refresh(); if (!this.repair && O.blank(b)) return this.chooseCase(); return this.g.inspect.show(b.caseId,null,null); }
    if (slot==='case') { this.dropHand(); if (b) this.refresh(); if (!b || !this.repair && !R.partsOf(this.b).some(x => b.parts[x])) return this.chooseCase(); this.g.inspect.show(b.caseId,null,null); if (!this.repair) ui.say('Pour changer de boîtier, démonte d’abord les pièces.'); return; } if (!b) return ui.say('Choisis d’abord un boîtier.','bad');
    if (b.parts[slot]) { if (!b.parts[slot].secured) ui.say('Il reste à visser cette pièce.'); else this.g.inspect.show(b.parts[slot].id, null, null); return; }
    const r = R.slotReady(b, slot); if (!r.ok) { ui.say(r.reason,'bad'); sfx.no(); return; }
    if (this.hand?.slot === slot) { this.dropHand(); this.refresh(); return; } this.dropHand();
    if (slot === 'cables') { this.mode = this.mode==='cables' ? null : 'cables'; if (this.mode && !this.loose(b).length) { this.mode = null; ui.say('Tout est déjà branché.'); } this.refresh(); return; }
    this.mode = null; if (slot === 'paste') { this.hand = { slot, id:'paste' }; this.tip('paste'); this.refresh(); return; }
    this.choose(slot); this.refresh();
  }
  // Liste des pièces : avis de compatibilité, pièce du client d'abord, commande si le stock est vide
  choose(slot) {
    const g = this.g, s = g.state, b = this.b;
    const item = id => { const p = CATALOG[id]; return { id, thumb:this.th(id), logo:logoURL(p.brand), brand:p.brand, name:p.name, spec:p.spec, price:p.buy, perf:p.fps || p.perf*100 || p.watts || p.cools || p.gb || 0, fit:R.advise(b,id) }; };
    const list = (this.lap ? lapFor(slot) : [...idsFor(slot), ...lapFor(slot).filter(id => CATALOG[id].lap && s.stock[id]>0)]).map(id => { const p = CATALOG[id], qty = s.stock[id]||0, coming = (s.box||[]).filter(x => x===id).length; return { ...item(id), qty, note:coming ? `${coming} dans le carton, près de la porte.` : '', buttons:qty ? [] : s.cart[id] ? [{ step:id, run:() => this.choose(slot) }] : [{ label:'Mettre dans le panier', main:true, run:() => { O.addCart(s,id); sfx.tap(); g.saveNow(); this.choose(slot); } }] }; }).sort((x,y) => RANK[x.fit.level]-RANK[y.fit.level] || !!y.qty-!!x.qty);
    const own = b.aside?.[slot]; if (own) { const it = item(own.id); list.unshift({ ...it, id:'own:'+own.id, price:0, off:false, note:'Pièce du client. Elle est gratuite.', fit:{ level:`${it.fit.level} own`, text:it.fit.text } }); }
    const real = id => id.replace('own:',''), mine = id => id.startsWith('own:');
    g.ui.picker(SLOT_INFO[slot].label, list, id => this.take(real(id), mine(id)), id => { g.ui.picker(null); g.inspect.show(real(id), mine(id) || s.stock[id] ? () => this.take(real(id), mine(id)) : null, () => this.choose(slot)); }, { bar:() => g.openCart(() => this.choose(slot)) });
  }
  take(id, own=false) {
    if (own ? this.b.aside?.[CATALOG[id].slot]?.id!==id : !this.g.state.stock[id]) return; this.mode = null;
    this.useT = 0; this.recentre(); const slot = CATALOG[id].slot, v = this.v; if (slot==='cooler' && v.box.userData.top) v.box.userData.top.visible = !['aio','loop'].includes(CATALOG[id].kind); /* le radiateur prend la place des ventilateurs du toit */ const obj = v.make(slot,id), ghost = v.make(slot,id); ghost.traverse(o => { if (o.isMesh) { o.material = this.ghostMat; o.castShadow = o.receiveShadow = false; } });
    if (slot==='gpu') v.dress(obj); obj.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(obj); box.translate(obj.getWorldPosition(new THREE.Vector3()).negate()); if (slot==='cooler') v.carry(obj); v.add(obj, ghost); this.endBack(); this.clear(); obj.position.copy(this.binAt(box,slot)); obj.quaternion.copy(this.binQ(box)); this.hand = { box, slot, id, own, obj, ghost, lift:hov(slot) }; this.tip(slot); this.refresh();
  }
  // Repose ce qu'on a en main. now : tout de suite (on quitte l'établi)
  dropHand(now) { this.useT = 0; const h = this.hand; if (h?.placing && !now) return; this.hand = null; if (now) this.endBack(); if (h?.obj) { scrap(h.ghost); if (now) scrap(h.obj); else if (!h.go) this.lay(h.obj); else { this.endBack(); this.clear(); this.back = { o:h.obj, box:h.box, slot:h.slot, to:this.binAt(h.box,h.slot) }; } } if (h?.slot==='paste' && !this.b.paste) this.v.drop('paste'); if (h?.slot==='cooler') this.v.hookup(); }
  endBack() { const B = this.back; if (B) { this.back = null; scrap(B.o); B.res?.(); } }
  tip(slot) { const t = this.g.state.tips; if (!t[slot] && SLOT_INFO[slot]?.tip) { t[slot] = 1; this.ui.say(SLOT_INFO[slot].tip,'tip'); } }

  async place() {
    const h = this.hand; if (!h || this.busy) return; const r = R.canInstall(this.b, h.id); this.busy = h.placing = true; this.ui.spots([]); await until(() => h.in, 3500);
    if (!r.ok) { const l0 = h.lift; await tween(420, k => h.lift = l0+(.035-l0)*k, ease.body); sfx.no(); this.ui.say(r.reason,'bad'); await tween(360, (_,k) => h.shake = Math.sin(k*28)*.004*(1-k), ease.lin); h.shake = 0; await tween(480, k => h.lift = .035+(hov(h.slot)-.035)*k, ease.body); this.busy = h.placing = false; this.refresh(); return; }
    h.ghost.visible = false; const l0 = h.lift, gap = CLICKS.includes(h.slot) ? .006 : 0; await tween(560, k => h.lift = l0+(gap-l0)*k, ease.body);
    if (gap) { await wait(110); await tween(120, k => h.lift = gap*(1-k*k), ease.lin); } seat(h.slot); if (gap) await wait(140); // une pièce clipsée se pousse d'un coup sec
    scrap(h.obj); scrap(h.ghost); /* sinon chaque pièce posée reste en mémoire */ this.v.put(h.slot, h.id); R.install(this.b, h.id, h.own); if (h.slot==='fan' && Object.keys(this.b.cables).length && !this.repair) this.ui.say('Son câble pend encore : branche-le.','tip'); if (!h.own) this.g.state.stock[h.id]--; this.hand = null; this.busy = false; this.g.saveNow(); this.refresh();
  }
  async takeOff(slot) {
    const r = R.canRemove(this.b, slot); if (!r.ok) { sfx.no(); this.ui.say(r.reason,'bad'); return; }
    this.ui.hush?.(); /* l'ancien refus ne reste pas affiché */ this.busy = true; this.useT = 0; this.ui.spots([]); const { id, own } = R.remove(this.b, slot), v = this.v; if (!own) this.g.state.stock[id] = (this.g.state.stock[id]||0)+1; /* tout de suite : une sauvegarde pendant le geste ne perd pas la pièce */ await this.unscrew(slot); await until(() => !this.held, 2000); for (const c in v.cables) if (c!=='rgb' && !this.b.cables[c]) v.uncable(c); if (!this.b.paste) v.drop('paste'); const under = slot==='fan' && ['aio','loop'].includes(CATALOG[v.parts.cooler?.userData.id]?.kind), o = v.parts[slot], x = o.position.x, y = o.position.y, z = o.position.z, box = this.localBox(o); if (slot==='cooler') v.carry(o); this.moving = { o, box, slot }; await wait(60); await this.g.player.arrive(1100); if (CLICKS.includes(slot)) sfx.clip(slot); sfx.pick(); await tween(760, k => { o.position.z = z+k*(HOVER_OF[slot] ? .11 : .2); o.position.x = x+(INSET[slot]||0)*Math.min(1,k*6); if (under) o.position.y = y-.035*Math.min(1,k*6); /* il contourne le radiateur du toit, comme à la pose */ }, ease.body); delete v.parts[slot]; v.drop(slot); this.moving = null; this.clear(); await new Promise(res => { this.endBack(); this.back = { o, box, slot, to:this.binAt(box,slot), res }; }); this.holdK[slot] = 0; this.busy = false; if (!R.partsOf(this.b).some(s => this.b.parts[s])) this.mode = null; this.g.saveNow(); this.refresh();
  }
  // Dévisse chaque vis avant de retirer la pièce
  async unscrew(slot) {
    const v = this.v, u = v.parts[slot].userData, L = v.screws[slot]; if (!L?.length) return; this.lefty = this.leftOf(u); const ax = u.axis==='x' ? new THREE.Vector3(-1,0,0) : new THREE.Vector3(0,0,1); this.lockTool = 'driver'; this.unsc = { id:'sc'+slot, off:true };
    for (let i=L.length-1;i>=0;i--) { const s = L[i], at = k => this.drive(u.screws[i].clone().addScaledVector(ax,.003+k*.011), u.axis, 1, -1, this.lean(slot,u.screws[i]), HIGH[slot]); at(0); await wait(20); await until(() => { at(0); return this.ready; }, 3000); await tween(300, k => { at(k); s.position.copy(u.screws[i]).addScaledVector(ax,k*.011); }, ease.lin); v.remove(s); }
    v.unscrew(slot); this.lockTool = this.unsc = null; this.useT = 0;
  }
  // Vis encore au bout du tournevis quand on relâche : elle repart avec lui
  fall(slot) { const T = this.tipS; if (T && T.slot===slot) { const L = this.v.screws[slot]; if (L?.at(-1)===T.s) { L.pop(); this.v.remove(T.s); } } this.tipS = null; }
  openProg(k) { if (this.lap) return this.lapOpenProg(k); this.lefty = true; const i = k<.5?0:1, f = (k*2)%1; this.drive(new THREE.Vector3(-.198,i?-.205:.205,.114+f*.012),'z',k); }
  async openPanel() {
    if (this.lap) return this.lapOpen();
    this.busy = true; this.useT = 0; this.ui.spots([]); const p = this.v.panel, z = this.pz = p.position.z; await until(() => !this.held, 1600); this.onPanel = true; await wait(60); await this.g.player.arrive(900); sfx.pick(); /* pas raccourci : le bouton est encore tenu, le bras ne suivrait pas */
    const G = this.local(GLASS); await tween(805, k => { const x = ease.body(Math.max(0,Math.min(1,(k-.2)/.62))); p.position.set(G.x*x, G.y*x, z+.13*ease.body(Math.min(1,k/.42))+(G.z-z-.13)*ease.body(Math.max(0,(k-.56)/.44))); }, ease.lin); sfx.put('glass'); this.b.panel = false; this.onPanel = false; this.busy = false; this.g.saveNow(); this.refresh();
  }
  // Visser comme en vrai : un quart de tour, on relâche le poignet, on recommence
  // Vis d'un ventirad à air : elles sont sous les ailettes, le tournevis se penche vers l'extérieur
  // Sous les ailettes d'un ventirad en tour, le tournevis se couche (moins en bas : la carte graphique est là)
  lean(slot, p) { if (slot!=='cooler') return 0; const top = p.y > Mo.ANCHOR.cooler.y; const k = CATALOG[this.v.parts.cooler?.userData.id]?.kind; return k==='tower' ? (top ? .3 : -.34) : top ? (k==='slim' ? .1 : k==='loop' ? -.5 : -.25) /* watercooling : droit, le manche traversait les tuyaux */ : k==='loop' && this.v.parts.gpu ? .2 /* le tube de la carte graphique passe juste dessous */ : -.14; }
  drive(pos, axis, k, way=1, lean=0, high=0) {
    const d = this.driver, v = this.v, q = v.getWorldQuaternion(new THREE.Quaternion()); this.tool3('driver'); if (axis==='x') q.multiply(new THREE.Quaternion().setFromAxisAngle(UP,-Math.PI/2)); if (lean) q.multiply(new THREE.Quaternion().setFromAxisAngle(X,-lean)); this.aim = { P:v.localToWorld(pos.clone()), Q:q, n:new THREE.Vector3(0,0,1).applyQuaternion(q), high }; this.axis = axis; const soften = x => this.wrist = (this.wrist||0)+(x-(this.wrist||0))*.3; if (!this.ready) { soften(0); this.t0 = this.g.time; this.spin0 = d.children[0].rotation.z; return; }
    const t = (this.g.time-(this.t0||0))*2.1, n = Math.floor(t), f = t-n, go = ease.body(Math.min(1,f/.62)), back = f<.62 ? 0 : ease.body((f-.62)/.38); d.children.forEach(c => c.rotation.z = (this.spin0||0)-way*(n+go)*1.25); soften(-way*1.1*(go-back)+way*.3); if (f >= .62 && this.rn !== n) { this.rn = n; /* le cliquet chante quand la main revient en arrière */ for (let i=0;i<4;i++) sfx.ratchet(i*.055); }
  }
  // Vis toutes à gauche (vitre, équerre de la carte graphique, SSD) : la main gauche tient le tournevis, sinon le bras droit croise le gauche
  leftOf(u) { return u.screws.reduce((n,p) => n+p.x, 0)/u.screws.length < -.15; } /* carte mère, ventirad, SSD : la droite, qui vient de prendre le tournevis, y arrive sans le passer à la gauche */
  screwProg(slot, k) {
    const u = this.v.parts[slot].userData; this.lefty = this.leftOf(u); const n = u.screws.length, i = Math.min(n-1, k*n|0), f = k>=1?1:k*n-i, list = this.v.screws[slot] || []; this.holdK[slot] = k; while ((this.v.screws[slot]?.length||0) <= i) this.v.screwAt(slot, this.v.screws[slot]?.length||0);
    const s = this.v.screws[slot][i], fly = this.held==='driver' && !this.ready || this.held!=='driver', ax = u.axis==='x' ? new THREE.Vector3(-1,0,0) : new THREE.Vector3(0,0,1), seat = u.screws[i].clone().addScaledVector(ax,(1-f)*.009); s.position.copy(seat); this.v.screws[slot].forEach((q,j) => { if (j<i) q.position.copy(u.screws[j]); }); s.visible = this.held==='driver'; if (fly && f < .05) { this.tipS = { slot, s }; s.position.copy(this.v.worldToLocal(this.driver.localToWorld(new THREE.Vector3(0,0,-.003)))); } else this.tipS = null; this.drive(seat.addScaledVector(ax,.003), u.axis, k, 1, this.lean(slot,u.screws[i]), HIGH[slot]); // la cible est le trou, jamais la pointe du tournevis
  }
  screwDone(slot) { this.tipS = null; this.v.screws[slot].forEach((q,j) => { q.visible = true; q.position.copy(this.v.parts[slot].userData.screws[j]); }); sfx.tight(); this.b.parts[slot].secured = true; this.g.saveNow(); this.refresh(); if (this.spots.some(s => s.id.startsWith('sc'))) this.useT = 3; }
  pasteProg(k) { this.pasting = true; this.aim = { P:this.v.localToWorld(this.anchor('paste').clone().add(new THREE.Vector3(0,0,.002))), Q:this.v.getWorldQuaternion(new THREE.Quaternion()).multiply(PENCHE) }; if (!this.ready || !k) return; const o = this.v.parts.paste || this.v.put('paste'); o.scale.setScalar((.2+.8*k)*(this.lap ? .62 : 1)); this.tube.userData.rod.position.z = .105-k*.035; if (performance.now()-(this.rt||0) > 110) { this.rt = performance.now(); sfx.squeeze(); } }
  pasteDone() { R.applyPaste(this.b); this.hand = null; this.tube.userData.rod.position.z = .105; sfx.tap(); this.g.saveNow(); this.refresh(); }
  async plugIn(c) { this.busy = true; this.useT = 0; this.ui.spots([]); const m = this.plugObj = this.v.cable(c); if (c==='sysfan' && this.wire) this.wire.visible = false; /* c'est lui qu'on branche */ m.userData.grow(0); m.userData.unroll(0); this.plugging = m.userData.end; await wait(60); await Promise.all([this.g.player.arrive(1000), tween(420, k => m.userData.unroll(k), ease.body)]); sfx.cable(); await tween(900, k => m.userData.grow(k), ease.body); sfx.plug(); await wait(160); this.plugging = this.plugObj = null; if (c==='rgb') { this.b.rgbOff = false; this.b.tested = false; this.ui.say('C’est le câble qui donne leur couleur aux ventilateurs.','tip'); } else { R.plug(this.b, c); const t = this.g.state.tips; if (!t['c'+c]) { t['c'+c] = 1; this.ui.say(CABLES[c].tip,'tip'); } } this.busy = false; if (!this.loose(this.b).length) this.mode = null; this.g.saveNow(); this.refresh(); }
  toggleRemove() { if (this.busy || this.b.panel) return; sfx.tap(); this.recentre(); this.dropHand(); if (!R.partsOf(this.b).some(s => this.b.parts[s])) return this.ui.say('Il n’y a rien à démonter.'); this.mode = this.mode==='remove' ? null : 'remove'; this.refresh(); }

  // ---------- Réparation : vérifier, souffler, réinstaller
  // La main bouge la pièce ; si elle était sortie, on l'enfonce. Une pièce abîmée ne se voit pas.
  async check(slot) {
    const b = this.b, o = this.v.parts[slot]; if (this.busy || !o) return; this.busy = true; this.ui.spots([]); this.ui.hush?.();
    const out = !!b.parts[slot].loose, r = out && R.reseat(b,slot) /* mauvais type : elle refuse d'entrer */, home = o.position.clone(); this.poke = { slot, o, box:this.localBox(o), k:out?1:0 }; await wait(60); await this.g.player.arrive(1000); sfx.pick();
    let n = -1; await tween(760, (_,k) => { o.position.x = home.x+Math.sin(k*Math.PI*6)*.0022*Math.sin(k*Math.PI); const q = k*6|0; if (q!==n && k<1) { n = q; sfx.tap(); } }, ease.lin); o.position.x = home.x;
    if (out) { // le vrai geste : la sortir d'un centimètre, puis l'enfoncer d'un coup jusqu'aux loquets
      const set = k => { this.v.loose(slot,k); if (slot==='gpu') o.position.z += .006*k; this.poke.k = k; };
      await wait(90); sfx.pick(); await tween(280, k => set(1+k), ease.body); await wait(150);
      if (!r.ok) { await tween(260, k => set(2-k), ease.in); sfx.no(); this.ui.say(r.reason,'bad'); await tween(320, (_,k) => set(1+Math.abs(Math.sin(k*9))*.12*(1-k)), ease.lin); set(1); }
      else { await tween(230, k => set(2-1.75*k), ease.in); sfx.put('metal'); await wait(110); await tween(80, k => set(.25*(1-k)), ease.lin); sfx.clip(slot); await wait(150); this.ui.say('Elle était mal enfoncée. C’est réglé.'); } }
    else this.ui.say(b.dust > .7 ? 'Bien en place. Mais il y a beaucoup de poussière.' : 'Bien en place.');
    await wait(420); this.poke = null; this.busy = false; this.g.saveNow(); this.refresh();
  }
  // Chaque zone soufflée en entier enlève sa part de poussière
  blowProg(z, k) {
    const b = this.b, key = 'bl'+z, prev = this.holdK[key]||0; this.blowing = z; if (!this.ready) return; this.holdK[key] = k; loop('blow',true,.16);
    if (b.dust > 0) { b.blown ??= {}; const Z = Mo.dustZones(b).map(x => x[0]); if (Z.every(y => b.blown[y] > .99)) b.blown = {}; /* la zone qui gardait le reste a disparu avec sa pièce : sans ça, plus rien à souffler ne l’enlevait */ const rest = Z.reduce((n,x) => n+1-(b.blown[x]||0),0), inc = Math.min(1-(b.blown[z]||0), Math.max(0,k-prev)); if (inc > 0) { b.blown[z] = (b.blown[z]||0)+inc; R.blow(b, b.dust*inc/rest); if (!b.dust) delete b.blown; this.v.setDust(b); } }
  }
  blowDone(z) { loop('blow',false); this.holdK['bl'+z] = 0; sfx.tap(); this.ui.say(this.b.dust ? `${Mo.dustName(z)} : c’est propre.` : 'Plus un grain de poussière.'); this.g.saveNow(); this.refresh(); if (this.b.dust) this.useT = 3; }
  // Bombe d'air : au repos devant soi, ou près de la zone visée ; particules
  blowTick(dt) {
    const z = this.blowing; this.blowing = null; this.puff.update(dt); if (z) this.hiss = true; else if (this.hiss) { this.hiss = false; loop('blow',false); } if (!this.blowOn) return;
    const s = z && this.spots.find(x => x.id==='bl'+z), rest = new THREE.Vector3(BENCH.pc.x+.25, BENCH.y+.3, -2.9); let aim = null, tip = rest, d = dir(-.35,-.4,-.85);
    if (s) { aim = s.pos().clone(); tip = aim.clone().add(new THREE.Vector3(.15,.09,.075)); /* de côté : la bombe ne cache pas ce qu'on souffle */ tip.x += Math.sin(this.g.time*4)*.022; tip.y = Math.max(tip.y, this.lap ? LIE+.03 : LIE+.215); d = aim.clone().sub(tip).normalize(); } // la bombe reste au-dessus des parois, le jet descend
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), d, new THREE.Vector3(0,1,0))); this.aim = { P:tip.clone(), Q:q };
    if (!aim || !this.ready) return;
    const r = () => Math.random()-.5, from = this.can.position.clone(), jet = this.can.getWorldDirection(new THREE.Vector3()).negate();
    for (let i=0;i<2;i++) this.puff.add(from, jet.clone().multiplyScalar(.7+Math.random()*.5).add(new THREE.Vector3(r(),r(),r()).multiplyScalar(.14)), '#eef4ff', .008, .045, .5, .18);
    const left = this.b.dust ? 1-(this.b.blown?.[z]||0) : 0;
    if (left > .03) for (let i=0;i<3;i++) this.puff.add(aim.clone().add(new THREE.Vector3(r()*.08,r()*.02,r()*.08)), new THREE.Vector3(r()*.36, .05+Math.random()*.2, r()*.3-.04), Math.random()<.5?'#a99f8d':'#cabfa9', .018, .085, .75*Math.min(1,left+.3), .7+Math.random()*.6);
  }
  // Clé USB : on la branche sur le dessus, le système se réinstalle à l'écran
  async usbInstall() {
    const b = this.b, v = this.v, m = this.g.monitor, p = this.g.player; if (this.busy || this.phase!=='test' || !b) return;
    const d = R.diagnose(b); if (!['done','stress','os'].includes(d.stage)) { sfx.no(); this.ui.say('Le PC ne démarre pas assez pour lire la clé. Répare d’abord le reste.','bad'); return; }
    this.busy = true; this.ui.result(null); v.run(false); loop('fan',false); this.screen(); this.refresh();
    // Elle sort de la poche du ventre et passe par-devant puis par-dessus le boîtier : tout droit, elle traversait les pièces
    const u = this.key3, top = USB.y+.045, seat = USB.y-.0095, over = new THREE.Vector3(USB.x,top,USB.z), pocket = () => { v.updateMatrixWorld(true); const s = Math.sin(p.face), c = Math.cos(p.face); return this.local(p.pos.clone().add(new THREE.Vector3(s*.15+c*.07,1.06,c*.15-s*.07))); }, path = back => { const C = new THREE.QuadraticBezierCurve3(pocket(),new THREE.Vector3(.1,.4,.34),over); return tween(1150, k => C.getPoint(back ? 1-k : k,u.position), ease.body); };
    const away = () => { p.bend(0,0,400); this.leave(); };
    await this.close(); u.position.copy(pocket()); u.visible = false; v.add(u); this.usb = u; await wait(60); await p.arrive(900); u.visible = true; sfx.pick(); await path();
    await tween(560, k => u.position.y = top+(seat-top)*k, ease.body); sfx.plug(); await wait(250); this.usbOff = true; await this.push(); await wait(200); away();
    v.run(true,b); loop('fan',true,.05); sfx.power(); m.draw('install',{k:0}); await wait(400); let last = -1; await tween(4000, k => { const q = k*48|0; if (q!==last) { last = q; m.draw('install',{k}); } }, ease.lin); m.draw('install',{k:1}); sfx.beep(1);
    const bad = !!b.osBad; if (bad) { b.osBad = false; b.tested = false; }
    await wait(900); await this.close(); this.usbOff = false; await wait(60); await p.arrive(1000); sfx.pick(); await tween(480, k => u.position.y = seat+(top-seat)*k, ease.body); await path(true); v.remove(u); this.usb = null; v.run(false); loop('fan',false); this.screen(); away(); this.busy = false; this.g.saveNow(); this.refresh();
    this.ui.say(bad ? 'Système réinstallé. Relance le test.' : 'Le système allait déjà bien.');
  }

  // ---------- Allumage et test
  async goTest() { if (this.busy) return; if (this.lap) return this.lapGoTest(); this.useT = 0; this.dropHand(); this.mode = null; this.blowOn = false; loop('blow',false); if (!this.b.parts.motherboard) return this.ui.say(this.b.panel ? 'Ouvre d’abord le boîtier et monte les pièces.' : 'Pose d’abord la carte mère et les pièces.','bad'); this.busy = true; this.phase = 'test'; this.ui.picker(null); /* la liste des pièces restait ouverte sur le PC en test */ this.ui.hush(); /* le conseil du montage ne reste pas collé sur l'écran du test */ this.refresh(); this.frame('lift'); await until(() => !this.held && !this.back, 1800); this.turning = true; await wait(60); await this.g.player.arrive(1000); sfx.pick(); this.g.player.bend(0,.06,1000); /* il se redresse avec le PC : penché, sa tête finissait dans le boîtier ouvert */ await tween(1250, k => this.pose(k), ease.body); sfx.put('heavy'); this.frame('test'); this.cords(true); this.letting = true; /* les mains s'ouvrent sur les côtés, puis reviennent : tout droit, elles coupaient le coin du boîtier */ await wait(170); this.turning = this.letting = false; await wait(200); /* ses mains lâchent le boîtier avant qu'il s'écarte : il partait bras tendus dans le vide */ sfx.plug(); this.sideStep(true); this.busy = false; this.refresh(); }
  cords(on) { scrap(this.cord); this.cord = null; const B = this.b, P = B?.parts; this.v?.standby(on && P?.motherboard && P.psu && !P.psu.bad && B.cables.atx); if (!on) return this.screen(); const a = BENCH.pc, y = BENCH.y, c = new THREE.CatmullRomCurve3([[a.x-.2,y+.2,a.z+.02],[a.x-.25,y+.13,a.z-.12],[a.x-.05,y+.02,-3.33],[-.4,y+.012,-3.36],[.1,y+.03,-3.33],[.2,y+.25,-3.2]].map(p => new THREE.Vector3(...p))); this.cord = new THREE.Mesh(new THREE.TubeGeometry(c,50,.0045,8), Mo.K.cable); this.cord.castShadow = true; this.g.scene.add(this.cord); this.screen(); }
  async backToBuild() { if (this.busy) return; if (this.lap) return this.lapBack(); this.busy = true; this.ui.result(null); this.v.run(false); loop('fan',false); loop('load',false); this.screen(); this.cords(false); this.phase = 'build'; this.frame('build'); this.refresh(); await this.sideStep(false); this.turning = true; await wait(60); await this.g.player.arrive(1000); sfx.pick(); await tween(1200, k => this.pose(1-k), ease.body); this.turning = false; sfx.put('heavy'); this.busy = false; this.refresh(); }
  // Un pas vers le PC, l'épaule gauche devant : le bouton et les prises du dessus sont à portée sans se coucher sur le boîtier. La vue s'approche, assez loin et de côté : sa tête passait devant la prise, et le bras droit cachait le doigt sur le bouton
  close() { this.goalCam = { th:.72, el:.5, r:1.02, tx:BENCH.pc.x+.04, ty:BENCH.y+.46, tz:-2.95 }; this.nearing = true; /* main levée en marchant : pendante, elle traversait la table */ return this.g.player.goTo(BENCH.pc.x-.02,-2.48,2.5); }
  // On lâche, puis on s'écarte
  async leave() { this.press = null; this.nearing = false; this.frame('test'); await wait(240); if (this.phase==='test' && !this.wrapping && !this.nearing && this.active) this.sideStep(true); }
  // Où décaler la main pour que ses vrais bouts de doigts (T) soient en C ; réglé seulement quand la cible ne bouge pas
  tipFix(S, key, C, T) {
    const A = this.g.player.avatar, h = A.H[S], B = A.bones, X = this.tips ??= { fix:new THREE.Vector3(), at:new THREE.Vector3() }; if (!h.on || h.key!==key) X.fix.set(0,0,0);
    else if (h.s > .7 && X.at.distanceTo(C) < .0015) { const m = new THREE.Vector3(); for (const n of T) { const b = B[`Bip01_${S}_Finger${n}`]; if (!b) return X.fix; const q = b.getWorldPosition(new THREE.Vector3()); m.add(q).add(q.sub(b.parent.getWorldPosition(new THREE.Vector3())).setLength(.02)); } X.fix.addScaledVector(m.divideScalar(-T.length).add(C),.25).clampLength(0,.08); }
    X.at.copy(C); return X.fix;
  }
  async push() { const btn = this.press = this.v.box.userData.button, y = btn.position.y; await wait(60); await this.g.player.arrive(1200); await wait(140); tween(200, (_,k) => btn.position.y = y-Math.sin(k*Math.PI)*.003, ease.lin); sfx.tap(); }
  skipTip() { const tips = this.g.state.tips; if (!tips.skiptest) { tips.skiptest = 1; this.ui.say(this.g.input.touch ? 'Touche l’écran pour passer l’animation.' : 'Un clic passe l’animation.','tip'); } }
  // Séquence passable : un clic (sans faire tourner la vue), E ou Espace
  skippable() {
    this.skip = false; this.testing = true; const pause = ms => this.skip ? Promise.resolve() : until(() => this.skip, ms); let at = null; const downAt = e => at = [e.clientX,e.clientY], upAt = e => { if (at && Math.hypot(e.clientX-at[0],e.clientY-at[1]) < 6) this.skip = true; }; addEventListener('pointerdown',downAt); addEventListener('pointerup',upAt); this.unskip = () => { removeEventListener('pointerdown',downAt); removeEventListener('pointerup',upAt); this.testing = false; this.unskip = null; };
    const run = async (sec, f) => { let last=-1, on=true; if (!this.skip) await Promise.race([tween(sec*1000, k => { if (!on || this.skip) return; const q = Math.floor(k*sec*24); if (q!==last) { last=q; f(k); } }, ease.lin), until(() => this.skip, sec*1000+200)]); on = false; if (this.skip) f(1); };
    return { pause, run };
  }
  async test() {
    if (this.lap) return this.lapTest();
    const b = this.b, v = this.v, m = this.g.monitor, d = R.diagnose(b), n = id => b.parts[id] && fullName(b.parts[id].id); this.busy = true; this.refresh(); this.g.state.stats.tests++;
    const { pause, run } = this.skippable();
    this.ui.hush(); this.skipTip();
    await this.close(); await this.push(); wait(320).then(() => this.phase==='test' && !this.wrapping && this.leave());
    const stop = () => { v.run(false); loop('fan',false); loop('load',false); this.screen(); sfx.off(); };
    if (d.stage === 'dead') { await pause(1300); return this.fail(d); }
    sfx.power(); v.run(true, b); loop('fan',true,.05); if (!b.rgbOff) { v.lamps(0); tween(900, k => { if (v.target) v.lamps(k); }, ease.body); } await pause(1100);
    if (d.stage === 'black' || d.stage === 'beep') { if (d.stage==='beep') sfx.beep(3); m.draw('nosignal'); await pause(1900); return this.fail(d); }
    sfx.beep(1); await run(.9, k => m.draw('splash',{ brand:CATALOG[b.parts.motherboard.id].brand, k })); await pause(250); const post = { cpu:n('cpu'), ram:n('ram'), gpu:n('gpu'), ssd:n('ssd')||'—' };
    for (let i=1;i<=(d.stage==='bios'?4:7);i++) { m.draw('post',{...post,n:i}); if (!this.skip && i>1 && i<6) sfx.tap(); await pause(260); }
    if (d.stage === 'bios') { m.draw('bios', d.code==='ssd' || d.code==='badssd' ? { code:'NO BOOT DEVICE', line:'Aucun disque trouvé.' } : { code:'CPU FAN ERROR', line:'Le ventirad ne tourne pas.' }); sfx.beep(2); await pause(1500); return this.fail(d); }
    const secs = 7;
    if (d.stage === 'os') { await run(1.1, k => m.draw('boot',{k:k*.55})); await pause(500); sfx.no(); m.draw('oserr'); await pause(2200); return this.fail(d); }
    await run(1.4, k => m.draw('boot',{k})); if (d.stage === 'hot') { await run(2.6, k => m.draw('bench',{ t:k*3, k:k*.2, fps:60+Math.round(Math.random()*6), temp:Math.round(48+k*k*57) })); stop(); await pause(900); return this.fail(d); }
    // La vue glisse vers l'écran pendant le jeu de test
    Object.assign(this.goalCam,{ tx:-.36, r:1.6 }); /* le boîtier touchait le bord gauche de l'image pendant tout le test */
    loop('load',true,.045); v.target = 1.7; const cut = d.code==='watts'?.32:d.code==='weakcooler'?.62:1; let rattle = 0; const dust = d.code==='dust'; if (dust) { v.target = 2.7; loop('load',true,.13); }
    await run(secs*cut, k0 => { const k = k0*cut, slow = dust ? .42 : d.code==='airflow' ? 1-.55*Math.min(1,k*1.6) : 1, T = 40+(d.temp-40)*Math.min(1,k*1.5)+(d.code==='airflow'?k*16:dust?k*24:0), jerk = dust ? Math.floor(k*secs*5)/5 : k*secs; const climb = .3+.7*ease.body(Math.min(1,k0*3.2)); m.draw('bench',{ t:jerk*slow, k, fps:Math.round(d.fps*slow*climb*(.97+Math.random()*(dust?.14:.06))), temp:Math.round(T), glitch:d.code==='badgpu' && k>.16 ? Math.min(1,(k-.16)*1.6) : 0 }); if (d.code==='loose') { v.position.x = BENCH.pc.x+Math.sin(k*900)*.0009; if (++rattle%4===0) sfx.tap(); } });
    v.position.x = BENCH.pc.x; loop('load',false); loop('fan',false); v.target = 1; this.frame('test');
    if (!d.ok) { if (cut<1) { stop(); await pause(800); } return this.fail(d); }
    // Le PC marche, mais fait-il ce que le client a demandé ? On le dit tout de suite, avant de le refermer
    const o = this.order(), miss = o?.kind==='build' ? O.checkNeeds(o.need,b).filter(x => x.ok !== true) : [];
    this.unskip?.(); m.draw('ok', d); sfx.win(); b.tested = true; this.g.saveNow(); this.busy = false; this.refresh(); this.spots = []; this.ui.spots([]);
    const back = ['Retour au montage', () => this.backToBuild()], close = ['Fermer et porter le PC', () => this.pack()];
    this.ui.result({ ok:!miss.length, title:miss.length ? `Il démarre, mais il manque encore quelque chose pour ${o.name}` : 'Il démarre, et il tient !',  stats:[[d.fps,'images/s en jeu'],[`${d.temp} °C`,'processeur'],[`${d.load} W`,'consommés']], text:miss.length ? miss.map(x => x.key==='fps' ? `${d.fps} images/s pour ${o.need.fps} demandées` : `Demandé : ${x.text}`).join(' · ') : this.repair ? `${o.fault==='upgrade' ? 'Il fait ce qu’on lui demande.' : 'Il est réparé.'} ${this.g.shop?.ask?.pick===o.id ? `${o.name} l’attend au comptoir.` : `Range-le, ${o.name} passera le prendre.`}` : this.verdict(o,b), main:miss.length ? back : close, alt:miss.length ? close : back }); this.g.goals();
  }
  // Commande de montage : on voit tout de suite si on la livre à perte
  verdict(o,b) { if (o?.kind!=='build') return `Pièces : ${eur(R.cost(b))}`; const c = O.buyCost(b), m = o.price-c; return `Pièces : ${eur(c)} · ${o.name} paie ${eur(o.price)} : tu ${m<0?'perds':'gagnes'} ${eur(Math.abs(m))}.`; }
  fail(d) { this.unskip?.(); this.frame('test'); loop('fan',false); this.busy = false; this.g.saveNow(); this.refresh(); this.spots = []; this.ui.spots([]); this.ui.result({ ok:false, title:d.symptom, hint:d.hint, main:['Retour au montage', () => this.backToBuild()], alt:['Rallumer', () => { this.ui.result(null); if (this.lap) this.lapOff(); this.v.run(false); loop('fan',false); this.screen(); this.refresh(); }] }); this.g.goals(); }
  async pack() { if (this.busy || !this.b.tested) return; await this.wrap(); this.g.pickUp(); }
  // Gestes répétés (fermer, échanger, changer de boîtier) : déjà brefs, et deux fois plus vite tant qu'on maintient E, Espace ou le clic
  get hurry() { const k = this.g.input.keys; return this.mouse || k.has('KeyE') || k.has('Space'); }
  quick(ms) { return ms*(this.hurry ? .35 : .7); }
  // Redresse le PC, referme la vitre et quitte l'établi
  async wrap() {
    if (this.lap) return this.lapWrap();
    this.busy = this.auto = this.wrapping = true; this.ui.result(null); this.ui.bench(false); this.ui.spots([]); this.spots = []; this.dropHand(); this.mode = null; const v = this.v, pl = this.g.player; if (this.standK < 1) { this.frame('wrap'); this.turning = true; await wait(60); await pl.arrive(this.quick(1000)); sfx.pick(); await tween(this.quick(1200), k => this.pose(k), ease.body); this.turning = false; sfx.put('heavy'); }
    v.run(false); loop('fan',false); this.quiet(); this.screen(); this.cords(false); const p = v.panel, z = .106;
    if (this.b.panel === false) { // il va chercher la vitre couchée à gauche, la redresse et la referme
      this.goalCam = { th:.95, el:.5, r:1.75, tx:BENCH.pc.x, ty:BENCH.y+.2, tz:-2.75 }; await this.sideStep(false); pl.bend(0,.2,500); this.glass(); this.onPanel = true; await wait(60); await pl.arrive(this.quick(900)); sfx.pick(); const P0 = p.position.clone(), Q0 = p.quaternion.clone(), P1 = new THREE.Vector3(0,0,z+.16);
      await tween(this.quick(1000), (k,t) => { p.position.lerpVectors(P0,P1,k); p.position.y += Math.sin(Math.PI*k)*.1; p.quaternion.slerpQuaternions(Q0,ID,ease.body(Math.max(0,Math.min(1,(t-.12)/.76)))); }, ease.body); await tween(this.quick(380), k => p.position.z = z+.16*(1-k), ease.body); p.position.set(0,0,z); p.quaternion.identity(); sfx.clip('glass'); this.b.panel = true; await wait(120); this.onPanel = false; } await wait(this.quick(80)); this.busy = false; this.active = false; this.ui.bench(false); this.ui.spots([]); this.away(); pl.auto = null; pl.hands(null); pl.bend(0,0,350); // toujours « occupé » : la prise du PC enchaîne aussitôt
  }
  localBox(o) { o.updateWorldMatrix(true,true); const m = new THREE.Matrix4().copy(this.v.matrixWorld).invert(), box = new THREE.Box3(), b2 = new THREE.Box3(); o.traverse(x => { if (x.isMesh) { x.geometry.boundingBox || x.geometry.computeBoundingBox(); b2.copy(x.geometry.boundingBox).applyMatrix4(x.matrixWorld).applyMatrix4(m); box.union(b2); } }); return box.translate(o.position.clone().negate()); }
  // ---------- Où sont les mains ?
  handsNow() {
    const A = this.g.player.avatar, v = this.v; if (!v) return A.free(); v.updateMatrixWorld(true); const w = (x,y,z) => v.localToWorld(new THREE.Vector3(x,y,z)), d = (x,y,z) => new THREE.Vector3(x,y,z).normalize(), test = this.onSide;
    let L = false, R = false; const put = (S,key,...a) => { const h = A.H[S], stuck = h.on && h.key===key && (/^(drive|tube|can|usb)$/.test(key) || /^(hold|off|plug)/.test(key) && h.s > .8) /* la pièce déjà en main file vite : la main la suit au lieu de courir derrière */; A.grab(S,key,...a); if (stuck) h.begin = false; /* l'outil en main : elle le suit, sans repartir d'un nouveau trajet à chaque saut */ if (S==='L') L = true; else R = true; };
    // Carte mère et alimentation sont au fond : on les saisit par-dessus, sinon le poignet ou l'avant-bras passe dans la paroi
    const sides = (key, o, box, one, steep, out=0) => { const c = o.position, y = (box.min.y+box.max.y)/2, z = (box.min.z+box.max.z)/2, aim = e => d(e*.25,-.35,-1).lerp(d(e*.2,-1,-.45),steep ? soft(.32-c.z-z,0,.16) : 0).normalize(); /* doigts vers le bas près du boîtier seulement : en l'air, le poignet cassé froissait la manche */ for (const [S,x,e] of [['L',box.min.x-out,1],['R',box.max.x+out,-1]]) { if (one && S!=='R') continue; // bout de la pièce collé à une paroi : la main la prend par-dessus, sinon elle entre dans le métal
      // pièce encore en biais (elle sort du bac) : les mains suivent ses bouts
      if (o.quaternion.w < .9999) { const a = new THREE.Vector3(x,y,z+.012).applyQuaternion(o.quaternion); put(S,key,w(c.x+a.x,c.y+a.y,c.z+a.z),d(e*.25,-.35,-1),d(e,-.25,0).applyQuaternion(o.quaternion),.35); }
      else if (this.standK < .5 && Math.abs(c.x+x) > .162 && Math.abs(c.x) < .32 && Math.abs(c.x+x) < .3 && c.z+z < .2) { const k = Math.min(1,(.32-Math.abs(c.x))/.12,(.3-Math.abs(c.x+x))/.07,(.2-c.z-z)/.05) /* encore loin du mur ou au-dessus : la main reste au bout de la pièce, elle ne glisse pas dessus */, F = aim(e), mix = (a,b) => a+(b-a)*k; /* par-dessus seulement au-dessus du boîtier (en douceur) : dans le bac, la main va jusqu'à la pièce */ put(S,key,w(mix(c.x+x, e > 0 ? Math.max(c.x+x+.02,-.162) : Math.min(c.x+x-.02,.162)),c.y+y,mix(c.z+z+.012,c.z+box.max.z+.006)),F.lerp(d(e*.12,-.5,-.86),k).normalize(),d(e,-.25,0).lerp(d(e*.2,-.86,.45),k).normalize(),.45); } else { put(S,key,w(c.x+x,c.y+y,c.z+z+.012+(steep ? soft(.32-c.z-z,0,.16)*Math.max(0,box.max.z-z-.03) : 0) /* pièce haute : prise par le haut près du boîtier, l'avant-bras coupait le bord */),aim(e),d(e,-.25,0),.35); } } };
    // petite prise : la main du côté de la pièce, sinon le bras droit traverse tout le boîtier et croise le gauche
    const pinch = (key, p, ox=0) => { const e = p.x < -.1 ? -1 : 1; put(e < 0 ? 'L' : 'R',key,w(p.x+ox*e,p.y-.012,p.z+.02),d(-.35*e,-.72,-.6),d(-.72*e,-.35,.35),.42); };
    // pièce fine : prise par le dessus, entre les doigts et le pouce, comme on tient une barrette ou une puce
    const clamp = (key, o, box) => { const X = box.max.x-box.min.x, Y = box.max.y-box.min.y, H = box.max.z-box.min.z, deep = X > .085; if (deep && Y > .085) return false; // trop large pour une main
      const x = o.position.x+(box.min.x+box.max.x)/2, e = x < -.1 ? -1 : 1, g = { A:.1, B:.075, f:[-.9,.08,-.4], p:[.05,-.95,0] }, f = deep ? d(-.25*e,.08,-.92) : d(g.f[0]*e,g.f[1],g.f[2]), p = deep ? d(0,-.95,-.05) : d(g.p[0]*e,g.p[1],g.p[2]);
      const C = o.localToWorld(new THREE.Vector3((box.min.x+box.max.x)/2,(box.min.y+box.max.y)/2,box.max.z-Math.min(.014,H*.45))), N = new THREE.Vector3(...(deep ? [0,1,0] : [-e,0,0])).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())); put(e < 0 ? 'L' : 'R',key,C.clone().addScaledVector(f,.075-g.A).addScaledVector(p,.022-g.B),f,p,.42,9,{ c:C, a:N, w:deep ? Y : X }); return true; };
    // Grosse pièce : une main la sort du bac, l'autre la rejoint au-dessus de l'établi
    const solo = o => { const m = o.userData.mv, H = this.hand, B = this.back; return H?.obj===o ? !H.go || !H.in && (!m || m.k < .3 || o.position.x+H.box.min.x > .06) : B?.o===o && m && (m.k > .3 || o.position.x+B.box.min.x > -.04); }; /* la gauche ne traverse pas l'établi : elle lâche dès que la pièce quitte le boîtier */
    // Radiateur ou carte graphique : chaque main en pince un bout par le dessus, jamais les tuyaux. Seule (H.mid), la main droite la porte par le milieu, puis glisse au bout quand la gauche arrive
    const rack = (key, o, H, one) => { const q = o.getWorldQuaternion(new THREE.Quaternion()), N = new THREE.Vector3(0,1,0).applyQuaternion(q), turn = q.clone().multiply(v.getWorldQuaternion(new THREE.Quaternion()).invert()), u = o.userData, t = this.g.time, k = u.slideK = Math.max(0,Math.min(1,(u.slideK ?? (one ? 0 : 1))+(one ? -1 : 1)*Math.min(.05,t-(u.slideT ?? t))/.4)); u.slideT = t;
      H.x.forEach((x,i) => { if (one && !i) return; if (i && H.mid != null) x = H.mid+(x-H.mid)*ease.body(k); const e = i ? 1 : -1, f = d(-.3*e,.1,-.92).applyQuaternion(turn), p = d(0,-.97,-.1).applyQuaternion(turn), C = o.localToWorld(new THREE.Vector3(x,H.y,H.z-.016)); put(i ? 'R' : 'L',key,C.clone().addScaledVector(f,-.025).addScaledVector(p,-.053),f,p,.42,9,{ c:C, a:N, w:H.w }); }); };
    // Carte de portable : tenue par ses deux bords, les mains au-dessus (au milieu du châssis, une paume de côté ne la touchait pas)
    const over = (key, o, box, one) => { for (const [S,x,e] of [['L',box.min.x+.02,1],['R',box.max.x-.02,-1]]) { if (one && S!=='R') continue; const a = new THREE.Vector3(x,(box.min.y+box.max.y)/2,box.max.z+.006).applyQuaternion(o.quaternion).add(o.position); put(S,key,w(a.x,a.y,a.z),d(e*.12,-.5,-.86),d(e*.2,-.86,.45),.45); } };
    const part = (key, o, box, slot) => { if (slot==='lmb') over(key,o,box,solo(o)); else if (slot==='gpu') rack(key,o,{ x:[box.min.x+(o.userData.block ? .03 : .05) /* les doigts à côté des tubes */,box.max.x-.035], mid:(box.min.x+box.max.x)/2-.02, y:(box.min.y+box.max.y)/2, z:box.max.z, w:box.max.y-box.min.y },solo(o)); else if (['motherboard','psu'].includes(slot)) sides(key,o,box,solo(o),true); else if (o.userData.hold) rack(key,o,o.userData.hold,solo(o)); else if (clamp(key,o,box)) return; else if (box.max.y-box.min.y > .085 && box.max.x-box.min.x > .085) sides(key,o,box,solo(o),true,.013); else { const left = o.position.x+(box.min.x+box.max.x)/2 < -.1; pinch(key, new THREE.Vector3(o.position.x+(left ? box.min.x+.004 : box.max.x-.004), o.position.y+(box.min.y+box.max.y)/2, o.position.z+box.max.z), .004); } };
    if (this.lap && this.lapHands(put,w,d)) { /* il le retourne, ou lève l'écran */ }
    else if (this.turning) { for (const [S,x,e] of [['L',-.238,1],['R',.238,-1]]) this.letting ? put(S,'letgo',w(x*1.4,-.05,.17),d(e*.04,.1,-1),d(e,0,0),.2,14) : put(S,'turn',w(x,-.02,0),d(e*.04,.1,-1),d(e,0,0),.08); } /* à plat contre les flancs : les doigts ne passent pas le rebord, on les verrait derrière la vitre */
    else if (this.press) { const S = this.lap ? 'R' : 'L', f = this.lap ? d(-.22,-.62,-.75) : d(.5,-.5,-.7), C = this.press.getWorldPosition(new THREE.Vector3()); C.y += this.lap ? .002 : .009; /* l'index seul, tendu, pose sa pulpe sur le bouton */ put(S,'press',C.clone().addScaledVector(f,-.1).add(this.tipFix(S,'press',C,['12'])),f,d(0,-1,0).addScaledVector(f,f.y),.75,12); }
    else if (this.usb && !this.usbOff) { const f = d(.35,-.4,-.85), p = d(-.14,-.84,.34), C = this.usb.localToWorld(new THREE.Vector3(0,.041,0)); put('L','usb',C.clone().addScaledVector(f,-.025).addScaledVector(p,-.053).add(this.tipFix('L','usb',C,['02','12'])),f,p,.42,14,{ c:C, a:new THREE.Vector3(0,0,-1).applyQuaternion(v.quaternion), w:.0092 }); } /* pincée entre le pouce et les doigts, par-dessus */
    else if (this.nearing) { const P = this.g.player, s = Math.sin(P.face), c = Math.cos(P.face); put('L','near',P.pos.clone().add(new THREE.Vector3(s*.3+c*.14,1.2,c*.3-s*.14)),d(s*.8,.25,c*.8),d(-c*.5,-.85,s*.5),.35,9); }
    else if (this.onPanel) this.lap ? this.lapPanelHands(put) : this.panelHands(put);
    else if (this.parting) { const P = this.g.player, s = Math.sin(P.face), c = Math.cos(P.face); for (const [S,e] of [['L',1],['R',-1]]) put(S,'near',P.pos.clone().add(new THREE.Vector3(s*.3+e*c*.15,1.17,c*.3-e*s*.15)),d(s*.8,.2,c*.8),d(-e*c*.6,-.8,e*s*.6),.35,9); }
    else if (test) { /* bras détendus */ }
    else if (this.held || this.pick2) this.toolHands(put, d);
    else if (this.poke) this.pokeHands(put, w, d);
    else if (this.moving) part('off'+this.moving.slot, this.moving.o, this.moving.box, this.moving.slot);
    else if (this.back) part('off'+this.back.slot, this.back.o, this.back.box, this.back.slot);
    else if (this.hand?.obj) part('hold'+this.hand.id, this.hand.obj, this.hand.box, this.hand.slot);
    else if (this.plugging) this.plugHands(put, d);
    if (this.lap) { if (this.standK < .5 && !this.turning && !this.onPanel) this.lapRest(put,w,d,!L && !this.offL(),!R); }
    else if (!test && !this.turning && !this.press && !this.onPanel && this.standK < .5 /* debout, ces points tombent dans la face ouverte */) { if (!L && !this.offL()) put('L','restL',w(-.2,this.held==='driver' && !this.inL && v.localToWorld(new THREE.Vector3(-.2,-.13,.112)).distanceTo(this.driver.localToWorld(new THREE.Vector3(0,0,.168))) < .15 ? -.03 : -.13,this.b?.panel ? .128 : .112) /* vitre fermée : posées dessus */, /* l'outil travaille juste là : la main au repos remonte le bord */ d(.35,-.15,-1),d(.1,-1,.1),.25); if (!R) put('R','restR',w(.214,-.12,this.b?.panel ? .128 : .112),d(-.3,-.15,-1),d(-.1,-1,.1),.25); } // au repos, chaque main sur un bord : elle entre dans le boîtier sans couper la paroi
    if (!L) A.free('L'); if (!R) A.free('R');
  }
  // Vitre : une main de chaque côté, doigts dessous quand elle est couchée
  panelHands(put) { const p = this.v.panel, v = V => V, q = p.getWorldQuaternion(new THREE.Quaternion()), n = new THREE.Vector3(0,0,1).applyQuaternion(q), x = new THREE.Vector3(1,0,0).applyQuaternion(q); p.updateMatrixWorld(true); const far = p.getWorldPosition(new THREE.Vector3()).x-this.v.position.x < -.3; for (const [S,px,e] of [['L',-.212,1],['R',.212,-1]]) if (S==='R' && far) this.standK < .5 && /* debout, ce repos tombe dans la face ouverte : le bras reste le long du corps */ put('R','restR',this.v.localToWorld(new THREE.Vector3(.214,-.12,.112)),new THREE.Vector3(-.3,-.15,-1).normalize(),new THREE.Vector3(-.1,-1,.1).normalize(),.25); /* vitre à gauche : la main droite la lâche, sinon son bras traverse le boîtier */ else if (this.wrapping && p.position.z < .16 && Math.abs(q.w) > .99) put(S,'panel',p.localToWorld(new THREE.Vector3(px*.86,-.04,.018)),new THREE.Vector3(-e*.25,.9,-.2).applyQuaternion(q).normalize(),n.clone().multiplyScalar(-1),.15); /* vitre presque en place : les paumes la poussent à plat, les doigts n'entrent plus dans le boîtier */ else put(S,'panel',p.localToWorld(new THREE.Vector3(px,-.03,.004)),new THREE.Vector3(0,-.1,-1).addScaledVector(x,e*.3).normalize(),x.clone().multiplyScalar(e).addScaledVector(n,-.15).normalize(),.4); }
  // Outil : la main le prend couché sur l'établi, puis le tient pour s'en servir. À gauche du boîtier, il passe dans l'autre main
  // La droite visse à gauche de la carte : la main gauche au repos se retire, elles se traversaient
  offL() { if (this.held!=='driver' || !(this.lockTool || this.useT > 0 && this.use==='driver') || this.inL || this.lefty || this.axis==='x' || !this.aim) return false; const p = this.v.worldToLocal(this.aim.P.clone()); return p.x < -.15 || p.y < -.07; } /* dès la vis du bas à droite : elle est partie quand la droite arrive */
  toolHands(put, d) {
    const id = this.held || this.pick2, o = this[id], m = o.userData.mv, k = m ? m.k : this.held ? 0 /* à peine pris : la main droite le tient, pas encore l'autre */ : 1, back = this.held && (m?.tag==='rest' || !this.lockTool && !(this.useT > 0 && this.use===id)), at = z => o.localToWorld(new THREE.Vector3(0,0,z)); o.updateMatrixWorld(true);
    if (id==='can') { const q = o.quaternion, side = new THREE.Vector3(-1,0,0).applyQuaternion(q), c = o.localToWorld(new THREE.Vector3(0,-.085,.108)); return put('R','can', c.addScaledVector(side,-.03), d(0,0,-1).applyQuaternion(q).add(new THREE.Vector3(0,.12,0)).normalize(), side, .72, 14); }
    const lying = !this.held || back && m?.tag==='rest' && k > .45 && !this.inL && this.holder !== 'L';
    if (id==='tube') { if (lying) return put('R','tubeP',at(.095).add(new THREE.Vector3(0,.012,0)),d(-.6,-.45,-.66),d(-.3,-.95,.1),.6); const p = o.getWorldPosition(new THREE.Vector3()).addScaledVector(new THREE.Vector3(0,0,1).applyQuaternion(o.quaternion),.108) /* tenue près du piston : le bec reste visible */; return put('R','tube',p,d(-.55,-.3,-.8),d(-.8,0,.55),.75,14); }
    const ax = o.getWorldDirection(new THREE.Vector3()), q = new THREE.Quaternion().setFromAxisAngle(ax,this.wrist||0), L = () => put('L','drive',at(.168), ...(this.axis==='x' ? [d(.1,.15,-1),d(.1,-1,-.15)] : this.v.worldToLocal(at(0)).x < -.09 ? [d(.15,.5,-.85),d(1,0,.18)] /* vis près de la paroi du fond : le poignet vient de devant, pas par-dessus la paroi */ : [d(.55,-.12,-.83),d(.83,0,.55)]).map((v,i) => v.applyQuaternion(q).lerp(i ? d(.1,-1,-.15) : d(.1,.15,-1),this.mk||0).normalize()),1,14), J = this.g.player.avatar.H[this.inL ? 'R' : 'L'], Rr = () => lying ? put('R','driveP',at(.17).add(new THREE.Vector3(0,.014,0)),d(-.6,-.35,-.72),d(-.2,-.97,.1),.75) : put('R','drive',at(this.rz ?? .168) /* au passage d'une main à l'autre, la droite tient le bas du manche, la gauche le haut */,d(-.55,-.12,-.83).applyQuaternion(q).lerp(d(-.1,.15,-1),this.mk||0).normalize(),d(-.83,0,.55).applyQuaternion(q).lerp(d(-.1,-1,-.15),this.mk||0).normalize(),1,14);
    const left = this.held && !back && (this.axis==='x' || this.lefty); this.passing = !this.held ? null : left ? this.holder!=='L' && 'L' : this.inL && 'R'; if (left !== !!this.inL && this.held) { if (J.on && J.key==='drive' && !J.begin && J.s >= .95) this.inL = left; else if (k > .04) { L(); Rr(); return; } } if (this.held && this.holder && this.holder !== (this.inL ? 'L' : 'R')) { L(); Rr(); return; } /* les deux mains sur le manche tant que la nouvelle n'est pas arrivée */ if (this.inL) L(); else Rr();
  }
  // Câble : la fiche est tenue du bout des doigts, par le dessus, du début jusqu'au contact
  plugHands(put, d) {
    const u = this.plugObj?.userData; if (!u?.head) return; const [X,Y,Z] = u.dim, deep = X >= Y, h0 = u.end, e = h0.x < -.1 ? -1 : 1;
    // Prise au pied de la carte graphique ou coincée contre le ventilateur arrière : la main descend à la verticale et enfonce la fiche du bout des doigts, l'avant-bras reste debout
    const push = h0.z < 0 && (h0.y < .06 /* et la prise du bouton, contre le cache de l'alimentation : la main le traversait */ || h0.y > .15 && (h0.x < -.1 || h0.x < 0 && CATALOG[this.v.parts.cooler?.userData.id]?.height < 100)) /* ou sous le haut du boîtier, derrière le ventirad */, back = push && h0.y > .15 && h0.x < -.1, slim = back && CATALOG[this.v.parts.cooler?.userData.id]?.height < 100;
    const C = this.v.localToWorld(u.head.clone().add(new THREE.Vector3(push ? back ? slim ? .022 : .026 : h0.y > .15 ? 0 : -.012 : 0,push ? back ? .01 : .006 : 0,Z/2-.003)));
    const f = push ? d(0,-1,-.06) /* repère monde : les doigts vers le bas, paume vers soi */ : h0.z > 0 ? d(-.1*e,.05,-1) : h0.y > .06 ? d(-.75,0,-.66) /* 24 broches et processeur : poignet à droite, loin du bloc et du ventilateur arrière */ : d(-.3*e,0,-.95), p = push ? d(slim ? .5 : 0,0,h0.y > .15 ? -1 : 1) : d(0,-1,0), N = new THREE.Vector3(...(deep ? [0,1,0] : [-e,0,0])).applyQuaternion(this.v.quaternion);
    this.plugDir = push ? (h0.y < -.05 ? new THREE.Vector3(.3,-.75,.6) /* poignet plié par-dessus le cache : l'avant-bras vient de devant */ : h0.y > .15 && h0.x > -.1 && CATALOG[this.v.parts.cooler?.userData.id]?.height < 100 ? new THREE.Vector3(.35,-.7,.65) /* ventirad bas : l'avant-bras passe au-dessus */ : new THREE.Vector3(h0.y > .15 ? .25 : -.1,h0.y > .15 ? -.8 : -.3,h0.y > .15 ? .55 : 1)).applyQuaternion(this.v.quaternion).normalize() : null;
    const S = e < 0 ? 'L' : 'R', A = this.g.player.avatar, h = A.H[S], B = A.bones, T = push ? h0.y > .15 ? slim ? ['22','22'] : ['32','32'] : ['12','12'] : ['02','12']; if (!h.on || h.key!=='plug') { this.plugFix = new THREE.Vector3(); this.plugT0 = this.g.time; this.plugUp = 0; }
    else if (h.s > .6 && B?.['Bip01_'+S+'_Finger'+T[0]]) { // la main se règle sur ses vrais bouts de doigts
      const tip = n => { const b = B['Bip01_'+S+'_Finger'+n], q = b.getWorldPosition(new THREE.Vector3()); return q.add(q.clone().sub(b.parent.getWorldPosition(new THREE.Vector3())).multiplyScalar(.6)); };
      this.plugFix.addScaledVector(C.clone().setY(C.y+this.plugUp /* la main encore en l'air n'est pas une erreur à corriger */).sub(tip(T[0]).add(tip(T[1])).multiplyScalar(.5)),.35).clampLength(0,push ? .14 : .07); }
    const at = C.clone().addScaledVector(f,push ? -.09 : h0.z < 0 ? -.06 /* prise au fond : bout des doigts, la main reste haute */ : -.025).addScaledVector(p,push ? 0 : -.053).add(this.plugFix);
    // elle arrive par le dessus : haute d'abord, puis elle descend sur la prise
    this.plugUp = (push ? .16 : .07)*(1-ease.body(Math.max(0,Math.min(1,(this.g.time-this.plugT0-.45)/.5)))); at.y += this.plugUp; /* au temps, pas au trajet : sinon chaque nouveau trajet la renvoyait en l'air */
    put(S,'plug',at,f,p,push ? back ? .15 : .06 : .42,14,push ? null : { c:C, a:N, w:deep ? Y : X });
  }
  // Le tournevis ne voyage jamais seul : une fois les bras posés, il est ramené dans la main, jusqu'à ce qu'elle ait rejoint sa cible
  inHand(dt) {
    const o = this.driver, m = o.userData.mv, A = this.g.player.avatar;
    if (this.held !== 'driver' || !m) { this.handFix?.set(0,0,0); this.holder = this.held==='driver' ? 'R' : null; this.passing = null; this.rz = .168; this.mk = 0; return; }
    if (this.passing) this.passT = this.g.time; /* elle ne remonte sur le manche qu'une fois l'autre main partie */ this.rz += ((this.passing || this.g.time-(this.passT ?? -9) < .3 ? .085 : .168)-this.rz)*(1-Math.exp(-dt*12)); this.mk = soft(PASSZ.dot(o.getWorldDirection(PLUGPOS)),.35,.85); /* les mains tournent avec le manche */
    o.updateMatrixWorld(true); this.handFix ??= new THREE.Vector3(); const at = o.localToWorld(GRIP.R.clone()).add(this.handFix), off = S => A.bones?.['Bip01_'+S+'_Finger2']?.getWorldPosition(PLUGPOS).distanceTo(at) ?? 9;
    const next = this.inL ? 'L' : 'R'; if (!this.holder || A.H?.[next]?.s >= .95) this.holder = next; // il ne quitte une main que lorsque l'autre est arrivée
    const S = this.holder, h = A.H?.[S], f = A.bones?.['Bip01_'+S+'_Finger2']; if (!h || !f) return; const still = m.k >= 1 && h.s >= 1;
    const want = still ? new THREE.Vector3() : f.getWorldPosition(new THREE.Vector3()).sub(o.localToWorld(GRIP[S].clone().setZ(S==='R' ? this.rz+.002 : GRIP.L.z)).lerp(o.localToWorld(new THREE.Vector3(0,0,S==='R' ? this.rz : .168)).add(new THREE.Vector3(0,.03,.004)),this.mk) /* paume en dessous : le manche passait au-dessus des doigts */).clampLength(0,.45);
    this.handFix.lerp(want, 1-Math.exp(-dt*40)); if (this.handFix.lengthSq() < 1e-7) return;
    this.virt = o.position.clone(); o.position.copy(o.parent.worldToLocal(o.getWorldPosition(new THREE.Vector3()).add(this.handFix))); o.updateMatrixWorld(true);
  }
  // La main qui vérifie : sur le dessus de la pièce, deux mains pour les barrettes et la carte graphique
  pokeHands(put, w0, d) {
    // pièce cachée (processeur sous le ventirad, SSD sous la carte graphique) : la main s'arrête sur ce qui la couvre, elle ne traverse pas
    const w = (px,py,pz) => { for (const dx of [-.04,-.02,0,.02,.04]) for (const dy of [-.05,-.025,0,.02,.04]) pz = Math.max(pz, (this.bulk?.(px+dx,py+dy) ?? -9)+.006); return w0(px,py,pz); };
    const { slot, o, box, k } = this.poke, c = o.position, x = c.x+(box.min.x+box.max.x)/2, y = c.y+(box.min.y+box.max.y)/2, top = c.z+box.max.z;
    const f = d(-.12,-.5,-.86), pl = d(0,-.86,.5);
    if (slot==='gpu') { put('L','ckg',w(c.x+box.min.x+.055,y,top+.008),d(.25,-.45,-.86),pl,.45,14); put('R','ckg',w(c.x+box.max.x-.035,y,top+.008+k*.012),d(-.25,-.45,-.86),pl,.45,14); }
    else if (slot==='ram') put('R','ckr',w(x+.035,c.y+box.max.y-.045,top+.008+k*.006),d(-.3,-.75,-.58),d(-.5,-.75,.4),.55,14);
    else if (slot==='motherboard') for (const [S,px,e] of [['L',box.min.x+.012,1],['R',box.max.x-.012,-1]]) { if (S==='L' && this.v.parts.gpu) continue; /* carte graphique montée : elle barre le milieu, on tient le bord droit en haut */ put(S,'ckm',w(c.x+px,c.y+(this.v.parts.gpu ? .065 : -.07),c.z+.02),d(e*.3,-.45,-.85),d(e*.6,-.7,.3),.4,14); }
    else if (slot==='psu') put('R','ckp',w(x+.04,y,top+.008),f,pl,.45,14);
    else put(x < -.1 ? 'L' : 'R','ck'+slot,w(x+(x < -.1 ? -.004 : .004),y,top+.008),x < -.1 ? d(.12,-.5,-.86) : f,pl,.5,14);
  }
  // Relief du boîtier, couché ou debout (cases de 1 cm, vu de dessus) : parois, caches et grosses pièces montées. x à droite, y vers le fond, z en hauteur
  // wide : élargit d'une case, pour que les parois de quelques millimètres ne passent pas entre deux points de contrôle
  heights(objs, wide) {
    const g = new Float32Array(52*56).fill(-9), o0 = this.v.position, inv = new THREE.Matrix4().makeRotationX(Math.PI/2).multiply(new THREE.Matrix4().makeTranslation(-o0.x,-o0.y,-o0.z)), m = new THREE.Matrix4(), P = [0,1,2].map(() => new THREE.Vector3()), p = new THREE.Vector3();
    for (const o of objs) { o.updateWorldMatrix(true,true); o.traverse(x => { if (!x.isMesh) return; for (let q=x; q && q!==o.parent; q=q.parent) if (q===this.v.panel || !q.visible) return; m.multiplyMatrices(inv,x.matrixWorld); const a = x.geometry.attributes.position, ix = x.geometry.index?.array, n = ix ? ix.length : a.count;
      for (let i=0;i<n;i+=3) { P.forEach((q,j) => q.fromBufferAttribute(a,ix ? ix[i+j] : i+j).applyMatrix4(m)); const st = Math.min(64,1+(Math.max(P[0].distanceTo(P[1]),P[0].distanceTo(P[2]),P[1].distanceTo(P[2]))/.008|0));
        for (let s=0;s<=st;s++) for (let t=0;t<=st-s;t++) { p.set(0,0,0).addScaledVector(P[0],s/st).addScaledVector(P[1],t/st).addScaledVector(P[2],1-(s+t)/st); const cx = Math.floor((p.x+.26)/.01), cy = Math.floor((p.y+.28)/.01); if (cx>=0 && cx<52 && cy>=0 && cy<56 && p.z > g[cy*52+cx]) g[cy*52+cx] = p.z; } } }); }
    const G = wide ? g.map((h,i) => { const cx = i%52; for (const d of [-53,-52,-51,-1,1,51,52,53]) { const n = i+d; if (n >= 0 && n < g.length && Math.abs(n%52-cx) < 2 && g[n] > h) h = g[n]; } return h; }) : g;
    return (x,y) => { const cx = Math.floor((x+.26)/.01), cy = Math.floor((y+.28)/.01); return cx>=0 && cx<52 && cy>=0 && cy<56 ? G[cy*52+cx] : -9; };
  }
  // Le bras passe par-dessus les parois du boîtier (couché ou debout). Si la pose du personnage les traverse, on cherche la plus proche qui ne le fait pas :
  // coude qui pivote, main qui plonge par-dessus le bord (autour du point qu'elle touche), main tournée sur le côté, épaule qui monte et s'avance (comme en se penchant : de face on ne voit que les bras)
  reliefs() {
    const v = this.v, out = this.moving?.o, inn = o => o && o !== out && o !== this.plugObj, tall = [...['cooler','gpu','psu','fan'].map(k => v.parts[k]),...Object.values(v.cables)].filter(inn), low = ['motherboard','cpu','ram','ssd','lmb','lbat','lfan','lgpu','lram'].map(k => v.parts[k]).filter(inn);
    const key = [...tall,...low].map(o => o.uuid).join()+(this.standK > .5)+v.position.x.toFixed(2)+(v.look||''); if (this.reliefOf === v && this.reliefKey === key) return; const pose = (this.standK > .5)+v.position.x.toFixed(2)+(v.look||''); v.updateMatrixWorld(true); if (this.reliefOf !== v || this.shellPose !== pose) { this.shellPose = pose; this.shell = this.heights([v.box], true); } this.reliefOf = v; this.reliefKey = key; this.bulk = this.heights(tall); this.flat = this.heights(low);
  }
  elbows(dt) {
    const A = this.g.player.avatar, v = this.v; if (!v || !this.active) return; const still = !this.turning && !this.lidding && (this.standK < .02 || this.standK > .98); if (still) this.reliefs();
    const held = this.hand?.obj || this.moving?.o || this.back?.o; this.heldBox = still && held?.parent ? new THREE.Box3().setFromObject(held) : null;
    for (const S of ['L','R']) { const h = A.H[S], m = (this.fix ??= {})[S] ??= { phi:0, psi:0, yaw:0, lift:0, fwd:0, rise:0, on:false };
      let want = null, G = null; if (still && h.act) { G = this.armPose(h); want = this.solve(G, m, /^rest/.test(h.key) || !h.on ? .05 : h.s < .85 ? .12 : .9); }
      const goal = want || POSE, k = 1-Math.exp(-dt*(!m.on || want?.now > .012 ? 30 : 10)); for (const p in POSE) m[p] += (goal[p]-m[p])*k;
      m.on = !!want;
      if (G && Math.abs(m.phi)+Math.abs(m.psi)+Math.abs(m.yaw)+(m.lift+m.fwd+m.rise)*8 > .012) this.armApply(h, G, m); }
  }
  // La pose telle que le personnage la donne : épaule, coude, poignet, orientation de la main et ses points (poignet, paume, phalanges, bouts)
  armPose(h) {
    const V = () => new THREE.Vector3(), w = o => o.getWorldPosition(V()); h.up.parent.updateWorldMatrix(true,false); h.up.updateWorldMatrix(false,true);
    const S = w(h.up), E = w(h.fo), W = w(h.ha), q = h.ha.getWorldQuaternion(new THREE.Quaternion()), f = w(h.fingers[1][0]).sub(W).normalize(), P = W.clone().addScaledVector(f,.085), pts = [[V(),.04],[w(h.fingers[1][0]).sub(W).multiplyScalar(.55),.032]];
    for (const ch of [...h.fingers, h.thumb]) { const a = w(ch[1]), b = w(ch[2]); pts.push([a.clone().sub(W),.012], [b.clone().addScaledVector(b.clone().sub(a),.9).sub(W),.008]); }
    const down = new THREE.Vector3(0,-1,0), ax = V().crossVectors(f,down); if (ax.lengthSq() < 1e-4) ax.set(1,0,0); ax.normalize();
    return { S, E, W, q, f, P, pts, ax, room:f.angleTo(down)+.15, l1:S.distanceTo(E), l2:E.distanceTo(W) };
  }
  // Épaule, coude et poignet pour un réglage donné (calcul seul, sans toucher au squelette)
  armAt(G, p) {
    const S = G.S.clone(); S.y += p.lift; S.z -= p.fwd;
    const R = new THREE.Quaternion().setFromAxisAngle(UP,p.yaw).multiply(new THREE.Quaternion().setFromAxisAngle(G.ax,p.psi)), W = G.W.clone().sub(G.P).applyQuaternion(R).add(G.P); W.y += p.rise;
    const d = W.clone().sub(S), L = d.length(), Lc = Math.max(.06,Math.min(L,(G.l1+G.l2)*.985)); d.divideScalar(L); if (L > Lc) W.copy(S).addScaledVector(d,Lc);
    const po = G.E.clone().sub(G.S), a0 = G.W.clone().sub(G.S).normalize(); po.addScaledVector(a0,-po.dot(a0)).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(a0,d)).applyAxisAngle(d,p.phi).normalize();
    const c = Math.max(-1,Math.min(1,(G.l1*G.l1+Lc*Lc-G.l2*G.l2)/(2*G.l1*Lc))), E = S.clone().addScaledVector(d,G.l1*c).addScaledVector(po,G.l1*Math.sqrt(1-c*c));
    return { S, E, W, R, short:L-Lc };
  }
  // De combien cette pose entre dans le boîtier, les pièces, le bac ou la table (mètres). Le pire point compte, puis la moyenne
  depth(G, p) {
    const A = this.armAt(G,p), o = this.v.position; let worst = 0, sum = 0; const add = n => { if (n > 0) { sum += n; if (n > worst) worst = n; } };
    const one = (X,Y,Z,r) => { const x = X-o.x, y = o.z-Z, z = Y-o.y; let n = 0; for (const [ox,oy,k] of RING) { const h = Math.max(this.shell(x+ox*r,y+oy*r), this.bulk(x+ox*r,y+oy*r)); if (h > -9) n = Math.max(n, h+k*r-z); }
      if (Math.abs(X-BIN.x) < .18+r*.8 && Math.abs(Z-BIN.z) < .165+r*.8) n = Math.max(n, BENCH.y+Mo.BIN_H+r-Y); if (Z < -2.62) n = Math.max(n, BENCH.y+r*.85-Y);
      const b = this.heldBox; if (b && X > b.min.x-r*.6 && X < b.max.x+r*.6 && Z > b.min.z-r*.6 && Z < b.max.z+r*.6 && Y > b.min.y-r) n = Math.max(n, (b.max.y+r*.8-Y)*.6); return n; };
    const E = A.E, W = A.W; for (let i=0;i<=8;i++) { const k = i/8.6; add(one(E.x+(W.x-E.x)*k, E.y+(W.y-E.y)*k, E.z+(W.z-E.z)*k, .064-.018*k)); }
    for (let i=1;i<4;i++) { const k = i/5; add(one(E.x+(A.S.x-E.x)*k, E.y+(A.S.y-E.y)*k, E.z+(A.S.z-E.z)*k, .064)); }
    const q = new THREE.Vector3(); for (const [at,r] of G.pts) { q.copy(at).applyQuaternion(A.R).add(W); const x = q.x-o.x, y = o.z-q.z, z = q.y-o.y; const s = this.shell(x,y), p = Math.max(this.bulk(x,y), this.flat(x,y)); if (s > -9) add((s+r*.7-.004-z)*.8); if (p > -9) add((p+r*.2-.012-z)*.7); add((BENCH.y-q.y)*.7); }
    return worst + sum*.12 + A.short*1.5;
  }
  // grip : ce que coûte d'éloigner la main de ce qu'elle touche (cher quand elle tient ou appuie, presque rien au repos ou en chemin)
  solve(G, m, grip) {
    const tool = !!(this.held || this.pick2), cost = p => this.depth(G,p) + p.phi*p.phi*.004 + p.psi*p.psi*(tool ? .03 : .007) + p.yaw*p.yaw*(tool ? .04 : .012) + p.lift*.05 + p.fwd*.06 + p.rise*grip + (Math.abs(p.phi-m.phi) + Math.abs(p.psi-m.psi) + Math.abs(p.yaw-m.yaw))*.004 + (Math.abs(p.rise-m.rise)+Math.abs(p.lift-m.lift)+Math.abs(p.fwd-m.fwd))*.04;
    const zero = POSE, now = this.depth(G,zero); if (now < .002) return { ...zero, now };
    let best = zero, c0 = cost(zero); const tryP = p => { p.psi = Math.max(0,Math.min(G.room,p.psi)); p.phi = Math.max(-1.6,Math.min(1.6,p.phi)); p.yaw = Math.max(-1,Math.min(1,p.yaw)); p.lift = Math.max(0,Math.min(.13,p.lift)); p.fwd = Math.max(0,Math.min(.14,p.fwd)); p.rise = Math.max(0,Math.min(.16,p.rise)); const c = cost(p); if (c < c0-.0004) { c0 = c; best = p; } };
    const last = {}; for (const k in POSE) last[k] = m[k]; tryP(last);
    for (const psi of [0,.35,.7,1.05,1.4]) for (const phi of [-1.2,-.8,-.4,0,.4,.8,1.2]) for (const [lift,fwd] of [[0,0],[.06,0],[.12,0],[0,.1],[.1,.1]]) tryP({ ...zero, phi, psi, lift, fwd });
    const b1 = best; for (const rise of [.035,.07,.11,.15]) for (const psi of [b1.psi,.5,1]) for (const phi of [b1.phi,-.6,0,.6]) tryP({ ...b1, phi, psi, rise });
    const b0 = best; for (const yaw of [-.8,-.4,.4,.8]) tryP({ ...b0, yaw });
    for (const step of [.2,.1]) for (const k in POSE) for (const e of [-1,1]) tryP({ ...best, [k]:best[k]+e*step*(k==='lift' || k==='fwd' || k==='rise' ? .2 : 1) });
    return { ...best, now };
  }
  // Applique le réglage au squelette ; la main garde son point de contact
  armApply(h, G, p) {
    const A = this.armAt(G,p), V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), w = o => o.getWorldPosition(V());
    const set = (bone,q) => { bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(q)); bone.updateMatrixWorld(true); }, spin = (bone,q) => set(bone, q.multiply(bone.getWorldQuaternion(Q()))), aim = (bone,a,b) => spin(bone, Q().setFromUnitVectors(a.normalize(), b.normalize()));
    if (p.lift > .002 || p.fwd > .002) { const c = h.up.parent, at = w(c).add(A.S.clone().sub(G.S)); c.position.copy(c.parent.worldToLocal(at)); c.updateMatrixWorld(true); }
    aim(h.up, w(h.fo).sub(w(h.up)), A.E.clone().sub(w(h.up))); aim(h.fo, w(h.ha).sub(w(h.fo)), A.W.clone().sub(w(h.fo)));
    const hq = A.R.clone().multiply(G.q), fa = w(h.ha).sub(w(h.fo)).normalize(), d = hq.clone().multiply(h.ha.getWorldQuaternion(Q()).invert()); let tw = 2*Math.atan2(d.x*fa.x+d.y*fa.y+d.z*fa.z,d.w); tw = Math.atan2(Math.sin(tw),Math.cos(tw)); spin(h.fo, Q().setFromAxisAngle(fa,Math.max(-1.1,Math.min(1.1,tw*.5)))); set(h.ha,hq);
  }
  // ---------- Boucle
  update(dt, t) {
    if (this.stale) this.resume();
    if (this.virt) { this.driver.position.copy(this.virt); this.virt = null; } // la place « prévue » du tournevis, celle que la main vise
    // La jauge part dès l'appui (un peu au ralenti tant que l'outil arrive), puis ne s'arrête plus d'une vis à l'autre. La bombe d'air, elle, attend : sinon elle soufflerait dans le vide
    for (const s of this.spots) if (s.hold && s.down && !this.busy) { if (this.ready) s.on = true; const air = s.id.startsWith('bl'), rate = !s.tool || this.ready || s.on && !air ? 1 : !air && (s.k||0) < .15 ? .35 : 0; if (rate) s.k = Math.min(1,(s.k||0)+dt*1000/s.hold*rate); s.prog?.(s.k||0); if (s.k>=1) { s.down = s.on = false; s.run(); break; } } else s.on = false;
    this.work(dt);
    const face = !this.onSide || !!this.usb && !this.usbOff; this.g.player.stay(dt, face && this.blend>.6 ? this.sideK : null); const eyes = face && this.blend>.6 && !this.sideK; if (!eyes) this.elbows(dt); // de face la caméra est à la place des yeux : bras seuls ; de côté on voit la personne entière
    const h = this.hand; if (h?.obj) { if (h.in) h.obj.position.copy(this.hover(h)); this.ghostMat.opacity = .42+.13*Math.sin(t*4.5) /* à .1, il disparaissait dans un boîtier blanc */; }
    const inp = this.g.input, l = inp.look(), z = inp.zoom(), c = this.cam, q = this.goalCam; q.th = Math.max(-1.25,Math.min(1.25,q.th-l.x*.005)); const test = this.onSide, turn = Math.abs(q.th); q.el = Math.max(test?.05:this.lap?.5:1-.35*soft(turn,.55,1), /* plus bas, les parois du boîtier couché cachaient tout l'intérieur */ Math.min(1.5,q.el+l.y*.005)); if (turn > .5 || q.el > 1.42) this.outside = true; else if (turn < .44 && q.el < 1.38) this.outside = false; q.r = Math.max(.42,Math.min(test || this.outside ? 1.9 : EYES,q.r*Math.exp(-z*.0036))); const e = 1-Math.exp(-dt*(this.phase==='test'||this.busy?4.5:14)); for (const k in c) c[k] += (q[k]-c[k])*(k==='r' && this.wrapping && q.r>c.r ? 1-Math.exp(-dt*14) : e); /* on recule avant de tourner : la vue ne traverse plus le personnage */
    // Pendant le vissage, la vue descend et se décale pour voir le tournevis et la main, sauf si on la tourne soi-même
    const sc = this.spots.find(s => s.down && (s.id.startsWith('sc') || s.id==='panel')) || this.unsc /* dévisser se regarde comme visser : la main sortait de l'image ou passait sous la fiche */, screw = sc && sc.id!=='panel'; if (!sc) this.ownView = false; else if (!screw) { if (l.x || l.y) this.ownView = true; /* vis de la vitre : le boîtier glisse à droite, sinon la main disparaît sous la fiche « Ton PC » */ this.peekTo = this.lap ? { th:.02, el:1.1, r:.74, at:this.v.localToWorld(new THREE.Vector3(.01,.02,-.06)) } : { th:0, el:1.14, r:.94, at:this.v.localToWorld(new THREE.Vector3(-.17,.08,.11)) }; } else { if (l.x || l.y) this.ownView = true; const slot = sc.id.slice(2), u = this.v.parts[slot].userData, side = u.axis==='x', wide = slot==='motherboard' || slot==='lbat', at = u.screws.reduce((n,p) => n.add(p), new THREE.Vector3()).divideScalar(u.screws.length); this.v.localToWorld(at); if (side) { at.x += FLANK.dx; at.y += FLANK.dy; at.z += FLANK.dz; } else if (wide) { at.y += .06; at.z -= .03; } /* les vis du haut : la main sur le manche restait hors de l'image */ else if (slot==='cooler') { at.y += .075; at.z -= .02; } /* vis du fond : la main sortait par le haut, la manche remplissait l'image */ else at.y += .035; this.peekTo = sc.off ? { th:side?-.12:.1, el:side?1:1.14, r:side?.86:.98, at } /* pièce qu'on retire : la vue glisse vers les vis sans s'approcher */ : { th:side?FLANK.th:wide?-.16:slot==='gpu'?0:-.28, el:side?FLANK.el:wide?1:1.14, r:side?FLANK.r:wide?.98:slot==='cooler'?.84:.66, at }; }
    this.flank = !!screw && this.v.parts[sc.id.slice(2)]?.userData.axis==='x'; this.flankGo = this.flank && (this.flankGo || this.held==='driver' && this.holder==='L'); /* vis du flanc : on se passe le tournevis devant soi, puis la vue le suit ; partie avant lui, elle ne montrait plus aucune main */
    const off = !!this.flankGo; if (off !== !!this.offside && this.phase==='build' && !this.busy) { this.offside = off; const [x,z,f] = this.station(false); this.g.player.goTo(x-(off?FLANK.step:0),z,f,{ keep:true }); } /* le pas de côté aussi attend : parti trop tôt, sa main cherchait le tournevis hors de portée ; face au meuble : le corps se tournait pour marcher et son bras tombait sous la table, tournevis compris */
    this.peek += ((sc && !this.ownView && (!this.flank || this.flankGo) ? 1 : 0)-this.peek)*(1-Math.exp(-dt*3.2));
    const m = this.peek > .001 ? this.peek : 0, P2 = this.peekTo, mix = (x,k) => m ? x+(P2[k]-x)*m : x, th = mix(c.th,'th'), el2 = mix(c.el,'el');
    // À la place des yeux et un peu tourné, on s'approche : les épaules restent hors de l'image
    this.tight = (this.tight||0)+((this.sideK || this.onSide ? 0 : .24*soft(Math.abs(th),.12,.5)*(1-m))-(this.tight||0))*(1-Math.exp(-dt*6));
    // Écran en hauteur (téléphone) : on ouvre l'angle de vue au lieu de reculer, sinon la caméra passe derrière les épaules
    const cam = this.g.camera, asp = cam.aspect, half = Math.tan(20*Math.PI/180), wide0 = this.onSide || asp >= 1 ? 40 : Math.min(72,2*Math.atan(half/asp)*180/Math.PI); this.fov = this.fov && this.blend > .05 ? this.fov+(wide0-this.fov)*(1-Math.exp(-dt*4.5)) : wide0;
    const r = mix(c.r,'r')*(1-this.tight)*Math.max(1, (this.onSide?1.62:1)*half/(asp*Math.tan(this.fov*Math.PI/360))), ce = Math.cos(el2), T = new THREE.Vector3(c.tx,c.ty,c.tz); if (m) T.lerp(P2.at, .85*m); /* la prise dans le bac (à droite du PC) reste dans l'image */ this.binLook = (this.binLook||0)+((this.phase==='build' && this.hand?.obj && !this.hand.in && this.hand.obj.userData.mv?.k < .6 || this.hand?.obj && !this.hand.go ? this.hand.box.max.x-this.hand.box.min.x > .12 ? .26 : .2 /* pièce large : la main qui la prend par le bout droit sortait de l'image */ : this.back && (this.back.sink || this.back.o.userData.mv?.k > .35) ? .24 /* pièce rangée : la vue la suit jusqu'au bac */ : 0)-(this.binLook||0))*(1-Math.exp(-dt*5)); T.x += this.binLook; /* grand radiateur tenu : on vise un peu plus au fond, rien n'est coupé en haut */ this.radLook = (this.radLook||0)+((this.hand?.slot==='cooler' && this.hand.go /* dès le bac : en route, la main et le haut du radiateur sortaient de l'image */ && R.radOf(CATALOG[this.hand.id]) >= 240 || this.back?.slot==='cooler' && wide(this.back.box) ? .09 : 0)-(this.radLook||0))*(1-Math.exp(-dt*4)); T.z -= this.radLook; const P = new THREE.Vector3(T.x+Math.sin(th)*ce*r, T.y+Math.sin(el2)*r, T.z+Math.cos(th)*ce*r); cam.up.set(0,1,0); if (el2>1.45) cam.up.set(-Math.sin(th)*.5,1,-Math.cos(th)*.5); cam.position.copy(P); cam.lookAt(T); cam.up.set(0,1,0);
    // Vue de près, tête penchée juste devant le PC : on repasse à la place des yeux
    const P0 = P.clone().sub(T).multiplyScalar(1/(1-this.tight)).add(T), hd = this.g.player.avatar.bones.Bip01_Head.getWorldPosition(new THREE.Vector3()).sub(P0), hides = c.r < 1.06 && el2 > .85 && hd.angleTo(T.clone().sub(P0)) < Math.max(.3,.14/hd.length()+.16)+(this.hides ? .12 : 0) /* tête proche : elle paraît plus grosse, les cheveux cachaient le PC */ && hd.length() < r; this.hides = hides; this.sideK = this.outside && m < .35 && !hides ? 1 : 0;
    if (this.blend<1) { cam.position.lerpVectors(this.from,P,this.blend); cam.quaternion.slerpQuaternions(this.fromQ,cam.quaternion.clone(),this.blend); } const f = this.fromFov+(this.fov-this.fromFov)*this.blend; if (Math.abs(cam.fov-f)>.01) { cam.fov = f; cam.updateProjectionMatrix(); }
    this.spread(cam);
    this.arms.update(dt, cam, eyes);
    this.inHand(dt);
    this.blowTick(dt);
  }
  key(code, down) { if (this.testing && down && (code==='KeyE' || code==='Space')) this.skip = true; const s = this.spots[0]; if (!s || down && this.busy) return; if (code==='KeyE' || code==='Space') { if (s.hold) { s.down = down; if (!down) s.idle?.(); } else if (down) s.run(); } }
}
Object.assign(Bench.prototype, lapBench);
