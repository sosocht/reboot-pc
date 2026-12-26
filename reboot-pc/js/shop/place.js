// Pose des meubles : un fantôme suit le regard, vert si ça passe, rouge avec la raison sinon.
// r = nombre de quarts de tour, la face avant regarde (sin(r·π/2), cos(r·π/2)).
import { mille } from '../data/money.js';
import { scrap } from '../core/assets.js';
import * as THREE from 'three';
import { decorModel, fillSlots, powerDecor } from '../world/decor3d.js';
import { DECOR } from '../data/decor.js';
import { tween, ease } from '../core/tween.js';
import { sfx } from '../core/audio.js';
import * as O from './orders.js';
import { WALL } from '../world/dreamwall.js';

const Q = Math.PI/2, snap = v => Math.round(v*10)/10, mod = r => ((r%4)+4)%4, clamp = (v,a,b) => Math.max(a,Math.min(b,v)), eur = n => `${mille(n)} €`;
const TALL = { stand_goods:1.68, stand_wall:2.1, table_pc:.81, setup_game:1.3, plant:1.05, cactus:.6, sofa:.9, lamp:1.75, arcade:1.9, rug:.02, poster_gpu:.84, poster_race:.84, neon_sign:.54 };
const ENTRY = [-.6,2.9], R_PASS = 'Bloque le passage', R_BUSY = 'Il y a déjà quelque chose';
// Places à laisser libres : [x0,z0,x1,z1, raison, condition, à partir de quelle hauteur]
const ZONES = [
  [-1.4,1.4,.2,3.5, R_PASS], [.95,.55,1.9,1.75, 'Place du client'], [2.5,.55,3.45,2.1, 'Ta place au comptoir'],
  [-2.1,-2.65,.95,-1.75, 'Laisse l’établi libre'], [2.2,-3.5,3.7,-2.1, 'Place du technicien'], [2.95,-2.8,3.75,-.2, 'Laisse l’étagère libre'],
  [-3.86,-3.0,-3.0,-.35, 'Laisse le stock libre'], [3.45,1.45,4.5,2.35, 'Place du disjoncteur'], [-3.68,-.15,-2.95,1.15, 'Laisse les boîtiers'],
  [3.35,-.05,4.5,1.45, 'Laisse l’étagère libre', s => s.up.shelf_wip],
  [-2.2,2.1,-1.3,2.95, 'Place des livraisons'], [-3.17,2.9,-2.73,3.36, R_BUSY, s => !s.up.clean], [-5.4,1.35,-3.7,3.2, 'Bloque le passage', s => s.up.showroom], [1.7,2.15,3.5,2.75, 'Laisse la vitrine libre', s => s.use.front],
  [-2.55,-2.0,-1.35,-1.4, 'Laisse l’établi libre'], // on y pose un PC le temps d'un échange
  // décor sans obstacle que les meubles traversaient : jerrican, coin du fond, rebord de fenêtre, lampe de l'établi, cadres des PC de rêve
  [3.22,-.18,3.52,.12, R_BUSY, s => !s.up.clean], [-4.5,-3.5,-4.28,-3.3, R_BUSY, s => !s.up.clean, .2], [2,3.33,3.8,3.5, R_BUSY, s => !s.use.front, 1.15], [-2.15,-3.3,-2,-2.9, R_BUSY, null, .85], [3.6,WALL.z0,4.5,WALL.z1, 'Cache tes PC de rêve', null, WALL.y0],
];
const FRONT = D => D.pc ? .78 : .72; // là où l'on se tient pour exposer un PC ou servir un présentoir
// Point [x,z] trop près d'un rectangle au sol
const close = (p, b, m=.2) => p[0] > b.x0-m && p[0] < b.x1+m && p[1] > b.z0-m && p[1] < b.z1+m;
// Ce qui occupe déjà les murs : [mur, début, fin, bas, haut, condition]
const BUSY = [
  ['back',-1.72,.22,1.25,2.16], ['back',.46,.78,2.04,2.36], ['back',-2,.7,.9,1.35], ['back',.9,1.75,0,.8], ['back',1.9,4.35,0,1.9, s => !s.up.clean], ['back',.75,1.35,1.3,1.95, s => !s.up.clean],
  ['right',-2.76,-.24,0,2.8], ['right',1.62,2.26,1.1,3.2], ['right',WALL.z0,WALL.z1,WALL.y0,WALL.y1], ['left',-3.05,-1,0,2.35], ['left',1.55,2.25,1.3,2.2, s => !s.up.clean && !s.up.showroom], ['left',1.2,3.3,0,2.75, s => s.up.showroom, 'C’est le passage du showroom'], ['part',1.2,3.3,0,2.75, null, 'C’est le passage du showroom'],
  ['right',0,1.44,0,1.2, s => s.up.shelf_wip],
  ['front',-2.2,1,0,3], ['front',2,3.8,1.1,2.5], ['back',-4.55,-4.25,0,2.4, s => !s.up.clean], ['right',2.8,3.08,1.2,2.7, s => !s.up.clean],
];
const WALLS = s => [
  { key:'back', axis:'z', at:-3.5, r:0, a:-4.5, b:4.5 }, { key:'right', axis:'x', at:4.5, r:3, a:-3.5, b:3.5 }, { key:'front', axis:'z', at:3.5, r:2, a:-4.5, b:4.5, glass:!!s.use.front },
  ...(s.up.showroom ? [{ key:'sback', axis:'z', at:-3.5, r:0, a:-11.1, b:-4.7 }, { key:'sleft', axis:'x', at:-11.1, r:1, a:-3.5, b:3.5 }, { key:'part', axis:'x', at:-4.7, r:3, a:-3.5, b:3.5 }] : []),
  { key:'left', axis:'x', at:-4.5, r:1, a:-3.5, b:3.5 },
];
// Une affiche posée avant l'arrivée des PC de rêve : on la décroche et on la rembourse
export function clearWall(s) {
  O.tidyOwners(s); // appelé au chargement : chaque PC retrouve son propriétaire
  for (const d of [...s.deco]) { const D = DECOR[d.id]; if (!D?.wall || d.r!==3 || Math.abs(d.x-WALL.x)>.1 || d.z-D.w/2 > WALL.z1 || d.z+D.w/2 < WALL.z0 || D.y-TALL[d.id]/2 > WALL.y1) continue; s.deco.splice(s.deco.indexOf(d),1); s.money += D.price; s.book.in += D.price; s.book.list.unshift({ l:`Décroché : ${D.name}`, n:D.price, k:'deco' }); s.book.list.length = Math.min(s.book.list.length,40); }
}
// Un meuble là où se monte l'étagère des PC à finir (sous les PC de rêve)
export const wipBusy = s => s.deco.some(d => { const D = DECOR[d.id]; if (!D || D.flat) return false; if (D.wall) return d.r===3 && Math.abs(d.x-WALL.x) < .1 && d.z+D.w/2 > 0 && d.z-D.w/2 < 1.44 && D.y-TALL[d.id]/2 < 1.2; return hit(footprint(d.id,d.x,d.z,d.r),{ x0:3.35, x1:4.5, z0:-.05, z1:1.45 }); });
// Rectangle au sol d'un meuble
export function footprint(id, x, z, r) { const D = DECOR[id], w = mod(r)%2 ? D.d : D.w, d = mod(r)%2 ? D.w : D.d; return { x0:x-w/2, x1:x+w/2, z0:z-d/2, z1:z+d/2 }; }
// Obstacles réels : le poste gaming est un bureau et un fauteuil, pas un bloc plein (on butait dans le vide aux deux coins de devant)
const volumes = d => d.id!=='setup_game' ? [footprint(d.id,d.x,d.z,d.r)] : [[-.8,.8,-.65,.1],[-.33,.37,.1,.65]].map(([a,b,p,q]) => { const s = Math.round(Math.sin(d.r*Q)), c = Math.round(Math.cos(d.r*Q)), X = [a*c+p*s,b*c+q*s], Z = [p*c-a*s,q*c-b*s]; return { x0:d.x+Math.min(...X), x1:d.x+Math.max(...X), z0:d.z+Math.min(...Z), z1:d.z+Math.max(...Z) }; });
const hit = (a, b, e=.005) => a.x0 < b.x1-e && a.x1 > b.x0+e && a.z0 < b.z1-e && a.z1 > b.z0+e;
const box3 = (f, h) => new THREE.Box3(new THREE.Vector3(f.x0,0,f.z0), new THREE.Vector3(f.x1,h,f.z1));
const front = (d, k) => [d.x+Math.sin(d.r*Q)*k, d.z+Math.cos(d.r*Q)*k];

