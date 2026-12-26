// L'établi quand c'est un portable : le sortir de sa housse, ôter le capot, le retourner, l'ouvrir, l'allumer.
// Ajouté à Bench (bench.js) : les pièces, les vis, la pâte et la poussière y passent par les mêmes gestes que pour un gros PC.
import * as THREE from 'three';
import * as R from './rules.js';
import { CATALOG } from '../data/catalog.js';
import { LAP, LAPANCHOR, CAPSCREWS, UPSIDE, UPRIGHT, capScrews } from './laptop.js';
import { tween, ease, wait, until } from '../core/tween.js';
import { sfx, loop } from '../core/audio.js';
import { BENCH } from '../world/garage.js';

const V = (x,y,z) => new THREE.Vector3(x,y,z), PI = Math.PI, k01 = x => ease.body(Math.max(0,Math.min(1,x)));
const LIE = BENCH.y+.114, STAND = BENCH.y+.243, PLATE = -.0866;
export const LZ = .06, BACK = -.14;     // le portable devant soi, sa housse debout derrière lui
const COVER = V(-1.5,BENCH.y+.0035,-2.88), FLAT = new THREE.Quaternion().setFromAxisAngle(V(1,0,0),-PI/2);
export const lapStand = (o, off=0) => { o.position.set(BENCH.pc.x+off,STAND,BENCH.pc.z+BACK); o.rotation.set(0,0,0); };

