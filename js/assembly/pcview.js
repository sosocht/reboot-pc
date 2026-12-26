// Image 3D d'un montage : lit l'état (build) et l'affiche. Ne décide d'aucune règle.
import * as THREE from 'three';
import * as M from './models.js';
import { scrap } from '../core/assets.js';
import { CABLES, CATALOG } from '../data/catalog.js';
import { LapView } from './laptop.js';
import { isLap } from './rules.js';

// Diffuseur : la lumière suit la courbure (cœur vif, flancs plus doux), sinon un anneau allumé a l'air d'un autocollant
const diffuser = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float f = abs(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance *= .16 + .94*f*f*f; }'); }; m.customProgramCacheKey = () => 'diffuser'; return m; };
// Câbles gainés à la couleur du montage
const sleeves = {}, sleeveMat = tone => tone && (sleeves[tone] ??= new THREE.MeshStandardMaterial({ color:new THREE.Color(tone).lerp(new THREE.Color('#ffffff'),.12), roughness:.6 }));

export class PCView extends THREE.Group {
  constructor(build) {
    if (isLap(build)) return new LapView(build); // un portable a sa propre vue, qui répond aux mêmes appels
    super(); this.led = diffuser(new THREE.MeshStandardMaterial({ color:'#30343a', emissive:'#2a5cff', emissiveIntensity:0, roughness:.35 }));
    this.box = M.pcCase(this.led, build.caseId); this.add(this.box); this.parts = {}; this.cables = {}; this.screws = {}; this.speed = 0; this.target = 0; this.hue = .62;
    this.caseInfo = CATALOG[build.caseId]; this.tone = this.caseInfo.tone || null;
    this.sync(build); this.lamps(0);
  }
  get panel() { return this.box.userData.panel; }
  make(slot, id) { const o = M.buildPart(slot, id, this.led); o.position.copy(M.ANCHOR[slot]); o.userData.id = id; return o; }
  put(slot, id) { scrap(this.drop(slot)); const o = this.make(slot, id); this.parts[slot] = o; this.add(o); this.hookup(); return o; }
  drop(slot) { const o = this.parts[slot]; if (o) { this.remove(o); delete this.parts[slot]; } this.unscrew(slot); this.hookup(); return o; }
  // Le circuit d'eau passe par la carte graphique quand elle est en place, et le radiateur prend la place des ventilateurs du toit
  dress(card) { // la carte graphique d'un circuit sur mesure porte son bloc à eau, en main comme en place
    const make = this.parts.cooler?.userData.gpuBlock, u = card?.userData; if (!u) return null;
    if (make && !u.block && !this.parts.cooler.userData.block) { card.add(u.block = make(u.id)); return u.block; }
    if (!make && u.block) { card.remove(u.block); u.block.traverse(m => m.isMesh && m.geometry.dispose()); u.block = null; }
    return null;
  }
  // Circuit qu'on pose ou qu'on retire carte déjà en place : le bloc à eau de la carte voyage avec lui
  carry(o) {
    const make = o.userData.gpuBlock, u = this.parts.gpu?.userData; if (!make || !u || o.userData.block) return;
    const k = o===this.parts.cooler && u.block || make(u.id); if (u.block===k) u.block = null; k.position.copy(M.ANCHOR.cooler).negate(); o.add(o.userData.block = k);
  }
  hookup() {
    this.dress(this.parts.gpu);
    const c = this.parts.cooler, g = this.parts.gpu, info = c && CATALOG[c.userData.id];
    const top = this.box.userData.top; if (top) top.visible = info?.kind !== 'aio' && info?.kind !== 'loop';
    const caches = this.box.userData.caches; if (caches) { caches[0].visible = !g; caches[1].visible = !g || CATALOG[g.userData.id].fans !== 3; } // la carte graphique prend deux ou trois fentes
    this.tone = info?.color || this.caseInfo?.tone || null;
  }
  // Éclairage : anneaux d'une couleur fixe pour le haut de gamme, liquide et écrans avec eux
  lamps(k) { this.led.emissiveIntensity = k*(this.tone ? 1.7 : 2.4); this.led.userData.lit?.forEach(m => { m.emissiveIntensity = k*m.userData.k; if (m.userData.tone && this.tone) m.emissive.set(this.tone); }); if (this.tone) this.led.emissive.set(this.tone);
    // éteint, un anneau redevient laiteux (boîtier blanc) ou gris fumé
    if (this.tone && k) this.led.color.set(this.tone).multiplyScalar(.28); else this.led.color.set(this.caseInfo?.look === 'pano_w' ? '#c6ccd3' : '#30343a'); }
  screwAt(slot, i) { const u = this.parts[slot].userData, s = M.screwModel(); s.position.copy(u.screws[i]); if (u.axis === 'x') s.rotation.y = -Math.PI/2; (this.screws[slot] ??= []).push(s); this.add(s); return s; }
  unscrew(slot) { this.screws[slot]?.forEach(s => this.remove(s)); delete this.screws[slot]; }
  port(kind) { return kind === 'pcie' ? this.parts.gpu?.userData.port : kind === 'cpufan' ? this.parts.cooler?.userData.port : null; }
  cable(kind) { this.uncable(kind); const psu = this.parts.psu?.userData.id, c = M.cableModel(kind, this.port(kind), null, psu && CATALOG[psu].brand !== 'Corsaro'), sleeve = this.caseInfo?.tier === 'elite' && sleeveMat(this.tone); if (sleeve) c.children.forEach(m => { if (m.material === M.K.cable2) m.material = sleeve; }); this.cables[kind] = c; this.add(c); return c; }
  uncable(kind) { const c = this.cables[kind]; if (c) { this.remove(c); c.children.forEach(m => m.geometry.dispose()); delete this.cables[kind]; } }
  portPos(kind) { return M.CABLE_PATH[kind](this.port(kind)).p.at(-1).clone(); }
  // Pièce mal enfoncée : un peu de travers. k : 1 = sortie, 0 = en place
  loose(slot, k=1) { const o = this.parts[slot]; if (!o) return; if (slot === 'ram') { const d = o.children[1]; d.userData.home ??= { p:d.position.clone(), q:d.quaternion.clone() }; d.position.copy(d.userData.home.p); d.quaternion.copy(d.userData.home.q); d.position.z += .0055*k; d.rotateZ(.07*k); } else if (slot === 'gpu') { o.rotation.y = -.055*k; o.position.z = M.ANCHOR.gpu.z+.002*k; } }
  // Poussière : proportionnelle à b.dust ; b.blown garde ce qui a déjà été soufflé, zone par zone
  setDust(b) {
    const sig = ['motherboard','cooler','gpu','psu','fan'].map(s => b.parts[s]?.id || '').join();
    if (!(b.dust > 0)) { scrap(this.dust); this.dust = null; return; }
    if (!this.dust || sig !== this.dustSig) { scrap(this.dust); this.add(this.dust = M.dustModel(b)); this.dustSig = sig; }
    const Z = this.dust.userData.zones, left = z => 1-(b.blown?.[z]||0), rest = Object.keys(Z).reduce((n,z) => n+left(z),0), level = rest > .01 ? Math.min(1, b.dust*Object.keys(Z).length/rest) : 0;
    for (const z in Z) M.setDustZone(Z[z], level*left(z));
  }
  sync(b) {
    this.panel.visible = b.panel;
    for (const s in b.parts) { this.put(s, b.parts[s].id); if (b.parts[s].secured) (this.parts[s].userData.screws || []).forEach((_, i) => this.screwAt(s, i)); if (b.parts[s].loose) this.loose(s); }
    if (b.paste) this.put('paste');
    this.hookup();
    for (const c in CABLES) if (b.cables[c]) this.cable(c);
    if (b.rgbOff === false) this.cable('rgb');
    this.setDust(b);
  }
  // `on` : ventilateurs réellement branchés + éclairage (éteint si le câble des lumières manque)
  run(on, build, level=1) { this.target = on ? level : 0; this.lamps(on && !build?.rgbOff ? 1 : 0); this.live = on ? { case:true, cooler:!!build?.cables.cpufan, fan:!!build?.cables.sysfan, gpu:!!build?.cables.pcie } : this.live;
    // Une pièce débranchée ne tourne pas, et ne s'allume pas non plus
    const glows = new Set([this.led,...(this.led.userData.lit?.values() || [])]);
    for (const s of ['cooler','fan']) this.parts[s]?.traverse(m => { if (!m.isMesh) return; const cut = on && !this.live[s]; if (cut && glows.has(m.material)) { m.userData.lamp = m.material; m.material = this.unlit ??= new THREE.MeshStandardMaterial({ color:'#30343a', roughness:.35 }); } else if (!cut && m.userData.lamp) { m.material = m.userData.lamp; delete m.userData.lamp; } });
  }
  // Voyant de veille en haut de la carte mère : allumé dès que le courant arrive, PC éteint ou non
  standby(on) {
    if (!on) { if (this.diode) this.diode.visible = false; return; }
    if (!this.diode) { const mat = (o) => new THREE.MeshBasicMaterial({ color:'#7dff6a', ...o }); this.diode = new THREE.Group(); const a = new THREE.Mesh(new THREE.SphereGeometry(.0024,10,8),mat()), h = new THREE.Mesh(new THREE.CircleGeometry(.008,20),mat({ transparent:true, opacity:.28, depthWrite:false, blending:THREE.AdditiveBlending })); h.position.z = .0012; this.diode.add(a,h); this.diode.position.copy(M.ANCHOR.motherboard).add(new THREE.Vector3(.111,.139,.005)); this.add(this.diode); }
    this.diode.visible = true;
  }
  update(dt) {
    this.speed += (this.target - this.speed) * Math.min(1, dt*1.8); if (this.speed < .004) return;
    const L = this.live || {}, r = this.speed*dt*26;
    const spin = o => o?.userData.rotors?.forEach(x => x.rotation.z -= r);
    if (L.case) spin(this.box); for (const s of ['cooler','fan','gpu']) if (L[s]) spin(this.parts[s]);
    if (this.target && !this.tone) { this.hue = (this.hue + dt*.05) % 1; this.led.emissive.setHSL(this.hue, .9, .5); }
  }
}