export class Placer {
  constructor(g) {
    this.g = g; this.cur = null; this.on = null; g.decoViews ??= {};
    // deux vraies lumières, pas plus : lampadaire et néon (toujours présentes pour ne pas recompiler les matières)
    this.lamps = [0,1].map(() => { const l = new THREE.PointLight('#ffffff', 0, 4, 1.6); g.scene.add(l); return l; });
    this.ray = new THREE.Vector3(); this.bar();
    addEventListener('wheel', e => { if (!this.cur || Math.abs(e.deltaY) < 4 || performance.now()-(this.wt||0) < 180) return; this.wt = performance.now(); this.rotate(e.deltaY > 0 ? 1 : -1); }, { passive:true });
  }
  get active() { return !!this.cur; }
  bar() {
    const b = this.el = document.createElement('div'); b.id = 'placeBar'; b.className = 'glass pop'; b.hidden = true;
    b.innerHTML = '<div class="pbHead"><b></b><span></span></div><p class="fit" role="status"></p><div class="pbBtns"><button type="button" data-k="rotate">Tourner<kbd>R</kbd><kbd>Molette</kbd></button><button type="button" data-k="confirm" class="main">Poser<kbd>E</kbd><kbd>Clic</kbd></button><button type="button" data-k="store"><span></span><kbd>X</kbd></button><button type="button" data-k="cancel" class="x" aria-label="Annuler la pose (Échap)">Annuler</button><kbd class="pbEsc">Échap</kbd></div>';
    b.querySelectorAll('button').forEach(x => x.onclick = () => { x.blur(); this[x.dataset.k](); }); document.body.append(b);
    [this.elName, this.elPrice] = b.querySelectorAll('.pbHead > *'); this.elWhy = b.querySelector('p'); this.elStore = b.querySelector('[data-k=store]'); this.elPut = b.querySelector('[data-k=confirm]');
  }
  start(id, existing=null) {
    const D = DECOR[id], g = this.g; if (!D || g.bench?.active || existing && performance.now()-(this.placedAt||0) < 600) return; /* un double appui reprenait le meuble qu'on venait de poser */ if (this.cur) this.cancel();
    const c = this.cur = { id, D, old:existing, r:existing?.r ?? 0, manual:!!existing, x:existing?.x ?? 0, z:existing?.z ?? 0, why:'', wall:null };
    if (existing) { const v = g.decoViews[existing.uid]; if (v) v.visible = false; this.dropColliders(existing.uid); g.shop.nav.refresh(); if (id==='lamp' || id==='neon_sign') this.power(g.state.power); }
    // fantôme : le modèle en aplat translucide + son empreinte
    const mat = this.ghostMat = new THREE.MeshStandardMaterial({ transparent:true, opacity:.55, roughness:.6 }), flat = this.flatMat = new THREE.MeshBasicMaterial({ transparent:true, opacity:.28, depthWrite:false }), line = this.lineMat = new THREE.LineBasicMaterial();
    const o = c.ghost = new THREE.Group(), m = decorModel(id); m.traverse(x => { if (!x.isMesh) return; if (x.material.blending===THREE.AdditiveBlending) x.visible = false; x.material = mat; x.castShadow = x.receiveShadow = false; }); o.add(m);
    const pg = D.wall ? new THREE.PlaneGeometry(D.w+.06,TALL[id]+.06) : new THREE.PlaneGeometry(D.w,D.d).rotateX(-Q), p = new THREE.Mesh(pg,flat), e = new THREE.LineSegments(new THREE.EdgesGeometry(pg),line);
    for (const x of [p,e]) { x.position.set(0, D.wall?0:.012, D.wall?.004:0); o.add(x); }
    if (!D.wall && !D.flat) { const s = new THREE.Shape(); s.moveTo(-.09,0); s.lineTo(.09,0); s.lineTo(0,-.11); const a = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Q),flat); a.position.set(0,.014,D.d/2+.05); o.add(a); }
    const pcv = existing && g.pcs?.['d'+existing.uid]; if (pcv) { const k = pcv.clone(); k.position.set(0,pcv.position.y,0); k.rotation.set(0,pcv.rotation.y-existing.r*Q,0); k.traverse(x => { if (x.isMesh) { x.material = mat; x.castShadow = x.receiveShadow = false; } }); o.add(k); c.pcv = pcv; pcv.visible = false; } /* le PC exposé part avec sa table : il restait suspendu en l’air */
    g.scene.add(o); this.base = null; this.key_ = '';
    g.mode = 'place'; g.input.world = true; if (!g.input.touch) g.input.lock(); g.ui.prompt?.(null); g.ui.dot?.(null); g.ui.way?.(null); g.ui.hush?.();
    const s = g.state; this.elName.textContent = D.name; this.elPrice.textContent = existing ? 'Déplacement' : eur(D.price); this.elPrice.className = existing ? 'muted' : 'price'; this.elPut.firstChild.textContent = 'Poser';
    this.elStore.hidden = !existing; this.el.querySelector('[data-k=rotate]').hidden = !!D.wall; /* au mur, rien à tourner */ this.sell(false);
    this.el.classList.toggle('touch', !!g.input.touch); this.el.hidden = false; this.money = s.money; this.update(0);
  }
  // La cloison du showroom entre deux points, hors de son ouverture : l'endroit où la ligne la touche, sinon null
  cloison(x0, z0, x1, z1) { if (!this.g.state.up.showroom || (x0 < -4.6) === (x1 < -4.6)) return null; const z = z0+(z1-z0)*(-4.6-x0)/(x1-x0); return z > 1.25 && z < 3.25 ? null : [x0 < -4.6 ? -4.71 : -4.49,z]; }
  // Point visé. Au sol : rayon du centre de l'écran, à 5 m au plus. Au mur : mur le plus proche dans la direction du regard.
  aim() {
    const c = this.cur, g = this.g, s = g.state, cam = g.camera, o = cam.position, d = cam.getWorldDirection(this.ray), p = g.player.pos, D = c.D;
    if (D.wall) {
      let best = null, bt = 1e9;
      for (const w of WALLS(s)) { const dv = d[w.axis]; if (Math.abs(dv) < 1e-3) continue; const t = (w.at-o[w.axis])/dv, along = w.axis==='z' ? o.x+d.x*t : o.z+d.z*t, into = w.r===0||w.r===1 ? dv<0 : dv>0; if (!into || t<0 || t>=bt || along<w.a-.05 || along>w.b+.05) continue; best = w; bt = t; }
      if (!best) return; const along = clamp(snap(best.axis==='z' ? o.x+d.x*bt : o.z+d.z*bt), best.a+D.w/2, best.b-D.w/2), out = best.at + (best.r===0||best.r===1 ? .004 : -.004);
      c.wall = best; c.r = best.r; c.x = best.axis==='z' ? along : out; c.z = best.axis==='z' ? out : along; c.far = Math.hypot(c.x-p.x,c.z-p.z) > 5.2; return;
    }
    const hl = Math.hypot(d.x,d.z) || 1e-4; let x, z;
    if (d.y < -.03) { const t = -o.y/d.y; x = o.x+d.x*t; z = o.z+d.z*t; } else { x = p.x+d.x/hl*3; z = p.z+d.z/hl*3; }
    const dist = Math.hypot(x-p.x,z-p.z); if (dist > 5) { x = p.x+(x-p.x)*5/dist; z = p.z+(z-p.z)*5/dist; }
    if (c.old) { const G = c.grip ??= [x,z,c.old.x-x,c.old.z-z], k = Math.max(0,1-Math.hypot(x-G[0],z-G[1])/1.5); x += G[2]*k; z += G[3]*k; } /* repris là où il est : visé par le dessus, il sautait d’un mètre derrière */
    const mur = this.cloison(p.x,p.z,x,z); if (mur) [x,z] = mur; /* visé à travers la cloison, le meuble passait dans l'autre pièce sans qu'on le voie, et « Poser » l'y achetait */
    // face au joueur tant qu'il n'a pas tourné ; dos au mur quand on le colle
    if (!c.manual) c.r = mod(Math.round(Math.atan2(p.x-x,p.z-z)/Q));
    const room = s.up.showroom && x < -4.6 ? [-11.1,-4.7] : [-4.5,4.5];
    for (let pass=0; pass<2; pass++) {
      const w = c.r%2 ? D.d : D.w, dp = c.r%2 ? D.w : D.d, cx = clamp(snap(x), room[0]+w/2, room[1]-w/2), cz = clamp(snap(z), -3.5+dp/2, 3.44-dp/2);
      c.x = cx; c.z = cz; if (c.manual || D.flat || pass) break;
      const r = cz-dp/2 < -3.38 ? 0 : cx-w/2 < room[0]+.12 ? 1 : cx+w/2 > room[1]-.12 ? 3 : cz+dp/2 > 3.32 ? 2 : null; if (r===null || r===c.r) break; c.r = r;
    }
    c.far = false;
  }
  // Toutes les raisons de refuser, dans l'ordre. null = c'est bon.
  reason(id, x, z, r, old=null) {
    const g = this.g, s = g.state, D = DECOR[id], uid = old?.uid;
    if (D.wall) return this.wallReason(id, x, z, r, uid);
    const f = footprint(id,x,z,r), inside = R => f.x0 >= R[0]-.01 && f.x1 <= R[1]+.01 && f.z0 >= -3.51 && f.z1 <= 3.45;
    if (!inside([-4.5,4.5]) && !(s.up.showroom && inside([-11.1,-4.7]))) return 'Trop près du mur';
    const others = s.deco.filter(d => d.uid!==uid && DECOR[d.id] && !DECOR[d.id].wall);
    if (D.flat) return others.some(d => DECOR[d.id].flat && hit(f,footprint(d.id,d.x,d.z,d.r))) ? R_BUSY : null;
    for (const [x0,z0,x1,z1,why,cond,h] of ZONES) if ((!cond || cond(s)) && (!h || TALL[id] > h) && hit(f,{ x0,z0,x1,z1 },.01)) return why;
    if (others.some(d => !DECOR[d.id].flat && hit(f,footprint(d.id,d.x,d.z,d.r)))) return R_BUSY;
    for (const c of g.garage.colliders) { if (c.off || c.deco!=null || c.min.y > 1.2) continue; if (hit(f,{ x0:c.min.x, x1:c.max.x, z0:c.min.z, z1:c.max.z })) return R_BUSY; }
    // ni à travers une affiche ou un néon accroché au mur
    if (s.deco.some(d => { const E = DECOR[d.id]; if (!E?.wall || d.uid===uid || TALL[id] <= E.y-TALL[d.id]/2+.05) return false; const [a0,a1,at,v,b0,b1] = d.r%2 ? [f.x0,f.x1,d.x,d.z,f.z0,f.z1] : [f.z0,f.z1,d.z,d.x,f.x0,f.x1]; return (d.r<2 ? a1 > at : a0 < at) && Math.min(Math.abs(a0-at),Math.abs(a1-at)) < .25 && b0 < v+E.w/2 && b1 > v-E.w/2; })) return R_BUSY;
    const p = g.player.pos, near = (q,m) => q.x > f.x0-m && q.x < f.x1+m && q.z > f.z0-m && q.z < f.z1+m;
    if (near(p,.28)) return 'Recule un peu';
    const folk = [...(g.shop.people||[]),...(g.shop.team?.people||[])];
    if (folk.some(q => q.pos && near(q.pos,.25))) return 'Quelqu’un est juste là';
    if (folk.some(q => q.goal && near({ x:q.goal[0], z:q.goal[1] },.25))) return 'Quelqu’un arrive par là';
    // Devant une table ou un présentoir, il faut pouvoir se tenir debout (le mien et ceux déjà posés)
    if (others.some(d => (DECOR[d.id].pc || DECOR[d.id].slots) && close(front(d,FRONT(DECOR[d.id])),f))) return 'Laisse la place devant';
    if (D.pc || D.slots) { const q = front({ x,z,r },FRONT(D)), out = q[1] < -3.3 || q[1] > 3.25 || q[0] > 4.3 || q[0] < (s.up.showroom?-10.9:-4.3); if (out || others.some(d => !DECOR[d.id].flat && close(q,footprint(d.id,d.x,d.z,d.r))) || g.garage.colliders.some(c => !c.off && c.deco==null && c.min.y <= 1.2 && close(q,{ x0:c.min.x, x1:c.max.x, z0:c.min.z, z1:c.max.z }))) return 'Pas de place devant'; }
    return this.blocks(id,x,z,r,uid);
  }
  wallReason(id, x, z, r, uid) {
    const s = this.g.state, D = DECOR[id], w = this.cur?.wall?.r===r && this.cur.id===id ? this.cur.wall : WALLS(s).find(v => v.r===r && Math.abs((v.axis==='z'?z:x)-v.at) < .05 && (v.axis==='z'?x:z) >= v.a-.01 && (v.axis==='z'?x:z) <= v.b+.01);
    if (!w) return 'Vise un mur'; if (w.glass) return 'C’est une vitre';
    const at = w.axis==='z' ? x : z, a0 = at-D.w/2, a1 = at+D.w/2, y0 = D.y-TALL[id]/2, y1 = D.y+TALL[id]/2;
    const pris = BUSY.find(([k,a,b,lo,hi,cond]) => k===w.key && (!cond || cond(s)) && a0 < b && a1 > a && y0 < hi && y1 > lo); if (pris) return pris[6] || R_BUSY;
    for (const d of s.deco) { const E = DECOR[d.id]; if (!E || d.uid===uid || E.flat) continue;
      if (E.wall) { if (d.r===r && Math.abs((w.axis==='z'?d.z:d.x)-(w.axis==='z'?z:x)) < .05 && a0 < (w.axis==='z'?d.x:d.z)+E.w/2 && a1 > (w.axis==='z'?d.x:d.z)-E.w/2 && y0 < E.y+TALL[d.id]/2 && y1 > E.y-TALL[d.id]/2) return R_BUSY; continue; }
      const f = footprint(d.id,d.x,d.z,d.r), gap = w.axis==='z' ? Math.min(Math.abs(f.z0-w.at),Math.abs(f.z1-w.at)) : Math.min(Math.abs(f.x0-w.at),Math.abs(f.x1-w.at)), [b0,b1] = w.axis==='z' ? [f.x0,f.x1] : [f.z0,f.z1];
      const room = w.r===0 ? f.z1 > w.at : w.r===2 ? f.z0 < w.at : w.r===1 ? f.x1 > w.at : f.x0 < w.at;
      if (room && gap < .25 && TALL[d.id] > y0+.05 && a0 < b1 && a1 > b0) return R_BUSY; }
    return null;
  }
  // Les clients et toi devez toujours pouvoir passer : entrée → comptoir, établi, étagère, présentoirs
  targets(uid) {
    const g = this.g, s = g.state, L = [[1.42,1.3],[-1.03,-2.42],[3.42,-1.24],[g.player.pos.x,g.player.pos.z]];
    if (s.use.front) L.push([2.1,2.38],[3.1,2.38]); for (const d of s.deco) { const E = DECOR[d.id]; if (E && d.uid!==uid && (E.slots || E.pc)) L.push(front(d,E.pc?.78:.72)); } return L;
  }
  reach([x,z]) { const n = this.g.shop.nav, a = n.cell(x,z), b = n.near(x,z); return !!b && Math.hypot(a[0]-b[0],a[1]-b[1]) <= 2.3 && !!n.path(ENTRY[0],ENTRY[1],x,z); }
  blocks(id, x, z, r, uid) {
    const nav = this.g.shop.nav, D = DECOR[id], T = this.targets(uid), before = nav.extra;
    nav.extra = []; nav.refresh(); const ok = T.filter(t => this.reach(t));
    const b = box3(footprint(id,x,z,r), TALL[id]); nav.extra = [b]; nav.refresh();
    let why = ok.some(t => !this.reach(t)) ? R_PASS : null;
    if (!why && (D.slots || D.pc) && !this.reach(front({ x,z,r },D.pc?.78:.72))) why = 'Les clients ne pourraient pas approcher';
    nav.extra = before; nav.refresh(); return why;
  }
  update(dt) {
    const c = this.cur; if (!c) return; const g = this.g; if (g.mode !== 'place') return this.cancel(); if (this.sure && performance.now()-this.sureAt > 4000) this.sell(false); /* « Confirmer » restait armé : un X donné bien plus tard vendait le meuble d'un coup */
    this.aim();
    // on ne recalcule que quand quelque chose a bougé
    const p = g.player.pos, key = `${c.x.toFixed(2)},${c.z.toFixed(2)},${c.r},${c.far},${g.state.money},${p.x.toFixed(1)},${p.z.toFixed(1)}`; this.tk = (this.tk||0)+dt;
    if (key !== this.key_ || this.tk > .5) { this.key_ = key; this.tk = 0; c.why = this.why(); this.paint(); }
    c.ghost.position.set(c.x, c.D.wall ? c.D.y : 0, c.z); c.ghost.rotation.y = c.r*Q;
  }
  why() { const c = this.cur, s = this.g.state; if (c.far) return 'Trop loin'; const w = this.reason(c.id,c.x,c.z,c.r,c.old); if (w) return w; return !c.old && s.money < c.D.price ? `Il te manque ${eur(c.D.price-s.money)}` : null; }
  paint() {
    const why = this.cur.why, col = why ? '#ff3b2a' : '#27d86a'; this.ghostMat.color.set(col); this.ghostMat.emissive.set(col).multiplyScalar(.35); this.flatMat.color.set(col); this.lineMat.color.set(col);
    this.elWhy.textContent = why || 'Tu peux poser'; this.elWhy.classList.toggle('bad', !!why); this.el.classList.toggle('bad', !!why); this.elPut.setAttribute('aria-disabled', !!why);
    if (this.told && this.told !== why) { this.told = null; this.g.ui.hush(); } // le refus affiché en haut ne survit pas à sa raison
  }
  key(code) {
    if (!this.cur) return false;
    if (code==='KeyR') this.rotate(); else if (code==='KeyE' || code==='Enter' || code==='NumpadEnter') this.confirm(); else if (code==='Escape') this.cancel(); else if (code==='KeyX' || code==='Delete') this.store(); else return false;
    return true;
  }
  // Libellé du bouton de revente ; « sure » = un premier appui a été fait, le second revend
  sell(sure) { const c = this.cur, n = eur(Math.round(c.D.price/2)); this.sure = sure; this.sureAt = performance.now(); this.elStore.classList.toggle('danger', sure); this.elStore.firstElementChild.textContent = sure ? `Confirmer : +${n}` : `Revendre ${n}`; }
  rotate(k=1) { const c = this.cur; if (!c) return; if (this.sure) this.sell(false); if (c.D.wall) return this.g.ui.say('Il suit le mur.'); c.manual = true; c.r = mod(c.r+k); sfx.tap(); this.update(0); }
  confirm() {
    const c = this.cur; if (!c) return; this.key_ = ''; this.update(0); if (c.why) { sfx.no(); this.g.ui.say(c.why+'.','bad'); this.told = c.why; return; }
    const g = this.g, s = g.state, D = c.D; let d = c.old;
    if (d) Object.assign(d, { x:c.x, z:c.z, r:c.r });
    else { O.pay(s, D.price, D.name, 'deco'); d = { uid:s.nid++, id:c.id, x:c.x, z:c.z, r:c.r, charm:D.charm||0 }; if (D.slots) d.items = Array(D.slots).fill(null); s.deco.push(d); }
    this.end(); this.placedAt = performance.now(); this.sync(); this.drop(d); this.reroute(); sfx.put(); g.saveNow(); g.goals();
  }
  // Ranger : le meuble est repris à moitié prix, les articles retournent en réserve
  store() {
    const c = this.cur; if (!c) return; if (!c.old) return this.cancel(); const g = this.g, s = g.state, d = c.old;
    if (d.pc) { sfx.no(); return g.ui.say('Reprends d’abord le PC exposé.','bad'); }
    if (!this.sure) { sfx.tap(); return this.sell(true); } // la revente perd la moitié du prix : jamais sur un seul appui
    const back = (d.items||[]).filter(Boolean).length; for (const id of d.items||[]) if (id) s.goods[id] = (s.goods[id]||0)+1;
    d.items?.fill(null); // un client devant ce présentoir ne doit plus rien y prendre
    const n = Math.round(c.D.price/2); s.deco.splice(s.deco.indexOf(d),1); s.money += n; s.book.in += n; s.book.list.unshift({ l:`Revente : ${c.D.name}`, n, k:'deco' }); s.book.list.length = Math.min(s.book.list.length,40);
    this.end(); this.sync(); sfx.cash?.(); g.ui.say(`Revente : ${c.D.name}, +${eur(n)}.${back ? ` ${back} article${back>1?'s':''} de retour en réserve.` : ''}`,'tip'); g.saveNow(); g.goals();
  }
  reroute() { const sh = this.g.shop; for (const q of [...sh.people,...sh.team.people]) { const e = q.path?.at(-1); if (!e || e[1] > 3.3 || q.pos.z > 3.3) continue; const L = sh.nav.path(q.pos.x,q.pos.z,e[0],e[1]); if (L) q.path = L; } }
  // Des travaux ont changé la pièce : un meuble resté dans une vitre, une banquette ou le passage du showroom est repris et remboursé
  tidy() {
    const g = this.g, s = g.state, gone = [];
    for (const d of [...s.deco]) { const D = DECOR[d.id]; if (!D || d.pc || D.flat) continue; const f = footprint(d.id,d.x,d.z,d.r);
      const bad = !D.wall && TALL[d.id] > WALL.y0 && hit(f,{ x0:3.6, x1:4.5, z0:WALL.z0, z1:WALL.z1 },.01) /* posé avant que la place des cadres soit gardée */ || (D.wall ? s.use.front && d.r===2 && d.z > 3.4 || s.up.showroom && d.r===1 && Math.abs(d.x+4.5) < .05 && f.z0 < 3.25 && f.z1 > 1.25
        : s.use.front && hit(f,{ x0:1.44, x1:3.78, z0:2.8, z1:3.5 }) || s.up.showroom && hit(f,{ x0:-5.4, x1:-3.7, z0:1.35, z1:3.2 },.01));
      if (!bad) continue; for (const id of d.items||[]) if (id) s.goods[id] = (s.goods[id]||0)+1; d.items?.fill(null);
      s.deco.splice(s.deco.indexOf(d),1); s.money += D.price; s.book.in += D.price; s.book.list.unshift({ l:`Repris : ${D.name}`, n:D.price, k:'deco' }); s.book.list.length = Math.min(s.book.list.length,40); gone.push(D.name); }
    if (gone.length) g.ui.say(`Place dégagée. Remboursé : ${gone.join(', ')}.`,'tip');
  }
  cancel() { if (!this.cur) return; const old = this.cur.old; this.end(); if (old) this.sync(); }
  end() {
    const c = this.cur, g = this.g; this.cur = null; this.el.hidden = true; if (this.told) { this.told = null; g.ui.hush(); } c.ghost.removeFromParent(); if (c.pcv) c.pcv.visible = true;
    for (const m of [this.ghostMat,this.flatMat,this.lineMat]) m.dispose();
    if (g.mode==='place') g.mode = 'world';
  }
  dropColliders(uid=null) { const L = this.g.garage.colliders; for (let i=L.length-1;i>=0;i--) if (L[i].deco!=null && (uid===null || L[i].deco===uid)) L.splice(i,1); }
  // Recrée les meubles visibles, leurs obstacles, leurs articles et leurs lumières à partir de l'état
  sync() {
    if (this.cur) this.end(); const g = this.g, s = g.state; this.tidy();
    Object.values(g.decoViews||{}).forEach(scrap); g.decoViews = {}; this.dropColliders();
    const tick = () => { if (g.state.power !== this.on) this.power(g.state.power); };
    for (const d of s.deco) { const D = DECOR[d.id]; if (!D) continue; const v = decorModel(d.id); v.position.set(d.x, D.wall ? D.y : 0, d.z); v.rotation.y = d.r*Q; v.traverse(o => { if (o.isMesh) o.onBeforeRender = tick; }); g.scene.add(v); g.decoViews[d.uid] = v;
      if (D.slots) fillSlots(v, d, id => g.goodsPic(id));
      if (!D.wall && !D.flat) for (const f of volumes(d)) { const c = box3(f, TALL[d.id]); c.deco = d.uid; if (TALL[d.id] < 1) c.low = true; g.garage.colliders.push(c); } }
    this.power(s.power); g.shop?.nav.refresh(); g.syncPCs?.();
  }
  power(on) {
    this.on = on; powerDecor(on); const L = this.g.state.deco.filter(d => d!==this.cur?.old && (d.id==='lamp' || d.id==='neon_sign')) /* en déplacement : sa lumière restait à l'ancienne place, sans lampe */.sort((a,b) => (a.id==='neon_sign')-(b.id==='neon_sign'));
    this.lamps.forEach((l,i) => { const d = L[i]; if (!d) { l.intensity = 0; return; } const neon = d.id==='neon_sign', [x,z] = front(d, neon?.3:0); l.position.set(x, neon ? DECOR.neon_sign.y-.42 : 1.52, z); l.color.set(neon ? '#ff2d63' : '#ffc98a'); l.intensity = on ? (neon ? .7 : 1.7) : 0; });
  }
  // Petite chute, rebond et poussière
  drop(d) {
    const v = this.g.decoViews[d.uid], D = DECOR[d.id]; if (!v) return;
    if (D.wall) { const [x,z] = front(d,.16); tween(260, k => v.position.set(x+(d.x-x)*k, D.y, z+(d.z-z)*k), ease.in); return; }
    const pk = 'd'+d.uid, pv = this.g.pcs?.[pk], py = pv?.position.y, avec = y => { if (pv && this.g.pcs[pk]===pv) pv.position.y = py+y; }; if (pv?.userData.expo) pv.userData.expo.home = pv.position.clone(); /* le PC exposé tombe avec sa table : le plateau lui passait au travers */
    tween(240, k => avec(v.position.y = .3*(1-k)), ease.in).then(() => tween(220, k => { const a = Math.sin(k*Math.PI); avec(v.position.y = a*.025); v.scale.set(1+a*.015,1-a*.03,1+a*.015); }, ease.lin)).then(() => { avec(v.position.y = 0); v.scale.setScalar(1); });
    const n = 46, pos = new Float32Array(n*3), dir = [], f = footprint(d.id,d.x,d.z,d.r);
    for (let i=0;i<n;i++) { const a = i/n*Math.PI*2, c = Math.cos(a), s = Math.sin(a); dir.push([c*(.16+Math.random()*.2), .03+Math.random()*.11, s*(.16+Math.random()*.2)]); pos.set([d.x+c*(f.x1-f.x0)/2, .02, d.z+s*(f.z1-f.z0)/2], i*3); }
    const start = pos.slice(), geo = new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'), gr = x.createRadialGradient(16,16,0,16,16,16); gr.addColorStop(0,'rgba(255,255,255,.9)'); gr.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0,0,32,32);
    const map = new THREE.CanvasTexture(cv), mat = new THREE.PointsMaterial({ size:.13, map, color:'#cbbfae', transparent:true, depthWrite:false }), pts = new THREE.Points(geo,mat); pts.frustumCulled = false; this.g.scene.add(pts);
    tween(750, k => { for (let i=0;i<n;i++) for (let j=0;j<3;j++) pos[i*3+j] = start[i*3+j]+dir[i][j]*k; geo.attributes.position.needsUpdate = true; mat.opacity = .5*(1-k); }, ease.out).then(() => { pts.removeFromParent(); geo.dispose(); mat.dispose(); map.dispose(); });
  }
}