export const lapBench = {
  // k = 1 : dans sa housse, debout. k = 0 : couché sur le tapis, à l'envers. Il monte hors de la housse, vient vers soi, puis se couche
  lapPose(k) {
    const v = this.v, x = BENCH.pc.x+(this.slide||0), t = 1-k, up = k01(t/.36), fwd = k01((t-.26)/.44), down = k01((t-.46)/.54), S = V(x,STAND,BENCH.pc.z+BACK);
    v.position.set(x, STAND+(LIE-STAND)*down+.25*up*(1-down), S.z+(LZ-BACK)*fwd); v.rotation.set(-PI/2*down,0,0); v.lid(0); v.roll(PI); v.box.position.set(0,-.039*(1-down),UPSIDE*down); v.updateMatrixWorld(true);
    v.bag.position.copy(v.worldToLocal(S)); v.bag.quaternion.copy(v.quaternion).invert(); this.standK = k; if (this.b && !this.onPanel && v.shut!==!!this.b.panel) v.cover(!!this.b.panel); if (!this.onPanel) this.lapGlass();
  },
  lapFrame(kind) { const x = BENCH.pc.x+(this.slide||0), z = BENCH.pc.z+LZ; return kind==='wrap' ? { th:.26, el:.6, r:1.25, tx:x, ty:BENCH.y+.17, tz:-3 } : kind==='test' ? { th:.04, el:.6, r:.8, tx:x, ty:BENCH.y+.085, tz:z-.03 } : { th:.06, el:1.08, r:.74, tx:x, ty:BENCH.y+.02, tz:z-.01 }; },
  // Le capot ouvert attend à gauche, dehors vers le haut
  lapGlass() { const v = this.v, b = this.b; if (!v || !b || b.panel || this.onPanel) return; v.updateMatrixWorld(true); v.panel.position.copy(this.local(COVER)); v.panel.quaternion.copy(v.quaternion).invert().multiply(FLAT); capScrews(v.panel,1); },
  async unpack() {
    this.busy = this.turning = true; this.refresh(); await wait(300); if (this.wrapping || !this.active) return; await this.g.player.arrive(1000); sfx.pick(); await tween(this.quick(2300), k => { if (this.active && !this.wrapping) this.lapPose(1-k); }, ease.lin); if (this.wrapping || !this.active) return;
    this.lapPose(0); sfx.put(); this.busy = this.turning = false; this.refresh();
  },
  // ---------- Capot : quatre vis, puis on le soulève à deux mains
  lapOpenProg(k) { this.lefty = false; const i = Math.min(3,k*4|0), f = Math.min(1,k*4-i), [x,y] = CAPSCREWS[i]; if (this.held==='driver') capScrews(this.v.lidOff,k); this.drive(V(x,y,PLATE+.0035+f*.0035),'z',k,-1); },
  async lapOpen() {
    this.busy = true; this.useT = 0; this.ui.spots([]); const v = this.v, p = v.panel; capScrews(v.lidOff,1); await until(() => !this.held, 1600); this.onPanel = true; p.position.set(0,0,PLATE); p.quaternion.identity(); capScrews(p,1); v.cover(false); await wait(60); await this.g.player.arrive(900); sfx.pick();
    const G = this.local(COVER); await tween(900, k => { const x = k01((k-.22)/.62); p.position.set(G.x*x, G.y*x, PLATE+.1*k01(k/.42)+(G.z-PLATE-.1)*k01((k-.6)/.4)); }, ease.lin);
    sfx.put('metal'); this.b.panel = false; this.onPanel = false; this.busy = false; this.g.saveNow(); this.refresh();
  },
  async lapShut() {
    const v = this.v, p = v.panel, pl = this.g.player; if (this.b.panel !== false) return; this.lapGlass(); this.onPanel = true; await wait(60); await pl.arrive(this.quick(1000)); sfx.pick(); const P0 = p.position.clone(), P1 = V(0,0,PLATE+.09);
    await tween(this.quick(1000), k => { p.position.lerpVectors(P0,P1,k); p.position.z += Math.sin(PI*k)*.07; }, ease.body); await tween(this.quick(420), k => p.position.z = PLATE+.09*(1-k), ease.body); sfx.clip('glass'); v.cover(true); capScrews(v.lidOff,1); this.b.panel = true; await wait(90); this.onPanel = false;
    // les quatre vis, une par une
    this.lefty = false; this.lockTool = 'driver'; this.unsc = { id:'panel', off:true }; for (let i=3;i>=0;i--) { const [x,y] = CAPSCREWS[i], at = f => this.drive(V(x,y,PLATE+.0035+f*.0035),'z',1,1); at(1); await wait(20); await until(() => { at(1); return this.ready; }, 2200); await tween(this.quick(260), k => { at(1-k); capScrews(v.lidOff,(i+1-k)/4); }, ease.lin); }
    sfx.tight(); this.lockTool = this.unsc = null; this.useT = 0; await until(() => !this.held, 1500);
  },
  // ---------- Retourner, ouvrir l'écran
  async lapFlip(open) {
    const v = this.v, pl = this.g.player, lid = async (a,b) => { this.lidding = true; await wait(60); await pl.arrive(this.quick(1000)); sfx.pick(); await tween(this.quick(1150), k => v.lid(a+(b-a)*k), ease.body); this.lidding = false; };
    if (!open && v.lidK > .01) { await lid(v.lidK,0); sfx.clip('glass'); }
    this.turning = true; await wait(60); await pl.arrive(this.quick(1000)); sfx.pick(); const a = v.phi, b = open ? 0 : PI; await tween(this.quick(1400), k => v.roll(a+(b-a)*k), ease.body); sfx.put(); this.turning = false; if (open) { await wait(80); await lid(0,.92); }
  },
  async lapGoTest() {
    this.useT = 0; this.dropHand(); this.mode = null; this.blowOn = false; loop('blow',false); this.busy = true; this.ui.picker(null); this.ui.hush(); this.refresh(); await until(() => !this.held && !this.back, 1800); await this.lapShut(); this.phase = 'test'; this.frame('test'); this.refresh(); await this.lapFlip(true); this.busy = false; this.refresh();
  },
  async lapBack() { this.busy = true; this.ui.result(null); this.lapOff(); this.phase = 'build'; this.frame('build'); this.refresh(); await this.lapFlip(false); this.v.roll(PI); this.busy = false; this.refresh(); },
  lapOff() { this.v.run(false); loop('fan',false); loop('load',false); this.v.show('off'); },
  async lapPush() { const btn = this.press = this.v.box.userData.button, z = btn.position.z; await wait(60); await this.g.player.arrive(1200); await wait(140); tween(200, (_,k) => btn.position.z = z-Math.sin(k*PI)*.001, ease.lin); sfx.tap(); await wait(260); this.press = null; },
  async lapTest() {
    const b = this.b, v = this.v, d = R.diagnose(b); this.busy = true; this.refresh(); this.g.state.stats.tests++; const { pause, run } = this.skippable(); this.ui.hush(); const tips = this.g.state.tips; if (!tips.skiptest) { tips.skiptest = 1; this.ui.say(this.g.input.touch ? 'Touche l’écran pour passer l’animation.' : 'Un clic passe l’animation.','tip'); }
    const off = () => { this.lapOff(); sfx.off(); }, curve = [], heat = (k,t,n=k) => { const q = Math.min(60,Math.round(n*60)); while (curve.length <= q) curve.push(t); v.show('desk',{ temp:t, k, curve, bat:.86, glitch:d.code==='badlgpu' && k>.25 ? k : 0 }); };
    await this.lapPush(); if (d.stage==='dead') { await pause(1500); return this.fail(d); }
    sfx.power(); v.run(true,b); v.show('off',{ led:1 }); if (!b.parts.lfan?.bad && b.parts.lfan) loop('fan',true,.03); await pause(900);
    if (d.stage==='beep') { sfx.beep(3); await pause(2000); return this.fail(d); }
    sfx.beep(1); await run(1.1, k => v.show('logo',{ k })); await pause(250);
    if (d.stage==='bios') { v.show('nodisk'); sfx.beep(2); await pause(1900); return this.fail(d); }
    await run(1.4, k => v.show('boot',{ k }));
    if (d.stage==='hot') { await run(2.8, k => heat(k*.25,Math.round(48+k*k*56),k)); off(); await pause(900); return this.fail(d); }
    const dust = d.code==='dust', dead = d.code==='badlfan'; if (!dead) loop('load',true,dust ? .12 : .03); v.target = dead ? 0 : dust ? 2.6 : 1.6; let n = 0;
    await run(6, k0 => { const k = dust ? Math.floor(k0*14)/14*.6 : k0*(dead ? .7 : 1); heat(k,Math.round(38+(d.temp-38)*(1-Math.exp(-k0*(dust||dead ? 2.6 : 4)))/(1-Math.exp(-(dust||dead ? 2.6 : 4)))+Math.sin(k0*40)*.7),k0); if (d.code==='loose' && ++n%5===0) sfx.tap(); }); loop('load',false);
    if (!d.ok) { if (dead) { off(); await pause(800); } return this.fail(d); }
    this.unskip?.(); v.target = 1; v.show('ok',{ temp:d.temp, curve, bat:.86 }); sfx.win(); b.tested = true; this.g.saveNow(); this.busy = false; this.refresh(); this.spots = []; this.ui.spots([]); const o = this.order();
    this.ui.result({ ok:true, title:'Il démarre, et il tient !', stats:[[`${d.temp} °C`,'processeur'],[`${d.fps}`,'images/s en jeu'],[`${CATALOG[b.parts.lbat.id].wh} Wh`,'batterie']], text:o ? `${b.want ? 'Il fait ce qu’on lui demande.' : 'Il est réparé.'} ${this.g.shop?.ask?.pick===o.id ? `${o.name} l’attend au comptoir.` : `Range-le, ${o.name} passera le prendre.`}` : 'Range-le ou expose-le : un client l’achètera.', main:['Fermer et porter le portable', () => this.pack()], alt:['Retour au montage', () => this.backToBuild()] }); this.g.goals();
  },
  // Referme tout et le glisse dans sa housse
  async lapWrap() {
    this.busy = this.auto = this.wrapping = true; this.ui.result(null); this.ui.bench(false); this.ui.spots([]); this.spots = []; this.dropHand(); this.mode = null; const v = this.v, pl = this.g.player; this.lapOff(); this.quietLap(); this.screen();
    if (this.phase==='test') { await this.lapFlip(false); this.phase = 'build'; } this.frame('build'); await this.lapShut(); if (this.standK < 1) { this.frame('wrap'); this.turning = true; await wait(60); await pl.arrive(this.quick(1000)); sfx.pick(); await tween(this.quick(2100), k => this.lapPose(k), ease.lin); this.lapPose(1); this.turning = false; sfx.put('heavy'); }
    await wait(this.quick(80)); this.busy = false; this.active = false; this.ui.bench(false); this.ui.spots([]); this.away(); pl.auto = null; pl.hands(null); pl.bend(0,0,350);
  },
  quietLap() { loop('blow',false); this.puff.clear(); this.blowOn = false; this.mode = null; this.poke = null; },
  // ---------- Mains
  lapHands(put, w, d) {
    const v = this.v, c = v.box.position;
    if (this.turning) { const up = .078*Math.max(0,Math.min(1,(this.standK-.45)/.3)); for (const [S,e] of [['L',1],['R',-1]]) put(S,'turn',w(-e*(LAP.half+.012),c.y+up,c.z),d(e*.12,-.05,-1),d(e,-.1,0),.2); return true; }
    if (this.lidding) { const L = v.box.userData.lid, C = L.localToWorld(V(.02,-.2285,.0022)), q = L.getWorldQuaternion(new THREE.Quaternion()), n = V(0,0,1).applyQuaternion(q), f = V(0,1,0).applyQuaternion(q).lerp(V(-.1,-.3,-1),.62).normalize(), p = n.clone().multiplyScalar(-1).lerp(V(0,-1,0),.55); p.addScaledVector(f,-p.dot(f)).normalize(); put('R','lid',C.clone().addScaledVector(f,-.025).addScaledVector(p,-.053),f,p,.42,14,{ c:C, a:n, w:.006 }); this.lapRest(put,w,d,true); return true; }
    return false;
  },
  lapRest(put, w, d, L, R) { if (L) put('L','restL',w(-.216,-.075,-.082),d(.16,-.12,-1),d(.12,-1,.06),.22); if (R) put('R','restR',w(.216,-.075,-.082),d(-.16,-.12,-1),d(-.12,-1,.06),.22); },
  lapPanelHands(put) {
    const p = this.v.panel, q = p.getWorldQuaternion(new THREE.Quaternion()), n = V(0,0,1).applyQuaternion(q), x = V(1,0,0).applyQuaternion(q); p.updateMatrixWorld(true); const far = p.getWorldPosition(V()).x-this.v.position.x < -.24, w = (a,b,c) => this.v.localToWorld(V(a,b,c)), d = (a,b,c) => V(a,b,c).normalize();
    for (const [S,e] of [['L',1],['R',-1]]) if (S==='R' && far) this.lapRest(put,w,d,false,true); else put(S,'panel',p.localToWorld(V(-e*(LAP.half+.006),-.02,.006)),V(0,-.25,-1).addScaledVector(x,e*.3).normalize(),x.clone().multiplyScalar(e).addScaledVector(n,-.45).normalize(),.4);
  },
  lapCenter(slot) { const p = LAPANCHOR[slot].clone(), A = { lmb:[-.045,-.04,.004], lbat:[0,0,.014], lfan:[-.03,0,.012], lgpu:[0,0,.006], lram:[0,0,.004], ssd:[0,0,.005], paste:[0,0,.003] }[slot]; return p.add(V(...A)); },
  // L'allumage, à l'endroit
  lapPower() { const B = this.v.box.userData.button.position; return V(B.x,B.y,UPRIGHT+B.z+.004); },
};
