// Personnage réaliste : captures de mouvement + corps articulé par-dessus (bras, doigts, dos, jambes, regard).
// Sert au patron, aux clients et aux employés. Les mains visent un point réel du monde, gardé en mémoire dans le repère du corps :
// quand un geste finit ou que le corps tourne, le bras accompagne le corps au lieu de rester accroché au décor.
import * as THREE from 'three';
import { avatarRig, fades, GRAIN } from '../core/assets.js';
const V = () => new THREE.Vector3(), Qn = () => new THREE.Quaternion();
const a = V(), b = V(), c = V(), n = V(), p = V(), q = Qn(), qw = Qn(), qp = Qn(), qi = Qn(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0,1,0);
// Rotation (repère monde) appliquée à un os
function turn(bone, delta) { bone.getWorldQuaternion(qw); bone.parent.getWorldQuaternion(qp); bone.quaternion.copy(qp.invert().multiply(qw.premultiply(delta))); bone.updateMatrixWorld(true); }
function aim(bone, from, to) { q.setFromUnitVectors(from.normalize(), to.normalize()); turn(bone, q); }
function setWorldQ(bone, w) { bone.parent.getWorldQuaternion(qp); bone.quaternion.copy(qp.invert().multiply(w)); bone.updateMatrixWorld(true); }
// Deux os vers une cible, coude/genou poussé vers `pole`
function reach2(up, lo, end, target, pole, max=.985) {
  up.getWorldPosition(a); lo.getWorldPosition(b); end.getWorldPosition(c); const l1 = a.distanceTo(b), l2 = b.distanceTo(c), L = Math.max(.06,Math.min(a.distanceTo(target),(l1+l2)*max)), dir = target.clone().sub(a).normalize(), po = pole.clone().addScaledVector(dir,-pole.dot(dir)).normalize();
  const ca = Math.max(-1,Math.min(1,(l1*l1+L*L-l2*l2)/(2*l1*L))), el = a.clone().addScaledVector(dir,l1*ca).addScaledVector(po,l1*Math.sqrt(1-ca*ca));
  aim(up, b.sub(a), el.sub(a)); lo.getWorldPosition(b); end.getWorldPosition(c); aim(lo, c.sub(b), target.clone().sub(b));
}
const basis = (f, pl) => { const s = V().crossVectors(f,pl).normalize(), u = V().crossVectors(s,f).normalize(); return Qn().setFromRotationMatrix(m4.makeBasis(f.clone().normalize(),u,s)); };
// Mine selon l'humeur : [vers l'extérieur, vers le haut, vers l'avant] en cm, pour chaque muscle du visage
const MINES = { fache:{ InnerEyebrow:[-.3,-.75,.1], MiddleEyebrow:[0,-.65,.1], OuterEyebrow:[0,.15,0], MouthCorner:[-.1,-.42,0], EyeBlinkBottom:[0,.14,0] }, content:{ MouthCorner:[.45,.6,-.2], MouthBottom:[.12,.2,0], Upperlip:[.1,.17,0], Cheek:[.12,.42,.12], EyeBlinkBottom:[0,.2,0], InnerEyebrow:[0,.12,0], OuterEyebrow:[0,.16,0] }, demande:{ InnerEyebrow:[0,.42,0], MiddleEyebrow:[0,.32,0], OuterEyebrow:[0,.42,0] } };
function muscles(B) {
  const H = B.Bip01_Head, E = ['L','R'].map(s => B[`Bip01_${s}Eye`]), n = B.Bip01_MMiddleEyebrow, l = B.Bip01_MUpperLip; if (!H || !E[0] || !E[1] || !n || !l) return [];
  const rel = b => { const m = new THREE.Matrix4(); for (let o=b; o && o!==H; o=o.parent) { o.updateMatrix(); m.premultiply(o.matrix); } return m; }, at = b => V().setFromMatrixPosition(rel(b)), r = at(E[1]).sub(at(E[0])).normalize(), u = at(n).sub(at(l)); u.addScaledVector(r,-u.dot(r)).normalize(); const f = V().crossVectors(u,r), out = [];
  for (const s of ['L','R','M']) for (const k of ['InnerEyebrow','MiddleEyebrow','OuterEyebrow','MouthCorner','MouthBottom','Upperlip','Cheek','EyeBlinkBottom']) { const b = B[`Bip01_${s}${k}`]; if (!b) continue; const q = new THREE.Quaternion().setFromRotationMatrix(rel(b.parent===H ? H : b.parent)).invert(), d = {}; for (const m in MINES) { const v = MINES[m][k]; if (v) d[m] = V().addScaledVector(r,v[0]*(s==='R'?1:s==='L'?-1:0)).addScaledVector(u,v[1]).addScaledVector(f,v[2]).applyQuaternion(q); } out.push([b,b.position.clone(),d]); }
  return out;
}
export const LID = [1.2,.15]; // course de la paupière, en cm : vers le bas, vers l'avant
// Discret : la personne entière se tisse en grain fin (on voit à travers), sans rien changer à ses matières quand elle est pleine
function ghosts(m, u, bras) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey?.() ?? ''; m.onBeforeCompile = function (s, r) { before?.call(this,s,r); s.uniforms.uGhost = u; if (bras) s.uniforms.uBras = bras; s.fragmentShader = 'uniform float uGhost;\n'+(bras ? 'uniform float uBras;\n' : '')+s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>\nif ( uGhost < .999 && ${bras ? 'mix( uGhost, 1., uBras * ( 1. - smoothstep( .02, .3, vTorso ) ) )' : 'uGhost'} <= ${GRAIN} ) discard;`); /* pas sur map_fragment : les cheveux de f14 l'ont déjà remplacé, ils flottaient seuls */ };
  m.customProgramCacheKey = () => (bras?'grainbras':'grain')+key; m.needsUpdate = true; return m;
}
const napes = new Map();
export class Avatar extends THREE.Group {
  constructor(who='m04') {
    super(); this.fade = { see:{ value:1 }, near:{ value:0 }, ghost:{ value:1 }, bras:{ value:0 } }; this.ghosted = new Map(); this.hold = new THREE.Group(); this.holdAt = new THREE.Vector3(0,1.17,.37); this.hold.position.copy(this.holdAt); this.add(this.hold); this.c = 0; this.w = { idle:1, walk:0, run:0 }; this.pitch = 0;
    this.crouch = 0; this.lean = 0; this.pace = .7+Math.random()*.5; this.rest = .16; /* paupières au repos : pas le regard écarquillé */ this.look = null; this.lookK = 0; this.lookY = this.lookP = 0; this.blinkAt = 1+Math.random()*3; this.body(who);
  }
  // Change de corps (hommes et femmes n'ont pas le même squelette) sans perdre ce que la personne tient ni ce qu'elle fait
  body(who) {
    if (this.who === who) return; this.who = who; if (this.rig) { this.mixer.stopAllAction(); this.rig.removeFromParent(); this.mesh.skeleton.dispose(); } this.extra = this.neckEx = this.shade = null; this.own = false;
    const r = avatarRig(who); this.bones = r.bones; r.top.scale.setScalar(.01); this.rig = r.top; this.add(r.top); this.mesh = r.mesh; this.geos = r; this.mats = r.mats; this.fadeMats();
    this.mixer = new THREE.AnimationMixer(r.top); this.act = {}; for (const k in r.clips) { const x = this.act[k] = this.mixer.clipAction(r.clips[k]); x.play(); x.setEffectiveWeight(this.w[k]); }
    this.lids = ['L','R'].map(s => r.bones[`Bip01_${s}EyeBlinkTop`]).filter(Boolean).map(b => [b,b.position.clone(),b.quaternion.clone()]);
    this.jaw = r.bones.Bip01_MJaw ? [r.bones.Bip01_MJaw,r.bones.Bip01_MJaw.quaternion.clone()] : null; this.say_ = 0;
    this.traits = muscles(r.bones); this.mk = { fache:0, content:0, demande:0 }; this.eyes = ['L','R'].map(s => r.bones[`Bip01_${s}Eye`]).filter(Boolean).map(b => [b,b.quaternion.clone()]);
    const B = this.bones; this.H = {}; for (const S of ['L','R']) { const f = B[`Bip01_${S}_Finger2`].position.clone().normalize(), t = B[`Bip01_${S}_Finger0`].position.clone(); t.addScaledVector(f,-t.dot(f)).normalize(); const pl = S==='R' ? V().crossVectors(t,f) : V().crossVectors(f,t);
      this.H[S] = { inv:basis(f,pl).invert(), k:0, s:0, on:false, key:null, pos:V(), f:V(), p:V(), curl:0, pace:1, cc:0, up:B[`Bip01_${S}_UpperArm`], fo:B[`Bip01_${S}_Forearm`], ha:B[`Bip01_${S}_Hand`], fingers:[1,2,3,4].map(i => ['','1','2'].map(j => B[`Bip01_${S}_Finger${i}${j}`])), thumb:['','1','2'].map(j => B[`Bip01_${S}_Finger0${j}`]) }; }
    this.mod = ['Pelvis','Spine','Spine1','Spine2','Neck','Head',...['L','R'].flatMap(s => ['Thigh','Calf','Foot','UpperArm','Forearm','Clavicle','Hand',...[0,1,2,3,4].flatMap(i => ['','1','2'].map(j => `Finger${i}${j}`))].map(x => `${s}_${x}`))].map(x => B['Bip01_'+x]).filter(Boolean);
    this.saved = this.mod.map(o => [o.quaternion.clone(), o.position.clone()]);
  }
  set headless(on) { this.hideHead = on; for (const m of [this.mats[1],this.mats[2]]) { m.visible = true; m.colorWrite = m.depthWrite = !on; } /* pas visible=false : l'ombre perdrait la tête */ if (this.extra) this.extra.visible = !on; if (this.neckEx) this.neckEx.visible = !on; if (this.shade) this.shade.visible = on; }
  fadeMats() { for (const m of this.mats) { fades(m,this.fade); ghosts(m,this.fade.ghost,this.fade.bras); } }
  // v : 1 = plein, .2 = presque effacé. Cheveux et lunettes sont partagés entre personnes : chacun prend sa copie, le temps d'être discret
  set ghost(v) { this.fade.ghost.value = v; const on = v < .999; if (!on && !this.gOn) return; this.gOn = on; for (const x of [this.extra,this.neckEx]) x?.traverse(o => { if (!o.isMesh) return; const solid = o.userData.solid ??= o.material; if (!on) { o.material = solid; return; } let c = this.ghosted.get(solid); if (!c) { c = solid.clone(); c.onBeforeCompile = solid.onBeforeCompile; c.customProgramCacheKey = solid.customProgramCacheKey; this.ghosted.set(solid,ghosts(c,this.fade.ghost)); } o.material = c; }); }
  get ghost() { return this.fade.ghost.value; }
  // Part visible du buste (1 = tout, 0 = bras seuls), et distance sous laquelle la manche se fond
  show(see, near=0) { this.fade.see.value = see; this.fade.near.value = near; for (const x of [this.extra,this.neckEx]) if (x) x.visible = see > .5 && !this.hideHead; }
  // Pose une main : S = 'L' | 'R', key = identifiant du geste, pos/fingers/palm en repère monde, curl 0 (ouverte) → 1 (serrée)
  // grip : pièce pincée par ses deux faces { c: point serré, a: du pouce vers les doigts, w: épaisseur }
  grab(S, key, pos, fingers, palm, curl=.5, soft=9, grip=null) {
    // objet tenu à deux mains : la paume reste à sa surface (3 cm d'épaisseur de main) et les doigts restent presque droits, sinon ils entrent dedans
    if (key==='carry' || key==='lift' || key==='hug') { pos = pos.clone().addScaledVector(palm,-.033/palm.length()); curl = .05; }
    // PC porté. Vu de dessus (paume horizontale), la main remonte et les doigts épousent le flanc ; par en dessous, la main passe sous le fond
    if (key==='carry' && (Math.abs(palm.y) < .01 || palm.y > 1)) { const under = palm.y > 1, h = palm.clone().setY(0).normalize(); if (under) { pos.addScaledVector(h,.04); pos.y -= .018; palm = h.setY(3); } else { const big = this.gripBox?.[1] > .245; /* boîtier panoramique, plus haut et plus large */ pos.addScaledVector(h,big ? 0 : .012); pos.y += big ? 0 : .03; pos.addScaledVector(fingers.clone().setY(0).normalize(),-.03); curl = .14; } }
    // grosse pièce prise par les côtés (établi) : le poignet reste dehors, chaque doigt ne se replie que jusqu'à la surface
    const flat = /^(hold|off)/.test(key) && (curl===.35 || curl===.45) ? { p:pos.clone(), n:palm.clone().normalize() } : null; if (flat) pos = pos.clone().addScaledVector(flat.n,-.022);
    const h = this.H[S], iq = qi.copy(this.quaternion).invert(), lp = pos.clone().sub(this.position).applyQuaternion(iq);
    if (!h.on || h.key !== key || lp.distanceTo(h.pos) > .06) h.begin = true; // nouvelle cible : un vrai trajet, jamais un saut
    h.used = true; h.key = key; h.flat = flat; h.grip = grip; h.pos.copy(lp); h.f.copy(fingers).applyQuaternion(iq); h.p.copy(palm).applyQuaternion(iq); h.curl = curl; h.pace = soft >= 12 ? .8 : 1; h.on = true;
  }
  // Les mains sont-elles arrivées ?
  get there() { return ['L','R'].every(S => !this.H[S].on || !this.H[S].begin && this.H[S].s > .9 && this.H[S].far < .012); }
  free(S) { for (const x of S ? [S] : ['L','R']) { const h = this.H[x]; if (h.on) { h.on = false; h.begin = true; } } }
  // move = angle du déplacement par rapport au buste (0 = devant), spin = vitesse de rotation sur place
  update(dt, speed=0, carrying=false, move=0, spin=0) {
    this.mod.forEach((o,i) => { o.quaternion.copy(this.saved[i][0]); o.position.copy(this.saved[i][1]); }); // on repart de la capture pure
    const v0 = speed; { const back = Math.abs(move) > 1.75, m = speed > .2 ? (back ? move-Math.sign(move)*Math.PI : move) : 0; this.rev = speed > .2 ? back : this.rev; this.hip = (this.hip||0)+(Math.max(-1.35,Math.min(1.35,m))-(this.hip||0))*(1-Math.exp(-dt*9)); this.sp = (this.sp||0)+(Math.min(1.1,Math.abs(spin)*.3)-(this.sp||0))*(1-Math.exp(-dt*8)); speed = Math.max(speed,this.sp > .12 && !this.pnj && !this.plante ? this.sp : 0); }
    const k = 1-Math.exp(-dt*8), run = Math.min(1, Math.max(0,(speed-2.1)/1.2)), mv = Math.min(1, speed/.9), goal = { idle:1-mv, walk:mv*(1-run), run:mv*run };
    for (const x in goal) { this.w[x] += (goal[x]-this.w[x])*(this.plante ? 1-Math.exp(-dt*12) : k); this.act[x].setEffectiveWeight(this.w[x]); }
    const wl = this.act.walk.getClip().duration, rl = this.act.run.getClip().duration, cyc = Math.max(.2,THREE.MathUtils.lerp(speed/1.496, speed/2.357, run))*(this.rev?-1:1); const slow = this.J ? this.J.air ? .22 : .7 : 1; this.act.walk.timeScale = cyc*wl*slow; this.act.run.timeScale = cyc*rl*slow; if (this.plante && v0 < .05 && this.w.idle > .9) { this.act.walk.time = .5*wl; this.act.run.time = .5*rl; } /* on part toujours pieds joints : un pied reste au sol, l'autre passe devant */ this.mixer.update(dt);
    this.mod.forEach((o,i) => { this.saved[i][0].copy(o.quaternion); this.saved[i][1].copy(o.position); });
    this.c += ((carrying?1:0)-this.c)*k; if (!this.visible && !carrying) return;
    this.updateMatrixWorld(true); const B = this.bones, right = n.set(1,0,0).applyQuaternion(this.quaternion).clone(), fwd = V().set(0,0,1).applyQuaternion(this.quaternion);
    // pas chassés et marche arrière : les jambes vont où l'on va, le buste reste droit devant
    if (Math.abs(this.hip) > .02) { const n0 = B.Bip01_Neck.getWorldPosition(V()); turn(B.Bip01_Pelvis,Qn().setFromAxisAngle(UP,this.hip)); const u = Qn().setFromAxisAngle(UP,-this.hip*.44); for (const x of ['Spine1','Spine2']) turn(B['Bip01_'+x],u); const s0 = B.Bip01_Spine1.getWorldPosition(V()), n1 = B.Bip01_Neck.getWorldPosition(V()); turn(B.Bip01_Spine1,Qn().setFromUnitVectors(n1.sub(s0).normalize(),n0.sub(s0).normalize())); /* le cou reste au-dessus des pieds : sinon le buste part de travers et la capuche entre dans l'œil */ } // pas « Spine » : les cuisses y sont attachées, elles perdaient un tiers de l'angle et les pieds patinaient
    const J = this.J, ahead = this.room ? Math.max(0,Math.min(1,(this.room[0]-.27)/.3)) : 1, cr = this.crouch+(J?.cr||0), ln = this.lean+(J?.lean||0)*(.3+.7*ahead), /* face au mur, on saute plus droit */ heel = J?.heel||this.heel||0; const al = this.alive ?? this.idle(dt,speed,carrying), ck = this.clock = (this.clock ?? Math.random()*40)+dt, sway = al*.028*Math.tanh(2.2*Math.sin(ck*this.pace+Math.sin(ck*.23))); /* debout sans rien faire : le poids passe d'une jambe à l'autre */ const sit = this.sit||0; if (this.plante || this.pnj && (v0 < .3 || this.pas?.k > 0) || J || heel > .004 || cr > .004 || Math.abs(ln) > .004 || al > .01 || sit > .004) {
      const feet = ['L','R'].map(s => { const f = B[`Bip01_${s}_Foot`]; const N = f.getWorldPosition(V()), h = B[`Bip01_${s}_Thigh`].getWorldPosition(V()), kn = B[`Bip01_${s}_Calf`].getWorldPosition(V()).sub(h), ax = V().subVectors(N,h).normalize(); return [s, N, f.getWorldQuaternion(Qn()), 0, B[`Bip01_${s}_Toe0`].getWorldPosition(V()), kn.addScaledVector(ax,-kn.dot(ax))]; }), pel = B.Bip01_Pelvis; pel.getWorldPosition(p); p.y -= cr; p.addScaledVector(fwd,-Math.min(.2,ln*.13+Math.max(0,cr)*.3)).addScaledVector(right,sway); p.y -= al*.004+Math.abs(sway)*.12; if (sit) { p.y += Math.min(0,this.position.y+this.seatH+.1-p.y)*sit; p.addScaledVector(fwd,-.45*sit); } /* assis : le bassin descend et recule sur le siège, les pieds restent posés */ pel.position.copy(pel.parent.worldToLocal(p)); pel.updateMatrixWorld(true); turn(pel, Qn().setFromAxisAngle(right,ln*.36)); if (sway) { turn(pel,Qn().setFromAxisAngle(fwd,-sway*1.3)); turn(B.Bip01_Spine1,Qn().setFromAxisAngle(fwd,sway*1.1)); } if (heel) for (const f of feet) { f[1].y += heel*.09; f[2].premultiply(Qn().setFromAxisAngle(right,heel*.72)); }
      const dq = Qn().setFromAxisAngle(right, ln*.26); for (const x of ['Spine','Spine1','Spine2']) turn(B['Bip01_'+x], dq); // le dos d'abord : « Spine » porte les cuisses, penché après coup il faisait glisser les pieds en arrière
      if (this.plante && v0 >= .3 && sit < .02) this.marche(feet,dt); else if (this.pnj || this.plante) this.steps(dt,v0,spin,feet,sit);
      const wm = (1-this.w.idle)*Math.max(0,1-Math.max(0,cr)*5); for (const [s,pos,w,a,,kn] of feet) { const pole = (a ? fwd.clone().applyAxisAngle(UP,a*.5) : fwd.clone()).addScaledVector(right,(s==='L'?1:-1)*.25); if (wm > .01) pole.multiplyScalar(.12*wm+1-wm).addScaledVector(kn.setLength(1),wm); /* en marche, le genou garde le plan de la capture */ reach2(B[`Bip01_${s}_Thigh`],B[`Bip01_${s}_Calf`],B[`Bip01_${s}_Foot`],pos,pole,.985+.0125*this.w.idle); /* debout, la jambe se tend vraiment : bridée à 98,5 %, elle pliait le genou et décollait la semelle du sol */ setWorldQ(B[`Bip01_${s}_Foot`],w); }
      if ((this.pnj || this.plante) && !carrying && this.lean > .02 && !sit) for (const S of ['L','R']) turn(B[`Bip01_${S}_UpperArm`],Qn().setFromAxisAngle(right,-.95*this.lean)); /* penché, un bras libre pend droit vers le sol : il ne part pas en arrière avec le dos */ if (!this.look || this.lookK < .99) turn(B.Bip01_Head,Qn().setFromAxisAngle(right,-ln*.3*(this.pnj ? 1-this.lookK : this.look ? 0 : 1)));
    }
    // bras lancés pendant un saut : en arrière quand on plie, vers le haut quand on pousse
    const rm = this.room, near = (d,a,b) => Math.max(0,Math.min(1,(d-a)/b)); // place libre : [devant, derrière, gauche, droite]
    if (J && !carrying) { const amp = J.arm*(rm ? near(rm[J.arm > 0 ? 0 : 1],.3,.4) : 1); for (const S of ['L','R']) { const e = S==='L'?1:-1, w = Math.abs(amp); turn(B[`Bip01_${S}_UpperArm`],Qn().setFromAxisAngle(right,-amp).premultiply(Qn().setFromAxisAngle(fwd,e*w*.2*(rm ? near(rm[S==='L'?2:3],.3,.4) : 1)))); turn(B[`Bip01_${S}_Forearm`],Qn().setFromAxisAngle(right,-(amp > 0 ? .5 : .3)*w)); } } // dos au mur : les bras ne partent pas dedans
    // à côté d'un mur, le bras se serre contre le corps au lieu d'entrer dedans
    this.tuck ??= [0,0]; ['L','R'].forEach((S,i) => { this.tuck[i] += ((rm ? 1-near(rm[2+i],.29,.07) : 0)-this.tuck[i])*k; if (this.tuck[i] > .01) turn(B[`Bip01_${S}_UpperArm`],Qn().setFromAxisAngle(fwd,(S==='L'?-.12:.12)*this.tuck[i])); });
    // regard
    this.lookK += ((this.look?1:0)-this.lookK)*(1-Math.exp(-dt*5)); if (this.look) { B.Bip01_Head.getWorldPosition(p); a.copy(this.look).sub(p); const x = a.dot(right), z = a.dot(fwd); const y = Math.max(-1.05,Math.min(1.05,Math.atan2(x,z))), pt = Math.max(-.7,Math.min(.5,Math.atan2(a.y,Math.hypot(x,z)))), e = 1-Math.exp(-dt*6); this.wish = [y,pt]; this.lookY += (y-this.lookY)*e; this.lookP += (pt-this.lookP)*e; } else if (Math.abs(this.pitch) > .02) { q.setFromAxisAngle(right,-this.pitch*.4); turn(B.Bip01_Head,q.clone()); }
    if (this.lookK > .01) { const yq = Qn().setFromAxisAngle(UP,this.lookY*.5*this.lookK), xq = Qn().setFromAxisAngle(right,-this.lookP*.5*this.lookK), t = yq.multiply(xq); turn(B.Bip01_Neck,t); turn(B.Bip01_Head,t); }
    this.gy = (this.gy||0)+((this.look ? 0 : this.glance||0)-(this.gy||0))*(1-Math.exp(-dt*4)); if (Math.abs(this.gy) > .01) { turn(B.Bip01_Spine2,Qn().setFromAxisAngle(UP,this.gy*.12)); const t = Qn().setFromAxisAngle(UP,this.gy*.32); turn(B.Bip01_Neck,t); turn(B.Bip01_Head,t); }
    this.roll = (this.roll||0)+((this.bank||0)-(this.roll||0))*(1-Math.exp(-dt*6)); if (Math.abs(this.roll) > .004) for (const x of ['Spine1','Spine2']) turn(B['Bip01_'+x],Qn().setFromAxisAngle(fwd,this.roll*.5));
    if (al > .01) { turn(B.Bip01_Head,Qn().setFromAxisAngle(UP,al*.07*Math.sin(ck*.71)*Math.sin(ck*.29+2))); turn(B.Bip01_Head,Qn().setFromAxisAngle(right,al*(.035*Math.sin(ck*.53+1)+(this.talking ? .05*Math.sin(ck*6.5) : 0)))); } // petits mouvements de tête, hochements en parlant
    if (al > .01) { const br = al*Math.sin(ck*1.45); turn(B.Bip01_Spine2,Qn().setFromAxisAngle(right,-.011*br)); turn(B.Bip01_Neck,Qn().setFromAxisAngle(right,.009*br)); for (const S of ['L','R']) turn(B[`Bip01_${S}_Clavicle`],Qn().setFromAxisAngle(fwd,(S==='L'?1:-1)*.014*br)); } // respiration : la poitrine se soulève, la tête reste droite
    this.gaze(dt, right);
    // objet porté : les deux mains sous les côtés
    this.hold.position.copy(this.holdAt); this.hold.position.y += (B.Bip01_Pelvis.getWorldPosition(p).y-.93-this.position.y)*.8*Math.max(0,1-this.crouch/.08)+(J?.dip||0); this.hold.updateMatrixWorld(true);
    if (this.c > .01 && carrying) { const o = this.held?.parent ? this.held : this.hold; o.updateWorldMatrix(true,false); const E = o.matrixWorld.elements, sg = Math.sign(E[0]*right.x+E[1]*right.y+E[2]*right.z)||1; const body = o===this.hold ? this.hold.children[0] : o; if (body !== this.gripOf) { this.gripOf = body; const B3 = body && new THREE.Box3().setFromObject(body), at = o.getWorldPosition(V()); this.gripBox = B3 && B3.max.y-B3.min.y > .3 ? [B3.min.y-at.y, B3.max.y-at.y] : null; } const G = this.gripBox, high = G && this.high, gy = !G ? this.gripY??-.12 : high ? G[1]-.075 : G[0]+.05; /* un PC se tient par en dessous ; en 1re personne, par le haut des flancs, là où tu les vois */
      for (const s of ['L','R']) { if (s === this.spare) continue; const e = s==='L'?1:-1, at = o.localToWorld(V().set(e*sg*(this.gripW||.212)-(high ? .012 : 0),gy,o===this.hold?.03:0)); at.addScaledVector(fwd,!G ? this.gripZ||0 : high ? .05 : -.11); this.grab(s,'carry',at, fwd.clone().addScaledVector(UP,high ? .1 : -.1), right.clone().multiplyScalar(-e).addScaledVector(UP,!G ? .45 : high ? 0 : 1.3), .3); } } else for (const s of ['L','R']) if (this.H[s].key==='carry') this.free(s);
    // la bouche s'ouvre et se ferme en parlant, syllabe par syllabe, avec des pauses
    if (this.jaw && (this.talking || this.say_ > .002)) { const t = ck, open = this.talking ? Math.max(0,.55+.5*Math.sin(t*15.5+2*Math.sin(t*3.1)))*(.65+.35*Math.sin(t*4.7+1)**2)*(Math.sin(t*2.3)>-.93 ? 1 : 0) : 0; this.say_ += (open-this.say_)*(1-Math.exp(-dt*22)); this.jaw[0].quaternion.copy(this.jaw[1]).multiply(Qn().setFromAxisAngle(V().set(0,0,1),this.say_*(this.who==='m17' ? .065 : .095))); }
    // clignement des yeux, à intervalle irrégulier
    this.blinkAt -= dt; if (this.blinkAt < -.17) this.blinkAt = Math.random()<.15 ? .12 : 1.6+Math.random()*4.2; const lid = Math.max(this.rest||0, this.blinkAt < 0 ? Math.sin(-this.blinkAt/.17*Math.PI)**.7 : 0);
    if (lid || this.lid) { this.lid = lid; for (const [b,at] of this.lids) { b.position.copy(at); b.position.x -= lid*LID[0]; b.position.y += lid*LID[1]; } }
    this.mine(dt); this.short = -1; for (const S of ['L','R']) this.arm(S, dt, right, fwd);
  }
  // Sourcils, joues et coins de la bouche suivent l'humeur (mien) ; visage au repos : rien à calculer
  mine(dt) { const K = this.mk; let on = false; for (const m in K) { const g = this.mien===m ? 1 : 0; if (K[m]===g && !g) continue; on = true; K[m] += (g-K[m])*(1-Math.exp(-dt*(g?7:2.5))); if (Math.abs(K[m]-g) < .01) K[m] = g; } if (on) for (const [b,at,d] of this.traits) { b.position.copy(at); for (const m in d) if (K[m]) b.position.addScaledVector(d[m],K[m]); } }
  // Joueur en marche : pendant l'appui, l'orteil reste où il s'est posé ; l'écart s'efface pendant que le pied est en l'air
  marche(feet, dt) {
    const F = this.pas ??= { k:0, L:{ p:V(), a:0 }, R:{ p:V(), a:0 }, s:null, t:0, last:null, p0:V(), a0:0 }, yaw = this.rotation.y, wr = d => Math.atan2(Math.sin(d),Math.cos(d)), run = this.w.run > this.w.walk, A = this.act[run ? 'run' : 'walk'], ph = A.time/A.getClip().duration, k = Math.exp(-dt*11);
    for (const f of feet) { const q = F[f[0]], N = f[1], T = f[4], u = f[0]==='L' ? ph : (ph+.5)%1, sol = !this.J?.air && u > (run ? .42 : .35) && u < (run ? .6 : .74), arm = V().subVectors(T,N), foot = a => V().copy(arm).applyAxisAngle(UP,a);
      if (F.k < .5 || Math.hypot(q.p.x-N.x,q.p.z-N.z) > .9) { q.p.copy(N); q.a = yaw; q.mv = false; q.h = 0; } let a = wr(q.a-yaw); if (!q.mv) { q.mv = true; q.l = null; q.free = false; q.o = V().copy(q.p).sub(T).add(foot(a)).setY(0); }
      if (!sol) q.free = false; else if (!q.l && !q.free) q.l = V().copy(T).add(q.o); if (sol && q.l) { q.o.subVectors(q.l,T).setY(0); if (q.o.length() > .26 || Math.abs(a) > .7) q.free = true; } /* trop loin : ce pied refait un pas */
      if (!sol || q.free) { q.l = null; q.o.multiplyScalar(k); a *= k; q.a = yaw+a; } q.h = (q.h||0)+((q.l ? 0 : Math.min(q.free ? .11 : .06,q.o.length()*(q.free ? .5 : .3)+Math.abs(a)*.04))-(q.h||0))*(1-Math.exp(-dt*(q.free ? 45 : 28))); /* le pied qui se replace se lève */ const r = foot(a); f[1] = V().set(T.x+q.o.x-r.x,N.y+q.h,T.z+q.o.z-r.z); q.p.copy(f[1]); f[2].premultiply(Qn().setFromAxisAngle(UP,a)); f[3] = a; }
    F.k = 1; F.s = null;
  }
  // Clients et employés, sur place : un pied reste planté pendant que l'autre fait un petit pas. Personne ne tourne en patinant
  steps(dt, v, spin, feet, sit) {
    const F = this.pas ??= { k:0, L:{ p:V(), a:0 }, R:{ p:V(), a:0 }, s:null, t:0, last:null, p0:V(), a0:0 }, yaw = this.rotation.y, wr = d => Math.atan2(Math.sin(d),Math.cos(d)), G = this.glide, on = (v < .3 || !!G) && sit < .02, calm = Math.abs(spin) < .4 && !G, N = { L:feet[0][1], R:feet[1][1] }; if (this.plante) for (const S of ['L','R']) { F[S].mv = false; if (F.k && Math.hypot(N[S].x-F[S].p.x,N[S].z-F[S].p.z) > .9) F.k = 0; } /* joueur replacé d'un coup */
    if (on && F.k <= 0) { F.s = null; for (const S of ['L','R']) { F[S].p.copy(N[S]); F[S].a = yaw; } } F.k = Math.max(0,Math.min(1,F.k+(on ? 9 : -7)*dt)); if (!F.k) return;
    const err = S => Math.max(Math.hypot(N[S].x-F[S].p.x,N[S].z-F[S].p.z)/.15,Math.abs(wr(yaw-F[S].a))/.5);
    if (!F.s && on) { const l = err('L'), r = err('R'), lead = (G ? G[0]*Math.cos(yaw)-G[1]*Math.sin(yaw) : spin) > 0 ? 'L' : 'R', S = !calm && F.last!==lead && err(lead) > .5 ? lead : F.last==='L' && r > .6*l || r > l && F.last!=='R' ? 'R' : l > r*.6 ? 'L' : 'R'; if (err(S) > (calm ? .3 : .55)) { F.s = S; F.t = 0; F.p0.copy(F[S].p); F.a0 = F[S].a; } }
    let up = 0; if (F.s) { const S = F.s, q = F[S], D = calm ? .32 : G ? .26 : .23, w = (1-F.t)*D+.1; F.t = Math.min(1,F.t+dt/D); const m = F.t*F.t*(3-2*F.t), lim = Math.abs(this.left||0), ya = yaw+Math.max(-lim,Math.min(lim,spin*((1-F.t)*D+.2))) /* il vise là où le corps sera, jamais plus loin */, c = V().copy(N[S]).sub(this.position).applyAxisAngle(UP,ya-yaw).add(this.position); if (G) { c.x += G[0]*w; c.z += G[1]*w; } q.p.lerpVectors(F.p0,c,m); q.a = F.a0+wr(ya-F.a0)*m; up = Math.sin(Math.PI*F.t)*.045; }
    for (const f of feet) { const q = F[f[0]]; let a = wr(q.a-yaw); if (Math.abs(a) > .85) { q.a = yaw+(a = Math.sign(a)*.85); } /* la hanche ne va pas plus loin : le pied pivote */ f[1].x += (q.p.x-f[1].x)*F.k; f[1].z += (q.p.z-f[1].z)*F.k; if (f[0]===F.s) f[1].y += up*F.k; f[3] = a*F.k; f[2].premultiply(Qn().setFromAxisAngle(UP,f[3])); }
    if (F.t >= 1 && F.s) { F.last = F.s; F.s = null; }
  }
  // Le trajet droit de la main traverse-t-il le buste ? Alors elle passe devant, ou sur le côté, juste ce qu'il faut
  around(h, e, T, iq) {
    const at = n => this.bones['Bip01_'+n].getWorldPosition(V()).sub(this.position).applyQuaternion(iq), lo = at('Pelvis'), hi = at('Neck'), s = this.scale.x, rx = .18*s, rz = .16*s, inn = p => { const k = (p.y-lo.y)/(hi.y-lo.y); if (k < -.1 || k > .97) return false; const x = p.x-lo.x-(hi.x-lo.x)*k, z = p.z-lo.z-(hi.z-lo.z)*k; return x*x/rx/rx+z*z/rz/rz < 1; };
    const a0 = inn(V().copy(T).add(h.O)) ? .35 : 0, a1 = inn(T) ? .65 : 1, F = V().set(0,0,1), S = V().set(e,0,0), M = V().set(e*.7,0,.7), L = T.x*e < .05 ? [F,M,S] : [S,M,F];
    for (const k of [0,.08,.16,.24,.32]) for (const d of L) { let ok = true; for (let i=1;i<12 && ok;i++) { const u = i/12; if (u < a0 || u > a1) continue; const m = u*u*u*(10-15*u+6*u*u); ok = !inn(V().copy(T).addScaledVector(h.O,1-m).addScaledVector(d,k*16*u*u*(1-u)*(1-u))); } if (ok) return k ? d.multiplyScalar(k) : null; }
    return M.multiplyScalar(.32);
  }
  // Doigts d'un côté de la pièce, pouce de l'autre : chacun se plie jusqu'à la toucher, jamais dedans
  pinch(h, m) {
    const { c:C, a:N, w:W } = h.grip, R = .0115, half = W/2+R+(1-m)*.018, wq = h.ha.getWorldQuaternion(Qn()), bx = V().set(0,0,1).applyQuaternion(wq.multiply(Qn().copy(h.inv).invert())), end = (o,q,L) => { o.getWorldPosition(a); q.getWorldPosition(b); return V().subVectors(a,b).setLength(L).add(a); }, out = p => V().subVectors(p,C).dot(N), tips = [];
    h.fingers.forEach((ch,i) => { if (!ch[2]) return; const rest = ch.map(o => o.quaternion.clone()), at = k => { ch.forEach((o,j) => o.quaternion.copy(rest[j])); ch[0].updateMatrixWorld(true); ch.forEach((o,j) => turn(o,Qn().setFromAxisAngle(bx,k*[1.2,.75,.5][j]))); ch[0].updateMatrixWorld(true); return end(ch[2],ch[1],.021); };
      let lo = 0, hi = 1.35; for (let n=0;n<7;n++) { const k = (lo+hi)/2; if (out(at(k)) > half) lo = k; else hi = k; } tips[i] = at(lo); });
    const T = tips[0].clone().add(tips[1]).multiplyScalar(.5); T.addScaledVector(N,-out(T)-half); // en face de l'index et du majeur
    const th = h.thumb.filter(Boolean), last = th[th.length-1], prev = th[th.length-2]; for (let n=0;n<8;n++) for (let j=th.length-1;j>=0;j--) { const e = end(last,prev,.024), o = th[j].getWorldPosition(V()), q = Qn().setFromUnitVectors(e.sub(o).normalize(),V().subVectors(T,o).normalize()); turn(th[j],Qn().slerp(q,.6)); th[j].updateMatrixWorld(true); }
  }
  // Joueur debout sans rien faire : il vit, comme les clients (qui, eux, règlent `alive` eux-mêmes). Jamais en vue à la première personne.
  idle(dt, speed, carrying) { const calm = speed < .08 && !carrying && !this.J && !this.sit && !this.hideHead && this.fade.see.value > .99 && this.crouch < .02 && Math.abs(this.lean) < .02 && !this.H.L.on && !this.H.R.on; return this.calm = (this.calm||0)+((calm?1:0)-(this.calm||0))*(1-Math.exp(-dt*(calm?2:8))); }
  // Yeux : ils partent avant la tête vers ce qu'elle regarde, et font sans cesse de petits sauts
  gaze(dt, right) {
    if (this.hideHead || !this.eyes.length) return; this.jumpAt = (this.jumpAt||0)-dt; if (this.jumpAt <= 0) { this.jumpAt = .35+Math.random()**2*2.6; const far = Math.random() < .22 ? 2.2 : 1; this.eyeT = [(Math.random()-.5)*.13*far,(Math.random()-.5)*.05*far]; if (far > 1 && Math.random() < .5) this.blinkAt = Math.min(this.blinkAt,.02); }
    let tx = this.eyeT[0], ty = this.eyeT[1]; if (this.look && this.wish) { tx = tx*.4+Math.max(-.32,Math.min(.32,(this.wish[0]-this.lookY)*this.lookK)); ty = ty*.4+Math.max(-.16,Math.min(.16,(this.wish[1]-this.lookP)*this.lookK)); }
    const k = 1-Math.exp(-dt*38), E = this.eyeR ??= [0,0]; E[0] += (tx-E[0])*k; E[1] += (ty-E[1])*k; for (const [b,at] of this.eyes) { b.quaternion.copy(at); b.updateMatrixWorld(true); turn(b,Qn().setFromAxisAngle(UP,E[0]).multiply(Qn().setFromAxisAngle(right,-E[1]))); }
  }
  // Trajet de la main, dans le repère du corps : l'écart avec la cible s'efface en suivant la courbe d'un geste humain
  // (départ et arrivée sans à-coup, vitesse gardée si la cible change en route). Arrivée, elle colle à la cible.
  // Arrière du cou (ou de la tête, au-dessus d'une capuche) : hauteur au-dessus de l'os du cou et recul, en mètres, mesurés sur le corps
  get nape() {
    let k = napes.get(this.who); if (k) return k; const g = this.geos.base || this.geos.full, P = g.attributes.position, S = this.mesh.skeleton, o = V().setFromMatrixPosition(S.boneInverses[S.bones.indexOf(this.bones.Bip01_Neck)].clone().invert()), v = V(), gr = g.groups[1], y = o.y+(/^m(04|17)$/.test(this.who) ? 12 : 5.5); let z = o.z;
    for (let i=gr.start;i<gr.start+gr.count;i++) { v.fromBufferAttribute(P,g.index.array[i]).applyMatrix4(this.mesh.bindMatrix); if (Math.abs(v.x) < 4 && Math.abs(v.y-y) < 2) z = Math.min(z,v.z); } napes.set(this.who,k = [(y-o.y)/100,Math.max(-.095,(z-o.z)/100)]); return k;
  }
  arm(S, dt, right, fwd) {
    const h = this.H[S], e = S==='L'?1:-1, Q = this.quaternion, iq = Qn().copy(Q).invert(); if (dt <= 0) return;
    const an = h.ha.getWorldPosition(V()).sub(this.position).applyQuaternion(iq), aq = h.ha.getWorldQuaternion(Qn()).premultiply(iq), drift = h.an ? V().copy(an).sub(h.an).divideScalar(dt) : V(); h.an = an;
    let T = an, Tq = aq; if (h.on) { // un bras humain ne va pas chercher derrière le dos, ni s'étirer vers un point trop loin
      const neck = h.key==='neck', at = neck ? this.bones.Bip01_Neck.getWorldPosition(V()).sub(this.position).applyQuaternion(iq).add(V().set(e*.02,this.nape[0],this.nape[1]).multiplyScalar(this.scale.x)) : h.pos, z = neck ? 1 : at.z+.45*(this.sit||0) /* assis, le buste a reculé d'autant sur le siège */; // la nuque : seul endroit derrière soi qu'une main atteint sans forcer
      const goal = V().copy(at).addScaledVector(h.f,-.075).addScaledVector(h.p,-.022); h.up.getWorldPosition(a); h.fo.getWorldPosition(b); h.ha.getWorldPosition(p); // la paume, pas le poignet, touche la cible
      const len = a.distanceTo(b)+b.distanceTo(p), far = a.distanceTo(c.copy(goal).applyQuaternion(Q).add(this.position)), lim = h.lim = Math.max(0,Math.min(1,(z+.02)/.14))*Math.max(0,Math.min(1,1-(far-len*1.35)/.6)); h.far = far-len; this.short = Math.max(this.short, far-len*.95); // allonge manquante : le corps se penche
      T = an.clone().lerp(goal,lim); Tq = aq.clone().slerp(basis(h.f,h.p).multiply(h.inv),lim); }
    if (h.begin) { h.begin = false; const cur = h.act ? h.cur : an, v = h.act ? h.vel : drift; h.O = cur.clone().sub(T); h.V = v.clone().sub(h.on ? V() : drift).clampLength(0,2.2); h.q0 = (h.act ? h.cq : aq).clone(); h.dist = h.O.length(); h.D = Math.max(.24,Math.min(.95,(.3+.62*h.dist)*(h.on ? h.pace : 1))); h.s = 0; h.act = true; h.by = this.pnj && !this.sit ? this.around(h,e,T,iq) : null; }
    h.cc += ((h.on?h.curl:0)-h.cc)*(1-Math.exp(-dt*(h.on?10:6))); h.k = !h.act ? 0 : h.on ? h.s : 1-h.s; if (!h.act) { h.cc = 0; const r = Math.min(1,this.w.run*1.6); if (r > .05) { const bx = V().set(0,0,1).applyQuaternion(h.ha.getWorldQuaternion(Qn()).multiply(Qn().copy(h.inv).invert())); h.fingers.forEach(ch => ch.forEach((o,j) => { if (o) turn(o,Qn().setFromAxisAngle(bx,r*[.3,.62,.6][j])); })); h.thumb.forEach((o,j) => { if (o) turn(o,Qn().setFromAxisAngle(bx,r*[.05,.3,.3][j])); }); } /* en courant, le poing se ferme : on voyait le sol au travers des doigts */ return; }
    const s = h.s = Math.min(1,h.s+dt/h.D), m = s*s*s*(10-15*s+6*s*s), cur = T.clone().addScaledVector(h.O,1-m).addScaledVector(h.V,h.D*(s-6*s**3+8*s**4-3*s**5)); if (h.on) cur.y += 16*s*s*(1-s)*(1-s)*Math.min(.045,h.dist*.09); if (h.key==='neck') { const o = 16*s*s*(1-s)*(1-s); cur.x += e*.17*o; cur.z += .1*o; } // on passe autour de l'épaule
    if (h.by) cur.addScaledVector(h.by,16*s*s*(1-s)*(1-s));
    h.vel = h.cur && h.seen ? cur.clone().sub(h.cur).divideScalar(dt) : V(); h.cur = cur; h.seen = true; h.cq = Qn().copy(h.q0).slerp(Tq,m); if (!h.on && s >= 1) { h.act = h.seen = false; h.key = null; return; }
    const tg = cur.clone().applyQuaternion(Q).add(this.position), pole = right.clone().multiplyScalar(e*(h.key==='talk' ? .4 : .75)).addScaledVector(UP,-1).addScaledVector(fwd,-.35); if (h.key==='neck') pole.lerp(right.clone().multiplyScalar(e).addScaledVector(UP,.35).addScaledVector(fwd,.45),h.on ? m : 1-m); reach2(h.up,h.fo,h.ha,tg,pole);
    const wq = Q.clone().multiply(h.cq); // l'avant-bras accompagne la moitié de la rotation du poignet
    { h.fo.getWorldPosition(a); h.ha.getWorldPosition(b); const ax = b.clone().sub(a).normalize(), d = wq.clone().multiply(h.ha.getWorldQuaternion(Qn()).invert()); let tw = 2*Math.atan2(d.x*ax.x+d.y*ax.y+d.z*ax.z,d.w); tw = Math.atan2(Math.sin(tw),Math.cos(tw)); turn(h.fo,Qn().setFromAxisAngle(ax,Math.max(-1.1,Math.min(1.1,tw*.5)))); }
    setWorldQ(h.ha,wq); const cur1 = h.cc, bx = V().set(0,0,1).applyQuaternion(wq.clone().multiply(Qn().copy(h.inv).invert()));
    if (h.grip && h.on) return this.pinch(h, m);
    h.fingers.forEach((ch,i) => { const bend = c => ch.forEach((o,j) => { if (o) turn(o, q.setFromAxisAngle(bx, c*[1.05,1.25,.8][j]*(1+i*.05)).clone()); }); if (!h.flat || !ch[2]) return bend(h.key==='press' && !i ? cur1*.1 : cur1); /* appuyer : l'index tendu, les autres doigts repliés */ const rest = ch.map(o => o.quaternion.clone()); for (const k of [1,.66,.33,0,-.25]) { ch.forEach((o,j) => o.quaternion.copy(rest[j])); ch[0].updateMatrixWorld(true); bend(cur1*k); ch[2].getWorldPosition(a); ch[1].getWorldPosition(b); b.subVectors(a,b).setLength(.022).add(a); if (b.sub(h.flat.p).dot(h.flat.n) < -.007) break; } }); h.thumb.forEach((o,j) => { if (o) turn(o, Qn().setFromAxisAngle(bx, cur1*[.25,.5,.5][j])); });
  }
}
