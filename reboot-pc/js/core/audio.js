// Sons fabriqués en direct (Web Audio) : aucun fichier, aucune licence.
// Chaque bruit est recalculé à chaque fois, en couches (attaque, corps, résonance, frottement) : jamais deux fois le même.
let ac, mix, out, send, hum; const loops = {}, beds = {};
let volume = .7, held = false, floor = 'concrete', idle = false; // idle : préparé pendant le menu, pas encore allumé (rien ne s'entend)
const PI2 = Math.PI*2, R = Math.random, rnd = (a, b) => a + R()*(b-a), vary = (x, k=.06) => x*(1 + (R()*2-1)*k);
// Jeu en pause ou onglet caché : les boucles (ventilateurs, bombe d'air) se taisent, puis reprennent
const quiet = () => held || !!globalThis.document?.hidden;
const duck = () => hum?.gain.setTargetAtTime(quiet() ? 0 : 1, ac.currentTime, .04);
export function hold(on) { if (!!on !== held) { held = !!on; duck(); } }
globalThis.document?.addEventListener('visibilitychange', duck);
// Le navigateur peut avoir bloqué ou suspendu le son (reprise sans clic, veille) : le premier geste le relance
const wake = () => { if (ac && !idle && ac.state !== 'running' && !ac.startRendering) ac.resume?.()?.catch?.(() => {}); };
for (const e of ['pointerdown','pointerup','touchend','click','keydown']) globalThis.addEventListener?.(e, wake, true); // iPhone : poser le doigt ne suffit pas, c’est quand il se relève que le son a le droit de reprendre

// ---------- Où sont les choses dans le garage, et d'où on les écoute
export const SPOT = { radio:{ x:.74, z:-3.24 }, door:{ x:-.6, z:3.5 }, fuse:{ x:4.4, z:1.95 }, till:{ x:2.2, z:1.78 } };
const ear = { on:false, x:0, z:0, rx:1, rz:0, fx:0, fz:-1 };
export function ears(cam) { const e = cam.matrixWorld.elements; ear.on = true; ear.x = e[12]; ear.z = e[14]; ear.rx = e[0]; ear.rz = e[2]; ear.fx = -e[8]; ear.fz = -e[10]; }
// côté (pan), éloignement (gain) et « dans le dos » (back, de 0 à 1)
export function hear(p) {
  if (!ear.on) return { pan:0, gain:1, back:0 };
  const dx = p.x-ear.x, dz = p.z-ear.z, d = Math.hypot(dx,dz) || 1;
  const pan = (dx*ear.rx + dz*ear.rz) / (d*(Math.hypot(ear.rx,ear.rz) || 1)), front = (dx*ear.fx + dz*ear.fz) / (d*(Math.hypot(ear.fx,ear.fz) || 1));
  return { pan:Math.max(-1, Math.min(1, pan))*Math.min(1, d/1.5)*.7, gain:1/(1 + Math.max(0, d-2)*.13), back:Math.max(0, -front) };
}

// ---------- Mélange : compresseur léger, puis écrêteur doux qui ne laisse rien passer au-dessus de −1 dBFS
// Réponse du garage, calculée : quelques premiers rebonds (murs, rideau métallique) puis une queue courte et sourde
function impulse(a) {
  const sr = a.sampleRate, b = a.createBuffer(2, Math.round(sr*.62), sr);
  for (let c=0;c<2;c++) {
    const d = b.getChannelData(c); let y = 0;
    for (let i=Math.round(sr*.012);i<d.length;i++) { const t = i/sr; y += (.62 - .42*Math.min(1, t/.4))*((R()*2-1) - y); d[i] = y*Math.exp(-t/.11); }
    for (const [t,g] of [[.0093,.7],[.0141,-.55],[.0207,.45],[.0288,-.36],[.0391,.27]]) d[Math.round(sr*t*(c ? 1.07 : 1))] += g;
    let e = 0; for (const v of d) e += v*v; const k = 1/Math.sqrt(e || 1); for (let i=0;i<d.length;i++) d[i] *= k;
  }
  return b;
}
// ctx : contexte injecté (mesures hors ligne). Sans argument, comme avant.
export function initAudio(ctx, later) {
  idle = !!later;
  if (ac && (!ctx || ctx === ac)) { ac.resume?.()?.catch?.(() => {}); return; }
  try {
    for (const k in loops) delete loops[k]; for (const k in beds) delete beds[k]; amb = null;
    ac = ctx || new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = volume; if (ctx || !/HeadlessChrome/.test(navigator.userAgent)) out.connect(ac.destination); else { const mute = ac.createGain(); mute.gain.value = 0; out.connect(mute).connect(ac.destination); } // navigateur de test : jamais de son dans les enceintes
    const lim = ac.createWaveShaper(), curve = new Float32Array(2049);
    for (let i=0;i<curve.length;i++) { const x = i/1024-1, m = Math.abs(x); curve[i] = Math.sign(x)*(m < .7 ? m : .7 + .19*Math.tanh((m-.7)/.19)); }
    lim.curve = curve; lim.connect(out);
    const comp = ac.createDynamicsCompressor(), trim = ac.createGain();
    comp.threshold.value = -12; comp.knee.value = 9; comp.ratio.value = 3; comp.attack.value = .004; comp.release.value = .2;
    trim.gain.value = .76; // le compresseur du navigateur remonte le niveau tout seul : on le redescend
    mix = ac.createGain(); mix.connect(comp).connect(trim).connect(lim);
    send = ac.createGain(); const conv = ac.createConvolver(), dull = ac.createBiquadFilter();
    conv.normalize = false; conv.buffer = impulse(ac); dull.type = 'lowpass'; dull.frequency.value = 4200; send.connect(conv).connect(dull).connect(mix);
    hum = ac.createGain(); hum.gain.value = quiet() ? 0 : 1; hum.connect(mix);
    if (!ctx && !later) ac.resume?.();
  } catch { ac = null; }
}
// Contexte et réponse du garage fabriqués avant le premier « Jouer » ; rend le contexte, ou null si le son est déjà allumé
export function prepareAudio() { if (ac) return null; initAudio(undefined, true); return ac; }
// Un bruit de fond calculé à l'avance (un par appel)
export async function prepareBed(name) { if (!ac || beds[name]) return; for (const _ of bedWork(name)) await new Promise(f => setTimeout(f,16)); } // une couche à la fois : jamais plus d'un court instant figé
export const bus = () => idle ? {} : { ac, master:mix, room:send };
export function setVolume(v) { volume = v; if (out) out.gain.setTargetAtTime(v, ac.currentTime, .05); }
export const setFloor = kind => floor = kind || 'concrete';

