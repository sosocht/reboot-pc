// Chef d'orchestre : crée les systèmes, tient la boucle, relie monde ↔ règles ↔ interface.
import { mille } from './data/money.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Inspector } from './ui/inspect.js';
import { makePhotos, photos, reves } from './ui/photo.js';
import { DreamRoom } from './ui/dream.js';
import { dreamWall } from './world/dreamwall.js';
import { boxArt } from './assembly/art.js';
import { RELEASE } from './data/version.js';
import { BRAND, logoURL } from './assembly/brands.js';
import { bakeSoft } from './world/batch.js';
import { loadAssets, envTexture, ready, prop, person, here, folk, sharpen, scrap, modeste } from './core/assets.js';
import { makeMaterials, setAniso } from './world/textures.js';
import { Garage, BENCH, SPOTS } from './world/garage.js';
import { Ambience, softAO, LISSE } from './world/light.js';
import { pied } from './world/street.js';
import { Input } from './player/input.js';
import { Player } from './player/controller.js';
import { Bench } from './assembly/bench.js';
import { PCView } from './assembly/pcview.js';
import { Monitor } from './assembly/monitor.js';
import * as Mo from './assembly/models.js';
import * as R from './assembly/rules.js';
import { CATALOG, SLOT_INFO, isCase } from './data/catalog.js';
import { GOODS } from './data/goods.js';
import { UPGRADES } from './data/upgrades.js';
import { GOALS, early } from './data/goals.js';
import { MEDALS } from './data/medals.js';
import { newState, migrate } from './core/state.js';
import * as O from './shop/orders.js';
import { Shop } from './shop/shop.js';
import { ROLES } from './shop/team.js';
import { Placer, clearWall, wipBusy } from './shop/place.js';
import { Acts } from './world/acts.js';
import { radioModel } from './world/radio3d.js';
import { Radio, prepare as prepareRadio } from './core/radio.js';
import { RadioPanel } from './ui/radio.js';
import { Desk } from './ui/desk.js';
import { SkinScreen } from './ui/skin.js';
import { calmDoigt } from './ui/cart.js';
import { Dialogs } from './ui/dialogs.js';
import { dress, warm as warmLooks, PRESETS } from './player/looks.js';
import { SaveStore, choose, follows, former, begun, games, gidOf, roomFor, same, SLOTS } from './core/save.js';
import { updateTweens, tweening, tween, wait, clearTweens } from './core/tween.js';
import { initAudio, prepareAudio, prepareBed, setVolume, setFloor, sfx } from './core/audio.js';
import { UI, $, show } from './ui/ui.js';
import { el, eur, typo } from './ui/dom.js';

const PRESET = { low:{ pr:1, shadows:false, post:false }, med:{ pr:1.5, shadows:true, post:false }, high:{ pr:1.5, shadows:true, post:true } };
// Rendu « caméra » (contraste doux, vignettage, grain léger), ajouté à la passe de sortie : une passe plein écran de moins
const TEINTE = `float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,.94);c=mix(c,c*c*(3.-2.*c),.22);c+=mix(vec3(-.008,.0,.014),vec3(.006,.002,-.005),smoothstep(.2,.8,l));`, BORDS = 'vec2 d=vUv-.5;c*=1.-dot(d,d)*.62;';
const GRADE = [`varying vec2 vUv;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}`, `vec3 c=gl_FragColor.rgb;${TEINTE}${BORDS}c+=(h(vUv*800.+t)-.5)*.022;gl_FragColor=vec4(c,1.);`];
// Sans la passe de sortie (basse, moyenne), chaque matière fait la même correction, et un voile multiplié assombrit les bords : même image à tous les réglages.
// Le signe de l'exposition l'annonce : les vues de près (positives) restent comme elles sont, et aucune matière n'est à refaire.
{ const C = THREE.ShaderChunk; C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('color *= toneMappingExposure / 0.6;','color *= abs( toneMappingExposure ) / 0.6;'); C.colorspace_fragment += `\n#ifdef TONE_MAPPING\nif ( toneMappingExposure < 0. ) { vec3 c=gl_FragColor.rgb;${TEINTE}gl_FragColor.rgb=max(c,0.); }\n#endif\n`; }
const voile = () => { const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.PlaneGeometry(2,2), new THREE.ShaderMaterial({ vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader:`varying vec2 vUv;void main(){vec3 c=vec3(1.);${BORDS}gl_FragColor=vec4(c,1.);}`, depthTest:false, depthWrite:false, toneMapped:false, transparent:true, blending:THREE.CustomBlending, blendSrc:THREE.ZeroFactor, blendDst:THREE.SrcColorFactor, blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneFactor })); m.frustumCulled = false; s.add(m); return s; };
const coarse = document.documentElement.classList.contains('tactile'), reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
// Boîte dont seule la face avant a une image : cinq faces unies d'un coup, puis l'image
const carton = (w,h,d) => { const g = new THREE.BoxGeometry(w,h,d), I = [...g.index.array]; g.setIndex([...I.slice(0,24),...I.slice(30),...I.slice(24,30)]); g.clearGroups(); g.addGroup(0,30,0); g.addGroup(30,6,1); return g; };
const VIDE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#'; // place d'une photo pas encore arrivée ; son nom suit, pour la compléter
class Game {
  async boot() {
    this.ui = new UI(); this.ui.state = () => this.state; this.store = new SaveStore(); this.store.onStatus = () => this.state && this.saveLabel(); this.store.onOther = (s, at) => this.state && this.other(s, at); this.prefs = { quality:'auto', sens:1, vol:.7, ...this.store.prefs() }; this.mode = 'load'; this.near = null; this.time = 0;
    const canvas = $('view'), r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true, powerPreference:'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = true; r.debug.checkShaderErrors = false; /* la vérification bloque à chaque nouvelle matière */ r.shadowMap.type = THREE.PCFShadowMap; r.localClippingEnabled = true; setAniso(Math.min(8, r.capabilities.getMaxAnisotropy()));
    let n = 0; const step = () => { $('loadBar').style.width = `${Math.min(100, ++n/16*60)}%`; return new Promise(f => setTimeout(f)); }; await step();
    const files = loadAssets(r.capabilities.getMaxAnisotropy(), step); files.then(() => { if (!coarse) return; const s = this.store.local(); [s?.skin?.who,...(s?.team||[]).map(t => ROLES[t.role]?.skin.who)].forEach(person); }).catch(() => {}); // pendant que les polices arrivent ; puis toi et ton équipe, sans attendre le titre
    await Promise.race([Promise.all(['700 40px "Barlow Condensed"','600 40px "Barlow Condensed"','500 16px Barlow'].map(f => document.fonts.load(f))).catch(() => {}), new Promise(f => setTimeout(f,2500))]);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(64, 1, .03, 90); const pm = new THREE.PMREMGenerator(r), env = (await files, pm.fromEquirectangular(envTexture()).texture); this.env = env; this.scene.environment = env;
    this.M = await makeMaterials(step); this.makeThumbs(); await step();
    if (modeste) document.documentElement.classList.add('modeste'); const q = this.q = this.debut(); this.low = coarse || this.prefs.quality==='low'; this.garage = new Garage(this.scene, this.M, { shadows:q.shadows, shadowSize:coarse?1024:2048 }); this.monitor = new Monitor(this.scene, BENCH.screen); await step();
    this.input = new Input(canvas); this.input.sens = this.prefs.sens; this.player = new Player(this.scene, this.camera, this.input, this.garage.colliders, reduced); this.bench = new Bench(this); this.shop = new Shop(this); this.player.route = (...a) => this.shop.nav.path(...a); this.placer = new Placer(this); this.dlg = new Dialogs(this); this.desk = new Desk(this); this.radio = new Radio(); this.radioP = new RadioPanel(this);
    this.inspect = new Inspector(this); this.dream = new DreamRoom(this); this.cadres = []; this.wall = dreamWall((i,w,h) => this.cadre0(i,w,h)); this.scene.add(this.wall.g); this.skin = new SkinScreen(this); this.radio3d = radioModel(this.M); this.radio3d.position.set(.74,BENCH.y,-3.24); this.radio3d.rotation.y = -.35; this.scene.add(this.radio3d); this.stockProps(); this.amb = new Ambience(r, this.scene, this.garage, env); this.post(); this.applyQuality(); this.wire(); this.touchUi(); await ready(k => $('loadBar').style.width = `${50+k*35}%`); addEventListener('resize', () => this.resize()); this.resize(); this.watchDensity();
    canvas.addEventListener('webglcontextlost', () => { this.saveNow(); this.store.push(); this.lost = true; this.input.unlock(); this.askLost(); }); canvas.addEventListener('webglcontextrestored', () => { this.lost = false; show($('confirm'),false); const old = this.env; this.env = new THREE.PMREMGenerator(r).fromEquirectangular(envTexture()).texture; /* les reflets vivent dans la carte graphique : à refaire */ for (const s of [this.scene,this.inspect.scene,this.dream.scene,this.skin.scene]) if (s?.environment===old) s.environment = this.env; this.amb.reset(this.env); this.applyQuality(); });
    setVolume(this.prefs.vol); this.load(this.store.local() || newState()); await this.premiere(); this.mode = 'menu'; this.menu('title'); for (const e of document.querySelectorAll('.info .rel')) e.textContent = RELEASE;
    $('loading').classList.add('gone'); setTimeout(() => $('loading').remove(), 700); this.clock = performance.now(); r.setAnimationLoop(t => this.tick(t));
    this.behind();
    this.cloud = this.store.cloud().then(s => { this.asked = true; this.onCloud(s); }); if (this.store.lost) setTimeout(() => { this.late = true; this.saveLabel(); }, 8000); /* compte injoignable */ this.hot();
  }
  // Avant la première image : les programmes de la carte graphique sont préparés à côté (l'écran de chargement vit), puis les reflets de la pièce. Sans cela, la première image bloquait tout
  async premiere() {
    const r = this.renderer, a = this.amb, pret = async (cam, cible) => { r.setRenderTarget(cible); const p = r.compileAsync(this.scene, cam); r.setRenderTarget(null); await Promise.race([p, new Promise(f => setTimeout(f,15000))]); };
    try { this.garage.update(0,0); await pret(a.in.c.children[0], a.in.rt); $('loadBar').style.width = '93%'; a.tick(0, () => this.movers(), true, this.decoViews); await pret(this.camera, this.q.post ? this.composer.readBuffer : null); } catch (e) { console.warn(e); r.setRenderTarget(null); }
  }
  hot() { const h = window.claude?.hot; if (!h) return; try { h.snapshot(() => ({ on:this.mode!=='menu' })); h.ready?.(d => { if (d?.on) this.start(); }); } catch {} }
  // Réponse du compte : cet appareil suit s'il est en retard, sinon il envoie ce que le compte n'a pas encore
  onCloud(s) { this.other(s); this.saveLabel(); }
  other(s, at) {
    const st = this.store, mine = this.state; if (s && choose(mine, s, st.known)==='theirs') return this.follow(s, at);
    if (s && !follows(mine, s) && !st.keep(s)) return this.full(); st.hold = false; if (at) st.seen = at;
    if (begun(mine) && s?.savedAt !== mine.savedAt) st.send(mine);
  }
  // Reprend ici la partie avancée sur un autre appareil, où qu'on en soit
  follow(s, at) {
    const st = this.store; st.hold = true; if (!follows(s, this.state) && !st.keep(this.state)) return this.full();
    if (this.mode==='place') this.placer.cancel(); for (const x of [this.skin,this.inspect,this.dream,this.desk,this.radioP]) if (x.isOpen || x.open===true) x.close();
    this.mode = 'menu'; this.closePanel(); this.input.unlock(); st.adopt(s, at); this.load(JSON.parse(JSON.stringify(s))); this.menu('title');
  }
  full() { const st = this.store; st.hold = false; st.canWrite = false; st.set('local'); /* rien n’est écrasé, et le menu ne dit plus « sur ton compte » */ this.noRoom(); }
  // Revient à la partie mise de côté ; celle en cours prend sa place. stamp : décision du joueur, tous ses appareils la suivent
  stamp() { return Math.max(Date.now(), (this.state.chosen||0)+1); }
  noRoom() { this.ask('Ce navigateur refuse d’enregistrer\u00a0: ta partie ne peut pas être mise de côté. Rien n’est effacé.','Compris', () => {}); } /* une fenêtre : un bandeau resterait caché sous le menu */
  resumeGame(s) { if (!this.store.keep(this.state)) return this.noRoom(); this.load({ ...JSON.parse(JSON.stringify(s)), gid:gidOf(s), chosen:this.stamp() }); this.store.save(this.state); this.menu('title'); }
  saveLabel() { const st = this.store; $('saveInfo').textContent = st.status==='cloud' ? 'Partie enregistrée sur ton compte Claude.' : st.safe===false ? 'Ce navigateur refuse d’enregistrer. Ta partie sera perdue en fermant la page.' : 'Partie enregistrée sur cet appareil.'; if (coarse) $('saveInfo').textContent += ` ${RELEASE}${this.mt?.s ? `, ${this.mt.s}` : ''}`; /* téléphone : version et images par seconde ici, pas pendant le jeu */ show($('saveInfo'), begun(this.state) || this.paused || st.safe===false); /* partie neuve : rien n’est encore enregistré */ const L = st.kept(); this.slots(L); const k = this.back = former(L.filter(x => same(x,this.state)), this.state); /* copie plus avancée de cette même partie */ show($('bKept'), !!k); if (k) $('bKept').textContent = `Revenir à ma partie\u00a0: jour ${k.day||1}, ${eur(k.money)}`; if (!begun(this.state) && !this.paused && this.pitchLine) { const lead = document.querySelector('#menu .lead'), t = this.asked || this.late || !st.waits() ? st.lostText() : ''; /* on attend d’abord la réponse du compte */ lead.textContent = t || this.pitchLine; } }

