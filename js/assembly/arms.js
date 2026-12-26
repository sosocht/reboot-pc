import * as THREE from 'three';
import { BENCH } from '../world/garage.js';
import { BIN_H } from './models.js';
// Les bras vus par les yeux du joueur, à l'établi. Le corps est trop loin de la caméra pour que ses vraies épaules conviennent :
// ici chaque épaule se tient juste sous le bord de l'image. Le bras entre donc toujours par le bas, entier, quelle que soit la vue.
// La main ne bouge pas : elle reste où le geste l'a posée. Seuls l'avant-bras et le bras s'orientent, par-dessus les parois.
const UP = new THREE.Vector3(0,1,0), V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), at = o => o.getWorldPosition(V());
const RAISE = [0,.14,.28,.42,.56,.72,.9,1.1], SIDE = [0,.22,-.22,.45,-.45,.7,-.7,.95,-.95,1.2,-1.2], RING = [[0,0,1],[1,0,.35],[-1,0,.35],[0,1,.35],[0,-1,.35]];
const SLEEVE = .06, WRIST = .04, EDGE = .15, BEND = .95, HIGH_SHOULDER = .24; // rayons de la manche et du poignet, marge sous l'image, pli maximal du poignet
export class Arms {
  constructor(bench) { this.b = bench; this.k = 0; this.dir = {}; this.lift = {}; }
  // De combien une boule entre dans le boîtier, une pièce, le bac ou la table
  sink(p, r) {
    const b = this.b, o = b.v.position, x = p.x-o.x, y = o.z-p.z, z = p.y-o.y; let n = p.z < -2.62 ? BENCH.y+r*.8-p.y : 0; // devant l'établi, il n'y a plus de table
    for (const [i,j,k] of RING) { const h = Math.max(b.shell(x+i*r,y+j*r), b.bulk(x+i*r,y+j*r)); if (h > -9) n = Math.max(n, h+k*r-z); }
    if (Math.abs(p.x-b.binPos.x) < .17+r*.7 && Math.abs(p.z-b.binPos.z) < .155+r*.7) n = Math.max(n, BENCH.y+BIN_H+r*.8-p.y);
    const h = b.heldBox; if (h && p.x > h.min.x && p.x < h.max.x && p.z > h.min.z && p.z < h.max.z && p.y > h.min.y-r) n = Math.max(n, h.max.y+r*.7-p.y);
    return n > 0 ? n : 0;
  }
  // Direction poignet → coude : vers l'épaule, relevée ou écartée juste ce qu'il faut pour passer au-dessus de tout
  way(W, S, len, last, e, C, f, scr, tool) {
    const eye = C.clone().sub(W).normalize(), h = V().subVectors(W,C), top = Math.min(-.3,h.dot(scr.y)/(Math.max(.1,h.dot(scr.f))*scr.t)-.55);
    const u = S.clone().sub(W).normalize(), flat = V().crossVectors(u,UP); if (flat.lengthSq() < 1e-4) flat.set(1,0,0); flat.normalize(); let best = u, c0 = 1e9; const p = V(), E = V();
    for (const a of RAISE) for (const s of SIDE) {
      const d = u.clone().applyAxisAngle(flat,a).applyAxisAngle(UP,-s*e); E.copy(W).addScaledVector(d,len); let worst = 0, sum = 0;
      for (let i=3;i<=16;i++) { const n = this.sink(p.lerpVectors(W,E,i/16), WRIST+(SLEEVE+.008-WRIST)*i/16); sum += n*.5; if (n > worst) worst = n; } /* serré : un rebord de 3 mm ne passe plus entre deux points */
      for (let i=1;i<=3;i++) { const n = this.sink(p.lerpVectors(E,S,i/4), SLEEVE); sum += n; if (n > worst) worst = n; }
      const q = p.copy(E).sub(C), rise = Math.max(0,q.dot(scr.y)/(Math.max(.1,q.dot(scr.f))*scr.t)-top); // un coude qui monte à l'image passe devant l'œil : il paraît gonflé
      const inside = Math.max(0,-e*(q.dot(scr.x)-h.dot(scr.x))-.02); // coude rentré vers le milieu : le bras fait un Z
      const c = worst*(tool ? 34 : 14)+sum*2+rise*rise*1.6+inside*inside*45+a*a*.16+s*s*.1+Math.max(0,d.dot(eye)-.62)**2*3.2+Math.max(0,Math.acos(Math.max(-1,Math.min(1,-d.dot(f))))-.6)**2*.3+(1-d.dot(p.copy(S).sub(E).normalize()))*.22+(last ? d.angleTo(last)*.05 : 0); if (c < c0) { c0 = c; best = d; }
    }
    return best;
  }
  update(dt, cam, on) {
    if (on && this.k < .02 && this.b.g.player.avatar.fade.see.value > .4) on = false; /* buste encore visible : ses épaules s'étiraient en ailes */ this.k += ((on ? 1 : 0)-this.k)*(1-Math.exp(-dt*(on ? 12 : 36))); /* vu de dehors, le corps reprend ses vraies épaules tout de suite : la manche s'en détachait */ if (this.k > .995) this.k = 1; const A = this.b.g.player.avatar; if (this.k < .01 || !this.b.v) { this.dir = {}; return; }
    if (this.k > .5) A.fade.near.value = 0; // plus rien à effacer devant la caméra
    cam.updateMatrixWorld(true); const M = cam.matrixWorld.elements, X = V().fromArray(M,0), Y = V().fromArray(M,4), Z = V().fromArray(M,8), C = V().fromArray(M,12), t = Math.tan(cam.fov*Math.PI/360), local = (x,y,d) => C.clone().addScaledVector(X,x).addScaledVector(Y,y).addScaledVector(Z,-d);
    this.b.reliefs(); const held = this.b.hand?.obj || this.b.moving?.o || this.b.back?.o; this.b.heldBox = held?.parent ? new THREE.Box3().setFromObject(held) : null;
    for (const side of ['L','R']) {
      const h = A.H[side], e = side==='L' ? -1 : 1; if (!h.act || !h.cur) { delete this.dir[side]; continue; } h.up.parent.updateWorldMatrix(true,false); h.up.updateWorldMatrix(false,true);
      const S0 = at(h.up), E0 = at(h.fo), W0 = at(h.ha), l1 = S0.distanceTo(E0), l2 = E0.distanceTo(W0), W = h.cur.clone().applyQuaternion(A.quaternion).add(A.position);
      // Main vide en chemin : elle passe par-dessus les parois, et jamais juste devant les yeux
      const b = this.b, take = b.hand && !b.hand.go && /^hold/.test(h.key), free = !h.on || take || /^(rest|ck|plug|usb|off|panel)|P$/.test(h.key); let up = 0; if (free && h.s < 1) { for (const q of [W, W.clone().add(at(h.fingers[1][0]).sub(W0))]) up = Math.max(up,this.sink(q,.03)); if (h.on && /^(rest|panel)/.test(h.key)) { const T = h.pos.clone().applyQuaternion(A.quaternion).add(A.position), D = Math.hypot(T.x-W.x,T.z-W.z); /* elle voit venir la paroi : montée en la touchant, elle passait sous la vitre */ if (D > .05) for (const s of [.06,.12,.18]) if (s < D) up = Math.max(up,this.sink(W.clone().lerp(T,s/D),.04)); } } up *= Math.min(1,(1-h.s)*5);
      const lift = this.lift[side] = (this.lift[side]||0)+(up-(this.lift[side]||0))*(1-Math.exp(-dt*14)); W.y += lift; if (h.key==='plug' && b.plugDir) W.y += .13*Math.sin(Math.PI*Math.min(1,h.s)); /* elle passe franchement par-dessus la carte graphique avant de descendre */ if (free || h.key==='drive' && h.s < 1) { const near = C.clone().sub(W).dot(Z); if (near < .42) W.addScaledVector(Z,-(.42-near)*Math.min(1,(1-h.s)*5)); }
      const r = W.clone().sub(C), d = Math.max(.12,-r.dot(Z)), wx = r.dot(X), ds = Math.min(.8,Math.max(.16,d*.8));
      // Toujours sous le bord de l'image, mais plus près de l'œil s'il le faut pour rester au-dessus des parois : sinon le coude se lève au milieu de l'écran, énorme
      const top = this.b.v.position.y+HIGH_SHOULDER, high = Math.max(.42,(C.y-Y.y*EDGE-top)/(Y.y*t+Z.y)), sx = e*Math.max(.1,Math.min(.34,.2+.45*e*wx)), dz = Math.min(ds,high), S = local(sx,-(dz*t+EDGE),dz);
      const want = h.key==='plug' && this.b.plugDir ? this.b.plugDir : this.way(W,S,l2,this.dir[side],e,C,at(h.fingers[1][0]).sub(W0).normalize(), { x:X, y:Y, f:V().copy(Z).negate(), t }, h.key==='drive' || h.key==='plug' || b.hand?.slot==='ssd'), dir = this.dir[side] = this.dir[side] ? this.dir[side].lerp(want,1-Math.exp(-dt*16)).normalize() : want.clone();
      const E = W.clone().addScaledVector(dir,l2), back = S.clone().sub(E), L = back.length(); if (L < l1) S.copy(E).addScaledVector(back.divideScalar(L),l1); // bras trop long : l'épaule recule encore, toujours hors de l'image
      this.pose(h, S0.lerp(S,this.k), E0.lerp(E,this.k), W0.lerp(W,this.k), l1);
    }
  }
  pose(h, S, E, W, l1) {
    const hq = h.ha.getWorldQuaternion(Q()), f = at(h.fingers[1][0]).sub(at(h.ha)).normalize(), P = f.clone().multiplyScalar(.085);
    const set = (o,q) => { o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(q)); o.updateMatrixWorld(true); }, spin = (o,q) => set(o,q.multiply(o.getWorldQuaternion(Q()))), aim = (o,a,b) => spin(o,Q().setFromUnitVectors(a.normalize(),b.normalize()));
    // Poignet trop plié : la main tourne autour de ce qu'elle tient
    const arm = W.clone().sub(E).normalize(), bend = f.angleTo(arm); if (bend > BEND) { const ax = V().crossVectors(f,arm).normalize(), R = Q().setFromAxisAngle(ax,bend-BEND); hq.premultiply(R); W = W.clone().add(P).sub(P.clone().applyQuaternion(R)); }
    const c = h.up.parent; c.position.copy(c.parent.worldToLocal(at(c).add(S).sub(at(h.up)))); c.updateMatrixWorld(true);
    aim(h.up, at(h.fo).sub(at(h.up)), E.clone().sub(S)); const long = E.distanceTo(S)/l1; if (Math.abs(long-1) > .01) { h.fo.position.multiplyScalar(long); h.fo.updateMatrixWorld(true); } // seule la partie cachée du bras s'allonge
    aim(h.fo, at(h.ha).sub(at(h.fo)), W.clone().sub(at(h.fo)));
    const roll = () => { const fa = at(h.ha).sub(at(h.fo)).normalize(), d = hq.clone().multiply(h.ha.getWorldQuaternion(Q()).invert()), tw = 2*Math.atan2(d.x*fa.x+d.y*fa.y+d.z*fa.z,d.w); return [fa, Math.atan2(Math.sin(tw),Math.cos(tw))]; };
    // Torsion partagée entre l'épaule (cachée), le coude et le poignet : toute au poignet, la manche s'essorait et la peau passait au travers
    let [fa,tw] = roll(); const over = Math.abs(tw)-1.1; if (over > 0) { const ua = at(h.fo).sub(at(h.up)).normalize(); spin(h.up,Q().setFromAxisAngle(ua,Math.sign(tw)*Math.min(1.2,over*.8))); aim(h.fo, at(h.ha).sub(at(h.fo)), W.clone().sub(at(h.fo))); [fa,tw] = roll(); }
    spin(h.fo,Q().setFromAxisAngle(fa,Math.sign(tw)*Math.max(Math.abs(tw)*.5,Math.abs(tw)-.6))); set(h.ha,hq);
  }
}
