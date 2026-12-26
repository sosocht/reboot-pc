// Vue rapprochée : on tourne la pièce, on zoome, on lit ses repères avant de la choisir.
import * as THREE from 'three';
import { CATALOG, SLOT_INFO } from '../data/catalog.js';
import { showPart, points } from '../assembly/models.js';
import { logoURL } from '../assembly/brands.js';
import { whyOf, facts } from '../data/explain.js';
import { GOODS } from '../data/goods.js';
import { goodsModel } from '../world/decor3d.js';
import { inPC, onDesk, tapOut, onObject, pan } from './stage.js';
import { $, show, el, eur } from './dom.js';
import { stepper, label } from './cart.js';
import { boost, glyph, PADLOCK } from './list.js';
import { questNo } from '../data/goals.js';
import * as O from '../shop/orders.js';
const V = new THREE.Vector3(), N = new THREE.Vector3(), Q = new THREE.Quaternion(), RAY = new THREE.Raycaster();
const START = { case:[-.55,.25], motherboard:[-.3,.25], cpu:[-.2,.35], cooler:[-.35,.1], ram:[-.3,.2], ssd:[-.2,.45], psu:[-.5,.62], gpu:[-.35,.3], fan:[-.45,.2], laptop:[-.5,.18], lmb:[-.25,.35], lbat:[-.25,.3], lfan:[-.25,.3], lram:[-.2,.3] };
// Le deuxième repère d'un boîtier parle de sa façade : percée seulement sur les modèles grillagés
const GLASS = ['Façade en verre','Les ventilateurs se voient derrière : ils font entrer l’air frais.'];
const FRONT = { wood:['Façade en lattes de bois','L’air frais passe entre les lattes. Ne les bouche pas.'], white:GLASS, pano_w:GLASS, pano_b:GLASS, gold:GLASS, titane:GLASS, royale:GLASS, open:['Tour ouverte','Rien ne la ferme de ce côté : l’air circule librement.'] };
// Studio sombre : lumière de face douce, deux contre-jours pour détacher les pièces noires, halo derrière la pièce
function studio(g) {
  const s = g.studio(); s.environmentIntensity = 1.55;
  for (const [c,i,x,y,z] of [['#ffffff',1.7,.35,.5,2],['#b9d2ff',4.4,-1.1,.55,-.75],['#fff2e0',3.2,1.15,.25,-.7],['#e8eeff',.8,0,1.6,-.2]]) { const d = new THREE.DirectionalLight(c,i); d.position.set(x,y,z); d.layers.enable(1); s.add(d); }
  s.traverse(o => o.isLight && o.layers.enable(1)); s.userData.rims = s.children.filter(o => o.isLight && o.position.z < 0).map(d => [d,d.intensity]); s.background = backdrop(); return s;
}
function backdrop() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640; const x = c.getContext('2d');
  x.fillStyle = '#11141b'; x.fillRect(0,0,1024,640);
  x.setTransform(1.25,0,0,1,370,300); const g = x.createRadialGradient(0,0,0,0,0,430); g.addColorStop(0,'#59627a'); g.addColorStop(.42,'#383f51'); g.addColorStop(.78,'#1c212c'); g.addColorStop(1,'#11141b'); x.fillStyle = g; x.fillRect(-500,-400,1100,800); x.setTransform(1,0,0,1,0,0);
  const d = x.getImageData(0,0,1024,640), p = d.data; for (let i=0;i<p.length;i+=4) { const n = (Math.random()-.5)*3; p[i] += n; p[i+1] += n; p[i+2] += n; } x.putImageData(d,0,0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Accessoire seul, centré
function alone(id) { const o = new THREE.Group(), m = goodsModel(id), b = new THREE.Box3().setFromObject(m); m.position.sub(b.getCenter(new THREE.Vector3())); o.add(m); o.userData = { r:b.getSize(new THREE.Vector3()).length()/2, part:m, rotors:[] }; return o; }
export class Inspector {
  constructor(g) {
    this.g = g; this.open = false; this.scene = studio(g); this.cam = new THREE.PerspectiveCamera(30,1,.005,10); this.panel = document.querySelector('#inspect aside'); this.led = new THREE.MeshStandardMaterial({ color:'#30343a', emissive:'#2a5cff', emissiveIntensity:1.7 }); this.labels = []; this.pan = pan();
    this.shop = el('div'); this.shop.id = 'insShop'; $('insTake').before(this.shop);
    // La molette zoome aussi quand le curseur est posé sur un repère
    $('insTags').addEventListener('wheel', e => g.input.wheel(e), { passive:false });
    $('insBack').onclick = () => this.close(); $('insTake').onclick = () => { const id = this.id; this.close(true); this.onTake?.(id); }; $('insSpin').onclick = () => { this.spin = !this.spin; $('insSpin').setAttribute('aria-pressed', this.spin); };
    $('insAlone').onclick = () => this.place(false); $('insIn').onclick = () => this.place(true);
    tapOut((x,y) => !this.open || !this.obj || onObject(this.obj, this.cam, x, y), () => this.close());
    // Voile sombre posé sur le PC : la pièce est redessinée par-dessus
    this.veil = new THREE.Scene(); this.veilMat = new THREE.MeshBasicMaterial({ color:'#080a10', transparent:true, opacity:0, depthTest:false, depthWrite:false, toneMapped:false }); this.veil.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2), this.veilMat)); this.veilCam = new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  }
  show(id, onTake, onBack) {
    const p = CATALOG[id] || GOODS[id]; this.clear(); this.id = id; this.onTake = onTake; this.onBack = onBack; this.open = true; this.turn(false); this.g.input.look();
    $('insLogo').src = logoURL(p.brand,{ onDark:true }); $('insLogo').alt = p.brand; $('insName').textContent = p.name; $('insKind').textContent = (p.kind==='aio' || p.kind==='loop' ? 'Watercooling' : p.cat ? 'Accessoire' : SLOT_INFO[p.slot]?.label) || 'Boîtier'; $('insPrice').textContent = p.buy != null ? eur(p.buy) : ''; const fit = p.cat || O.locked(this.g.state,id) ? null : this.g.adviseFor?.(id); show($('insFit'), !!fit); if (fit) { $('insFit').textContent = fit.text; $('insFit').className = 'fit '+(fit.level==='ok'?'':fit.level); }
    const K = p.slot==='gpu' && boost(this.g.state?.build); /* même chiffre que dans la liste */ $('insFacts').replaceChildren(...(p.cat ? p.spec.map(v => ['',v]) : facts(p).map(f => K && f[0]==='En jeu' ? ['Dans ton PC',`${Math.round(p.fps*K)} images/s`,'Avec le processeur et la mémoire posés.'] : f)).map(([k,v,h]) => { const d = el('div','well'); if (k) d.append(el('span','',k)); d.append(el('b','',v)); if (h) d.title = h; return d; }));
    show($('insTake'), !!onTake); this.buy(); show($('insPlace'), p.slot!=='laptop'); $('insIn').textContent = p.cat ? 'Sur un bureau' : /^l(mb|bat|fan|ram)$/.test(p.slot) ? 'Dans un portable' : 'Dans un PC'; $('insAlone').textContent = p.cat ? 'Seul' : 'Pièce seule'; $('insFans').onclick = () => this.blow(!this.fan);
    this.why = whyOf(p); document.querySelector('#inspect .insBody').scrollTop = 0; this.place(false);
    document.body.classList.add('inspecting'); show($('inspect'), true); $('insBack').focus({ preventScroll:true });
  }
  // En bas du panneau : ce qu'on a déjà, et l'ajout au panier (sauf quand on est venu prendre la pièce)
  buy(focus) {
    const s = this.g.state, id = this.id, p = CATALOG[id] || GOODS[id], box = this.shop, can = !this.onTake && !!s?.cart && p.buy != null && (!p.cat || p.lvl <= O.level(s)); show(box, can); if (!can) return;
    if (O.locked(s,id)) { const k = el('p','insLock'); k.append(glyph(PADLOCK), el('span','',`Disponible à la quête ${questNo('crown')}`)); return box.replaceChildren(k); }
    if (p.slot==='laptop') return show(box,false); /* le portable d'un client ne s'achète pas */ const n = p.cat ? s.goods[id]||0 : p.slot==='case' ? s.cases.filter(x => x===id).length : s.stock[id]||0, way = s.box.filter(x => x===id).length, again = () => { this.g.saveNow(); this.buy(true); }, own = [n && `En stock : ${n}`, way && `${way} dans le carton`].filter(Boolean).join(' · '), row = el('div','insAdd'); box.replaceChildren(); if (own) box.append(el('p','own',own));
    if (s.cart[id]) row.append(el('span','','Au panier'), el('b','',eur(p.buy*s.cart[id])), stepper(s,id,again));
    else { const b = el('button','main big','Ajouter au panier'); b.type = 'button'; b.setAttribute('aria-label',`Ajouter ${label(p)} au panier`); b.onclick = () => { O.addCart(s,id); again(); }; row.append(b); }
    box.append(row); if (focus) (row.querySelector('.step button:last-child:not(:disabled)') || row.querySelector('button:not(:disabled)'))?.focus({ preventScroll:true });
  }
  turn(on) { this.spin = on; $('insSpin').setAttribute('aria-pressed', on); }
  blow(on) { this.fan = on; $('insFans').setAttribute('aria-pressed', on); }
  // Pièce seule, ou montée dans un PC fini (sur un bureau pour un accessoire)
  place(inside) {
    const id = this.id, p = CATALOG[id]; this.clear(); this.inside = inside; $('insAlone').setAttribute('aria-pressed', !inside); $('insIn').setAttribute('aria-pressed', inside); this.blow(false); this.v = 0; this.z = this.tz = 1.08; this.pan.reset(); this.turn(false);
    // Dans un PC, les contre-jours rasaient le dessus des pièces : une carte noire paraissait blanche
    const boxed = inside && !!p && p.slot!=='case'; for (const [d,i] of this.scene.userData.rims) d.intensity = i*(boxed?.12:1); this.scene.environmentIntensity = boxed?.7:1.55;
    if (inside) { const S = this.stage = p ? inPC(id) : onDesk(id); this.obj = S.obj; this.obj.userData = { r:S.whole.r, part:S.obj, rotors:[] }; S.focus?.traverse(o => o.layers.enable(1)); this.k = 0; this.wait = .55; [this.ty, this.tp] = S.view; this.yaw = this.ty-.5; this.pitch = this.tp+.12; }
    else { this.obj = p ? showPart(p.slot, id, this.led) : alone(id); [this.ty, this.tp] = p?.kind==='slim' ? [-.35,.75] /* le ventilateur est sur le dessus */ : p && START[p.slot] || (/^(keyboard|gamepad|cable)$/.test(GOODS[id]?.cat) ? [-.35,.85] /* à plat, on ne voyait pas les lettres */ : [-.45,.3]); this.yaw = this.ty; this.pitch = this.tp; }
    this.scene.add(this.obj); $('insFans').hidden = !this.obj.userData.rotors.length; this.tags(!inside && p ? points(p.slot, id) || [] : []);
  }
  tags(pts) {
    const front = pts.length && FRONT[CATALOG[this.id]?.look], why = front ? this.why.map((t,i) => i===1 ? front[1] : t) : this.why; if (front) pts = pts.map((q,i) => i===1 ? [...q.slice(0,6),front[0]] : q); $('insList').replaceChildren(); this.sel = -1; show($('insWhyT'), pts.length>0);
    this.labels = pts.map(([x,y,z,a,b,c,t],i) => { const e = el('button','tag'); e.append(el('i','',String(i+1)), el('span','',t)); e.setAttribute('aria-label', t); e.onclick = () => this.pick(i); $('insTags').append(e); const li = el('button','why'); li.append(el('i','',String(i+1)), el('b','',t)); if (why[i]) li.append(el('p','',why[i])); li.setAttribute('aria-expanded',false); li.onclick = () => this.pick(i); li.onpointerenter = li.onfocus = () => e.classList.add('hot'); li.onpointerleave = li.onblur = () => e.classList.remove('hot'); $('insList').append(li); return { p:new THREE.Vector3(x,y,z), n:new THREE.Vector3(a,b,c), e, li }; });
  }
  // Ouvre l'explication d'un repère et tourne la pièce pour le montrer
  pick(i) { this.sel = this.sel===i ? -1 : i; this.labels.forEach((l,j) => { const on = j===this.sel; l.li.classList.toggle('on',on); l.li.setAttribute('aria-expanded',on); l.e.classList.toggle('sel',on); if (on) l.li.scrollIntoView({ block:'nearest', behavior:'smooth' }); }); if (this.sel<0) return; this.turn(false); this.pan.tx = this.pan.ty = 0;
    this.obj.rotation.set(0,0,0); this.obj.updateMatrixWorld(true); const v = this.labels[i].n.clone().applyQuaternion(this.obj.userData.part.getWorldQuaternion(new THREE.Quaternion())), yaw = Math.atan2(-v.x,v.z||1e-4), flat = Math.hypot(v.x,v.z); let y = flat<.3 ? this.yaw : yaw+(yaw<0?.35:-.35); while (y-this.yaw>Math.PI) y -= Math.PI*2; while (y-this.yaw<-Math.PI) y += Math.PI*2; this.ty = y; this.tp = Math.max(-1.3,Math.min(1.3,v.y*1.15+(flat<.3?0:.18))); }
  // Rend la mémoire graphique du modèle retiré (chaque ouverture en fabrique un neuf) ; ce que le magasin partage reste
  free(o) { const keep = new Set(), maps = n => [n.material||[]].flat().flatMap(m => [m.map,m.emissiveMap]).filter(Boolean); this.g.scene.traverse(n => { keep.add(n.geometry); maps(n).forEach(t => keep.add(t)); }); o.traverse(n => { if (n.isInstancedMesh) n.dispose(); for (const x of [n.geometry,...maps(n)]) if (x && !keep.has(x)) x.dispose(); }); }
  clear() { if (this.obj) { this.scene.remove(this.obj); this.free(this.obj); this.obj = null; } this.stage = null; this.veilMat.opacity = 0; this.labels.forEach(l => l.e.remove()); this.labels = []; }
  close(quiet) { if (!this.open) return; this.clear(); this.open = false; document.body.classList.remove('inspecting'); this.g.input.look(); show($('inspect'), false); if (!quiet) this.onBack?.(); }
  update(dt) {
    const l = this.g.input.look(), zoom = this.g.input.zoom(), s = 1/this.g.input.sens, z0 = this.tz; this.tz = Math.max(.3,Math.min(1.8,z0*Math.exp(-zoom*.0048))); const fr = this.panel.offsetLeft || this.g.w, m = this.pan.step(this.g, l, z0, this.tz, 1.08, fr/2, this.g.h/2, fr, this.g.h, dt);
    this.ty += l.x*.009*s; this.tp = Math.max(-1.55,Math.min(1.55,this.tp+l.y*.009*s)); if (this.spin) this.ty += dt*.6;
    const k = 1-Math.exp(-dt*14); this.yaw += (this.ty-this.yaw)*k; this.pitch += (this.tp-this.pitch)*k; this.z += (this.tz-this.z)*k; const o = this.obj, W = this.g.w, H = this.g.h, S = this.stage;
    // Le PC entier d'abord, puis on s'approche de la pièce
    if (S) { S.tick(dt); this.wait -= dt; if (this.wait < 0) this.k = Math.min(1, this.k+dt/1.1); const e = this.k*this.k*(3-2*this.k); S.move.position.lerpVectors(S.whole.c, S.near.c, e).negate(); o.userData.r = S.whole.r+(S.near.r-S.whole.r)*e; this.veilMat.opacity = S.focus ? .52*e : 0; }
    o.rotation.set(this.pitch,this.yaw,0,'XYZ');
    this.v += ((this.fan?1:0)-this.v)*Math.min(1,dt*2); if (this.v > .01) o.userData.rotors.forEach(r => r.rotation.z -= this.v*dt*22);
    // La pièce est centrée dans l'espace laissé libre à gauche du panneau
    const c = this.cam, cover = Math.max(0, W-(this.panel.offsetLeft || W)), free = W-cover, asp = free/H; c.aspect = W/H; c.position.set(0,0,o.userData.r*this.z/Math.sin(15*Math.PI/180)*Math.max(1,.95/asp)); c.setViewOffset(W,H,cover/2-m.x,-m.y,W,H); c.updateProjectionMatrix(); c.lookAt(0,0,0); c.updateMatrixWorld(); o.updateMatrixWorld(true);
    const part = o.userData.part; part.getWorldQuaternion(Q);
    for (const t of this.labels) { V.copy(t.p); part.localToWorld(V); N.copy(t.n).applyQuaternion(Q); const see = N.dot(c.position.clone().sub(V).normalize()) > .22; V.project(c); const x = (V.x*.5+.5)*W, y = (-V.y*.5+.5)*H; t.w ||= t.e.lastChild.offsetWidth; this.hidden(t, V.copy(t.p), part, see); t.e.classList.toggle('on', see && x < free && (!t.hid || t===this.labels[this.sel])); t.e.classList.toggle('l', x+t.w+40 > free); t.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
    this.led.emissive.setHSL((this.g.time*.05)%1,.9,.5); this.led.userData.lit?.forEach(m => { if (m.userData.tone) m.emissive.copy(this.led.emissive); }); // les pales restaient orange sous un anneau rose
  }
  // Un repère caché derrière la pièce ne s'affiche pas (« Pompe » se lisait au dos du radiateur). Un seul contrôle toutes les 5 images, et rien si la vue n'a pas bougé.
  hidden(t, at, part, see) {
    if (t===this.labels[0]) this.tour = (this.tour||0)+1; if (t!==this.labels[(this.next = (this.next||0)%this.labels.length)]) return; // chacun son tour
    const key = Math.round(this.yaw*40)+'/'+Math.round(this.pitch*40)+'/'+Math.round(this.z*20); if (!see || t.key===key) { this.next++; return; } if (this.tour<5) return; this.tour = 0; this.next++; t.key = key;
    part.localToWorld(at); const c = this.cam.position, d = at.distanceTo(c); RAY.set(c, at.sub(c).normalize()); RAY.far = d-.016; /* marge : un repère peut être posé à fleur d'un tuyau */ t.hid = RAY.intersectObject(part, true).some(h => h.object.visible && ![h.object.material].flat().some(m => m.transparent || m.alphaTest));
  }
  render(r) {
    const s = this.scene, c = this.cam; r.render(s, c); if (!(this.veilMat.opacity > .004)) return;
    const bg = s.background; r.autoClear = false; r.render(this.veil, this.veilCam); const S = this.stage, turned = Math.abs(Math.atan2(Math.sin(this.yaw-S.view[0]),Math.cos(this.yaw-S.view[0]))) > .8 || Math.abs(this.pitch-S.view[1]) > .55; S.wires?.forEach(m => turned ? m.layers.enable(1) : m.layers.disable(1)); if (S.xray || turned) r.clearDepth(); /* tourné loin de l'angle de départ, les parois passaient devant : écran noir */ s.background = null; c.layers.set(1); r.render(s, c); c.layers.set(0); s.background = bg; r.autoClear = true;
  }
}