// ---------- Atelier de synthèse : on calcule le bruit échantillon par échantillon
const sec = d => new Float32Array(Math.ceil(d*ac.sampleRate));
function coef(type, f, q) {
  const w = PI2*Math.max(10, Math.min(f, ac.sampleRate*.45))/ac.sampleRate, c = Math.cos(w), al = Math.sin(w)/(2*q), a0 = 1+al;
  const [b0, b1, b2] = type === 'lp' ? [(1-c)/2, 1-c, (1-c)/2] : type === 'hp' ? [(1+c)/2, -1-c, (1+c)/2] : [al, 0, -al];
  return [b0/a0, b1/a0, b2/a0, -2*c/a0, (1-al)/a0];
}
// Bruit filtré : attaque a, puis décroissance (tau). f glisse vers f2. rough : grain irrégulier (frottement, froissement)
function nz(b, { t=0, dur=.1, a=.001, tau=dur/4, g=1, f=1000, f2, q=.7, type='bp', rough=0, step=.006 }) {
  const sr = ac.sampleRate, i0 = t*sr|0, n = Math.min(b.length-i0, dur*sr|0), na = Math.max(1, a*sr|0), k = Math.exp(-1/(tau*sr)), st = Math.max(1, step*sr*rnd(.7,1.3)|0);
  let [b0,b1,b2,a1,a2] = coef(type, f, q), x1 = 0, x2 = 0, y1 = 0, y2 = 0, e = 1, m = 1, m2 = 1;
  for (let i=0;i<n;i++) {
    if (f2 && i%48 === 0) [b0,b1,b2,a1,a2] = coef(type, f*Math.pow(f2/f, i/n), q);
    if (rough && i%st === 0) m2 = 1 - rough*R();
    m += (m2-m)*.08;
    const x = R()*2-1, y = b0*x + b1*x1 + b2*x2 - a1*y1 - a2*y2; x2 = x1; x1 = x; y2 = y1; y1 = y;
    if (i > na) e *= k;
    b[i0+i] += y*g*m*(i < na ? i/na : e)*(n-i < 96 ? (n-i)/96 : 1);
  }
}
// Résonances d'un objet frappé : [fréquence, niveau, durée d'amortissement]. Chaque mode est un sinus amorti, jamais tout à fait le même
function modes(b, t, list, g=1, spread=.025) {
  const sr = ac.sampleRate, i0 = t*sr|0;
  for (const [f0, a0, d0] of list) {
    const f = vary(f0, spread), a = vary(a0*g, .3), d = vary(d0, .2), w = PI2*f/sr; if (f > sr*.45) continue;
    const k = Math.exp(-1/(d*sr)), c = 2*Math.cos(w)*k, k2 = k*k, n = Math.min(b.length-i0, d*7*sr|0);
    let y1 = Math.sin(w)*k, y2 = 0; // départ à zéro : pas de claquement
    if (n > 1) b[i0+1] += y1*a;
    for (let i=2;i<n;i++) { const y = c*y1 - k2*y2; y2 = y1; y1 = y; b[i0+i] += y*a; }
  }
}
// Note tenue ou glissée (moteurs, bips, sifflements)
function wave(b, { t=0, dur=.1, f=440, f2, g=1, a=.004, rel=.01, tau=9, shape='sine', harm }) {
  const sr = ac.sampleRate, i0 = t*sr|0, n = Math.min(b.length-i0, dur*sr|0), na = Math.max(1, a*sr|0), nr = Math.max(1, rel*sr|0); let p = 0, e = 1; const k = Math.exp(-1/(tau*sr));
  for (let i=0;i<n;i++) {
    const hz = f2 ? f*Math.pow(f2/f, i/n) : f; p += hz/sr; p -= p|0;
    let v = shape === 'square' ? Math.tanh(5*Math.sin(PI2*p)) : shape === 'saw' ? 2*p-1 : shape === 'tri' ? 1-4*Math.abs(p-.5) : Math.sin(PI2*p);
    if (harm) for (const [m,h] of harm) v += h*Math.sin(PI2*p*m);
    e *= k; b[i0+i] += v*g*e*(i < na ? i/na : 1)*(n-i < nr ? (n-i)/nr : 1);
  }
}
// Petit claquement sec du tout début
const tick = (b, t, g, f=3500) => nz(b, { t, dur:.006, tau:.0011, a:.0001, g, f, type:'hp' });
// Frottement par à-coups (vis qui force, ruban) : une suite de micro-accrochages
function creak(b, t0, t1, gapA, gapB, f0, f1, g, q=6, g2=g) {
  for (let t=t0; t<t1; ) { const k = (t-t0)/(t1-t0), f = vary(f0*Math.pow(f1/f0, k), .12); nz(b, { t, dur:.012, tau:.0022, a:.0003, g:(g+(g2-g)*k)*rnd(.5,1), f, q }); t += vary(gapA+(gapB-gapA)*k, .35); }
}
// Retire la composante continue, adoucit la fin, met au bon niveau (crête), avec un petit hasard
function finish(b, peak) {
  let x1 = 0, y1 = 0, top = 0; const r = 1 - PI2*22/ac.sampleRate, n = b.length;
  for (let i=0;i<n;i++) { const y = b[i] - x1 + r*y1; x1 = b[i]; y1 = y; b[i] = y; }
  for (let i=0, m=Math.min(n, ac.sampleRate*.012|0); i<m; i++) b[n-1-i] *= i/m;
  for (let i=0;i<n;i++) { const v = Math.abs(b[i]); if (v > top) top = v; }
  const k = peak*rnd(.88,1.1)/(top || 1); for (let i=0;i<n;i++) b[i] *= k;
  return b;
}
// Joue un son calculé. pos : d'où il vient dans le garage. room : part renvoyée par les murs
function play(dur, peak, make, { room=.16, at=0, pos, dest, sweep }={}) {
  if (!ac || idle) return;
  const b = sec(dur); make(b); finish(b, peak);
  const buf = ac.createBuffer(1, b.length, ac.sampleRate); buf.getChannelData(0).set(b);
  const s = ac.createBufferSource(), nodes = [s]; s.buffer = buf; let last = s;
  if (pos) { const h = hear(pos), g = ac.createGain(), p = ac.createStereoPanner?.(); g.gain.value = h.gain*(1-.2*h.back)*(p ? 1.35 : 1); last.connect(g); last = g; nodes.push(g); if (p) { p.pan.value = h.pan; last.connect(p); last = p; nodes.push(p); } }
  if (sweep && ac.createStereoPanner) { const p = ac.createStereoPanner(), t = ac.currentTime + at; p.pan.setValueAtTime(-sweep, t); p.pan.linearRampToValueAtTime(sweep, t+dur); last.connect(p); last = p; nodes.push(p); }
  last.connect(dest || mix);
  if (room) { const w = ac.createGain(); w.gain.value = room; last.connect(w).connect(send); nodes.push(w); }
  s.onended = () => nodes.forEach(n => n.disconnect());
  s.start(ac.currentTime + at);
}

