// Choix du personnage : studio photo à gauche, panneau de verre flottant à droite. Rien n'est changé dans la partie avant « Garder ce style ».
import * as THREE from 'three';
import { Avatar } from '../player/avatar.js';
import { dress, randomLook, PRESETS, HAIRS, BEARDS, GLASSES, TOPS, TONES, HAIRCOL, TOPCOL, LEGCOL } from '../player/looks.js';
import { tapOut, inBox, pan } from './stage.js';

const NAMES = { '':'D’origine', '#120e0c':'Noir', '#2a1d15':'Brun foncé', '#4a3222':'Châtain', '#7a5432':'Châtain clair', '#b08a52':'Blond', '#8f8c88':'Gris', '#17181b':'Noir', '#26304a':'Bleu nuit', '#a8492f':'Terre cuite', '#2f5a4a':'Vert sapin', '#8a8d92':'Gris', '#d9d6cf':'Blanc cassé', '#5a2333':'Bordeaux', '#c79a2a':'Moutarde', '#1d1f22':'Anthracite', '#151a26':'Encre', '#1f3f8f':'Bleu atelier' };
const LEGNAMES = { '#22252b':'Noir', '#3d5070':'Jean bleu', '#4a4235':'Brun', '#7b7260':'Beige' }, TONENAMES = ['Teint hâlé','Teint clair','Teint très clair','Teint brun','Teint foncé'];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const btn = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };

export class SkinScreen {
  constructor(g) {
    this.g = g; this.opened = false; this.scene = null; this.cam = new THREE.PerspectiveCamera(22,1,.05,30); this.thumbs = []; this.marks = []; this.pan = pan();
    const body = new THREE.Box3(new THREE.Vector3(-.36,0,-.3), new THREE.Vector3(.36,1.86,.3)); // le personnage, bras compris
    tapOut((x,y) => !this.opened || inBox(body, this.av.matrixWorld, this.cam, x, y), () => this.close());
  }
  get isOpen() { return this.opened; }