  // Mes parties : celle en cours et les autres. Un clic sur une autre la reprend ; une place libre en commence une
  slots(L) {
    const s = this.state, box = $('slots'), G = games(L,s), on = G.length > 0; if (on && !begun(s)) G.push(s); /* partie neuve, pas encore commencée : elle a déjà sa ligne */ show(box, on); show($('slotsFull'), on && G.length >= SLOTS); if (!on) return; const key = document.activeElement?.closest?.('#slots') && document.activeElement.dataset.k;
    const rows = G.map(k => { const cur = k===s, row = el('div','slot'+(cur?' cur':'')), b = el('button','go'); b.type = 'button'; b.dataset.k = gidOf(k); b.append(el('b','',`Jour ${k.day||1}`), el('span','',`${eur(k.money)}, ${O.level(k)} étoile${O.level(k)>1?'s':''}`)); if (cur) { b.setAttribute('aria-current','true'); b.append(el('i','','En cours')); b.onclick = () => this.start(); } else b.onclick = () => this.resumeGame(k); row.append(b);
      if (!cur) { const x = el('button','x'); x.type = 'button'; x.setAttribute('aria-label',`Supprimer la partie du jour ${k.day||1}`); x.title = 'Supprimer'; x.onclick = () => { this.ask(`Supprimer la partie du jour ${k.day||1}, ${eur(k.money)} ? Elle sera perdue pour toujours.`,'Supprimer', () => { if (!this.store.drop(k)) return this.noRoom(); this.saveLabel(); }, 'Garder'); setTimeout(() => $('confNo').focus({ preventScroll:true })); /* Entrée ne supprime jamais */ }; row.append(x); } return row; });
    for (let i=G.length;i<SLOTS;i++) { const row = el('div','slot free'), b = el('button','go','Nouvelle partie'); b.type = 'button'; if (i===G.length) b.id = 'bNew'; b.disabled = !roomFor(L,s); b.onclick = () => this.newGame(); row.append(b); rows.push(row); }
    $('slotList').replaceChildren(...rows); if (key) [...box.querySelectorAll('.go')].find(b => b.dataset.k===key)?.focus({ preventScroll:true });
  }
  newGame() { if (!roomFor(this.store.kept(),this.state)) return; this.ask('Commencer une nouvelle partie ? Les autres restent enregistrées.','Nouvelle partie', () => { if (!this.store.keep(this.state)) return this.noRoom(); this.restart(); }, 'Annuler'); }