// Matières : résonances type
const WOOD = [[108,1,.03],[231,.75,.024],[397,.5,.018],[640,.3,.012],[1090,.16,.008]];
const STEEL = [[1870,1,.03],[3140,.7,.022],[4660,.45,.016],[6900,.25,.01]];
const GLASS = [[870,.8,.14],[2190,1,.1],[3450,.55,.07],[5130,.3,.045]];
const PLASTIC = [[430,1,.01],[1180,.6,.006],[2650,.4,.004]];
const MALLET = f => [[f,1,.3],[f*3.93,.28,.06],[f*9.2,.08,.02]];
const COIN = f => [[f,1,.05],[f*1.47,.55,.034],[f*2.09,.25,.018]];

function footstep(b, kind, t, g) {
  nz(b, { t, dur:.08, tau:.014, a:.002, g:g*1.7, f:vary(170,.2), type:'lp' }); // talon
  if (kind === 'floor_oak') { modes(b, t, [[118,.2,.028],[262,.4,.022],[441,.45,.014],[705,.25,.009]], g*.5, .08); nz(b, { t, dur:.035, tau:.007, g:g*.8, f:vary(560,.2), q:1.2 }); nz(b, { t, dur:.03, tau:.006, g:g*.35, f:vary(1100,.2) }); }
  else if (kind === 'floor_marble' || kind === 'floor_smooth') { const hard = kind === 'floor_marble' ? 1 : .6; tick(b, t, g*.3*hard, 2200); modes(b, t, [[1480,.12,.012],[2870,.07,.008]], g*hard, .1); nz(b, { t, dur:.03, tau:.006, g:g*.3, f:vary(850,.2) }); }
  else { nz(b, { t:t+.002, dur:.05, tau:.012, a:.004, g:g*.16, f:vary(1500,.25), q:.7, rough:.6, step:.003 }); nz(b, { t, dur:.04, tau:.008, g:g*.4, f:vary(720,.25), q:.8 }); nz(b, { t:t+.006, dur:.08, tau:.022, a:.006, g:g*.1, f:vary(2900,.25), q:.6, rough:.9, step:.004 }); } // béton : gravillons
}

