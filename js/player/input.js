// Clavier + souris + tactile, ramenés à une seule interface.
// Navigateur de test sans écran : la capture est simulée. La vraie déplacerait le curseur de la personne qui travaille sur cet ordinateur
if (/HeadlessChrome/.test(globalThis.navigator?.userAgent||'') && globalThis.document) {
  let held = null; const set = e => { held = e; setTimeout(() => document.dispatchEvent(new Event('pointerlockchange'))); };
  Object.defineProperty(document,'pointerLockElement',{ configurable:true, get:() => held });
  Element.prototype.requestPointerLock = function () { set(this); return Promise.resolve(); }; document.exitPointerLock = () => { if (held) set(null); };
}
export class Input {
  constructor(canvas) {
    this.c = canvas; this.keys = new Set(); this.move = { x:0, y:0 }; this.dx = 0; this.dy = 0; this.sens = 1;
    this.on = {}; this.world = false; this.touch = document.documentElement.classList.contains('tactile'); this.press = false; /* gros bouton d'action maintenu */ this.locked = false; this.drag = null; this.pinch = 0;
    this.pts = new Map(); this.lockFails = 0;
    addEventListener('keydown', e => {
      if (e.target.closest?.('input,select')) return;
      if (e.metaKey || e.ctrlKey) return; // raccourci du système ou du navigateur, pas une touche de jeu
      // en jeu, un bouton de l'écran resté sélectionné après un clic ne doit pas s'activer avec Espace ou Entrée
      if (this.world && (e.code === 'Space' || e.code === 'Enter') && e.target.closest?.('#hud button,#placeBar button')) { e.preventDefault(); e.target.blur(); }
      // hors du jeu, les flèches gardent leur rôle : faire défiler une liste
      else if (this.world && ['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code) && !e.target.closest?.('button')) e.preventDefault();
      // capture refusée (le navigateur l'interdit juste après Échap) : la première touche de jeu la redemande
      if (this.world && this.wants && !this.locked && !this.touch && !e.repeat && !['Escape','Tab'].includes(e.code)) this.lock();
      if (!e.repeat) { this.keys.add(e.code); this.on.key?.(e.code, e); }
    });
    // un bouton cliqué à la souris ne garde pas le clavier : à l’établi, Espace ou Entrée le relançait (« Démonter » s’annulait)
    addEventListener('click', e => { if (e.detail) e.target.closest?.('#hud button,#bench button,#placeBar button')?.blur(); });
    const release = () => { this.keys.clear(); this.on.keyup?.('*'); };
    addEventListener('keyup', e => { this.keys.delete(e.code); this.on.keyup?.(e.code); if (e.key === 'Meta') release(); }); // Mac : une touche relâchée pendant Cmd n'envoie rien
    const lacher = () => { release(); this.pts.clear(); }; addEventListener('blur', lacher); document.addEventListener('visibilitychange', () => { if (document.hidden) lacher(); }); // téléphone : un appel ou un balayage vers l'accueil ne dit pas toujours que le doigt est parti
    document.addEventListener('pointerlockchange', () => { const was = this.locked, got = document.pointerLockElement === canvas; this.locked = got && this.wants; if (got && !this.wants) document.exitPointerLock(); /* capture demandée avant qu'une fenêtre s'ouvre, accordée après : on la rend */ if (was && !this.locked) this.on.unlock?.(); });
    document.addEventListener('mousemove', e => { if (this.locked) { this.dx += Math.max(-150, Math.min(150, e.movementX)); this.dy += Math.max(-150, Math.min(150, e.movementY)); } });
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' && !this.touch) { this.touch = true; this.on.touchmode?.(); }
      // Pouce gauche posé n'importe où en bas à gauche : le manche vient dessous (il fallait viser le rond)
      if (this.touch && this.world && e.clientX < innerWidth*.42 && e.clientY > innerHeight*.3 && this.stick?.take(e)) { try { canvas.setPointerCapture(e.pointerId); } catch {} return; }
      // grab : ce clic sert seulement à reprendre la souris, il ne doit rien déclencher
      this.pts.set(e.pointerId, { b:e.button, x:e.clientX, y:e.clientY, sx:e.clientX, sy:e.clientY, t:performance.now(), grab:this.world && !this.touch && !this.locked });
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      if (this.world && !this.touch && !this.locked) this.lock();
      this.on.down?.(e);
    });
    canvas.addEventListener('pointermove', e => {
      if (this.stick?.move(e)) return; const p = this.pts.get(e.pointerId); if (!p || this.locked) return;
      const ox = e.clientX - p.x, oy = e.clientY - p.y;
      if (this.pts.size === 2) { const [a, b] = [...this.pts.values()], d0 = Math.hypot(a.x-b.x, a.y-b.y); p.x = e.clientX; p.y = e.clientY; this.pinch += Math.hypot(a.x-b.x, a.y-b.y) - d0; return; }
      p.x = e.clientX; p.y = e.clientY; const k = this.touch ? 2.4 : 1.4; this.dx += ox*k; this.dy += oy*k;
    });
    const end = e => { const tap = this.stick?.up(e); if (tap !== undefined) { if (tap && e.type==='pointerup') this.on.click?.(e); return; } const p = this.pts.get(e.pointerId); this.pts.delete(e.pointerId); if (p && !p.grab && e.button === 0 && e.type === 'pointerup' && Math.hypot(p.x-p.sx, p.y-p.sy) < 9 && performance.now()-p.t < 350) this.on.click?.(e); };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end); canvas.addEventListener('lostpointercapture', e => this.stick?.up(e));
    canvas.addEventListener('wheel', e => this.wheel(e), { passive:false });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  }
  // E, Espace ou le bouton principal maintenu (presse un geste imposé)
  get held() { return this.press || !!this.stick?.on || this.keys.has('KeyE') || this.keys.has('Space') || [...this.pts.values()].some(p => p.b === 0); }
  lock() { this.wants = true; try { const p = this.c.requestPointerLock?.(); p?.catch?.(() => { this.lockFails++; }); } catch { this.lockFails++; } }
  unlock() { this.wants = false; if (document.pointerLockElement) document.exitPointerLock(); }
  look() { const r = { x:this.dx*this.sens, y:this.dy*this.sens }; this.dx = this.dy = 0; return r; }
  // Un cran de molette vaut toujours autant, quels que soient la souris, le système et le navigateur ; le pavé tactile (glisser ou pincer) suit les doigts
  wheel(e) {
    e.preventDefault(); let d = e.deltaMode===1 ? e.deltaY*33 : e.deltaMode===2 ? e.deltaY*300 : e.deltaY; if (!d) return;
    if (e.ctrlKey) d *= 5; else if (e.deltaMode || e.wheelDeltaY && e.wheelDeltaY%120===0 && Math.abs(e.wheelDeltaY) !== 3*Math.abs(e.deltaY)) d = Math.sign(d)*Math.max(100,Math.abs(d)); else d *= 1.4;
    this.pinch -= Math.max(-240,Math.min(240,d))*.6;
  }
  zoom() { const p = this.pinch; this.pinch = 0; return p; }
  axis() {
    const k = this.keys, h = (...c) => c.some(x => k.has(x)) ? 1 : 0;
    let x = h('KeyD','ArrowRight') - h('KeyA','ArrowLeft') + this.move.x, y = h('KeyW','ArrowUp') - h('KeyS','ArrowDown') + this.move.y;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } return { x, y };
  }
  get run() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || Math.hypot(this.move.x, this.move.y) > .96; }
  joystick(el, knob) {
    let id = null, cx = 0, cy = 0, R = 1, sx = 0, sy = 0, t = 0, loin = 0;
    const set = e => { let x = (e.clientX-cx)/R, y = (e.clientY-cy)/R; const l = Math.hypot(x,y); loin = Math.max(loin,Math.hypot(e.clientX-sx,e.clientY-sy)); if (l > 1) { x /= l; y /= l; }
      // zone morte ronde, puis ça part de zéro : on peut marcher tout doucement
      const m = Math.min(1,l), k = m < .14 ? 0 : (m-.14)/.86/(m||1); this.move.x = x*k; this.move.y = -y*k; knob.style.transform = `translate(${x*R*.6}px,${y*R*.6}px)`; };
    const debut = (e, sous) => { id = e.pointerId; el.style.transform = ''; const r = el.getBoundingClientRect(); R = r.width/2; cx = r.left+R; cy = r.top+R; sx = e.clientX; sy = e.clientY; t = performance.now(); loin = 0; el.classList.add('on');
      if (sous) { const x = Math.max(R*.9,sx), y = Math.min(innerHeight-R*.9,sy); el.style.transform = `translate(${x-cx}px,${y-cy}px)`; cx = x; cy = y; } set(e); };
    const zero = () => { id = null; this.move.x = this.move.y = 0; knob.style.transform = el.style.transform = ''; el.classList.remove('on'); }, up = e => { if (e.pointerId === id) zero(); };
    el.addEventListener('pointerdown', e => { if (id !== null) return; debut(e,false); el.setPointerCapture(id); });
    el.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); });
    this.stick = { get on() { return id !== null; }, take(e) { if (id !== null || !el.offsetWidth) return false; debut(e,true); return true; }, move(e) { if (e.pointerId !== id) return false; set(e); return true; }, /* rend vrai si ce n'était qu'un petit toucher : il agit comme ailleurs sur l'écran */ up(e) { if (e.pointerId !== id) return undefined; const tap = loin < 9 && performance.now()-t < 250; zero(); return tap; } };
    // manche caché par une fenêtre ou page passée derrière, doigt encore posé : le personnage marchait tout seul au retour
    for (const n of ['pointerup','pointercancel','lostpointercapture']) el.addEventListener(n, up); addEventListener('blur', zero); document.addEventListener('visibilitychange', () => { if (document.hidden) zero(); });
  }
}