  // ---------- Rendu
  quality() { const p = this.prefs.quality; return { ...PRESET[p==='auto' ? (coarse?'med':'high') : p] }; }
  post() { const s = new THREE.WebGLRenderTarget(4,4,{ type:THREE.HalfFloatType, samples:4 }), c = this.composer = new EffectComposer(this.renderer, s); c.renderTarget1.samples = 0; /* seule la scène (renderTarget2) a besoin de l'antialias */ c.addPass(new RenderPass(this.scene, this.camera)); const ao = this.ao = new GTAOPass(this.scene, this.camera, 4, 4); softAO(ao); ao.blendIntensity = .95; const nm = ao.normalMaterial; if (nm) { this.aoNear = { value:0 }; this.aoSee = { value:1 }; nm.onBeforeCompile = s => { s.uniforms.uNear = this.aoNear; s.uniforms.uSee = this.aoSee; s.vertexShader = 'attribute float torso; varying float vTorso; varying float vCorps; varying vec3 vNear;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvNear = mvPosition.xyz; vTorso = torso; vCorps = 0.;\n#ifdef USE_SKINNING\nvCorps = 1.;\n#endif'); /* le corps seul s’efface de près : un mur collé à l’œil perdait un disque sombre */ s.fragmentShader = 'varying vec3 vNear; varying float vTorso; varying float vCorps; uniform float uNear; uniform float uSee;\n'+s.fragmentShader.replace('void main() {','void main() { float far = length( vNear ); if ( vCorps > .5 && far < uNear || uSee < .5 && vTorso > .15 && far < 2. ) discard;'); }; } /* la manche effacée ne laisse pas d'ombre */ const size = ao.setSize.bind(ao); ao.setSize = (w,h) => size(Math.ceil(w/2),Math.ceil(h/2)); const base = ao.render.bind(ao); ao.render = (...a) => { const hid = []; if (this.aoNear) { const f = this.player?.avatar?.fade; this.aoNear.value = f?.near.value||0; this.aoSee.value = f?.see.value ?? 1; } this.scene.traverseVisible(o => { if ((o.isMesh || o.isSprite /* la poussière soufflée devenait des plaques noires */) && o.material.transparent) hid.push(o); }); hid.forEach(o => o.visible = false); const A = this.player?.avatar, tete = A?.hideHead ? [A.mats[1],A.mats[2]].filter(m => m?.visible) : []; if (A?.shade?.visible) tete.push(A.shade); /* le volume d’ombre des cheveux, vu par la tranche, traçait une ligne noire */ tete.forEach(m => m.visible = false); /* 1re personne : la tête invisible laissait une ombre de contact, un arc noir devant les yeux */ base(...a); tete.forEach(m => m.visible = true); hid.forEach(o => o.visible = true); }; c.addPass(ao); c.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(4,4), .1, .1, 2.8)); { const f = this.bloom.setSize.bind(this.bloom); this.bloom.setSize = (w,h) => f(w/2,h/2); } this.bloom.highPassUniforms.smoothWidth.value = 1.2; { const f = this.bloom.materialHighPassFilter; f.fragmentShader = f.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );','vec4 texel = texture2D( tDiffuse, vUv ); if ( ! ( dot( texel.rgb, vec3( 1. ) ) < 3e4 ) ) texel = vec4( 0., 0., 0., 1. ); texel.rgb = min( texel.rgb, vec3( 8. ) ); /* boutique blanche : dalles et soleil, étalés trop loin, voilaient de gris tous les noirs */'); } /* un seul pixel sans valeur (reflet calculé hors limites) se répandait dans le halo : écran noir pendant une image */ /* seules les lampes rayonnent : un sol au soleil mettait un voile blanc sur toute l'image */ const out = this.grade = new OutputPass(), m = out.material; out.uniforms.t = { value:0 }; m.fragmentShader = m.fragmentShader.replace('varying vec2 vUv;', GRADE[0]).replace(/}\s*$/, GRADE[1]+'}'); out.uniforms.px = { value:new THREE.Vector2() }; m.fragmentShader = m.fragmentShader.replace('void main() {',LISSE[0]+'\nvoid main() {').replace('// tone mapping',LISSE[1]); c.addPass(out); }
  applyQuality() { const q = this.q; this.ao.enabled = q.ao !== false; this.garage.sun.castShadow = true; /* réglage léger : ombre fixe, sinon le soleil traverse le toit et les murs */ this.garage.tubes[0].l.castShadow = true; /* celle du néon aussi : sans elle l'établi s'éclaircissait d'un coup */ this.low = coarse || !q.shadows; if (this.shop) this.shop.street.low = this.low; this.sf = 0; this.resize(); }
  // Changer de qualité en jeu : les matières sont préparées à côté, puis tout bascule d'un coup (l'image gelait de 2 à 12 s)
  async toQuality(q) {
    const n = this.qn = (this.qn||0)+1, r = this.renderer;
    if (q.post!==this.q.post) try { r.setRenderTarget(q.post ? this.composer.readBuffer : null); r.compile(this.scene, this.camera); r.setRenderTarget(null); const end = performance.now()+20000; while (performance.now() < end && !r.info.programs.every(p => p.isReady())) await new Promise(f => setTimeout(f,60)); } catch (e) { r.setRenderTarget(null); console.warn(e); }
    if (n===this.qn) { this.q = q; this.applyQuality(); }
  }
  pixels() { return Math.min(devicePixelRatio||1, this.q.pr, Math.max(1, Math.sqrt(4.5e6/(Math.max(1,innerWidth)*Math.max(1,innerHeight))))); } // jamais plus de 4,5 millions de pixels (écran 4K ou 5K)
  resize() { const w = Math.max(1,innerWidth), h = Math.max(1,innerHeight), pr = this.pixels(), fin = pr < 1.3 ? 1/pr : 0; this.grade.uniforms.px.value.set(fin/w,fin/h); this.grade.needsSwap = this.ao.enabled; /* nombre pair d'échanges : la scène retombe toujours dans le tampon antialiasé */ this.stillT = undefined; this.renderer.setPixelRatio(pr); this.renderer.setSize(w,h,false); this.composer?.setPixelRatio(pr); this.composer?.setSize(w,h); this.camera.aspect = w/h; this.camera.updateProjectionMatrix(); this.w = w; this.h = h; }
  // Images par seconde, comptées sur une demi-seconde. Sous un menu l'image est figée : on ne compte pas
  meter(now) { const m = this.mt ??= { t:now, n:0 }; if (this.still || this.mode==='menu' || now-m.t > 5000) { m.t = now; m.n = 0; return; } m.n++; const d = now-m.t; if (d < 500) return; const t = `${Math.round(m.n*1000/d)} FPS`; m.t = now; m.n = 0; if (t!==m.s) { m.s = t; for (const e of document.querySelectorAll('.info .fps')) e.textContent = t; } }
  // Qualité automatique : un cran en moins après deux mesures lentes, rendu quand le jeu tient les 60 images
  steps() { const q = this.quality(), sharp = r => Math.min(devicePixelRatio||1, q.pr) > r; return [q.post && (q => q.ao = false), sharp(1.25) && (q => q.pr = 1.25), q.post && (q => q.post = false), sharp(1) && (q => q.pr = 1), q.shadows && (q => q.shadows = false)].filter(Boolean); }
  // Au lancement : le réglage que ce téléphone tenait la dernière fois ; la première fois, léger d'office s'il est modeste (mémoire ou cœurs comptés)
  debut() { const q = this.quality(); if (this.prefs.quality!=='auto') return q; const S = this.steps(), lvl = Math.min(S.length,this.prefs.cran ?? (modeste ? S.length : 0)); if (lvl) { S.slice(0,lvl).forEach(f => f(q)); this.aq = { lvl, min:0, t:0, n:0, skip:2.5, slow:0, fast:0, ref:0, cap:0 }; } return q; }
  auto(dt) {
    if (this.prefs.quality!=='auto' || document.hidden || this.still) return; const a = this.aq ??= { lvl:0, min:0, t:0, n:0, skip:2.5, slow:0, fast:0, ref:0, cap:0 };
    if (dt > .25) { a.skip = 1; a.t = a.n = a.slow = a.fast = 0; return; } // retour d'onglet, chargement, gros à-coup : ne compte pas
    if ((a.skip -= dt) > 0) return; a.t += dt; a.n++; if (a.t < 2.5) return; const fps = this.fps = a.n/a.t; a.t = a.n = 0;
    const set = l => { a.lvl = l; if (this.prefs.cran!==l) { this.prefs.cran = l; this.store.setPrefs(this.prefs); } a.skip = 1; a.slow = a.fast = 0; const q = this.quality(); this.steps().slice(0,l).forEach(f => f(q)); a.skip = 99; this.toQuality(q).then(() => { a.skip = 1; }); };
    if (a.ref) { const ref = a.ref; a.ref = 0; if (fps < ref*1.08) { a.cap = ref; return set(a.lvl-1); } } // le cran n'a rien apporté (économie d'énergie, écran à 30 Hz) : on le rend
    if (fps > 4 && fps < 40 && !(a.cap && Math.abs(fps-a.cap) < a.cap*.12)) { a.fast = 0; const S = this.steps().length; if (++a.slow < (fps < 22 ? 1 : 2) || a.lvl >= S) return; if (a.rose) { a.min = a.lvl+1; a.rose = false; } if (fps < 22) return set(S); /* vraiment lent (jamais corrigé avant sous 14 images/s) : tout de suite le plus léger */ a.ref = fps; set(a.lvl+1); }
    else { a.slow = 0; if (fps < 57 || a.lvl <= a.min) { a.fast = 0; return; } if (++a.fast >= 8) { a.rose = true; set(a.lvl-1); } }
  }
  // Derrière l'écran titre : ceux qu'on voit tout de suite, puis tout le monde, les photos du catalogue et les matières en pleine qualité
  async behind() {
    const calm = n => new Promise(f => setTimeout(f,this.mode==='menu' ? n : n*5)), soon = n => new Promise(f => setTimeout(f,n));
    setTimeout(() => this.warmUp(),300); this.habille = (async () => { await this.need(); if (this.aHabiller) await warmLooks([this.state.skin],{ av:this.player.avatar }).catch(e => console.warn(e)); this.dress(); })(); await this.habille; this.photograph(); const tous = calm(400).then(folk) /* les corps des clients pèsent : pas pendant que « Jouer » répond */, fin = soon(900).then(() => sharpen(() => calm(30)));
    await soon(this.mode==='menu' ? 600 : 2500); /* « Jouer » déjà touché : les premiers pas d’abord */ await this.warmShaders(); await tous; await this.shop.prepare(); await this.warmSkin(); await this.desk.prepare(); await fin;
  }
  // Mur de rêve : cadres noirs (il n'est pas dans la vue du titre), remplis quand les photos arrivent
  cadre0(i, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; this.cadres.push([i,c]); return c; }
  // Toi et ton équipe : ces corps-là doivent être arrivés avant de jouer
  cast() { const s = this.state; return [s.skin?.who,...s.team.map(t => ROLES[t.role]?.skin.who)]; }
  need() { return Promise.all(this.cast().map(person)); }
  get pret() { return this.cast().every(here); }
  // Les photos du catalogue n'ont pas à retenir « Jouer » : ce qui les attendait est complété à leur arrivée
  async photograph() { await photos(); this.cartons(); const L = await reves(); for (const [i,c] of this.cadres.splice(0)) if (L[i]) { c.getContext('2d').drawImage(L[i],0,0,c.width,c.height); this.wall.g.traverse(o => { if (o.material?.map?.image===c) o.material.map.needsUpdate = true; }); } this.amb.sig = ''; /* reflets refaits avec elles */ for (const d of this.state.deco) if (d.items) this.showItems(d); for (const i of document.querySelectorAll('img[src^="data:image/gif"]')) i.src = this.thumbs[i.src.split('#')[1]] || i.src; this.stillT = undefined; }
  dress() { if (this.aHabiller && here(this.state.skin?.who)) { this.aHabiller = false; this.applySkin(); } if (!this.nus || !this.pret) return; this.nus = false; this.applySkin(); this.shop.team.reset(); }
  // Matières préparées en douce après le menu : pas d'à-coup à la première ouverture de l'établi, de la vue rapprochée ou du personnage
  async warmShaders() {
    const r = this.renderer, make = (o, cam, scene, target=null) => { r.setRenderTarget(target); const p = r.compileAsync(o, cam, scene); r.setRenderTarget(null); return p; };
    try {
      { const a = this.player.avatar; a.ghost = .5; const p = make(this.scene, this.camera, null, this.q.post ? this.composer.readBuffer : null); a.ghost = 1; await p; } // cheveux en fondu préparés aussi : pas d'à-coup au premier changement de vue
      await make(this.scene, this.camera, null, this.q.post ? this.composer.readBuffer : null);
      const g = new THREE.Group(), led = new THREE.MeshStandardMaterial({ emissive:'#2a5cff' }); for (const id of ['zenix_x9','azuro_b650','nvidor_90','calme_tower','corsaro_h240','intrel_i7','corsaro_d5','sumsang_1t','corsaro_750']) g.add(Mo.showPart(CATALOG[id].slot, id, led));
      await make(g, this.inspect.cam, this.inspect.scene); await make(this.inspect.veil, this.inspect.veilCam, null);
      const k = this.skin; if (!k.isOpen) { if (!k.scene) k.build(); dress(k.av, this.state.skin); await make(k.scene, k.cam, null); }
    } catch (e) { console.warn(e); }
  }
  // Le son (contexte, bruits de fond, instruments de la radio) puis les logos des marques sont calculés pendant le menu, un morceau à la fois :
  // pas d'à-coup au premier « Jouer », à la première radio ni à la première ouverture de l'ordinateur
  async warmUp() {
    const next = () => new Promise(f => setTimeout(f,60));
    try {
      const ac = prepareAudio(); if (ac) { for (const n of ['street','tube','pcs','fan','load','blow']) { await next(); await prepareBed(n); } prepareRadio(ac, this.state.radio.st); }
      for (const brand of new Set([...Object.values(CATALOG),...Object.values(GOODS)].map(p => p.brand))) { await next(); logoURL(brand); logoURL(brand,{ onDark:true }); }
    } catch (e) { console.warn(e); }
  }
  // « Personnage » : panneau et miniatures préparés tant qu'on est sur l'écran titre (sinon ils le sont à l'ouverture, comme avant)
  async warmSkin() {
    const k = this.skin, title = () => this.mode==='menu' && !this.paused && !k.isOpen && !document.hidden, wait1 = () => new Promise(f => setTimeout(f,120));
    try { if (!title()) return; if (!k.scene) k.build(); k.dom(); for (const p of PRESETS) { if (!title()) return; await warmLooks([p], { lod:1 }); await wait1(); if (!title()) return; k.thumb(); } } catch (e) { console.warn(e); }
  }
  // Studio photo : même éclairage pour les vignettes et la vue rapprochée
  studio() { const s = new THREE.Scene(); s.environment = this.env; s.environmentIntensity = 1.15; s.environmentRotation.y = 1.2; for (const [c,i,x,y,z] of [['#fff4e4',2.6,.6,1,1.1],['#bcd0ff',1.5,-1.2,.35,.4],['#ffffff',1.6,.2,.6,-1.3]]) { const d = new THREE.DirectionalLight(c,i); d.position.set(x,y,z); s.add(d); } return s; }
  // Photo prise dans un coin du canvas, au début de la prochaine image
  photo(f) { return new Promise((ok,no) => (this.poses ??= []).push(() => { try { f(); ok(); } catch (e) { no(e); } })); }
  makeThumbs() { Object.assign(this, makePhotos(this.renderer, () => this.studio(), () => this.env, () => { this.stillT = undefined; })); }
  thumb(id) { return this.thumbs[id] || VIDE+id; }
  goodsPic(id) { return this.pics[id]; }
  item(id) { const p = CATALOG[id] || GOODS[id]; return { id, thumb:this.thumb(id), logo:logoURL(p.brand), brand:p.brand, name:p.name, spec:p.spec, price:p.buy, cat:p.slot || 'goods', perf:p.fps || p.perf*100 || p.watts || p.cools || p.gb || p.maxGpu || 0 }; }
  adviseFor(id) { const b = this.state?.build, p = CATALOG[id]; return b && p ? R.advise(b,id) : null; }
  // Rayonnage de gauche : le vrai stock du joueur, un carton par pièce (photo + logo). On en prend une, son carton part ; les autres ne bougent pas
  stockProps() { this.packs = { gpu:[.31,.2,.1], motherboard:[.27,.24,.07], case:[0,0,0], cpu:[.12,.12,.08], cooler:[.16,.2,.13], ram:[.17,.1,.04], ssd:[.14,.1,.03], psu:[.24,.16,.12], fan:[.14,.14,.04] }; this.packSide = {}; this.packed = []; this.scene.add(this.pack3d = new THREE.Group()); this.arts = {}; }
  syncStock(all) {
    const S = this.state?.stock, D = this.packs, P = this.packed; if (!S || !P) return; const n = id => D[CATALOG[id]?.slot]?.[0] ? S[id]||0 : 0, key = Object.keys(S).map(id => id+n(id)).join(); if (!all && key===this.packKey) return; this.packKey = key;
    const seen = {}; this.packed = P.filter(o => { seen[o.id] = (seen[o.id]||0)+1; if (!all && seen[o.id] <= n(o.id)) return true; seen[o.id]--; o.m.removeFromParent(); o.m.geometry.dispose(); return false; });
    for (const id of Object.keys(S)) for (let k = seen[id]||0; k < n(id); k++) { const [w,h,d] = D[CATALOG[id].slot]; let best = null;
      for (let b=0;b<6;b++) { const L = this.packed.filter(o => o.b===b).sort((p,q) => p.a-q.a), used = L.reduce((t,o) => t+o.w,0); let a = .02; for (const o of L) { if (o.a-a >= w+.022) break; a = o.a+o.w+.022; } if (a+w <= .82 && (!best || used < best.used-.01)) best = { b, a, used }; } /* la travée la moins pleine */
      if (!best) continue; /* rayonnage plein : le reste est derrière */ const { b, a } = best, br = BRAND[CATALOG[id].brand], s = this.packSide[br.k] ??= new THREE.MeshStandardMaterial({ color:br.bg, roughness:.5 }), m = new THREE.Mesh(carton(w-.002,h,d), [s,this.arts[id]||s]), r = Math.sin(a*31+b*7);
      m.position.set(-4.06+r*.01,[.92,1.41,.43][b>>1]+h/2+.001,(b%2 ? -1.55 : -2.52)+.41-a-w/2); m.rotation.y = Math.PI/2+r*.06; m.castShadow = m.receiveShadow = true; this.pack3d.add(m); this.packed.push({ id, b, a, w, m }); }
    if (this.mode!=='load') this.cartons();
  }
  // La face imprimée d'un carton demande la photo 3D de la pièce : jamais avant le titre, puis une à la fois (2 s d'image figée au démarrage)
  async cartons() {
    if (this.imprime) return; this.imprime = true; await photos(); let o; const rate = new Set();
    while ((o = this.packed.find(o => !this.arts[o.id] && !rate.has(o.id)))) {
      const { id } = o, [w,h] = this.packs[CATALOG[id].slot]; await new Promise(f => setTimeout(f,30));
      try { let pic; await this.photo(() => { pic = this.pics[id]; }); await pic?.decode?.(); this.arts[id] = boxArt(id,w*1000,h*1000,pic); } catch (e) { console.warn(e); rate.add(id); continue; }
      for (const x of this.packed) if (x.id===id) x.m.material[1] = this.arts[id]; this.stillT = undefined;
    }
    this.imprime = false;
  }
  // Objectif hors de l'image : le repère reste au bord, du côté où tourner la tête
  // Quelqu'un entre l'œil et l'objectif : le repère s'effacerait sur son visage ou son ventre comme un autocollant
  masked(p) { const c = this.camera.position, dx = p.x-c.x, dz = p.z-c.z, L = Math.hypot(dx,dz) || 1, hit = q => { const x = q.x-c.x, z = q.z-c.z, t = (x*dx+z*dz)/L; return t > .2 && t < L-.5 && Math.abs(x*dz-z*dx)/L < .3 && c.y+(p.y-c.y)*t/L < 1.9; }; return this.shop.people.some(q => !q.gone && hit(q.pos)) || this.shop.team.people.some(q => hit(q.pos)) || this.player.blend > .5 && hit(this.player.pos); }
  edge(p) { const v = (this.ev ??= new THREE.Vector3()).copy(p); this.camera.worldToLocal(v); const side = v.x < 0 ? 'left' : 'right'; return { x:side==='left' ? 0 : this.w, y:this.h*(coarse ? .36 : .5) /* au-dessus des pouces et de leurs boutons */, side }; }
  project(p) { const v = this.pv ??= new THREE.Vector3(); v.copy(p).project(this.camera); return { x:(v.x*.5+.5)*this.w, y:(-v.y*.5+.5)*this.h, ok:v.z<1 && Math.abs(v.x)<1.02 && Math.abs(v.y)<1.02, z:v.z }; }

  // ---------- État ↔ monde
  load(s) {
    clearTweens(); this.closePanel?.(); this.desk?.isOpen && this.desk.close(); this.won = []; this.wonT = 5; const raw = JSON.stringify(s), lost = []; this.state = migrate(s, lost); this.state.gid ||= gidOf(this.state); if (lost.length) this.damaged(raw, lost.length); clearWall(this.state); this.state.radio.on = false; // silence tant que le joueur n'allume pas la radio
    const g = this.garage, p = this.player; g.renovate(s); this.amb.dress(); setFloor(s.use.floor); p.ground(); this.later = null; p.pos.set(s.player.x,0,s.player.z); p.yaw = s.player.yaw; p.pitch = s.held ? -.3 : Math.max(-1.1,Math.min(.6,s.pitch)); /* on reprend en regardant ce qu’on regardait : le PC porté était hors de l’image, le carton aussi */ p.face = p.yaw+Math.PI; p.fv = 0; /* en 3e personne, il reprenait face à la caméra */ p.setView(s.view); this.viewLabel(); p.blend = s.view==='tp'?1:0; p.busy = false; p.auto = null; p.from = null; p.hands(null); p.avatar.crouch = p.avatar.lean = p.avatar.heel = 0; p.carrying = false; this.lock = false; this.bench.halt(); if (this.bench.active) { this.bench.active = false; this.ui.bench(false); this.ui.spots([]); this.ui.result(null); }
    scrap(this.view); this.view = null; scrap(this.hv); this.hv = null; if (this.mode==='load') { this.aHabiller = true; this.player.avatar.rig.visible = false; } /* au démarrage : derrière le titre, où on ne le voit pas */ else { this.aHabiller = false; this.applySkin(); } this.placer.sync(); this.syncPCs(); if (s.build) { this.view = new PCView(s.build); this.scene.add(this.view); this.bench.pose(0); } if (s.held) this.hold(s.held.counted || s.held.order && this.order(s.held)?.kind!=='build' ? this.showTag(new PCView(s.held),s.held) : new PCView(s.held)); /* rechargé PC en main : son post-it (prix, prénom) reste collé */
    this.pallet(); this.syncStock(true); this.syncBox(); this.shop.reset(); this.idleScreen(); g.daylight(s.bilan ? .85 : .1+this.shop.hour()*.75); /* bilan pas encore lu : c'est encore le soir */ this.tune(); this.goals(true); this.nus = !this.pret; if (this.nus && !this.aHabiller) this.vetu(); /* au démarrage, behind() s’en charge, par petits morceaux */
  }
  // Partie abîmée : l'original est mis de côté tel quel, et on le dit (après le menu, qui ferme les fenêtres)
  damaged(raw, n) { const ok = this.store.original(raw); setTimeout(() => this.ask(`Une partie de ta sauvegarde était illisible\u00a0: ${n>1 ? n+' éléments ont été retirés' : '1 élément a été retiré'} pour pouvoir l’ouvrir. ${ok ? 'L’original est gardé intact sur cet appareil.' : 'L’original n’a pas pu être copié\u00a0: rien ne sera enregistré par-dessus.'}`,'Compris', () => {})); }
  applySkin() { if (!here(this.state.skin?.who)) return; const a = this.player.avatar; dress(a, this.state.skin); a.rig.visible = true; a.headless = a.hideHead; }
  tune() { const r = this.state.radio; this.radio.set(r.on && this.state.power, r.st, r.vol); }
  syncBox() { const n = this.state.box.length; if (!this.carton) { const c = prop('cardboard_box_01'); c.scale.setScalar(1.3); this.carton = c; c.position.copy(SPOTS.box); c.rotation.y = .5; this.scene.add(c); } this.carton.visible = n>0; if (!n || !this.openFlaps?.parent) this.garage.coupe.value = -1; /* nouveau carton, ruban intact */ }
  idleScreen() { const s = this.state; this.garage.clock(9+Math.floor(54*this.shop.hour())/6); /* même heure au mur et à l’écran */ if (this.mode!=='bench') this.monitor.draw(s.power?'desk':'off',{ name:s.shop || 'REBOOT' }); }
  // ---------- Achats et travaux
  bought() { this.syncBox(); this.saveNow(); this.goals(true); sfx.coin?.(); }
  buyUpgrade(id) { const s = this.state, U = UPGRADES[id], miss = (U.need||[]).find(n => !s.up[n]); if (s.up[id]) return { ok:false, reason:'C’est déjà fait.' }; if (O.level(s) < U.lvl) return { ok:false, reason:`Il faut ${U.lvl} étoiles.` }; if (miss) return { ok:false, reason:`D’abord : ${UPGRADES[miss].name.toLowerCase()}.` }; if (U.price && s.money < U.price) return { ok:false, reason:`Il te manque ${mille(U.price-s.money)} €.` }; if (id==='shelf_wip' && wipBusy(s)) return { ok:false, reason:'Déplace d’abord ce qui est sous tes PC de rêve.' }; if (U.price) O.pay(s,U.price,U.name,'work'); s.up[id] = 1; s.use[U.group] = id; this.renovate(); this.saveNow(); this.goals(); sfx.cash?.(); return { ok:true }; }
  useUpgrade(id) { const s = this.state, U = UPGRADES[id]; if (!s.up[id]) return { ok:false, reason:'Pas encore acheté.' }; s.use[U.group] = id; this.renovate(); this.saveNow(); sfx.put(); return { ok:true }; }
  renovate() { const s = this.state; this.garage.renovate(s); setFloor(s.use.floor); this.placer.sync(); /* refait aussi les PC */ this.amb.dress(this.decoViews); /* après les meubles : sinon tout était rhabillé une deuxième fois à l’image suivante */ this.shop.nav.refresh(); this.shop.street.set(!!s.use.front); this.applyQuality(); this.seche(); }
  // Une peinture ou un sol jamais vus : la carte graphique prépare la matière pendant que l’ordinateur du magasin garde l’ancienne image (tout gelait 0,6 s)
  seche() { this.mue = 0; if (!this.desk?.isOpen) return; const r = this.renderer; try { r.setRenderTarget(this.q.post ? this.composer.readBuffer : null); r.compile(this.scene, this.camera); const a = this.amb, s = this.scene, e = s.environment; if (a.on && a.in?.rt) try { s.environment = a.env; r.setRenderTarget(a.in.rt); r.compile(s, a.in.c.children[0]); } finally { s.environment = e; } /* et pour la photo des reflets */ this.mue = performance.now()+3000; a.gel = true; } catch (e) { console.warn(e); } r.setRenderTarget(null); }
  openDesk(tab, opt) { const at = BENCH.screen, go = () => this.desk.open(tab,opt); if (this.mode==='world') this.touch(new THREE.Vector3(.3,.98,-2.9), .3, -2.38, async () => { this.player.gaze = at.clone().setY(1.25); await wait(300); } /* la touche enfoncée, les yeux montent à l’écran */).then(go); else go(); }
  // On regarde la personne pendant qu'on lui parle
  talk(o) { const q = this.shop.ask?.p; this.dlg.talk(o); if (q) { const p = this.player, f = this.facing = q.head(new THREE.Vector3()), d = Math.hypot(f.x-p.pos.x, f.z-p.pos.z); f.y = Math.max(f.y-Math.min(.3,d*.25), 1.62-Math.max(d,.12)*.28); document.body.classList.toggle('near',d < 1.1); /* de près aussi on regarde le visage, sans piquer du nez */ this.talkPitch ??= p.pitch; this.talkYaw ??= p.yaw; this.player.busy = true; this.player.gaze = this.facing; } }
  // daySeen : « Jour suivant » ne passe qu’une fois ce bilan refermé, même après un rechargement
  dayEnd(rec) { this.dayOf = this.state; this.daySeen = rec.day; this.dlg.day(rec); }
  receipt(title, total, cost) { const p = total-cost; setTimeout(() => { this.ui.banner(title, total ? `+${mille(total)} €${!cost ? '' : `, ${p<0 ? `mais ${mille(-p)} € de perte` : `dont ${mille(p)} € de bénéfice`}`}` : 'Ta réputation remonte.'); this.goals(); /* l’objectif n’attend pas que le client soit sorti */ }, 500); }
  gain() { this.hud(); const e = $('money'); e.classList.remove('up'); void e.offsetWidth; e.classList.add('up'); }
  // Faillite en vue : prévenu dès que le loyer et les salaires du soir feraient toucher le plafond, tant qu'il est encore temps de gagner de l'argent
  alarm(s) { const on = !s.broke && !s.bilan && O.risk(s), e = $('risk'); show(e,this.risky = on); if (on && this.warned!==s && ['world','bench'].includes(this.mode)) { this.warned = s; this.ui.say(`Attention, faillite ce soir : loyer et salaires payés, tu seras à ${eur(O.tonight(s))}. Vends ou répare avant de fermer.`,'bad'); sfx.no(); } else if (!on && this.warned===s) this.warned = null; }
  hud() { document.body.style.setProperty('--gh',`${document.querySelector('.goal').offsetHeight+8}px`); const s = this.state, n = O.level(s); this.ui.money(s.money-(this.shop?.enRoute||0)); /* enRoute : la carte n’a pas encore touché le terminal */ this.ui.stars(n); this.alarm(s); $('day').textContent = `Jour ${s.bilan||s.day}`; /* le lendemain ne s’affiche qu’une fois le bilan lu */ }
  restoreCam(soft) { if (soft) this.player.fromCam(this.camera); this.camera.fov = 64; this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); this.input.look(); }
  leaveBench() { this.mode = 'world'; this.idleScreen(); this.bench.cords(false); this.restoreCam(true); if (!this.input.touch) this.input.lock(); }
  enterBench(stay) { this.mode = 'bench'; this.input.world = false; this.input.unlock(); this.ui.prompt(null); this.ui.dot(null); this.ui.way(null); this.bench.enter(stay); }
  saveNow() { if (!this.state) return; /* page cachée pendant le chargement */ this.syncStock(); const p = this.player; this.state.player = { x:+p.pos.x.toFixed(2), z:+p.pos.z.toFixed(2), yaw:+p.yaw.toFixed(2) }; this.state.pitch = this.mode==='bench' ? -.6 : +p.pitch.toFixed(2); /* à l’établi, les yeux sont sur le PC, pas sur le mur à outils */ this.state.view = this.radioP?.back || p.view; /* la vue prêtée au panneau de la radio ne s’enregistre pas */ this.store.save(this.state); if (this.store.safe === false && this.store.status !== 'cloud' && !this.warned) { this.warned = true; this.ui.say('Ce navigateur refuse d’enregistrer\u00a0: ta partie sera perdue en fermant la page.','bad'); } }
  goals(quiet) {
    const s = this.state, desk = this.desk?.isOpen; let changed = false; early(s,R); for (const g of GOALS) { if (!s.goals[g.id]) { if (!g.done(s,R)) break; s.goals[g.id] = 1; changed = true; } }
    const i = GOALS.findIndex(g => !s.goals[g.id]), g = this.goalNow = GOALS[i], sub = g?.sub?.(s,R); if (changed && desk) this.fete = true; const yes = !desk && (this.fete || changed && !quiet); if (!desk) this.fete = false; /* réussi devant l'ordinateur : la carte est cachée, la coche attend qu'on en sorte */ if (this.fete) {} else if (g) this.ui.goal(g.text, sub ? Math.min(1,sub.done/sub.total) : i/GOALS.length, sub ? `${Math.min(sub.done,sub.total)}/${sub.total}` : `${i+1}/${GOALS.length}`, yes); else this.ui.goal('Fais vivre ton magasin', 1, `Jour ${s.day}`);
    this.now = this.shop.hint(g?.id); const help = this.now?.text || g?.hint || ''; if (!this.fete) this.ui.hint(help, this.now ? '' : 'hint'); this.hud(); if (yes) sfx.goal(); if (changed && (!quiet || desk)) this.saveNow();
    if (s.goals.shelf) for (const m of MEDALS) if (!s.medals[m.id] && m.test(s)) { s.medals[m.id] = s.day; this.won.push(m); }
  }
  // Succès : un bandeau à la fois, jamais par-dessus un écran ouvert
  medals(dt) { if (this.risky && this.warned!==this.state && !this.lock) this.alarm(this.state); /* en sortant de l’ordinateur */ if (!this.won.length || !['world','bench'].includes(this.mode) || this.lock) return; if ((this.wonT -= dt) > 0) return; this.wonT = 6; const m = this.won.shift(); this.ui.medal(m.name,m.text); sfx.goal(); }
  findNear() { if (this.cadre) { this.near = null; return; } const e = this.tv ??= new THREE.Vector3(), f = this.tf ??= new THREE.Vector3(), p = this.player.pos; this.camera.getWorldDirection(f); let best = null, bs = .55; for (const a of this.actions()) { const d = Math.hypot(a.pos.x-p.x, a.pos.z-p.z); if (d > a.r || this.placer.cloison(p.x,p.z,a.pos.x,a.pos.z)) continue; /* rien à travers la cloison du showroom : « Voir le stock » s'offrait devant un mur nu */ e.copy(a.pos); if (a.low && a.pos.y===.8) e.y = Math.max(.1,Math.min(1.3,this.camera.position.y+f.y/Math.max(.05,Math.hypot(f.x,f.z))*Math.hypot(e.x-this.camera.position.x,e.z-this.camera.position.z))); /* un meuble se vise du pied au sommet, pas en un seul point */ e.sub(this.camera.position).normalize(); const dot = e.dot(f); if (a.low && dot < .86) continue; /* un meuble au bord de l’écran ne se laisse pas prendre à la place d’autre chose */ const c = dot - d*.05 - (a.low?.16:0); if (c > bs) { bs = c; best = a; } } this.near = best; }
  act(two) { if (this.mode!=='world' || !this.near || this.lock) return; if (this.nu) { this.vetu().then(() => this.act(two)); return; } /* pas encore de mains : le geste attend un instant */ if (this.player.J?.ph < 5) { this.later = [two]; return; } // on touche le sol d'abord
    const a = this.near, f = two ? a.alt?.run : a.run; if (!f) return; this.near = null; f(); }

  // ---------- Menus et commandes
  menu(kind) { this.paused = kind==='pause'; const s = this.state, old = begun(s); $('menu').className = kind; show($('bCloseMenu'), kind==='pause'); this.reglages(false); show($('menu'),true); show($('hud'),false); $('bPlay').textContent = kind==='pause' ? 'Reprendre' : old ? 'Continuer' : 'Jouer'; const lead = document.querySelector('#menu .lead'); this.pitchLine ??= lead.textContent; lead.textContent = old ? `Jour ${s.day}, ${eur(s.money)}, ${O.level(s)} étoile${O.level(s)>1?'s':''}` : this.pitchLine; /* on voit quelle partie on reprend */ show($('confirm'), false); document.querySelector('.credits').open = false; this.saveLabel(); this.input.world = false; }
  // Téléphone : l'accueil montre Jouer et tes parties ; les réglages s'ouvrent à part
  reglages(on) { const m = $('menu'), b = $('mSet'); m.classList.toggle('reg',on); b.textContent = on ? 'Retour' : 'Réglages'; b.setAttribute('aria-expanded',on); }
  restart() { const t = this.stamp(); this.load({ ...newState(), chosen:t, gid:`n${t}` }); this.saveNow(); this.play(); }
  askLost() { this.ask('La carte graphique a coupé l’affichage. Ta partie est enregistrée.','Recharger', () => location.reload(), 'Attendre'); }
  // Le corps du joueur arrive derrière l'écran titre. Par ses yeux, les mains vides, il ne manque à personne : « Jouer » n'attend pas
  get nu() { return !this.player.avatar.rig.visible; }
  vetu() { return Promise.all([this.habille,this.need()]).then(() => this.dress()); }
  play() { if (this.lost) return this.askLost(); /* écran noir : reprendre ne montrerait rien */ if (!this.aHabiller) this.dress(); if (this.nu && (this.state.held || this.player.view!=='fp' || this.bench.active)) { const b = $('bPlay'); if (b.disabled) return; show($('menu'),true); b.disabled = true; b.textContent = 'Ton magasin arrive…'; this.vetu().then(() => { b.disabled = false; if (this.mode==='menu') this.play(); }); return; } const title = this.mode==='menu' && !this.paused; show($('menu'),false); show($('confirm'),false); initAudio(); setVolume(this.prefs.vol); this.paused = false; this.tune(); if (this.bench.active) { this.mode = 'bench'; return; } this.mode = 'world'; this.input.world = true; if (title && !reduced) this.player.fromCam(this.camera); /* de l’écran titre aux yeux du joueur, sans coupure */ show($('hud'),true); if (this.input.touch) this.ui.tell(); /* le conseil posé avant « Jouer » s'effaçait sur l'écran titre : on ne savait pas quoi faire */ const neuve = this.state.day===1 && !this.state.stats.built && !this.state.stats.sold && !this.state.stats.fixed; this.ui.help(neuve && !this.input.touch ? this.state.tips : null, () => this.saveNow()); /* aide des touches : partie neuve seulement, plus à chaque rechargement */ this.hud(); this.input.look(); this.input.zoom(); if (!this.input.touch) this.input.lock(); this.touchUi(); if (!this.told && this.input.touch && neuve) { this.told = true; this.ui.say('Pouce gauche : marcher. Glisse à droite : regarder.','tip'); } const r = title && this.state.hist.at(-1); if (r && r.day===this.state.bilan) this.dayEnd(r); else if (this.state.broke) this.dlg.broke(); /* page fermée pendant la fermeture ou le bilan : on le lit au retour */ }
  // On laisse d'abord au compte le temps de répondre : jamais une ancienne copie, jamais une partie neuve par erreur
  async start() { if (!this.asked && this.store.waits()) { const b = $('bPlay'), was = this.state; if (b.disabled) return; b.disabled = true; b.textContent = 'Recherche de ta partie…'; await Promise.race([this.cloud, new Promise(f => setTimeout(f,8000))]); b.disabled = false; if (!$('menu').hidden) this.menu(this.paused ? 'pause' : 'title'); if (this.state !== was) return; /* on montre quelle partie on reprend */ } this.play(); }
  pause() { if (this.mode==='place') this.placer.cancel(); if (!['world','bench'].includes(this.mode)) return; this.input.unlock(); if (this.radio.on) this.radio.set(true, this.radio.st, 0); /* muette, mais le morceau continue : on ne retombe pas sur un autre à chaque reprise */ this.mode = 'menu'; this.saveNow(); this.menu('pause'); if (this.player.blend !== (this.player.view==='fp' ? 0 : 1)) this.settle(); }
  ask(txt, a, fa, b, fb) { this.pause(); /* en jeu : sinon rendre la souris ouvrait le menu par-dessus le message */ this.input.unlock(); $('confText').textContent = typo(txt); $('confYes').textContent = a; $('confNo').textContent = b || ''; $('confNo').hidden = !b; /* un simple avis : un seul bouton */ $('confYes').onclick = () => { calmDoigt(); /* au doigt, un double toucher agissait aussi sur ce qu’il y a dessous */ show($('confirm'),false); fa(); }; $('confNo').onclick = () => { show($('confirm'),false); fb?.(); }; show($('confirm'),true); /* Entrée répond oui, une fois la touche en cours relâchée */ setTimeout(() => { if (!$('confirm').hidden) $('confYes').focus({ preventScroll:true }); }); }
  touchUi() { document.body.classList.toggle('touch', this.input.touch); }
  viewLabel() { const t = this.player.view==='fp' ? 'Vue : 1re' : 'Vue : 3e'; $('bViewT').textContent = $('mViewT').textContent = t; }
  toggleView() { const p = this.player; if (p.cine) return; /* scène du grand nettoyage : sa caméra est imposée */ p.setView(p.view==='fp'?'tp':'fp'); this.viewLabel(); this.state.tips.view = 1; sfx.tap(); this.saveNow();
    if (this.mode==='menu' && this.paused) this.settle(); /* en pause, l'image derrière change aussi */ }
  // Pause : la vue choisie est posée d'un coup (ouverte pendant un V, elle figeait le personnage à moitié transparent). À l'établi, la caméra reste au-dessus du PC
  settle() { const p = this.player; if (this.bench.active) return; p.blend = p.view==='fp' ? 0 : 1; p.body(0); p.ghosted = false; for (let i=0;i<30;i++) p.place(.05); /* la caméra finit son trajet, le corps redevient plein */ this.camera.updateMatrixWorld(); this.stillT = undefined; }
  // Fenêtre passée sur un écran de densité différente : même taille, donc pas de « resize »
  watchDensity() { matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { this.resize(); this.watchDensity(); }, { once:true }); }
  // Mode panneau : la souris est libre, le personnage attend
  panel() { if (this.mode==='menu') return; this.wantPause = false; /* Échap pendant la marche vers l’écran : il s’ouvre, la pause ne doit pas surgir à sa fermeture */ this.mode = 'panel'; this.input.unlock(); document.body.classList.add('talking'); this.input.world = false; this.ui.prompt(null); this.ui.dot(null); this.ui.way(null); this.ui.bubbles([]); }
  closePanel() { this.shutAt = performance.now(); document.body.classList.remove('talking'); if (this.facing) { this.facing = null; this.player.gaze = null; this.player.busy = false; const p = this.player, dp = (this.talkPitch ?? p.pitch)-p.pitch, y = p.view==='tp' ? (this.talkYaw ?? p.yaw)-p.yaw : 0, dy = Math.atan2(Math.sin(y),Math.cos(y)); let u = 0; this.talkPitch = this.talkYaw = undefined; tween(450, k => { p.pitch += dp*(k-u); p.yaw += dy*(k-u); u = k; }); /* le regard revient où il était */ } this.ui.picker(null); this.dlg.close(); if (this.fete) this.goals(); if (this.mode==='panel' && this.bench.active) this.mode = 'bench'; /* fenêtre ouverte depuis l'établi : on y reste */ else if (this.mode==='panel') { this.mode = 'world'; this.input.world = true; this.input.look(); this.input.zoom(); /* molette tournée sur la fenêtre : pas de saut de caméra */ if (!this.input.touch) this.input.lock(); } }
  stockPanel() { // pièces, boîtiers et accessoires en réserve
    const s = this.state, n = id => GOODS[id] ? s.goods[id]||0 : isCase(id) ? s.cases.filter(x => x===id).length : s.stock[id]||0, ids = [...Object.keys(CATALOG),...Object.keys(GOODS)].filter(id => n(id)>0);
    const cats = [['case','Boîtiers'],...Object.entries(SLOT_INFO).filter(([k]) => k!=='case' && ids.some(id => CATALOG[id]?.slot===k)).map(([k,v]) => [k,{ motherboard:'Cartes mères', cpu:'Processeurs', cooler:'Refroidissement', ram:'Mémoire', ssd:'Stockage', psu:'Alimentations', gpu:'Cartes graphiques', fan:'Ventilateurs', lmb:'Cartes mères de portable', lbat:'Batteries de portable', lfan:'Ventilateurs de portable', lram:'Mémoire de portable', lgpu:'Cartes graphiques de portable', laptop:'Boîtiers de portable' }[k] || v.label])]; /* mêmes noms que les rayons de la boutique */ if (ids.some(id => GOODS[id])) cats.push(['goods','Accessoires']);
    this.panel(); this.ui.picker('Ton stock', ids.map(id => ({ ...this.item(id), qty:n(id), fit:this.adviseFor(id) })), null, id => { this.ui.picker(null); this.inspect.show(id, null, () => this.stockPanel()); }, { key:'stock', cats, pick:false, sum:ids.reduce((t,id) => t+(CATALOG[id]||GOODS[id]).buy*n(id),0), empty:'Rien en stock. Commande des pièces sur l’ordinateur.' });
  }
  freeMouse() { if (this.input.touch || this.mode!=='world') return; if (this.input.locked) { this.loose = true; this.input.unlock(); } else this.input.lock(); }
  esc() { if (this.desk.isOpen) this.desk.close(); else if (this.radioP.isOpen) this.radioP.close(); else if (this.dlg.locked) return; else this.closePanel(); }
  // Clic à côté d'une fenêtre : on la ferme
  outside() { if (this.inspect.open || this.skin.isOpen || this.dream.open) return false; if (this.mode==='panel') { this.esc(); return true; } if (this.mode==='bench' && !$('picker').hidden) { this.ui.picker(null); return true; } if (this.mode==='bench' && !$('result').hidden) { $('resX').click(); return true; } return false; }
  wire() {
    const I = this.input, on = (id,f) => $(id).addEventListener('click', f), b = this.bench; I.joystick($('stick'), $('knob'));
    I.on.key = (c,e) => { if (!$('confirm').hidden) { if (c==='Escape') $('confNo').click(); return; } if (this.mode==='menu' && !this.skin.isOpen && !$('menu').hidden) { if ((c==='Escape'||c==='KeyP') && this.paused) return this.play(); if (c==='Enter' && !this.paused && e.target===document.body) return this.start(); /* Entrée sur l'écran titre : jouer */ } if (this.inspect.open) { if (c==='Escape') this.inspect.close(); return; } if (this.dream.open) { this.dream.key(c); return; } if (this.skin.isOpen) { if (c==='Escape') this.skin.close(); return; } if (this.mode==='place') { if (this.placer.key(c)) e.preventDefault(); else if (c==='KeyV') this.toggleView(); return; } if (c==='Tab' && this.mode==='world') { e.preventDefault(); this.freeMouse(); return; } if (this.mode==='world') { if (c==='KeyE'||c==='Enter') this.act(); if (c==='KeyR') this.act(true); if (c==='KeyV') this.toggleView(); if (c==='Space') this.player.jump(); if (c==='Escape'||c==='KeyP') this.pause(); } else if (this.mode==='bench') { if (c==='Escape') { if (!$('picker').hidden) this.ui.picker(null); else if (b.hand) { b.dropHand(); b.refresh(); } else if (b.phase==='test') b.backToBuild(); else b.exit(); } else if (!e.target.closest?.('button') || c==='KeyE') { if ($('result').hidden && $('picker').hidden) b.key(c,true); } } else if (this.mode==='panel' && c==='Escape') this.esc(); };
    I.on.keyup = c => { if (this.mode==='bench') { if (c==='*') b.spots.forEach(s => s.down = false); else b.key(c,false); } }; I.on.unlock = () => { if (this.loose) { this.loose = false; return; } if (this.mode==='place') this.placer.cancel(); else if (this.mode==='world') this.pause(); /* même au milieu d’un geste : il attend la reprise, comme avec P */ }; I.on.touchmode = () => this.touchUi(); I.on.click = e => { if (this.outside() || performance.now()-this.shutAt < 420) return; /* second clic d’un double clic sur la croix : il rouvrait la fenêtre */ if (this.mode==='place' && (I.locked || I.touch)) { if (!I.touch) this.placer.confirm(); } else if (this.mode==='world' && I.locked) this.act(); else if (this.mode==='world' && I.touch && e) this.tapScene(e); };
    const goal = document.querySelector('.goal'); new ResizeObserver(() => { if (goal.offsetHeight) document.body.style.setProperty('--gh',`${goal.offsetHeight+8}px`); }).observe(goal); // l'argent reste sous l'objectif, même quand l'écran change
    $('confirm').addEventListener('keydown', e => { if (e.repeat && e.key==='Enter') e.preventDefault(); }); on('bPlay', () => this.start()); on('bKept', () => this.back && this.resumeGame(this.back)); on('bCloseMenu', () => this.play()); for (const id of ['menu','confirm']) on(id, e => { if (e.target===$(id) && this.downOn===$(id) && (id==='confirm' || this.paused)) id==='menu' ? this.play() : $('confNo').click(); }); addEventListener('pointerdown', e => { this.downOn = e.target; this.touched = performance.now(); }, true); addEventListener('pointermove', () => { this.touched = performance.now(); }, true); on('bPause', () => this.pause()); on('bPause2', () => this.pause()); on('bView', () => this.toggleView()); on('mView', () => this.toggleView()); on('mSet', () => this.reglages(!$('menu').classList.contains('reg'))); on('mSkin', async () => { await Promise.all(PRESETS.map(p => person(p.who))); show($('menu'),false); this.skin.open(() => show($('menu'),true)); }); on('pcinfoTog', () => { const c = $('pcinfo').classList.toggle('shut'); $('pcinfoTog').setAttribute('aria-expanded',!c); }); on('act', () => this.act()); on('jump', () => { if (this.mode==='world' && !this.lock) this.player.jump(); }); on('bDebout', () => document.body.classList.add('debout')); { const a = $('act'), off = () => { I.press = false; }; a.addEventListener('pointerdown', () => { I.press = true; }); for (const e of ['pointerup','pointercancel','pointerleave']) a.addEventListener(e, off); addEventListener('blur', off); } on('act2', () => this.act(true)); on('pickClose', () => this.mode==='bench' ? this.ui.picker(null) : this.closePanel());
    on('bExit', () => b.phase==='test' ? null : b.exit()); on('bRemove', () => b.toggleRemove()); on('bTest', () => b.goTest()); on('bBack', () => b.backToBuild()); on('bPack', () => b.pack()); this.ui.onPick = s => b.pick(s);
    const pr = this.prefs, save = () => this.store.setPrefs(pr); $('sQual').value = pr.quality; $('sSens').value = pr.sens; $('sVol').value = pr.vol; $('sQual').onchange = e => { pr.quality = e.target.value; this.aq = null; this.toQuality(this.quality()); save(); }; $('sSens').oninput = e => { I.sens = pr.sens = +e.target.value; save(); }; $('sVol').oninput = e => { pr.vol = +e.target.value; setVolume(pr.vol); save(); }; $('sVol').onchange = () => { initAudio(); setVolume(pr.vol); sfx.tap(); }; // on entend le niveau choisi
    for (const id of ['sSens','sVol']) { const r = $(id), fill = () => r.style.setProperty('--v',`${(r.value-r.min)/(r.max-r.min)*100}%`); r.addEventListener('input',fill); fill(); }
    document.addEventListener('pointerlockchange', () => { document.querySelector('.tabHint').lastChild.textContent = I.locked ? 'Souris' : 'Regarder'; });
    const full = $('bFull'); if (full) { show(full, !!document.fullscreenEnabled); show(full.previousElementSibling, !!document.fullscreenEnabled); full.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch?.(() => {}); document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement, k = navigator.keyboard; full.textContent = on ? 'Quitter' : 'Activer'; if (on) k?.lock?.(['Escape']).catch(() => {}); else k?.unlock?.(); /* Échap ferme la fenêtre du jeu sans quitter le plein écran (le maintenir le quitte) */ }); } // page gardée en cache : pas de bouton, pas de panne
    addEventListener('pagehide', () => { if (this.mode!=='menu') this.saveNow(); this.store.push(true); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.mode!=='menu') this.saveNow(); this.store.push(!!this.store.off); /* suivi en direct : on écrit tout de suite, la page va peut-être se fermer */ } else this.store.look(); });
  }
  // Ce qui bouge : absent des reflets de la pièce
  movers() { const S = this.shop, w = S.street; return [this.player.avatar, this.hv, this.radio3d, this.garage.motes, this.garage.motesT, ...this.garage.shafts, ...S.people.map(p => p.av), ...w.walkers.map(p => p.av), ...w.cars]; }
  // Téléphone : le PC posé sur l'établi (150 dessins) est regroupé une seconde après qu'on l'a quitté, et redevient démontable dès qu'on y touche
  calme(dt) {
    if (!coarse) return; const v = this.view, C = this.vc;
    if (C && (C.v!==v || this.bench.active || this.lock || (C.t = (C.t||0)+dt) > .5 && !(C.t = 0) && C.cle!==this.cleVue())) { C.stop = true; if (C.g) { scrap(C.g); C.cache.forEach(o => o.visible = true); } this.vc = null; this.vt = 0; return; }
    if (C || !v || v.lap || this.bench.active || this.lock || this.mode!=='world' || (this.vt = (this.vt||0)+dt) < 1) return;
    const O = this.vc = { v, cle:this.cleVue(), cache:v.children.filter(o => o.visible && o.name!=='postit') }; bakeSoft(v,O.cache,() => !O.stop).then(g => { if (!g || O.stop) return g && scrap(g); O.g = g; O.cache.forEach(o => o.visible = false); v.add(g); }).catch(e => console.warn(e));
  }
  cleVue() { const b = this.state?.build; return b ? JSON.stringify([b.caseId,b.parts,b.cables,b.panel,b.paste,b.dust]) : ''; }
  // L'œil s'habitue : la scène du magasin seule, pas les vues de près
  shoot(f) { const r = this.renderer, e = r.toneMappingExposure, fixe = []; if (this.fige && this.garage.sun.shadow.needsUpdate) for (const o of this.movers()) o?.traverse?.(m => { if (m.castShadow) { m.castShadow = false; fixe.push(m); } }); /* ombre fixe : sans ceux qui bougent, ils ont leur tache au sol */
    r.toneMappingExposure = e*(this.eye||1)*(this.q.post ? 1 : -1); f(); r.toneMappingExposure = e; for (const m of fixe) m.castShadow = true; }
  tick(now=performance.now()) {
    if (this.lost) return; const real = Math.max(0,(now-this.clock)/1000); this.clock = now; this.sm = this.sm && real < .05 && Math.abs(real-this.sm) < .012 ? this.sm+(real-this.sm)*.15 : Math.min(.05,real); const dt = this.sm; // durée lissée : mouvement régulier
    this.time = (this.time||0)+dt; this.update(dt); this.auto(real); this.meter(now);
    const pose = this.poses?.shift(); if (pose) { pose(); this.stillT = undefined; } // une photo au plus par image, juste avant que le magasin reprenne tout le canvas
    // Sous l'ordinateur ou la pause, l'image reste en place et n'est refaite que deux fois par seconde
    const still = this.still = !this.inspect.open && !this.dream.open && !this.skin.isOpen && (this.desk.isOpen || this.mode==='menu' && this.paused); if (this.mue) { if (performance.now() > this.mue || this.renderer.info.programs.every(p => p.isReady())) { this.mue = 0; this.amb.gel = false; this.stillT = undefined; } else if (still) return; } if (!still) this.stillT = undefined; else if (this.stillT !== undefined && this.time-this.stillT < .5) return; else this.stillT = this.time;
    if (this.inspect.open) this.inspect.render(this.renderer); else if (this.dream.open) this.dream.render(this.renderer); else if (this.skin.isOpen) this.renderer.render(this.skin.scene, this.skin.cam); else if (this.q.post) { this.grade.uniforms.t.value = this.time%10; this.shoot(() => this.composer.render(dt)); } else this.shoot(() => { const r = this.renderer; r.render(this.scene, this.camera); r.autoClear = false; r.render(this.voile ??= voile(), this.camera); r.autoClear = true; });
  }
  // Sans la passe d'ombres de contact (basse, moyenne), chacun a sa tache au sol : clients, équipe et joueur flottaient
  soles() { const on = !this.q.post || this.q.ao===false; for (const a of [this.player.avatar,...[...this.shop.people,...this.shop.team.people].map(p => p.av)]) { if (!a.sol) { if (!on) continue; a.add(a.sol = pied(.42)); a.sol.scale.setScalar(.85); } a.sol.visible = on; } }
  // Ombres recalculées seulement quand quelque chose bouge
  // À l'établi, le néon est au-dessus du plan de travail et son ombre est légère : placé derrière, il jetait l'ombre noire de la tête du joueur sur le PC
  benchLight() { const l = this.garage.tubes[0].l, to = this.mode==='bench' ? 1 : 0, d = to-(this.bl||0), k = this.bl = Math.abs(d)<.002 ? to : to-d*.91, A = this.player.avatar, no = k>.5 && A.hideHead; if (k===this.blOld && no===this.blNo) return; this.blOld = k; this.blNo = no;
    const z = l.userData.z ??= l.position.z; l.position.z = z-.25*k; l.shadow.intensity = 1-.45*k; if (A.shade) A.shade.castShadow = !no; for (const m of [A.mats[1],A.mats[2]]) if (m) m.visible = !no; }
  // Téléphone, hors de l'établi : le décor ne redessine son ombre que s'il change (les gens ont leur tache au sol). Elle doublait les dessins de chaque image
  get fige() { return !this.q.shadows || coarse && !this.bench.active; }
  shadowTick() { this.benchLight(); this.soles(); const p = this.player, L = [this.garage.sun, this.garage.tubes[0].l]; this.sf = (this.sf||0)+1; const moving = this.mode==='bench' || this.lock || tweening(); // une lumière par image, à tour de rôle : coût régulier, pas d'à-coups
    if (this.fige) { const b = this.state?.build, k = `${this.garage.doorOpen}|${this.amb.sig}|${this.mode}|${this.bl}|${b ? b.case+Object.values(b.parts||{})+b.panel : ''}`, go = this.sf<4 || k!==this.sk || this.vk!==this.decoViews || this.sf%300===0; for (const l of L) { l.shadow.autoUpdate = false; if (go) l.shadow.needsUpdate = true; } this.sk = k; this.vk = this.decoViews; return; } // réglage léger : refaite quand le magasin change
    if (coarse) { this.sk = null; L.forEach((l,i) => { l.shadow.autoUpdate = false; if (this.sf<4 || (i ? this.sf%3===0 : this.sf%60===0)) l.shadow.needsUpdate = true; }); return; } /* à l'établi, au téléphone : celle des mains sous le néon, une image sur trois */ L.forEach((l,i) => { l.shadow.autoUpdate = false; if (this.sf<4 || (moving || p.avatar.visible ? this.sf%2===i : this.sf%40===i)) l.shadow.needsUpdate = true; }); }
  // Geste imposé (game.lock) : tenir E, Espace ou le clic le presse, 2,5 fois plus vite. Tout avance ensemble (gestes, marche, bras) : l'ordre ne change pas.
  // Deux petits pas en plus plutôt qu'un grand : les ressorts du corps restent stables. Le rangement de l'établi (bench.wrap) a déjà son propre élan.
  hurry(dt) { const b = this.mode==='bench', forced = b ? this.bench.auto && !this.bench.wrapping : this.lock; this.heldT = forced && this.input.held ? (this.heldT||0)+dt : 0; if (this.heldT < .25) return; for (let i=0;i<2;i++) { updateTweens(dt*.75); if (this.mode==='world') this.player.update(dt*.75, this.time); } }
  update(dt) {
    const t = this.time, cam = this.camera; this.hurry(dt); updateTweens(dt); this.shadowTick(); this.garage.update(dt,t); this.amb.near = this.bench.active; this.eye = this.amb.tick(dt, () => this.movers(), true, this.decoViews); this.expoTick(dt); this.wall.tick(this.state.power ? this.garage.tubes[0].k : 0); this.calme(dt); this.view?.update(dt); this.hv?.update?.(dt); if (this.mode!=='menu') { this.shop.update(dt,t); this.medals(dt); this.player.extra = this.shop.bodies(); if (this.state.radio.on) this.radio.update(cam.position.distanceTo(this.radio3d.position),dt); this.radio3d.userData.set?.(this.state.radio.on && this.state.power, this.state.radio.st, this.state.radio.vol); }
    const etabli = this.mode==='bench' || this.mode==='panel' && this.bench.active; /* une fenêtre ouverte à l'établi ne bouge pas la vue */ const off = etabli && this.bench.active && !this.bench.auto ? this.h*(this.bench.phase==='test'?(this.w<720?.12:0):this.w<this.h*.7?.004:.085) : 0; if (this.mode!=='menu' || !this.paused) { const o = (this.off||0)+(off-(this.off||0))*(1-Math.exp(-dt*7)); this.off = Math.abs(o-off) < .4 ? off : o; } if (this.off) cam.setViewOffset(this.w,this.h,0,this.off,this.w,this.h); else if (cam.view?.enabled) cam.clearViewOffset(); // le cadre glisse vers l'établi et en revient, il ne saute plus d'un coup
    if (!etabli && this.mode!=='menu') { const F = this.player.from, f = F ? F.f+(64-F.f)*F.k*F.k*(3-2*F.k) : 64; if (cam.fov!==f) { cam.fov = f; cam.updateProjectionMatrix(); } } // la focale suit le retour de la caméra (établi : 40° → 64°)
    if (this.mode==='menu' && !this.paused && !this.skin.isOpen) { const a = reduced?0:Math.sin(t*.08)*.35; cam.position.set(1.3+a*1.6,2.2,2.7); cam.lookAt(-1.45+a*.5,.86,-2.6); /* assez haut pour voir par-dessus les meubles */ this.player.avatar.visible = false; if (cam.fov!==58) { cam.fov = 58; cam.updateProjectionMatrix(); } }
    else if (this.skin.isOpen) this.skin.update(dt);
    else if (this.dream.open) this.dream.update(dt);
    else if (this.mode==='place') { this.input.world = true; this.player.update(dt,t); cam.updateMatrixWorld(); this.placer.update(dt); }
    else if (this.mode==='panel' && (this.facing || this.player.J)) { this.player.update(dt,t); }
    else if (this.mode==='world') { if (this.wantPause && !this.lock) { this.wantPause = false; if (!this.input.locked) return this.pause(); } this.input.world = true; this.player.update(dt,t); cam.updateMatrixWorld(); this.findNear(); if (this.later && !(this.player.J?.ph < 5)) { const [two] = this.later; this.later = null; this.act(two); } const n = this.near && !this.lock ? this.near : null; this.ui.prompt(n?.label||null, this.input.touch, n?.alt?.label, n?.doux); this.ui.dot(n ? this.on(n.pos) : null); const p = this.lock || this.fusing || this.cadre ? null : this.now ? this.now.at : this.goalNow?.at?.(this); if (p && !n) { const q = this.on(p) || this.edge(p); q.d = `${Math.max(1,Math.round(p.distanceTo(cam.position)))} m`; q.cache = !q.side && this.masked(p); this.ui.way(q); } else this.ui.way(null); }
    else if (this.inspect.open) this.inspect.update(dt);
    else if (this.mode==='bench' && this.bench.active) { this.bench.update(dt,t); cam.updateMatrixWorld(); this.ui.placeSpots(p => { const q = this.project(p); if (this.bench.blend < .8) q.ok = false; /* la vue arrive de derrière : le repère s'affichait sur le dos du personnage */ return q; }); }
  }
  on(p) { const q = this.project(p); return q.ok ? q : null; }
}
Object.assign(Game.prototype, Acts);
const game = window.game = new Game();
game.boot().catch(e => { console.error(e); const l = $('loadMsg'); if (l) l.textContent = 'Le jeu n’a pas pu démarrer sur cet appareil. Mets le navigateur à jour, puis recharge la page.'; });