export const sfx = {
  // Talon puis pointe
  step(hard=1, kind=floor) { play(.2, Math.min(.19, .115*hard), b => { footstep(b, kind, 0, 1); footstep(b, kind, rnd(.055,.085), rnd(.22,.38)); }, { room:.22 }); },
  // répété à chaque choix : la hauteur, le claquement et le rebond changent d'une fois à l'autre
  tap() { const k = rnd(.82,1.22); play(.07, .12, b => { tick(b, 0, rnd(.2,.6), rnd(3800,6500)); modes(b, 0, [[2050*k,.9,.006],[3300*k*rnd(.9,1.12),rnd(.2,.6),.004],[720*rnd(.85,1.18),rnd(.2,.55),.01]]); if (R()<.5) tick(b, rnd(.008,.018), rnd(.06,.16), rnd(4000,7000)); }, { room:.04 }); },
  // Les doigts se referment : froissement puis l'objet quitte sa place
  pick() { play(.17, .13, b => { nz(b, { dur:.11, a:.025, tau:.04, g:.8, f:vary(1300,.2), f2:2600, q:.8, rough:.8 }); const t = rnd(.04,.07); modes(b, t, [[vary(1500,.25),.22,.012],[vary(3400,.25),.12,.007],[260,.25,.014]]); tick(b, t, .12); }); },
  // Objet posé : bois de l'établi, métal, vitre, carton ou gros boîtier
  put(kind) {
    const t2 = rnd(.045,.07), k = rnd(.8,1.24); // k : un carton n'est jamais posé deux fois sur la même face
    if (kind === 'glass') play(.55, .26, b => { modes(b, 0, GLASS, .55); modes(b, 0, WOOD, .5); tick(b, 0, .3); modes(b, t2*1.6, GLASS, .14, .05); tick(b, t2*1.6, .12); });
    else if (kind === 'metal') play(.3, .26, b => { tick(b, 0, .5); modes(b, 0, WOOD, .7); modes(b, 0, STEEL, .5); modes(b, t2, STEEL, .2, .08); tick(b, t2, .2); });
    else if (kind === 'box') play(.3, .28, b => { const c = R()<.55 ? rnd(.03,.085) : 0; nz(b, { dur:.035, tau:rnd(.005,.011), g:rnd(.55,1.05), f:950*k, q:.8 }); nz(b, { dur:.12, tau:rnd(.02,.036), a:.003, g:.6, f:300*k, type:'lp' }); nz(b, { dur:.08, tau:rnd(.012,.022), a:.002, g:rnd(.7,1), f:520*k, q:.9 }); modes(b, 0, [[96*k,rnd(.12,.24),.026],[183*k*rnd(.9,1.1),rnd(.18,.4),.024],[337*k,rnd(.15,.3),.016]]); nz(b, { t:.004, dur:.14, tau:rnd(.025,.055), g:rnd(.14,.38), f:1800*k, q:.6, rough:.9 }); if (c) { nz(b, { t:c, dur:.05, tau:.011, g:rnd(.3,.6), f:rnd(500,900), q:.8 }); modes(b, c, [[140*k,.2,.02]]); } }); // parfois un second coin qui retombe
    else if (kind === 'heavy') play(.45, .34, b => { nz(b, { dur:.03, tau:.005, g:.7, f:vary(1300,.2), q:.9 }); modes(b, 0, [[524,.3,.022],[887,.22,.018]], 1, .05); modes(b, 0, [[74,.32,.045],[151,.4,.034],[318,.55,.03],[628,.35,.04],[1430,.16,.03],[2260,.08,.02]]); nz(b, { dur:.09, tau:.02, g:.4, f:240, type:'lp' }); nz(b, { dur:.07, tau:.014, g:1.1, f:vary(460,.2), q:1 }); tick(b, 0, .25); modes(b, t2, [[620,.16,.035],[1430,.1,.03]], 1, .06); });
    else play(.24, .28, b => { tick(b, 0, .5); nz(b, { dur:.028, tau:.005, g:1.2, f:vary(1150,.25), q:1.1 }); nz(b, { dur:.05, tau:.01, g:1, f:vary(480,.2), q:1 }); modes(b, 0, WOOD, .4); modes(b, 0, [[397,.55,.02],[640,.45,.014]]); modes(b, 0, [[vary(830,.1),.22,.01],[vary(1420,.1),.13,.008]]); modes(b, 0, [[vary(1750,.3),.18,.012],[vary(3900,.3),.09,.008]]); modes(b, t2, WOOD, .12, .06); tick(b, t2, .1); });
  },
  // Clips : deux loquets de la mémoire, levier du processeur, SSD, carte graphique, vitre
  clip(kind) {
    const latch = (b, t, g) => { tick(b, t, g*.7, 3800); nz(b, { t, dur:.025, tau:.004, g:g*1.3, f:vary(1900,.25), q:.8 }); nz(b, { t, dur:.03, tau:.006, g:g*.5, f:vary(560,.2), q:1 }); modes(b, t, [[2900,.4,.0035],[5200,.2,.0025],[640,.35,.007]], g); };
    if (kind === 'ram') play(.22, .28, b => { const t = rnd(.006,.016); latch(b, t, 1); latch(b, t+rnd(.035,.07), rnd(.7,.95)); modes(b, t, [[210,.5,.018],[383,.3,.012]]); }); // la barrette touche le fond : les deux loquets claquent l'un après l'autre
    else if (kind === 'cpu') play(.42, .3, b => { nz(b, { dur:.23, a:.05, tau:.4, g:.2, f:vary(2400,.15), f2:4300, q:3, rough:.95, step:.009 }); creak(b, .05, .22, .022, .01, 1800, 3100, .25); modes(b, .06, [[1260,.12,.05],[2880,.08,.04]]); const t = rnd(.235,.26); latch(b, t, 1); modes(b, t, [[1260,.3,.018],[2880,.2,.012],[470,.6,.018]]); });
    else if (kind === 'ssd') play(.2, .24, b => { tick(b, 0, .5, 4500); modes(b, 0, [[4200,.6,.005],[6800,.3,.004],[920,.35,.009]]); const t = rnd(.06,.085); tick(b, t, .35, 4000); modes(b, t, [[3500,.5,.006],[510,.4,.01]]); });
    else if (kind === 'gpu') play(.26, .3, b => { const t = rnd(.004,.012); modes(b, t, [[188,.5,.024],[562,.55,.018],[1320,.2,.012]]); nz(b, { t, dur:.04, tau:.008, g:.7, f:vary(800,.2), q:.9 }); tick(b, t, .3); latch(b, rnd(.055,.085), .85); });
    else if (kind === 'glass') play(.5, .26, b => { modes(b, 0, GLASS, .35); modes(b, .012, [[305,.9,.02],[690,.4,.014]]); tick(b, .012, .5); });
    else play(.24, .3, b => { latch(b, 0, .9); modes(b, 0, PLASTIC, .6); const t = rnd(.075,.1); latch(b, t, .55); modes(b, t, PLASTIC, .35); });
  },
  // Connecteur : il coulisse dans sa prise puis le loquet accroche
  plug() { play(.18, .26, b => { nz(b, { dur:.04, a:.008, tau:.03, g:.45, f:vary(1050,.2), f2:1700, q:1.1, rough:.85 }); const t = rnd(.03,.042); tick(b, t, .7, 3200); nz(b, { t, dur:.025, tau:.004, g:1, f:vary(2100,.2), q:.9 }); modes(b, t, [[3380,.45,.004],[5700,.2,.0025],[262,.4,.016],[780,.4,.01]]); }); },
  // Câble qu'on tire et qui frotte contre le boîtier
  cable() { play(.42, .12, b => { for (let i=0, t=0; i<3; i++) { const d = rnd(.09,.16); nz(b, { t, dur:d, a:d*.4, tau:d*.5, g:rnd(.5,1), f:vary(900,.35), f2:vary(1700,.35), q:.9, rough:.95, step:.008 }); t += d*rnd(.6,.9); } modes(b, rnd(.2,.3), [[1900,.2,.006],[430,.25,.012]]); }); },
  // Tournevis à cliquet : un cran = le cliquet, la tige en acier et le manche
  ratchet(t=0) { play(.05, .17, b => { tick(b, 0, .65, 4600); modes(b, 0, [[2650,1,.006],[5150,.55,.004],[7600,.25,.003],[610,.4,.008]], 1, .08); tick(b, rnd(.006,.009), .2, 5200); }, { at:t, room:.08 }); },
  // La vis accroche, force, puis bloque
  tight() { play(.34, .34, b => { const t = rnd(.215,.24); creak(b, 0, t-.02, .009, .034, vary(800,.1), 1600, .4, 6, 1.3); nz(b, { dur:t, a:t*.9, tau:9, g:.3, f:vary(420,.15), f2:900, q:2.5, rough:.9, step:.011 }); tick(b, t, 1); nz(b, { t, dur:.02, tau:.003, g:1.4, f:vary(1600,.15), q:1 }); modes(b, t, [[1920,.45,.011],[3370,.25,.007],[243,.9,.016],[610,.45,.012]]); }); },
  // Seringue de pâte thermique
  squeeze() { play(.16, .11, b => { nz(b, { dur:.13, a:.035, tau:.06, g:.7, f:vary(360,.25), f2:vary(720,.25), q:5, rough:.9, step:.012 }); for (let i=0, n=3+R()*3|0; i<n; i++) nz(b, { t:rnd(.015,.12), dur:.016, a:.004, tau:.005, g:rnd(.3,.7), f:vary(880,.4), q:2.2 }); creak(b, .01, .1, .018, .03, 1900, 1500, .07, 4); }, { room:.05 }); },
  // Refus : deux petits chocs mats descendants
  no() { const k = rnd(.9,1.1), gap = rnd(.108,.165); play(.34, .24, b => { for (const [t,f] of [[0,196],[gap,158*rnd(.96,1.04)]]) { wave(b, { t, dur:rnd(.11,.16), f:f*k, g:rnd(.65,.9), tau:rnd(.038,.062), shape:'tri', harm:[[2,rnd(.12,.42)],[3,rnd(0,.14)]] }); nz(b, { t, dur:.03, tau:.006, g:rnd(.3,.7), f:rnd(330,560), q:1.4 }); } }, { room:.04 }); },
  // Disjoncteur : choc lourd, coffret métallique, étincelle
  breaker() { play(.6, .55, b => { tick(b, 0, .9, 2500); nz(b, { dur:.022, tau:.005, g:2, f:vary(1500,.1), q:.9 }); nz(b, { dur:.04, tau:.009, g:1.4, f:vary(700,.1), q:1 }); nz(b, { t:.011, dur:.015, tau:.003, g:.6, f:vary(2700,.1), q:1.2 }); nz(b, { dur:.09, tau:.018, g:.45, f:240, type:'lp' }); modes(b, 0, [[69,.22,.045],[134,.35,.04],[418,.65,.05],[1125,.45,.04],[2310,.25,.03],[3720,.1,.025]]); for (let i=0;i<5;i++) tick(b, rnd(.004,.05), rnd(.1,.35), 6500); wave(b, { t:.02, dur:.3, f:100, g:.14, tau:.09, a:.02, rel:.08, shape:'square' }); }, { pos:SPOT.fuse, room:.32 }); },
  // Néon qui s'amorce : starter, ballast, tube
  neon() { play(.16, .11, b => { tick(b, 0, .4, 5000); modes(b, 0, [[4300,.45,.016],[6150,.22,.01]], 1, .04); tick(b, rnd(.012,.03), .2, 6000); wave(b, { dur:.11, f:100, g:.13, tau:.06, rel:.03, shape:'square', harm:[[3,.45],[6,.3],[13,.25],[24,.12]] }); }, { room:.3 }); },
  // Haut-parleur de carte mère : bip carré un peu nasillard
  beep(n=1) { play(n*.32, .13, b => { const f = vary(1040,.004); for (let i=0;i<n;i++) wave(b, { t:i*.32, dur:.165, f, g:.6, a:.003, rel:.012, shape:'square', harm:[[2,.35]] }); }, { room:.14 }); },
  // Bouton d'allumage : relais, puis l'alimentation qui monte
  power() { play(.9, .26, b => { tick(b, 0, .8, 3000); modes(b, 0, [[1420,.5,.008],[262,.9,.016]]); const t = rnd(.055,.075); tick(b, t, .45, 3600); modes(b, t, [[1900,.3,.006],[340,.4,.01]]); nz(b, { t, dur:.82, a:.34, tau:.6, g:.5, f:240, f2:1250, q:.9, rough:.15, step:.05 }); nz(b, { t:t+.05, dur:.7, a:.3, tau:.5, g:.14, f:900, f2:2600, q:.7 }); wave(b, { t, dur:.75, f:vary(96,.08), f2:212, g:.05, a:.3, rel:.3, harm:[[2,.45],[3,.2]] }); nz(b, { t, dur:.05, tau:.012, g:.35, f:vary(5200,.1), q:6 }); }); },
  off() { play(1.1, .2, b => { tick(b, 0, .6, 3000); modes(b, 0, [[1300,.4,.008],[240,.7,.015]]); wave(b, { t:.02, dur:1, f:vary(212,.06), f2:46, g:.05, a:.02, rel:.5, tau:.4, harm:[[2,.5],[3,.25]] }); nz(b, { t:.02, dur:1.05, a:.02, tau:.3, g:.8, f:1200, f2:150, q:1, rough:.2, step:.05 }); nz(b, { t:.02, dur:.7, a:.02, tau:.18, g:.2, f:2800, f2:500, q:.8 }); const e = rnd(.55,.7); tick(b, e, .1, 2500); modes(b, e, [[310,.12,.02]]); }); },
  // Notifications : petites lames de vibraphone
  win() { play(1.5, .2, b => { [523.25,659.25,783.99,1046.5].forEach((f,i) => { tick(b, i*.11, .04); modes(b, i*.11, MALLET(f), .8, .002); }); modes(b, .44, MALLET(523.25), .4, .002); modes(b, .44, MALLET(783.99), .4, .002); }, { room:.28 }); },
  goal() { play(.9, .17, b => { modes(b, 0, MALLET(659.25), .8, .002); modes(b, rnd(.1,.12), MALLET(987.77), .9, .002); }, { room:.25 }); },
  // Petite cloche en laiton de la porte : trois coups du battant
  bell() { play(1.9, .18, b => { const f = vary(2090,.006); [[0,1],[.13,.6],[.3,.3]].forEach(([t,k]) => { t = t && vary(t,.08); tick(b, t, .25*k, 5200); modes(b, t, [[f,1,.34],[f*1.0065,.6,.3],[f*2,.35,.17],[f*2.7,.3,.09],[f*3.55,.14,.05]], k, .001); }); }, { pos:SPOT.door, room:.3 }); },
  // Terminal de paiement
  card() { play(.3, .13, b => { const f = vary(2090,.012); tick(b, 0, rnd(.2,.4)); for (const t of [.005,vary(.135,.05)]) wave(b, { t, dur:vary(.085,.08), f, g:.5, a:.003, rel:.01, harm:[[2,rnd(.1,.22)]] }); }, { pos:SPOT.till, room:.12 }); },
  // Tiroir-caisse : touche, clochette, glissière, butée, pièces
  cash() {
    play(1.1, .32, b => {
      tick(b, 0, .6, 2500); modes(b, 0, [[340,.6,.015],[1900,.3,.01]]); tick(b, .05, .4, 3000);
      modes(b, .08, [[1760,.45,.22],[2637,.25,.16],[4430,.14,.09]], 1, .006);
      nz(b, { t:.14, dur:.24, a:.04, tau:.4, g:.55, f:vary(520,.1), f2:1500, q:1.3, rough:.7, step:.012 });
      const s = rnd(.37,.4); modes(b, s, WOOD, .7); modes(b, s, STEEL, .2); tick(b, s, .5);
      for (let i=0, n=6+R()*4|0; i<n; i++) { const t = s+.02+i*.028+R()*.035, f = rnd(3100,6000); modes(b, t, COIN(f), rnd(.06,.16)); }
    }, { pos:SPOT.till });
  },
  // Ruban adhésif : arrachements de plus en plus aigus, puis le rabat
  tape() { play(.56, .28, b => { creak(b, 0, .42, .014, .006, vary(1500,.15), vary(3800,.15), .9, 2); nz(b, { dur:.44, a:.05, tau:.6, g:.16, f:900, f2:3400, q:1, rough:.8 }); tick(b, .45, .7); modes(b, .45, [[310,.5,.02],[1150,.2,.012]]); }); },
  coin() { play(.32, .14, b => { const f = vary(3520,.05); for (const [t,h,g] of [[0,f,1],[rnd(.05,.065),f*1.19,.8],[rnd(.12,.15),f*1.02,.25]]) { tick(b, t, .2*g, 6000); modes(b, t, COIN(h), .6*g, .004); } }, { room:.12 }); },
  // Rideau métallique levé à la main : roulement, lames qui s'entrechoquent, butée
  door() {
    const D = rnd(2.68,2.76); // la main met près de 3 s à monter ou descendre le rideau
    play(D+.45, .34, b => {
      nz(b, { dur:D, a:.3, tau:9, g:.5, f:130, type:'lp', rough:.7, step:.03 });
      nz(b, { dur:D, a:.4, tau:9, g:.09, f:850, q:.7, rough:.9, step:.014 });
      for (let t=.02; t<D-.05; t+=rnd(.04,.07)/(.45+.55*Math.sin(Math.PI*t/D))) { const g = rnd(.25,.75)*(.55+.45*Math.sin(Math.PI*t/D)); tick(b, t, g*.25, 2400); modes(b, t, [[rnd(290,430),.55,.02],[rnd(880,1320),.34,.018],[rnd(2050,2750),.18,.011]], g); }
      for (let i=0;i<2;i++) wave(b, { t:rnd(.2,D-.5), dur:rnd(.1,.22), f:rnd(1150,1500), f2:rnd(1250,1800), g:.025, a:.05, rel:.08, harm:[[2,.5]] });
      const e = D; tick(b, e, .9, 1800); modes(b, e, [[92,1,.07],[407,.6,.09],[1180,.38,.07],[2420,.2,.045]]);
    }, { pos:SPOT.door, room:.38 });
  },
  // Une voiture passe dans la rue : pneus et moteur, étouffés si le rideau est baissé
  car(dir=1, open=0) {
    if (!ac) return;
    const d = rnd(3.2,4.6);
    play(d, .018 + .04*open, b => {
      const m = d*rnd(.45,.55), env = o => { nz(b, { t:0, dur:m, a:m*.96, tau:9, ...o }); nz(b, { t:m, dur:d-m, a:.01, tau:(d-m)*.28, ...o }); };
      env({ g:1.4, f:open > .4 ? 950 : 280, type:'lp', rough:.25, step:.08 }); if (open > .4) env({ g:.28, f:vary(2200,.2), q:.6 });
      const f = vary(78,.2); wave(b, { dur:d, f:f*1.06, f2:f*.92, g:.07, a:m*.9, rel:d-m, harm:[[2,.6],[3,.3],[4,.15]] });
    }, { room:0, sweep:dir*.75, dest:hum }); // par le bus des fonds : la pause le coupe aussi
  },
  // Interrupteur et molette du poste de radio
  knob() { const k = rnd(.82,1.2); play(.09, .13, b => { tick(b, 0, rnd(.4,.75), rnd(2400,3800)); modes(b, 0, [[1250*k,.6,.006],[380*rnd(.85,1.2),.7,.01]]); tick(b, rnd(.015,.038), rnd(.12,.4), rnd(3000,4800)); }, { pos:SPOT.radio, room:.1 }); },
};

