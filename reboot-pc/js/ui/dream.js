// La galerie des PC de rêve : plein écran, on tourne autour, on passe au suivant. Rien à vendre.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { DREAMS, dream } from '../assembly/dreams.js';
import { $, show, el } from './dom.js';
import { tapOut, onObject, pan } from './stage.js';

const mod = (i,n) => (i%n+n)%n;
export class DreamRoom {
  constructor(g) {
    this.g = g; this.open = false; this.at = 0; this.kept = {}; this.pan = pan(); const s = this.scene = new THREE.Scene(); s.environment = g.env; s.environmentIntensity = .62; s.environmentRotation.y = 1.2; this.cam = new THREE.PerspectiveCamera(26,1,.02,20);
    for (const [c,i,x,y,z] of [['#fff1e0',1.5,.7,1,1.3],['#a9c4ff',2.6,-1.2,.6,-.7],['#ffffff',1.9,1.2,.7,-.8]]) { const d = new THREE.DirectionalLight(c,i); d.position.set(x,y,z); s.add(d); }
    const bg = this.bg = document.createElement('canvas'); bg.width = 512; bg.height = 320; this.bgT = new THREE.CanvasTexture(bg); this.bgT.colorSpace = THREE.SRGBColorSpace; s.background = this.bgT;
    $('drBack').onclick = () => this.close(); $('drPrev').onclick = () => this.go(-1); $('drNext').onclick = () => this.go(1);
    // le nom et le texte du PC sont posés sur le fond : un clic dessus ne ferme pas
    tapOut((x,y) => { if (!this.open || !this.cur) return true; const r = document.querySelector('.drText').getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom || onObject(this.cur.obj, this.cam, x, y); }, () => this.close());
    this.dots = DREAMS.map((d,i) => { const b = el('button',''); b.type = 'button'; b.setAttribute('aria-label',d.name); b.title = d.name; b.onclick = () => this.set(i); $('drDots').append(b); return b; });
  }
  // Fond sombre teinté par la lumière du PC
  paint(tone) { const x = this.bg.getContext('2d'), c = new THREE.Color(tone), k = (a) => `rgba(${c.clone().convertLinearToSRGB().toArray().map(v => Math.round(Math.min(1,v)*255)).join()},${a})`; x.globalCompositeOperation = 'source-over'; x.fillStyle = '#07080c'; x.fillRect(0,0,512,320); const g = x.createRadialGradient(256,150,0,256,150,270); g.addColorStop(0,k(.2)); g.addColorStop(.5,k(.075)); g.addColorStop(1,k(0)); x.fillStyle = g; x.fillRect(0,0,512,320); const f = x.createLinearGradient(0,220,0,320); f.addColorStop(0,'rgba(0,0,0,0)'); f.addColorStop(1,'rgba(0,0,0,.55)'); x.fillStyle = f; x.fillRect(0,0,512,320); this.bgT.needsUpdate = true; }
  chain(r, w, h, pr) { if (!this.fx) { const t = new THREE.WebGLRenderTarget(4,4,{ type:THREE.HalfFloatType, samples:4 }); this.fx = new EffectComposer(r,t); this.fx.addPass(new RenderPass(this.scene,this.cam)); this.fx.addPass(new UnrealBloomPass(new THREE.Vector2(4,4),.42,.55,.92)); this.fx.addPass(new OutputPass()); } const k = `${w}x${h}x${pr}`; if (this.size !== k) { this.size = k; this.fx.setPixelRatio(pr); this.fx.setSize(w,h); } return this.fx; }
  load(i) { return this.kept[i] ??= dream(i); }
  // Photo encadrée au mur
  photo(r, i, w, h) {
    const d = this.load(i), D = DREAMS[i]; d.tick(2.4,1/60); this.paint(D.tone); this.scene.add(d.obj); d.obj.rotation.set(D.view[1],D.view[0],0,'XYZ'); this.cam.aspect = w/h; this.cam.clearViewOffset(); this.cam.position.set(0,0,d.r/Math.sin(13*Math.PI/180)*.82*Math.max(1,.86/(w/h))); this.cam.updateProjectionMatrix(); this.cam.lookAt(0,0,0);
    r.setPixelRatio(1); r.setSize(w,h,false); this.chain(r,w,h,1).render(0); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(r.domElement,0,0); this.scene.remove(d.obj); return c;
  }
  show(i, onBack) { this.onBack = onBack; this.open = true; document.body.classList.add('dreaming'); show($('dream'),true); this.at = -1; this.set(i); this.g.input.look(); setTimeout(() => { if (this.open) $('drNext').focus({ preventScroll:true }); }); /* après la touche Entrée qui ouvre : sinon elle passait au PC suivant */ }
  set(i) {
    i = mod(i,DREAMS.length); if (i === this.at) return; if (this.cur) this.scene.remove(this.cur.obj); this.at = i; const D = DREAMS[i], d = this.cur = this.load(i); this.scene.add(d.obj); this.paint(D.tone); this.t = 0;
    this.yaw = D.view[0]-1.1; this.ty = D.view[0]; this.pitch = D.view[1]+.1; this.tp = D.view[1]; this.z = 1.35; this.tz = 1; this.pan.reset(); this.free = 0; $('drName').textContent = D.name; $('drText').textContent = D.text; this.dots.forEach((b,n) => b.setAttribute('aria-current', n===i));
  }
  go(k) { this.set(this.at+k); }
  key(c) { if (c==='Escape' || c==='KeyE') this.close(); else if (c==='ArrowRight' || c==='KeyD') this.go(1); else if (c==='ArrowLeft' || c==='KeyQ' || c==='KeyA') this.go(-1); }
  close() { if (!this.open) return; this.open = false; if (this.cur) this.scene.remove(this.cur.obj); this.cur = null; document.body.classList.remove('dreaming'); show($('dream'),false); this.g.input.look(); this.onBack?.(); }
  update(dt) {
    const I = this.g.input, l = I.look(), zoom = I.zoom(), s = 1/I.sens, z0 = this.tz, W = this.g.w, H = this.g.h; if (l.x || l.y || zoom) this.free = 4; this.free -= dt; this.t += dt; this.tz = Math.max(.3,Math.min(1.5,z0*Math.exp(-zoom*.0048))); const m = this.pan.step(this.g, l, z0, this.tz, 1, W/2, H*.47, W, H, dt);
    this.ty += l.x*.009*s; this.tp = Math.max(-.5,Math.min(1.2,this.tp+l.y*.007*s)); if (this.free < 0 && this.t > 1.2 && this.tz > .8) this.ty += dt*.16; // de près, il ne tourne pas tout seul : le détail regardé filait
    const k = 1-Math.exp(-dt*(this.t<1.2?4:12)); this.yaw += (this.ty-this.yaw)*k; this.pitch += (this.tp-this.pitch)*k; this.z += (this.tz-this.z)*k; this.cur.obj.rotation.set(this.pitch,this.yaw,0,'XYZ'); this.cur.tick(this.g.time,dt);
    const c = this.cam; c.aspect = W/H; c.position.set(0,0,this.cur.r/Math.sin(13*Math.PI/180)*this.z*(DREAMS[this.at].far||1)*Math.max(1,.9/c.aspect)); c.setViewOffset(W,H,-m.x,H*.03-m.y,W,H); /* le plus haut des PC restait coincé sous la pastille du titre */ c.updateProjectionMatrix(); c.lookAt(0,0,0);
  }
  render(r) { if (this.g.q.post) this.chain(r,this.g.w,this.g.h,Math.min(r.getPixelRatio(),1.5)).render(0); else r.render(this.scene,this.cam); }
}