  // ---------- Studio : fond doux, sol rond avec ombre portée
  build() {
    const s = this.scene = this.g.studio(); s.environmentIntensity = .85;
    const c = el('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), gr = x.createLinearGradient(0,0,0,256); gr.addColorStop(0,'#454a56'); gr.addColorStop(.55,'#8d929e'); gr.addColorStop(1,'#5c606a'); x.fillStyle = gr; x.fillRect(0,0,4,256); const bg = new THREE.CanvasTexture(c); bg.colorSpace = THREE.SRGBColorSpace; s.background = bg;
    const f = el('canvas'); f.width = f.height = 256; const y = f.getContext('2d'), rg = y.createRadialGradient(128,128,10,128,128,128); rg.addColorStop(0,'rgba(190,194,204,.85)'); rg.addColorStop(.6,'rgba(150,154,166,.45)'); rg.addColorStop(1,'rgba(130,134,146,0)'); y.fillStyle = rg; y.fillRect(0,0,256,256); const ft = new THREE.CanvasTexture(f); ft.colorSpace = THREE.SRGBColorSpace;
    const floor = this.floor = new THREE.Group(), disc = new THREE.Mesh(new THREE.CircleGeometry(1.7,64), new THREE.MeshBasicMaterial({ map:ft, transparent:true, depthWrite:false })), shade = new THREE.Mesh(new THREE.CircleGeometry(1.7,64), new THREE.ShadowMaterial({ opacity:.34 })); disc.rotation.x = shade.rotation.x = -Math.PI/2; shade.position.y = .002; shade.receiveShadow = true; floor.add(disc,shade); s.add(floor);
    const sun = new THREE.DirectionalLight('#fff6ea',.9); sun.position.set(1.4,4,2.2); sun.target.position.set(0,.6,0); sun.castShadow = true; sun.shadow.mapSize.set(1024,1024); Object.assign(sun.shadow.camera, { left:-1.4, right:1.4, top:1.6, bottom:-1.4, near:1, far:8 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; sun.shadow.radius = 5; s.add(sun, sun.target);
    this.av = new Avatar(); s.add(this.av);
  }

  // ---------- Panneau
  dom() {
    if (this.root) return;
    const root = this.root = el('div'); root.id = 'skin'; root.hidden = true; root.setAttribute('role','dialog'); root.setAttribute('aria-label','Ton personnage');
    const top = el('div','skViews chips glass s'); this.bFace = btn('Visage','',() => this.view('face')); this.bFull = btn('En pied','',() => this.view('full')); top.append(this.bFace,this.bFull);
    const panel = el('aside','glass pop'), head = el('header'), x = btn('Fermer','x',() => this.close()); x.setAttribute('aria-label','Fermer sans garder'); head.append(el('h2','','Ton personnage'), x); const body = this.body = el('div','skBody scroll');
    const section = title => { const s = el('section'), h = el('h3','',title), box = el('div','skList'); box.setAttribute('role','group'); box.setAttribute('aria-label',title); s.append(h,box); body.append(s); return box; }, base = box => { const s = box.closest('section'); this.marks.push(() => { s.hidden = (this.look.who||'m04')!=='m04'; }); };
    const ready = section('Personnage'); ready.className = 'skReady';
    PRESETS.forEach((p,i) => { const b = btn('','skCard',() => this.pick(p)), img = el('img'); img.alt = ''; b.append(img, el('span','',p.name)); ready.append(b); this.thumbs[i] = { img, done:false }; this.marks.push(() => b.setAttribute('aria-pressed', p.who===(this.look.who||'m04'))); });
    const chips = (title, list, key) => { const box = section(title); box.classList.add('chips'); for (const [v,name] of list) { const b = btn(name,'skChip',() => this.set({ [key]:v })); box.append(b); this.marks.push(() => b.setAttribute('aria-pressed', this.look[key]===v)); } return box; };
    const swatches = (title, list, key) => { const box = section(title); box.classList.add('skCols'); for (const [v,css,name] of list) { const b = btn('','skSw',() => this.set({ [key]:v })); b.style.setProperty('--c',css||'conic-gradient(#a8492f,#c79a2a,#2f5a4a,#26304a,#5a2333,#a8492f)'); if (!v && v!==0) this.marks.push(() => { b.hidden = (this.look.who||'m04')==='m04'; }); b.setAttribute('aria-label',name); b.title = name; box.append(b); this.marks.push(() => b.setAttribute('aria-pressed', this.look[key]===v)); } const now = el('p','skNow'); box.after(now); this.marks.push(() => { now.textContent = list.find(x => x[0]===this.look[key])?.[2] || 'Couleur d’origine'; }); return box; };
    const cols = (l,n=NAMES) => l.map(c => [c,c,n[c]]);
    base(chips('Coiffure', HAIRS, 'hair')); base(swatches('Couleur des cheveux', cols(HAIRCOL), 'hairColor')); base(chips('Barbe', BEARDS, 'beard')); chips('Lunettes', GLASSES, 'glasses');
    base(chips('Haut', TOPS, 'top')); swatches('Couleur du haut', cols(['',...TOPCOL,'#1d1f22','#151a26','#1f3f8f']), 'topColor'); swatches('Pantalon', cols(['',...LEGCOL],{ '':'D’origine', ...LEGNAMES }), 'legs');
    base(swatches('Teint', TONES.map((t,i) => [i,`rgb(${[164,116,88].map((v,k) => Math.min(255,v*Math.pow(t[k],.6))|0)})`,TONENAMES[i]]), 'skin'));
    const size = section('Taille'); size.className = 'skSize'; const r = this.size = el('input'); r.type = 'range'; r.min = .94; r.max = 1.06; r.step = .01; r.setAttribute('aria-label','Taille'); const out = el('output'); size.append(r,out);
    r.onkeydown = e => { if (e.key==='Escape') this.close(); }; // le jeu n'écoute pas le clavier des champs : Échap ferme quand même
    r.oninput = () => { this.look.size = +r.value; this.av.scale.setScalar(this.look.size); this.mark(); }; this.marks.push(() => { r.value = this.look.size; out.textContent = `${((this.look.who?.[0]==='f'?1.71:1.78)*this.look.size).toFixed(2).replace('.',',')} m`; r.setAttribute('aria-valuetext', out.textContent); });
    const foot = el('footer'); foot.append(btn('Au hasard','',() => this.random()), btn('Garder ce style','main',() => this.keep()));
    panel.append(head,body,foot); root.append(top, el('p','skHint',this.g.input.touch ? 'Glisse pour tourner. Pince pour zoomer.' : 'Glisse pour tourner. Molette : zoom.'), panel); document.body.append(root); this.panel = panel;
  }
  mark() { this.marks.forEach(f => f()); }
  set(change) { delete change.name; const before = this.look; this.look = { ...before, ...change }; dress(this.av, this.look); this.mark(); if ((before.who||'m04') !== (this.look.who||'m04')) this.front(); }
  // Homme ou femme : chacun retrouve ses réglages si on revient à lui
  pick(p) { const who = this.look.who||'m04'; if (p.who===who) return; this.kept[who] = this.look; this.set({ ...p, ...this.kept[p.who] }); this.ready(); }
  // Lunettes, casquette et hauts préparés un par un dès l'ouverture : au premier essai, l'écran se figeait jusqu'à une seconde
  async ready() {
    const r = this.g.renderer, who = this.look.who||'m04', faits = this.prets ??= new Set(), libre = () => this.opened && (this.look.who||'m04')===who; if (faits.has(who)) return; faits.add(who);
    try { for (const v of [...GLASSES.map(([glasses]) => ({ glasses })), ...(who==='m04' ? [{ hair:'cap' }, ...TOPS.map(([top]) => ({ top }))] : [])]) {
      await new Promise(f => setTimeout(f,60)); if (!libre()) { faits.delete(who); return; }
      const t = r.getRenderTarget(); dress(this.av, { ...this.look, ...v }, { lod:1 }); r.setRenderTarget(null); const p = r.compileAsync(this.scene, this.cam); r.setRenderTarget(t); dress(this.av, this.look); await p;
    } } catch (e) { console.warn(e); }
  }
  // Nouveau visage : il se présente de face, on ne découvre pas sa nuque
  front() { this.ty = .25+Math.round((this.yaw-.25)/(Math.PI*2))*Math.PI*2; }
  random() { this.set(randomLook(Math.random()*1e6|0, this.look.who||'m04')); this.front(); } // l’homme reste un homme, la femme une femme
  view(v) { this.mode = v; this.tz = 1; this.tp = 0; this.pan.reset(); this.bFace.setAttribute('aria-pressed', v==='face'); this.bFull.setAttribute('aria-pressed', v==='full'); }

  // ---------- Ouvrir, garder, annuler
  open(onClose) {
    if (this.opened) return; const g = this.g; if (!this.scene) this.build(); this.dom(); this.onClose = onClose; this.opened = true;
    this.was = { mode:g.mode, world:g.input.world }; if (g.mode==='world') g.mode = 'panel'; g.input.world = false; g.input.unlock(); g.input.look(); g.input.zoom();
    const cur = g.state.skin || PRESETS[0]; this.look = { size:1, who:'m04', ...cur }; delete this.look.name; this.kept = {};
    // La partie neuve a un brun hors nuancier : sans ça aucune pastille n'est cochée et il est dit « Couleur d’origine »
    const hc = this.look.hairColor, gap = c => [1,3,5].reduce((n,i) => n+Math.abs(parseInt(c.slice(i,i+2),16)-parseInt(hc.slice(i,i+2),16)),0); if (hc && !HAIRCOL.includes(hc)) this.look.hairColor = [...HAIRCOL].sort((a,b) => gap(a)-gap(b))[0]; dress(this.av, this.look); this.mark();
    this.view('full'); this.yaw = this.ty = .25; this.pitch = 0; this.z = 1; this.ease = null; document.body.classList.add('skinning'); this.root.hidden = false; this.body.scrollTop = 0; this.bFace.focus({ preventScroll:true }); this.ready();
  }
  keep() { const g = this.g; g.state.skin = { ...this.look }; g.applySkin(); g.saveNow(); this.close(); }
  close() {
    if (!this.opened) return; const g = this.g; this.opened = false; this.root.hidden = true; document.body.classList.remove('skinning'); g.input.look(); g.input.zoom();
    if (this.was.mode==='world') { g.mode = 'world'; g.input.world = this.was.world; if (!g.input.touch) g.input.lock(); }
    const f = this.onClose; this.onClose = null; f?.();
  }

  // Miniature d'une tenue : dessinée dans un coin du canvas juste avant l'image de l'écran, puis recopiée (une par image)
  thumb() {
    const i = this.thumbs.findIndex(t => !t.done); if (i<0) return; const t = this.thumbs[i], r = this.g.renderer, W = 160, H = 176, pr = r.getPixelRatio(); if (this.g.w < W || this.g.h < H) return; t.done = true;
    const a = this.mini ??= new Avatar(); dress(a, PRESETS[i], { lod:1 }); a.scale.setScalar(1); this.scene.add(a); a.rotation.y = -.3; a.update(.016,0); a.updateMatrixWorld(true); this.av.visible = this.floor.visible = false;
    const c = this.mc ??= new THREE.PerspectiveCamera(17,W/H,.05,10); { const y = PRESETS[i].who[0]==='f' ? -.07 : 0; c.position.set(0,1.66+y,1.45); c.lookAt(0,1.62+y,0); }
    r.setViewport(0,0,W,H); r.setScissor(0,0,W,H); r.setScissorTest(true); r.render(this.scene,c);
    const cv = el('canvas'); cv.width = W*2; cv.height = H*2; cv.getContext('2d').drawImage(r.domElement, 0, r.domElement.height-H*pr, W*pr, H*pr, 0, 0, W*2, H*2); t.img.src = cv.toDataURL('image/jpeg',.9);
    r.setScissorTest(false); r.setViewport(0,0,this.g.w,this.g.h); this.scene.remove(a); this.av.visible = this.floor.visible = true;
  }

  update(dt) {
    if (!this.opened) return; this.thumb();
    const g = this.g, l = g.input.look(), zoom = g.input.zoom(), s = 1/(g.input.sens||1), z0 = this.tz; this.tz = Math.max(.6,Math.min(1.8,z0*Math.exp(zoom*.0042))); const fw = this.panel.offsetLeft || g.w*.66, m = this.pan.step(g, l, 1/z0, 1/this.tz, 1, fw/2, g.h/2, fw, g.h, dt);
    this.ty += l.x*.008*s; this.tp = Math.max(-.25,Math.min(.5,this.tp+l.y*.004*s));
    const k = 1-Math.exp(-dt*12); this.yaw += (this.ty-this.yaw)*k; this.pitch += (this.tp-this.pitch)*k; this.z += (this.tz-this.z)*k;
    const a = this.av; a.rotation.y = this.yaw; a.update(dt,0);
    // cadrage dans la place laissée libre par le panneau
    const W = g.w, H = g.h, pw = this.panel.offsetLeft || W*.66, ph = H-40, cy = H/2, face = this.mode==='face', size = this.look.size||1, low = this.look.who?.[0]==='f' ? .075 : 0;
    const goal = { y:(face?1.655-low:.92)*size, h:face?.46*size:2.02*size, w:face?.36:.8 }, e = this.ease ??= { ...goal }; for (const x in goal) e[x] += (goal[x]-e[x])*(1-Math.exp(-dt*7));
    const c = this.cam, d = Math.max(e.h/ph, e.w/pw)*H/2/Math.tan(c.fov*Math.PI/360)/this.z, floor = Math.asin(Math.max(-1,(.12-e.y)/d)), up = Math.max(this.pitch,floor); this.tp = Math.max(this.tp,floor); // jamais sous le sol : le socle disparaîtrait
    c.aspect = W/H; c.position.set(0, e.y+Math.sin(up)*d, Math.cos(up)*d); c.lookAt(0,e.y,0); c.setViewOffset(W,H,(W-pw)/2-m.x,H/2-cy-m.y,W,H); c.updateProjectionMatrix();
  }
}