// ---------- Boucles : ventilateurs pendant un test, bombe d'air, et le fond du garage
// Une longueur de bruit calculée une fois, refermée sur elle-même sans raccord audible
function bed(name) { if (!beds[name]) for (const _ of bedWork(name)); return beds[name]; }
function* bedWork(name) {
  const d = name === 'street' ? 7 : 3.2, x = .25, b = sec(d+x), load = name === 'load', tones = [], N = [], C = ac;
  const noise = o => N.push(o);
  if (name === 'blow') { // air comprimé : souffle aigu turbulent
    noise({ g:1, f:3200, q:.6, rough:.45, step:.02 }); noise({ g:1.1, f:5600, q:1.8, rough:.55, step:.031 }); noise({ g:.7, f:900, q:.7, rough:.5, step:.05 });
  } else if (name === 'street') { // la ville : grondement, roulement lointain, un peu d'air
    noise({ g:1.6, f:110, type:'lp', rough:.5, step:.6 }); noise({ g:.55, f:420, q:.6, rough:.45, step:.45 }); noise({ g:.16, f:1500, q:.5, rough:.4, step:.3 }); noise({ g:.05, f:4200, q:.6, rough:.6, step:.12 });
  } else if (name === 'tube') { // vieux néons : ballast à 100 Hz et grésillement
    noise({ g:.05, f:3600, q:2.5, rough:.8, step:.01 });
    tones.push([100,.3],[200,.55],[300,.3],[400,.22],[600,.1],[1200,.05],[2400,.025]);
  } else if (name === 'pcs') { // plusieurs PC au ralenti : souffle doux et moteurs à peine désaccordés
    noise({ g:1, f:520, type:'lp', rough:.1, step:.1 }); noise({ g:.35, f:1800, q:.7, rough:.12, step:.07 });
    tones.push([137.5,.05],[145,.04],[275,.025],[100,.02]);
  } else { // ventilateurs : souffle, passage des pales et moteur
    noise({ g:1, f:load ? 1500 : 760, type:'lp', rough:.12, step:.09 }); noise({ g:load ? .9 : .7, f:load ? 760 : 420, q:.8, rough:.1, step:.13 });
    const f = load ? 312.5 : 212.5; tones.push([f,.05],[f*2+1.25,.022],[100,.035]); // nombre entier de périodes sur la boucle
  }
  for (const o of N) { nz(b, { dur:d+x, tau:99, ...o }); yield; if (ac!==C || beds[name]) return; /* son relancé, ou déjà fait entre-temps */ }
  const n = sec(d).length, nx = b.length-n, o = new Float32Array(n); o.set(b.subarray(0, n));
  for (let i=0;i<nx;i++) { const k = i/nx; o[i] = b[i]*Math.sqrt(k) + b[n+i]*Math.sqrt(1-k); }
  for (const [f,g] of tones) wave(o, { dur:d, f:Math.round(f*d)/d, g, a:.0001, rel:.0001, tau:999 });
  let e = 0; for (const v of o) e += v*v; const k = .2/Math.sqrt(e/n || 1); // même niveau moyen pour toutes
  const buf = ac.createBuffer(1, n, ac.sampleRate), c = buf.getChannelData(0); for (let i=0;i<n;i++) c[i] = Math.max(-.95, Math.min(.95, o[i]*k));
  beds[name] = buf;
}
export function loop(name, on, g=.1) {
  if (!ac || idle) return;
  let l = loops[name];
  const now = ac.currentTime, fan = name !== 'blow';
  if (on && !l) {
    const s = ac.createBufferSource(), a = ac.createGain(); s.buffer = bed(name); s.loop = true; a.gain.value = 0;
    const rate = vary(1, .03);
    if (fan) { s.playbackRate.setValueAtTime(.5, now); s.playbackRate.setTargetAtTime(rate, now, .38); } else s.playbackRate.value = rate; // le ventilateur prend ses tours
    s.connect(a).connect(hum); s.start(now, R()*s.buffer.duration); l = loops[name] = { s, a, g:-1 };
  }
  if (!l) return;
  if (on) { if (g !== l.g) { l.g = g; l.a.gain.setTargetAtTime(g*(fan ? .85 : 1.05), now, fan ? .3 : .035); } return; }
  delete loops[name]; // arrêt : le ventilateur ralentit, puis tout est débranché
  l.a.gain.setTargetAtTime(0, now, fan ? .22 : .03); if (fan) l.s.playbackRate.setTargetAtTime(.45, now, .35);
  l.s.onended = () => { l.s.disconnect(); l.a.disconnect(); }; l.s.stop(now + (fan ? 1.3 : .25));
}

// Fond du garage, très discret. open : rideau ouvert (0 fermé) ; neon : éclat des vieux tubes ; pcs : nombre de PC allumés
let amb = null, carAt = 0, vient = false;
export function ambient({ open=0, neon=0, pcs=0 }={}) {
  if (!ac || idle) return;
  const now = ac.currentTime;
  if (!amb) {
    // « Jouer » touché avant que le fond soit calculé : il arrive en douceur un peu après, au lieu de figer l'image (0,8 s sur un petit téléphone)
    const L = ['street','tube','pcs']; if (!L.every(n => beds[n])) { if (!vient) { vient = true; (async () => { for (const n of L) await prepareBed(n); })().finally(() => vient = false); } return; }
    const layer = (name, filter) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = bed(name); s.loop = true; g.gain.value = 0; let last = s, f = null; if (filter) { f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 330; f.Q.value = .5; s.connect(f); last = f; } last.connect(g).connect(hum); s.start(now, R()*s.buffer.duration); return { s, g, f, v:-1 }; };
    amb = { street:layer('street', true), tube:layer('tube'), pcs:layer('pcs') }; carAt = now + rnd(6,14);
  }
  const set = (l, v, p=l.g.gain) => { if (Math.abs(v-l.v) > 1e-4) { l.v = v; p.setTargetAtTime(v, now, .5); } };
  set(amb.street, .008 + .012*open); if (amb.street.open !== open) { amb.street.open = open; amb.street.f.frequency.setTargetAtTime(330 + 3200*open*open, now, .6); }
  set(amb.tube, .006*neon); set(amb.pcs, Math.min(.012, pcs*.004));
  if (now >= carAt) { carAt = now + rnd(16,45); if (!quiet()) sfx.car(R() < .5 ? -1 : 1, open); }
}
