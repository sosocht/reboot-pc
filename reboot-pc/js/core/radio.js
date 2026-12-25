// La radio du magasin : quatre stations, musique écrite et jouée en direct (Web Audio), sans fichier.
// Elle sonne comme un petit poste posé dans un garage : haut-parleur étroit, coffret, murs, distance et côté d'écoute.
import { bus, hear, SPOT } from './audio.js';

export const STATIONS = [
  { id:'tournevis', name:'Radio Tournevis', freq:89.4, style:'Lo-fi tranquille', line:'Des accords doux pour monter un PC sans stress.' },
  { id:'neon', name:'Néon FM', freq:94.7, style:'Synthwave', line:'La nuit, les néons, et ça roule.' },
  { id:'comptoir', name:'Le Comptoir Bleu', freq:99.2, style:'Jazz feutré', line:'Contrebasse, balais et piano du soir.' },
  { id:'cambouis', name:'Cambouis Funk', freq:104.6, style:'Boom bap et funk', line:'Grosse caisse lourde, basse qui rebondit.' },
];

// Accords (intervalles) et gammes pour la mélodie
const CH = { maj:[0,4,7], min:[0,3,7], sus:[0,5,7,10], maj7:[0,4,7,11], maj9:[0,4,11,14,7], m7:[0,3,7,10], m9:[0,3,10,14,7], m6:[0,3,7,9], 7:[0,4,7,10], 13:[0,4,10,14,21], m7b5:[0,3,6,10], '7s9':[0,4,10,15] };
const SC = { maj:[0,2,4,7,9], min:[0,3,5,7,10], sus:[0,2,5,7,10], maj7:[0,2,4,7,9,11], maj9:[0,2,4,7,9,11], m7:[0,2,3,5,7,10], m9:[0,2,3,5,7,10], m6:[0,2,3,5,7,9], 7:[0,2,4,7,9,10], 13:[0,2,4,7,9,10], m7b5:[0,3,5,6,10], '7s9':[0,3,4,7,10] };
// Progressions de 4 mesures : [degré, accord], une mesure peut en contenir deux
const STYLE = [
  { bpm:[72,84], swing:.58, trim:1.05, clair:-6, lvl:.76, keys:[0,2,3,5,7,8,10],
    A:[[[2,'m9'],[7,'13'],[0,'maj9'],[9,'m7']], [[5,'maj7'],[4,'m7'],[2,'m9'],[0,'maj9']], [[0,'maj7'],[9,'m9'],[2,'m7'],[7,'sus']], [[5,'maj9'],[5,'m6'],[4,'m7'],[9,'m9']]],
    B:[[[9,'m9'],[4,'m7'],[5,'maj7'],[7,'13']], [[5,'maj7'],[7,'sus'],[4,'m7'],[9,'7']], [[2,'m7'],[4,'m7'],[5,'maj9'],[7,'13']]],
    more:{ A:[[[5,'maj9'],[4,'m7'],[9,'m9'],[7,'13']], [[0,'maj9'],[4,'m7'],[5,'maj7'],[5,'m6']]], B:[[[2,'m9'],[4,'m7'],[9,'m9'],[7,'sus']]] },
    words:[['Vis','Pâte','Café','Nappe','Câble','Veille','Tasse','Loupe','Étagère'],['cruciforme','thermique','du matin','en boule','sous la pluie','tard le soir','à la lampe','du dimanche','bien rangée']] },
  { bpm:[92,108], swing:.5, trim:.76, lvl:.72, keys:[9,11,0,2,4,5,7],
    A:[[[0,'min'],[8,'maj'],[3,'maj'],[10,'maj']], [[0,'m7'],[10,'maj'],[8,'maj7'],[10,'sus']], [[0,'min'],[5,'min'],[8,'maj7'],[7,'sus']], [[0,'m9'],[3,'maj7'],[10,'maj'],[5,'m7']]],
    B:[[[8,'maj7'],[10,'maj'],[0,'min'],[0,'m7']], [[5,'m7'],[8,'maj'],[3,'maj'],[10,'maj']], [[3,'maj7'],[10,'sus'],[5,'m7'],[7,'m7']]],
    more:{ A:[[[0,'min'],[3,'maj'],[10,'maj'],[5,'min']], [[8,'maj7'],[10,'maj'],[0,'m9'],[0,'m7']]], B:[[[5,'min'],[0,'min'],[10,'maj'],[7,'sus']]] },
    words:[['Autoroute','Pixel','Turbo','Signal','Minuit','Chrome','Orbite','Laser','Périphérique'],['violet','sans fin','à 3 GHz','sous les néons','en retard','du port','à contresens','magnétique','avant l’aube']] },
  { bpm:[104,126], swing:.66, trim:.87, clair:-4.5, lvl:.47, keys:[0,3,5,7,8,10,2],
    A:[[[2,'m7'],[7,'7'],[0,'maj7'],[9,'7']], [[0,'maj7'],[9,'m7'],[2,'m7'],[7,'13']], [[4,'m7b5'],[9,'7'],[2,'m7'],[7,'7']], [[0,'maj9'],[[4,'m7'],[9,'7']],[2,'m9'],[[7,'13'],[7,'7s9']]]],
    B:[[[5,'maj7'],[5,'m6'],[4,'m7'],[9,'7']], [[2,'m7'],[7,'7'],[4,'m7'],[9,'7s9']], [[5,'m7'],[10,'13'],[0,'maj7'],[[2,'m7'],[7,'7']]]],
    more:{ A:[[[2,'m7'],[7,'13'],[4,'m7'],[9,'7']], [[0,'maj9'],[5,'13'],[0,'maj7'],[[2,'m7'],[7,'7']]]], B:[[[4,'m7'],[9,'7'],[5,'maj7'],[7,'13']]] },
    words:[['Valse','Ballade','Soir','Détour','Pluie','Quai','Ruelle','Veilleuse','Terrasse'],['du comptoir','en bleu','des soudures','sans facture','sur le zinc','de minuit','du fond','après la fermeture','à deux sous']] },
  { bpm:[88,98], swing:.56, trim:.93, lvl:.57, keys:[4,5,7,9,2,0,10],
    A:[[[0,'m9'],[5,'13'],[0,'m9'],[5,'13']], [[0,'m7'],[3,'maj7'],[5,'m7'],[7,'7s9']], [[0,'m9'],[10,'13'],[8,'maj7'],[7,'7']], [[0,'m7'],[0,'m7'],[5,'13'],[[3,'maj7'],[7,'7s9']]]],
    B:[[[8,'maj7'],[7,'m7'],[5,'m9'],[7,'7']], [[5,'m9'],[10,'13'],[3,'maj7'],[8,'maj7']], [[3,'maj7'],[5,'13'],[0,'m9'],[7,'7s9']]],
    more:{ A:[[[0,'m9'],[8,'maj7'],[10,'13'],[0,'m7']], [[5,'m7'],[5,'m9'],[0,'m9'],[7,'7s9']]], B:[[[3,'maj7'],[8,'maj7'],[5,'m7'],[7,'7']]] },
    words:[['Cambouis','Boulon','Tournée','Gros','Fusible','Atelier','Piston','Établi','Courroie'],['du samedi','magique','générale','calibre','grillé','en feu','sur ressorts','en sueur','qui graisse']] },
];
// Plans de morceau : [partie, mesures]. « solo » : la main part en improvisation sur la grille du couplet
const FORMS = [
  [['intro',4],['A',8],['B',8],['A2',8],['break',4],['B2',8],['A3',8],['outro',4],['end',2]],
  [['intro',4],['A',8],['A2',8],['B',8],['solo',8],['A3',8],['outro',4],['end',2]],
  [['intro',2],['A',8],['B',8],['A2',8],['solo',8],['break',4],['A3',8],['outro',4],['end',2]],
];
// Accord final et indicatif de la station (intervalles depuis la tonique) : quatre signatures originales
const HOME = ['maj9','m9','maj9','m9'], JINGLE = [[12,16,19,23],[12,19,22,24],[19,14,16,12],[12,15,17,19]];
const hz = m => 440 * 2**((m-69)/12);
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// ---------- Instruments échantillonnés par calcul : batterie et cordes pincées, fabriquées une fois puis rejouées
const BANK = new WeakMap();
const bank = ac => { let b = BANK.get(ac); if (!b) BANK.set(ac, b = { kits:[], strings:new Map() }); return b; };
function make(ac, dur, fn) {
  const sr = ac.sampleRate, n = Math.round(dur*sr), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0); fn(d, sr);
  let top = 0; for (const v of d) if (Math.abs(v) > top) top = Math.abs(v); const k = 1/(top || 1), end = sr*.01; for (let i=0;i<n;i++) d[i] *= k*Math.min(1, (n-i)/end);
  return b;
}
// bruit filtré (passe-bas, passe-haut ou passe-bande) ajouté à d, avec attaque et décroissance
function noise(d, sr, r, type, f, q, tau, g, a=.001, from=0) {
  const w = 2*Math.PI*Math.min(f, sr*.45)/sr, c = Math.cos(w), al = Math.sin(w)/(2*q), a0 = 1+al;
  const [b0,b1,b2] = type === 'lp' ? [(1-c)/2, 1-c, (1-c)/2] : type === 'hp' ? [(1+c)/2, -1-c, (1+c)/2] : [al, 0, -al];
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i=from*sr|0, j=0;i<d.length;i++, j++) { const t = j/sr, x = r()*2-1, y = (b0*x + b1*x1 + b2*x2 + 2*c*y1 - (1-al)*y2)/a0; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] += y*g*(t < a ? t/a : Math.exp(-(t-a)/tau)); }
}
// souffle de réception : 11 s en boucle, niveau qui ondule, petits crachotements épars
function hiss(ac) {
  const r = rng(77);
  return make(ac, 11.3, (d, sr) => {
    for (let i=0, y=0, x1=0; i<d.length; i++) { const x = r()*2-1; y = .72*y + .28*(x-x1*.6); x1 = x; const t = i/sr; d[i] = y*(1 + .25*Math.sin(t*2*Math.PI*3/11.3) + .15*Math.sin(t*2*Math.PI*11/11.3))*.55; }
    for (let k=0;k<14;k++) { const i0 = r()*(d.length-sr*.03)|0, n = sr*(.002+r()*.012)|0, a = .4+r()*.6; for (let i=0;i<n;i++) d[i0+i] += (r()*2-1)*a*(1-i/n); }
  });
}
// sinus dont la hauteur chute (peaux), ou partiel métallique (f1 = f0)
function tone(d, sr, f0, f1, tau, g, fall=.028) { let p = 0; for (let i=0;i<d.length;i++) { const t = i/sr; p += (f1 + (f0-f1)*Math.exp(-t/fall))/sr; d[i] += Math.sin(2*Math.PI*p)*g*Math.min(1, t/.001)*Math.exp(-t/tau); } }
// Une batterie par station : grosse caisse, caisse claire, charlestons, cymbales, balais, tom
const KITS = [
  { kick:[112,48,.13,.25,1.1], snare:[180,.06,1900,.07,.8], hat:6500, air:.5 },   // lo-fi : mat et rond
  { kick:[150,45,.19,.6,1.6], snare:[200,.05,2600,.13,1.2], hat:8200, air:.8 },   // synthwave : boîte à rythmes
  { kick:[92,56,.1,.12,1], snare:[190,.05,3200,.08,.55], hat:7400, air:.7 },      // jazz : feutré
  { kick:[128,50,.15,.5,2.2], snare:[188,.055,2200,.085,1], hat:7000, air:.65 },  // funk : lourd et claquant
];
function kit(ac, st, name) {
  const B = bank(ac), L = B.kits[st] ||= {}; if (L[name]) return L[name];
  const K = KITS[st], r = rng(31 + st*13 + name.length*101 + name.charCodeAt(0)), hz = x => x*(.985 + r()*.03), many = (n, dur, fn) => Array.from({ length:n }, () => make(ac, dur, fn));
  const metal = (d, sr, tau, hp) => { const t = new Float32Array(d.length); for (const f of [205,304,370,523,800,1054]) { const s = hz(f)*8.1/sr; for (let i=0, p=r();i<t.length;i++, p+=s) t[i] += (p%1 < .5 ? 1 : -1)*.16; } let x1 = 0, x2 = 0, y1 = 0, y2 = 0; const w = 2*Math.PI*Math.min(hp, sr*.45)/sr, c = Math.cos(w), al = Math.sin(w)/1.6, a0 = 1+al; for (let i=0;i<d.length;i++) { const x = t[i] + (r()*2-1)*K.air*.7, y = ((1+c)/2*(x - 2*x1 + x2) + 2*c*y1 - (1-al)*y2)/a0; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] += y*Math.min(1, i/sr/.0008)*Math.exp(-i/sr/tau); } };
  const made = {
    kick: () => many(3, K.kick[2]*3, (d, sr) => { const [f0,f1,tau,click,drive] = K.kick; tone(d, sr, hz(f0), hz(f1), tau, 1); noise(d, sr, r, 'lp', 2800, .7, .0025, click); const n = Math.tanh(drive); for (let i=0;i<d.length;i++) d[i] = Math.tanh(drive*d[i])/n; }),
    snare: () => many(3, .36, (d, sr) => { const [f,bt,nf,nt,g] = K.snare; tone(d, sr, hz(f)*1.25, hz(f), bt, .55, .01); tone(d, sr, hz(f*1.78), hz(f*1.78), bt*.6, .25); noise(d, sr, r, 'bp', hz(nf), .6, nt, g*1.6); noise(d, sr, r, 'hp', 5200, .7, nt*.8, g*.35); }),
    hat: () => many(3, .09, (d, sr) => metal(d, sr, .017, K.hat)),
    open: () => many(1, .42, (d, sr) => metal(d, sr, .12, K.hat*.85)),
    ride: () => many(2, 1.1, (d, sr) => { for (const [f,g,tau] of [[523,.1,.5],[1240,.16,.45],[2090,.2,.4],[2965,.24,.36],[4210,.2,.28],[5430,.18,.22],[6920,.1,.16]]) tone(d, sr, hz(f), hz(f), tau, g); noise(d, sr, r, 'hp', 7000, .7, .22, .2); noise(d, sr, r, 'bp', 3500, 2, .012, .7); }),
    brush: () => many(3, .34, (d, sr) => { noise(d, sr, r, 'bp', hz(3300), .5, .07, 1, .05); noise(d, sr, r, 'hp', 6000, .7, .05, .35, .08); }),
    crash: () => many(1, 1.6, (d, sr) => { noise(d, sr, r, 'hp', 3800, .7, .42, 1, .004); noise(d, sr, r, 'bp', 6200, 1, .3, .6); for (const f of [421,1187,2731,3989]) tone(d, sr, hz(f), hz(f), .35, .06); }),
    tom: () => many(2, .5, (d, sr) => { tone(d, sr, hz(150), hz(96), .14, 1, .05); noise(d, sr, r, 'bp', 900, .8, .02, .35); }),
  };
  return L[name] = made[name]();
}
// Corde pincée (Karplus-Strong) : une boucle de retard excitée par un grain de bruit, accordée au centième
const STRING = { upright:[1.7,.16,.012,900], round:[1.5,.1,.004,650], funk:[1.1,.55,.006,1700], guitar:[1.4,.5,.002,3800] }; // durée, brillance, bruit du doigt, coupure du corps
function string(ac, kind, m) {
  const B = bank(ac), key = kind+m; let b = B.strings.get(key); if (b) return b;
  const [T, bright, finger, cut] = STRING[kind], f = hz(m), r = rng(m*97 + kind.length);
  b = make(ac, T, (d, sr) => {
    const P = Math.floor(sr/f - .6), frac = sr/f - P - .5, C = (1-frac)/(1+frac), ring = new Float32Array(P), g = Math.pow(.001, 1/(f*T));
    let lp = 0, mean = 0; for (let i=0;i<P;i++) { lp += bright*((r()*2-1) - lp); ring[i] = lp; mean += lp; } for (let i=0;i<P;i++) ring[i] -= mean/P;
    for (let i=0, k=0, prev=0, ax=0, ay=0; i<d.length; i++) { const x = ring[k], avg = g*.5*(x+prev), y = C*avg + ax - C*ay; prev = x; ax = avg; ay = y; d[i] = x; ring[k] = y; if (++k === P) k = 0; }
    let top = 0; for (let i=0;i<P*2;i++) top = Math.max(top, Math.abs(d[i])); const n = new Float32Array(Math.round(sr*.05)); noise(n, sr, r, 'bp', 1400, .8, finger*2, 1); for (let i=0;i<n.length;i++) d[i] += n[i]*top*finger*14; // le doigt ou le médiator
    let y1 = 0, y2 = 0; const k = 1 - Math.exp(-2*Math.PI*cut/sr); for (let i=0;i<d.length;i++) { y1 += k*(d[i]-y1); y2 += k*(y1-y2); d[i] = y2; } // le corps de l'instrument arrondit les aigus
    for (let i=0, m2=Math.min(d.length, sr*.0015|0); i<m2; i++) d[i] *= i/m2;
  });
  B.strings.set(key, b); return b;
}

// Préparation en douce : une batterie ou une corde à la fois, la station écoutée d'abord, puis les autres
const DRUMS = [['kick','snare','hat','crash'], ['kick','snare','hat','open','tom','crash'], ['kick','snare','hat','ride','brush','crash'], ['kick','snare','hat','open','tom','crash']];
const STRINGS = [[['round',31,59],['guitar',60,76]], [], [['upright',31,55]], [['funk',31,54],['guitar',54,84]]];
function warm(ac, first) {
  const B = bank(ac); B.queue = [];
  for (let k=0;k<4;k++) { const st = (first+k)%4; for (const n of DRUMS[st]) B.queue.push(() => kit(ac, st, n)); for (const [kind,a,b] of STRINGS[st]) for (let m=a;m<=b;m++) B.queue.push(() => string(ac, kind, m)); }
  if (B.warming) return;
  const next = () => { const job = B.queue.shift(); if (!job || ac.state === 'closed') { B.warming = false; return; } job(); setTimeout(next, 12); };
  B.warming = true; setTimeout(next, 30);
}

// Souffle, batteries et cordes fabriqués avant qu'on allume le poste (appelé pendant le menu)
export function prepare(ac, st=0) { bank(ac).air ||= hiss(ac); warm(ac, st); }

export class Radio {
  // o.ac / o.out : contexte injecté (tests), sinon celui du jeu. o.seed : morceaux reproductibles.
  constructor(o={}) { this.o = o; this.on = false; this.st = 0; this.vol = .6; this.d = 0; this.ch = null; this.s = null; this.song = null; this.live = new Set(); this.maxLive = 0; this.maxDur = 0; this.rand = rng(o.seed ?? (Math.random()*1e9|0)); this.timer = 0; this.rr = 0; }
  get ac() { return this.o.ac || bus().ac; }
  get title() { return this.on && this.song ? `${STATIONS[this.st].name} · « ${this.song.title} »` : ''; }

  set(on, station=this.st, vol=this.vol) {
    const st = typeof station === 'string' ? Math.max(0, STATIONS.findIndex(s => s.id===station)) : ((station|0) % STATIONS.length + STATIONS.length) % STATIONS.length;
    const moved = st !== this.st; this.on = !!on; this.st = st; this.vol = Math.min(1, Math.max(0, +vol || 0));
    if (!this.on) return this.shut();
    if (!this.ac) return; // pas encore de son : update() réessaiera
    if (!this.ch) { this.build(); this.tune(); }
    else if (moved) this.tune();
    else this.level(.05);
    this.pump();
  }
  // distance (m) entre le joueur et le poste
  update(distance=0) {
    if (Number.isFinite(distance)) this.d = distance;
    if (!this.on) return;
    if (!this.ch) return this.ac ? this.set(true) : undefined;
    this.level(.15); this.pump();
  }
  near() { const k = Math.max(0, this.d-1.2)/2.6; return 1/(1+k*k); }
  // Volume, éloignement, côté d'où vient le son, et « dans le dos » : plus sourd et un peu moins fort
  level(tc) {
    const ch = this.ch; if (!ch) return;
    const g = this.near(), v = this.vol*.8, h = hear(SPOT.radio), now = this.ac.currentTime;
    if (Math.abs(g-ch.g) <= .004 && v === ch.v && Math.abs(h.pan-ch.pan) <= .02 && Math.abs(h.back-ch.back) <= .03) return;
    Object.assign(ch, { g, v, pan:h.pan, back:h.back });
    ch.vol.gain.setTargetAtTime(v*g*(1-.22*h.back), now, tc); ch.far.frequency.setTargetAtTime((900 + 9000*g)*(1-.62*h.back), now, tc);
    ch.side?.pan.setTargetAtTime(h.pan, now, tc); ch.wet?.gain.setTargetAtTime(.2 + .3*(1-g), now, tc); // de loin, on entend davantage le garage
  }
  // Le petit haut-parleur : mono, bande étroite, résonance du coffret, saturation douce, puis le garage autour
  build() {
    const ac = this.ac, F = (type, f, q=.7, gain=0) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = gain; return n; };
    const input = ac.createGain(), comp = ac.createDynamicsCompressor(), hp = F('highpass',230,.6), hp2 = F('highpass',230,1), box = F('peaking',430,1.6,1.5), mid = F('peaking',2500,.65,8), lp = F('lowpass',6200,.8), lp2 = F('lowpass',7500,.6), sh = ac.createWaveShaper(), lvl = ac.createGain(), vol = ac.createGain(), far = F('lowpass',9900,.5);
    input.channelCount = 1; input.channelCountMode = 'explicit'; input.gain.value = 2.2; // un seul haut-parleur, un peu poussé
    // comme à la FM : le niveau est tassé avant d'arriver au poste (le navigateur le remonte tout seul)
    comp.threshold.value = -20; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = .006; comp.release.value = .22;
    const c = new Float32Array(1025); for (let i=0;i<c.length;i++) { const x = i/512-1; c[i] = Math.tanh(1.5*x)/Math.tanh(1.5)*.74; } sh.curve = c; sh.oversample = '2x';
    const g = this.near(), v = this.vol*.8, h = hear(SPOT.radio); vol.gain.value = v*g; far.frequency.value = 900+9000*g;
    const side = ac.createStereoPanner?.(), nodes = [input,comp,hp,hp2,box,mid,lp,lp2,sh,lvl,vol,far];
    input.connect(comp).connect(hp).connect(hp2).connect(box).connect(mid).connect(lp).connect(lp2).connect(sh).connect(lvl).connect(vol).connect(far);
    // réception : un léger souffle, qui respire, avec de rares crachotements (par le même haut-parleur, après la compression)
    const air = ac.createBufferSource(), ag = ac.createGain(); air.buffer = bank(ac).air ||= hiss(ac); air.loop = true; ag.gain.value = .016; air.connect(ag).connect(hp); air.start(ac.currentTime, this.rand()*air.buffer.duration); nodes.push(air, ag);
    const dest = this.o.out || bus().master; if (side) { side.pan.value = h.pan; far.connect(side).connect(dest); nodes.push(side); } else far.connect(dest);
    let wet = null; const room = !this.o.out && bus().room; if (room) { wet = ac.createGain(); wet.gain.value = .2 + .3*(1-g); far.connect(wet).connect(room); nodes.push(wet); }
    this.ch = { input, air, lvl, vol, far, side, wet, g, v, pan:h.pan, back:0, nodes };
    if (!ac.startRendering) this.timer = setInterval(() => this.pump(), 60);
  }
  // Change de station : coupe l'ancienne, on entend le poste chercher, puis un nouveau morceau arrive
  tune() {
    const ac = this.ac, now = ac.currentTime; this.kill(this.s, now);
    this.ch.lvl.gain.setTargetAtTime(STYLE[this.st].lvl, now, .02); // après la compression : les quatre stations au même volume
    const bus_ = ac.createGain(), echo = ac.createDelay(1), fb = ac.createGain(), tone = ac.createBiquadFilter(), ret = ac.createGain(), pad = ac.createGain(), keys = ac.createGain();
    bus_.gain.setValueAtTime(0, now); bus_.gain.setValueAtTime(0, now+.22); bus_.gain.linearRampToValueAtTime(STYLE[this.st].trim, now+.62); // la station se cale
    fb.gain.value = .3; ret.gain.value = .5; tone.type = 'lowpass'; tone.frequency.value = 2400;
    // lo-fi et jazz : trop d’énergie entre 150 et 500 Hz, le petit poste sonnait bouché. On creuse vers 280 Hz
    const clair = ac.createBiquadFilter(); clair.type = 'peaking'; clair.frequency.value = 280; clair.Q.value = .7; clair.gain.value = STYLE[this.st].clair || 0;
    bus_.connect(clair).connect(this.ch.input); pad.connect(bus_); keys.connect(bus_); echo.connect(tone).connect(fb).connect(echo); tone.connect(ret).connect(bus_);
    const s = this.s = { bus:bus_, echo, pad, keys, nodes:[bus_,clair,echo,fb,tone,ret,pad,keys], live:new Set(), dead:false, q:[], bar:0, at:now+.34 };
    // trémolo lent du piano et du vibraphone
    const lfo = this.osc('sine', this.st===2 ? 5.2 : 4.1), depth = ac.createGain(); depth.gain.value = this.st===1 || this.st===3 ? .04 : .13; lfo.connect(depth).connect(keys.gain); this.voice(s, [lfo], [lfo,depth], now, 0);
    this.search(s, now);
    if (!ac.startRendering) warm(ac, this.st);
    this.song = this.compose(); echo.delayTime.value = Math.min(1, 45/this.song.bpm);
    this.level(.05);
  }
  // Recherche de station : souffle, sifflement qui descend, crachotements
  search(s, now) {
    const ac = this.ac, r = this.rand, dur = .6, seed = r()*1e9|0, B = bank(ac), L = B.search ||= [], k = r()*5|0;
    // le grand souffle FM entre deux stations, des bribes de programmes voisins qui passent, puis le « toc » de l'accrochage
    const b = L[k] ||= make(ac, dur, (d, sr) => {
      const n = rng(seed); noise(d, sr, n, 'hp', 900, .7, 9, .75, .012); noise(d, sr, n, 'bp', 1400+n()*1400, .7, 9, .7, .012);
      let am = 1, a = 1; for (let i=0;i<d.length;i++) { if (i % (sr*.026|0) === 0) am = .25 + n()*1.1; a += (am-a)*.01; d[i] *= a; }
      for (let j=0, t=.05+n()*.06; j<3 && t<dur-.16; j++) { const len = .05+n()*.09, f = 330*2**(n()*1.6), bend = (n()-.5)*.12; let p = 0;
        for (let i=t*sr|0, z=Math.min(d.length, (t+len)*sr|0), i0=i; i<z; i++) { const x = (i-i0)/(z-i0), e = Math.sin(Math.PI*x); p += f*(1 + bend*x)/sr; d[i] = d[i]*(1-.6*e) + Math.tanh(3*(Math.sin(2*Math.PI*p) + .6*Math.sin(2*Math.PI*p*1.26) + .4*Math.sin(2*Math.PI*p*2.01)))*.75*e; }
        t += len + .03 + n()*.07; }
      for (let i=0;i<d.length;i++) { const t = i/sr; if (n() < .00025) d[i] += (n() < .5 ? -1 : 1)*2.4; d[i] *= Math.min(1, t/.012, (dur-t)/.2); }
    });
    const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = b; src.playbackRate.value = .93 + r()*.14; g.gain.value = .15; src.connect(g).connect(this.ch.input); this.voice(s, [src], [src,g], now, now+dur/src.playbackRate.value);
  }
  // Enregistre une voix : démarre, programme l'arrêt, débranche tout à la fin
  voice(s, src, nodes, t, end) {
    const v = { src, nodes, t, end }; s.live.add(v); this.live.add(v);
    if (this.live.size > this.maxLive) this.maxLive = this.live.size;
    if (end) this.maxDur = Math.max(this.maxDur, end-t);
    for (const n of src) { n.start(t); if (end) n.stop(end); }
    src[0].onended = () => this.free(s, v);
  }
  free(s, v) { if (!s.live.delete(v)) return; this.live.delete(v); v.nodes.forEach(n => n.disconnect()); if (s.dead && !s.live.size) s.nodes.forEach(n => n.disconnect()); }
  kill(s, now) {
    if (!s || s.dead) return; s.dead = true; s.q = [];
    s.bus.gain.cancelScheduledValues(now); s.bus.gain.setValueAtTime(s.bus.gain.value, now); s.bus.gain.linearRampToValueAtTime(0, now+.05);
    for (const v of s.live) for (const n of v.src) try { n.stop(now+.07); } catch {}
    if (!this.ac.startRendering) setTimeout(() => { [...s.live].forEach(v => this.free(s, v)); s.nodes.forEach(n => n.disconnect()); }, 250);
    else if (!s.live.size) s.nodes.forEach(n => n.disconnect());
  }
  shut() {
    clearInterval(this.timer); this.timer = 0; const ch = this.ch; this.song = null; if (!ch) return;
    const now = this.ac.currentTime; ch.vol.gain.cancelScheduledValues(now); ch.vol.gain.setValueAtTime(ch.vol.gain.value, now); ch.vol.gain.linearRampToValueAtTime(0, now+.05);
    this.kill(this.s, now); ch.air.stop(now+.07); this.s = null; this.ch = null;
    if (!this.ac.startRendering) setTimeout(() => ch.nodes.forEach(n => n.disconnect()), 260);
  }
  // Séquenceur à anticipation : tout est posé sur l'horloge audio, un peu à l'avance
  pump(until) {
    const s = this.s; if (!s || !this.on) return;
    const now = this.ac.currentTime, end = until ?? now + (typeof document !== 'undefined' && document.hidden ? 1.6 : .35);
    if (s.at < now-.1) { for (const [,fn,keep] of s.q) if (keep) fn(now); s.q = []; s.at = now+.05; } // onglet endormi : on reprend au présent
    for (;;) {
      if (!s.q.length) { if (s.at > end) break; this.writeBar(s); continue; }
      if (s.q[0][0] > end) break;
      const [t, fn, keep] = s.q.shift(); if (keep || t >= now-.02) fn(Math.max(t, now)); // un changement de morceau n'est jamais sauté
    }
  }

  // ---------- Écriture du morceau
  compose() {
    const R = this.rand, S = STYLE[this.st], pick = a => a[R()*a.length|0], prev = this.song?.st === this.st ? this.song : {};
    let A, B, key; do A = pick(S.A.concat(S.more.A)); while (A === prev.A); do B = pick(S.B.concat(S.more.B)); while (B === prev.B); do key = pick(S.keys); while (key === prev.key);
    const bpm = Math.round(S.bpm[0] + R()*(S.bpm[1]-S.bpm[0])), FORM = FORMS[R()*FORMS.length|0];
    let title; do title = `${pick(S.words[0])} ${pick(S.words[1])}`; while (title === this.song?.title);
    const bars = [];
    for (const [sec, n] of FORM) for (let i=0;i<n;i++) {
      const prog = sec[0]==='B' || sec==='break' ? B : A, c = sec==='end' ? [0, HOME[this.st]] : prog[i%4];
      bars.push({ sec, i, n, chords:(Array.isArray(c[0]) ? c : [c]).map(([d,q]) => ({ root:(key+d)%12, q })) });
    }
    // chaque morceau a ses choix : motif de batterie, voicing, instrument qui répond
    return { title, bpm, key, bars, st:this.st, A, B, motif:{ A:this.motif(), B:this.motif() }, kit:R()*3|0, reg:R()*5|0, answer:R()<.5, intro:R()*3|0, ending:R()*3|0, jingle:R()<.65, last:72 };
  }
  // Motif de 2 mesures : rythme + contour, repris puis varié
  motif() {
    const R = this.rand, st = this.st;
    const cells = [ [[0,3],[4,2],[7,5]], [[2,2],[6,2],[8,6]], [[0,6],[10,4]], [[4,2],[6,2],[10,6]] ];
    const jazz = [ [[0,2],[2,2],[4,2],[6,4]], [[6,2],[8,2],[10,4],[14,2]], [[2,2],[4,4],[10,2],[12,4]], [[0,4],[8,2],[10,2],[12,2]] ];
    const funk = [ [[0,1],[3,1],[6,2]], [[2,1],[3,1],[8,2],[11,3]], [[7,1],[10,1],[12,3]], [[0,2],[10,1],[14,2]] ];
    const synth = [ [[0,6],[6,6],[12,4]], [[0,4],[4,2],[8,8]], [[2,4],[8,4],[14,2]], [[0,12]] ];
    const pool = [cells, synth, jazz, funk][st], pick = () => pool[R()*pool.length|0];
    const moves = () => [-2,-1,-1,1,1,2,0,3,-3][R()*9|0];
    const bar = () => pick().map(([step,len]) => ({ step, len, move:moves() }));
    const q = bar(), a1 = bar(), a2 = bar();
    return [q, a1, q, a2]; // question, réponse, question, autre réponse
  }
  // Voix de l'accord, serrées autour d'un registre central
  voicing(c, center=62, max=4) { return CH[c.q].slice(0,max).map(i => { let m = (c.root+i)%12 + 48; while (m < center-6) m += 12; return m; }).sort((a,b) => a-b); }
  scaleNote(c, last, move, strong) {
    const ch = CH[c.q].map(i => i%12), pcs = (strong ? CH[c.q] : SC[c.q].filter(i => ch.includes(i) || !ch.includes((i+11)%12) && !ch.includes((i+1)%12))).map(i => (c.root+i)%12), notes = []; for (let m=64;m<=86;m++) if (pcs.includes(m%12)) notes.push(m);
    let k = 0; for (let j=1;j<notes.length;j++) if (Math.abs(notes[j]-last) < Math.abs(notes[k]-last)) k = j;
    k += move; if (k < 0) k = 1-k; if (k >= notes.length) k = 2*notes.length-2-k; return notes[Math.max(0, Math.min(notes.length-1, k))];
  }
  writeBar(s) {
    const song = this.song, b = song.bars[s.bar], st = this.st, S = STYLE[st], R = this.rand, sec = b.sec, t0 = s.at, q = s.q;
    const slow = sec==='outro' && b.i===b.n-1 ? 1.09 : 1, step = 15/song.bpm*slow; // on retient avant la fin
    // position d'une double croche, avec le balancement du style
    const pos = x => { if (st===2) { const beat = Math.floor(x/4), f = x%4; return t0 + step*4*(beat + (f<2 ? f/2*S.swing : S.swing + (f-2)/2*(1-S.swing))); } return t0 + step*(x + (x%2 ? (S.swing-.5)*2 : 0)); };
    // late : retard volontaire (jeu « au fond du temps ») ; loose : imprécision de la main
    const at = (x, fn, late=0, loose=.007) => q.push([pos(x) + late + (R()-.5)*loose, fn]);
    const hum = v => v*(.84 + R()*.3);
    const fill = b.i === b.n-1, intro = sec==='intro', outro = sec==='outro', brk = sec==='break', bridge = sec[0]==='B', full = sec==='A3', second = sec==='A2' || full, solo = sec==='solo';
    const top = b.i===0 && (sec==='B' || sec==='B2' || full || sec==='A2' || solo); // début de partie : un coup de cymbale
    const chord = x => b.chords[b.chords.length>1 && x>=8 ? 1 : 0];
    const nextBar = song.bars[s.bar+1] || b;
    const reg = 60 + song.reg + (second ? 2 : 0) - (bridge ? 3 : 0); // le registre des accords change d'une partie à l'autre
    const hit = (name, x, v, late=0, rate=1, loose=.004) => at(x, t => this.drum(s, t, name, v, rate), late, loose);
    const phrase = b.i % 4 === 3; // petite relance toutes les quatre mesures

    if (sec === 'end') { if (b.i===0) this.ending(s, b, at, hit, step); else if (song.jingle) JINGLE[st].forEach((iv, k) => at(4 + k*(st===2 ? 2.4 : 2), t => this.bellNote(s, t, 60 + (song.key + iv)%24 + (st===1 ? 12 : 0), k===3 ? step*7 : step*2.5, .07))); }
    else {
    // entrée : tous ensemble après deux mesures, ou la batterie d'abord, ou la basse d'abord
    const early = intro && b.i<2, drums = !(early && song.intro!==1) && !(outro && b.i>2), bass = st===2 || (!(early && song.intro!==2) && !(outro && b.i>2));
    if (top) { hit('crash', 0, st===2 ? .07 : .11); }
    if (st === 0) { // lo-fi
      b.chords.forEach((c, k) => { const L = 16/b.chords.length, x = k*L; this.voicing(c, reg+2).forEach((m, j) => at(x + j*.2, t => this.ep(s, t, m, step*L*.92, hum(.052)), 0, .016)); if (R()<.5 && L===16) this.voicing(c, reg+2).slice(1).forEach((m, j) => at(10 + j*.15, t => this.ep(s, t, m, step*4, hum(.026)), .008, .014)); });
      if (drums) { const K = [[0,7,10],[0,10],[0,6,9]][song.kit]; if (!brk) { K.forEach(x => hit('kick', x, hum(.5))); if (phrase && R()<.6) hit('kick', 15, .28); [4,12].forEach(x => hit('snare', x, hum(.2), .016)); if (R()<.45) hit('snare', R()<.5 ? 7 : 9, .05, .012, 1.06); }
        for (let x=0;x<16;x+=2) if (R()<.93) hit('hat', x, hum(x%4 ? .04 : .085), x%4 ? .006 : 0, 1, .009); if (full) for (const x of [3,11]) hit('hat', x, hum(.028)); if (fill) [13,14,15].forEach(x => hit('snare', x, .06+(x-13)*.035, .006)); }
      if (bass) { const line = second || bridge ? [[0,5,0],[6,2,12],[7,3,0],[10,3,7],[14,2,-2]] : [[0,6,0],[7,3,0],[10,5,7]]; line.forEach(([x,l,iv], k) => { const c = chord(x); if (k===1 && R()<.35) return; at(x, t => this.bass(s, t, 36+c.root + (iv===-2 ? 7 : iv), step*l, hum(.23), 'round'), .006, .012); }); }
      // la guitare égrène l'accord au pont et dans la dernière reprise
      if ((bridge || (second && song.answer)) && !intro) this.voicing(chord(0), reg+3).forEach((m, j) => at(2 + j*3, t => this.string(s, t, m, step*5, hum(.06), 'guitar'), .01, .016));
    } else if (st === 1) { // synthwave
      b.chords.forEach((c, k) => { const L = 16/b.chords.length; at(k*L, t => this.pad(s, t, this.voicing(c, 60+(second ? 2 : 0)), step*L, intro||brk||outro ? .033 : .024, intro ? 900 : full ? 2100 : 1500)); });
      if (drums && !brk) { [0,8].concat(song.kit || bridge ? [4,12] : [10]).forEach(x => at(x, t => { this.drum(s, t, 'kick', .56); this.duck(s, t, step); }, 0, .002)); [4,12].forEach(x => hit('snare', x, .25, 0, 1, .002)); }
      if (drums) for (let x=0;x<16;x+=(full ? 1 : 2)) hit(x%4===2 && (bridge || x===14 && song.kit===2) ? 'open' : 'hat', x, x%4===2 ? .08 : x%2 ? .022 : .045, 0, 1, .002);
      if (fill && drums) [10,11,12,13,14,15].forEach(x => hit('tom', x, .1+(x-10)*.035, 0, 1.45-(x-10)*.13));
      if (bass) for (let x=0;x<16;x+=2) { const c = chord(x); at(x, t => this.bass(s, t, 33+((c.root+3)%12) + ((song.kit===1 || bridge) && x%4===2 ? 12 : 0), step*1.7, x%4 ? .15 : .18, 'saw'), 0, .002); }
      if (sec!=='A' && !outro) for (let x=0;x<16;x++) { const v = this.voicing(chord(x), 70), m = v[[0,1,2,1,3,2,1,2][(x+(song.kit*2)+(full ? b.i : 0))%8] % v.length] + (x>=8 && bridge ? 12 : 0); at(x, t => this.pluck(s, t, m, step*.9, x%4 ? .022 : .036, 'square', full ? 3400 : 2600), 0, .003); }
    } else if (st === 2) { // jazz
      const c0 = b.chords[0], hits = [[[0,3],[6,4]], [[2,2],[10,4]], [[6,8]], [[0,2],[14,2]]][(R()*4)|0];
      hits.forEach(([x,l]) => this.voicing(chord(x), reg).forEach((m, j) => at(x+j*.09, t => this.ep(s, t, m, step*l, hum(.052)), .012, .018)));
      if (b.chords.length>1 && !hits.some(h => h[0]>=8)) this.voicing(b.chords[1], reg).forEach(m => at(8, t => this.ep(s, t, m, step*5, hum(.046)), .012, .016));
      if (bass) { // contrebasse qui marche
        const low = r => 31 + ((r+5)%12), n = nextBar.chords[0];
        let line; if (brk || intro) line = [[0, low(c0.root)], [8, low(c0.root)+CH[c0.q][2]]];
        else if (b.chords.length>1) { const c1 = b.chords[1]; line = [[0,low(c0.root)],[4,low(c0.root)+CH[c0.q][1]],[8,low(c1.root)],[12,low(n.root)+1]]; }
        else line = [[0,low(c0.root)], [4,low(c0.root)+(R()<.5 ? 2 : CH[c0.q][1])], [8,low(c0.root)+(c0.q==='m7b5' ? 6 : 7)], [12,low(n.root)+(R()<.5 ? -1 : 1)]];
        line.forEach(([x,m]) => at(x, t => this.bass(s, t, m, step*(line.length>2 ? 3.8 : 7.5), hum(x===0 ? .36 : .3), 'upright'), .004, .016));
        if (R()<.18) at(14, t => this.bass(s, t, low(c0.root)+12, step*1.5, .16, 'upright'), 0, .012);
      }
      if (drums) { for (let x=0;x<16;x+=4) hit('brush', x, x%8===4 ? hum(.09) : hum(.05), 0, x%8 ? 1.04 : .96, .012); [4,12].forEach(x => hit('hat', x, hum(.05)));
        if (!intro) [0,4,6,8,12,14].forEach(x => hit('ride', x, hum(x%4 ? .026 : .042), x%4 ? .004 : 0, bridge ? 1.12 : 1, .008)); for (let x=0;x<16;x+=8) hit('kick', x, .11);
        if (R()<(full ? .7 : .35)) hit('snare', 10+(R()*3|0)*2, hum(.055), .01); if (fill) [10,12,14,15].forEach(x => hit('snare', x, .06+(x-10)*.012, .008, 1+(x-10)*.02)); }
    } else { // boom bap / funk
      if (drums && !brk) { const K = [[0,3,10],[0,7,10,11],[0,2,9,10]][song.kit]; K.forEach(x => hit('kick', x, hum(x ? .58 : .68))); if (full && phrase) hit('kick', 14, .4); [4,12].forEach(x => hit('snare', x, hum(.34), .008)); if (R()<.6) hit('snare', R()<.5 ? 7 : 15, .06, .006, 1.08); if (second && R()<.5) hit('snare', 9, .04, .004, 1.1); }
      if (drums) { for (let x=0;x<16;x+=(song.kit===2 || full ? 1 : 2)) hit(x===14 && b.i%2===1 ? 'open' : 'hat', x, hum(x%4===0 ? .085 : x%2 ? .024 : .05)); if (fill) [13,14,15].forEach(x => hit('snare', x, .1+(x-13)*.065, .004)); }
      if (brk) for (const x of [4,12]) hit('tom', x+(phrase ? 2 : 0), .16, 0, x===4 ? 1.2 : .9);
      if (bass) { const line = [ [[0,0,2],[3,0,1],[6,12,1],[7,10,2],[10,7,2],[14,0,1]], [[0,0,3],[5,0,1],[7,7,1],[8,10,2],[11,12,1],[13,7,2]], [[0,0,2],[2,12,1],[6,3,2],[9,5,1],[10,7,3],[15,10,1]] ][(song.kit + (bridge ? 1 : 0))%3];
        line.forEach(([x,iv,l]) => { const c = chord(x), i = iv===3 ? CH[c.q][1] : iv===10 && c.q.startsWith('maj') ? 11 : iv===5 && c.q!=='m7' && c.q!=='m9' ? 7 : iv; /* septième majeure sur un accord majeur 7 */ if (full && x>12 && R()<.4) return; at(x, t => this.bass(s, t, 31+((c.root+5)%12)+i, step*l*.95, hum(x ? .2 : .26), 'funk'), 0, .01); }); }
      const comp = intro||outro ? [[0,6],[8,6]] : [[[2,1],[7,2]], [[4,1],[11,1],[14,1]], [[0,2],[10,2]]][(b.i + song.kit)%3];
      comp.forEach(([x,l]) => at(x, t => this.stab(s, t, this.voicing(chord(x), reg), step*l, hum(.03))));
      // cocottes de guitare : la main gratte en continu, n'appuie que sur certains temps
      if (second || bridge) [2,3,6,10,11,14].forEach(x => { if (R()<.75) this.voicing(chord(x), reg+5, 3).forEach((m, j) => at(x + j*.07, t => this.string(s, t, m, step*.55, x%4===2 ? .05 : .028, 'guitar'), .004, .006)); });
      if (brk || intro || outro) [0,8].forEach(x => at(x, t => this.pad(s, t, this.voicing(chord(x), 58), step*8, .03, 1100)));
    }

    // Mélodie : des phrases de quatre mesures qui respirent. Question, réponse, puis une note posée et un autre instrument qui répond
    const alt = bridge || solo; // le chant change d'instrument
    if (!intro && !(sec==='A' && b.i<4) && !(outro && b.i>1) && !(brk && st!==2)) {
      let M = solo ? this.motif()[b.i%4] : song.motif[bridge ? 'B' : 'A'][b.i%4]; const oct = full && st!==3 && b.i>=4 ? 12 : 0;
      const reply = second && song.answer && b.i%2===1; // un autre instrument répond
      const end = phrase && !solo;
      if (end) M = M.filter(n => n.step < 7).concat({ step:8, len:6, move:0, hold:true }); // fin de phrase : on se pose sur l'accord
      const sing = (x, p, len, k=1, other=false) => { const d = step*len, v = hum(1)*k, o = other || alt || reply;
        at(x, t => {
          if (brk) this.bass(s, t, p-24, d*1.1, .3*v, 'upright'); // jazz : la contrebasse prend son solo
          else if (st===0) o ? this.ep(s, t, p, d*1.3, .095*v, true) : this.bellNote(s, t, p, d*1.5, .098*v);
          else if (st===1) this.lead(s, t, p-(bridge?12:0), d*.95, (o ? .05 : .038)*v, o ? 'sawtooth' : 'square');
          else if (st===2) o ? this.ep(s, t, p, d*1.2, .085*v, true) : this.bellNote(s, t, p, d*1.6, .075*v);
          else if (other || reply) this.string(s, t, p-12, d*1.2, .12*v, 'guitar');
          else this.pluck(s, t, p-(alt?12:0), d*.9, (alt ? .075 : .058)*v, alt ? 'sawtooth' : 'square', 3200, true);
        }, st===2 ? .022 : st===0 ? .012 : 0, st===1 ? .004 : .018);
      };
      for (const n of M) {
        if (!n.hold && R()<.08) continue;
        const c = chord(n.step), m = song.last = this.scaleNote(c, song.last, n.move, n.hold || n.step%8===0 || n.len>=4), p = m+oct;
        const shape = n.step < 4 ? .95 : n.hold ? .9 : 1.05; // la phrase monte en intensité puis se relâche
        if (second && (st===1 || st===3) && !n.hold && n.len>=3 && n.step>0 && R()<.3) sing(n.step-.5, this.scaleNote(c, m, -1, false)+oct, .5, .55); // petite appoggiature au second couplet
        sing(n.step, p, n.len, shape);
        if (full && n.len>=4 && !brk) sing(n.step, this.scaleNote(c, m-4, 0, true)+oct, n.len, .45); // dernière reprise : une seconde voix dans l'accord
      }
      if (end && !brk && (song.answer || R()<.6)) { // la réponse, dans le trou laissé par la phrase
        const c = chord(14); let m = song.last - 7; [13,14,15].forEach((x,k) => { m = this.scaleNote(c, m, k ? 1 : 0, k===2); sing(x, m, k===2 ? 2 : 1, .6, true); });
      }
    } else if (intro && song.intro===0 && fill) { // levée : trois notes annoncent le thème
      let m = song.last; [12,14,15].forEach((x,k) => { m = this.scaleNote(chord(x), m, k ? 1 : -2, k===2); const p = m, len = step*(k===2 ? 2 : 1.5); at(x, t => st===1 ? this.lead(s, t, p, len, .03, 'square') : this.ep(s, t, p, len, .05, true), .008); });
    }
    }
    s.at = t0 + step*16;
    if (++s.bar >= song.bars.length) { // morceau suivant, après l'accord final, l'indicatif et un vrai silence
      s.bar = 0; s.at += 1.1 + R()*1.1; q.push([s.at-.001, () => { this.song = this.compose(); s.echo.delayTime.setTargetAtTime(Math.min(1, 45/this.song.bpm), this.ac.currentTime, .1); }, true]);
    }
    q.sort((a,b) => a[0]-b[0]);
  }
  // Fin de morceau : l'accord de la tonique tenu, un coup de grosse caisse et de cymbale
  ending(s, b, at, hit, step) {
    const st = this.st, c = b.chords[0], L = step*14;
    hit('kick', 0, st===2 ? .2 : .55); hit('crash', 0, st===2 ? .06 : .1);
    const how = this.song.ending, roll = how===1 ? 1.6 : st===2 ? .5 : .25, len = how===2 ? step*2.5 : L;
    if (how===2) { hit('snare', 0, st===2 ? .1 : .3); hit('kick', 3, st===2 ? .12 : .45); }
    if (st===1) at(0, t => this.pad(s, t, this.voicing(c, 60), len, .04, 1800)); else this.voicing(c, 62).forEach((m, j) => at(j*roll, t => this.ep(s, t, m, len, .07, true)));
    if (how===1) this.voicing(c, 74).forEach((m, j) => at(7 + j*1.2, t => this.bellNote(s, t, m, step*6, .04)));
    if (st===3) at(0, t => this.stab(s, t, this.voicing(c, 66), step*2, .035));
    at(0, t => this.bass(s, t, (st===2 || st===3 ? 31+((c.root+5)%12) : st===1 ? 33+((c.root+3)%12) : 36+c.root), len*.8, .3, ['round','saw','upright','funk'][st]));
  }

  // ---------- Instruments
  env(t, peak, a, d, sus=0, end) {
    const g = this.ac.createGain(), p = g.gain; p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t+a);
    if (!sus) p.exponentialRampToValueAtTime(.0006, t+a+d);
    else { p.setTargetAtTime(peak*sus, t+a, d/3); p.setTargetAtTime(0, end, .045); }
    return g;
  }
  osc(type, f, detune=0) { const o = this.ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = detune; return o; }
  filt(type, f, q=.7) { const n = this.ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; }
  // Joue un échantillon calculé ; jamais tout à fait à la même hauteur
  sample(s, t, buf, v, rate=1, end, dest) {
    const src = this.ac.createBufferSource(), g = this.ac.createGain(); src.buffer = buf; src.playbackRate.value = rate;
    g.gain.value = v; if (end) g.gain.setTargetAtTime(0, end, .035); // main qui étouffe la corde
    src.connect(g).connect(dest || s.bus); this.voice(s, [src], [src,g], t, Math.min(t + buf.duration/rate, end ? end+.2 : 1e9));
  }
  drum(s, t, name, v, rate=1) { const L = kit(this.ac, this.st, name); this.sample(s, t, L[this.rr++ % L.length], v, rate*(.985 + this.rand()*.03)); }
  string(s, t, m, d, v, kind, dest) { this.sample(s, t, string(this.ac, kind, m), v, 1 + (this.rand()-.5)*.004, t+Math.max(.06, d), dest); }
  // La grosse caisse fait respirer les nappes (synthwave)
  duck(s, t, step) { const g = s.pad.gain; g.setTargetAtTime(.42, t, .008); g.setTargetAtTime(1, t+.05, step*.9); }
  bass(s, t, m, d, v, kind) {
    const f = hz(m), end = t+d;
    if (kind !== 'saw') { // contrebasse, basse ronde ou basse jouée aux doigts : corde pincée, avec son fond grave
      this.string(s, t, m, d, v*1.05, kind);
      const sub = this.osc('sine', f), g = this.env(t, v*(kind==='funk' ? .35 : .5), .012, d*.8, kind==='upright' ? 0 : .6, end); const oct = this.osc('sine', f*2), og = this.ac.createGain(); og.gain.value = .45; sub.connect(g).connect(s.bus); oct.connect(og).connect(g); this.voice(s, [sub,oct], [sub,oct,og,g], t, end+.16); return;
    }
    const o = this.osc('sawtooth', f), sub = this.osc('sine', f), lp = this.filt('lowpass', 900, 2.2), g = this.env(t, v, .008, d*.6, .7, end), mix = this.ac.createGain();
    mix.gain.value = .45; lp.frequency.setValueAtTime(1100, t); lp.frequency.exponentialRampToValueAtTime(380, t+Math.min(.22,d));
    o.connect(mix).connect(lp).connect(g); sub.connect(g); g.connect(s.pad);
    this.voice(s, [o,sub], [o,sub,mix,lp,g], t, end+.16);
  }
  // Piano électrique : modulation de fréquence, petit choc de la lame à l'attaque, puis son rond
  ep(s, t, m, d, v, echo) {
    const f = hz(m), end = t+Math.max(.1,d), c = this.osc('sine', f, (this.rand()-.5)*9), mo = this.osc('sine', f), tine = this.osc('sine', f*7.02), idx = this.ac.createGain(), tg = this.ac.createGain(), g = this.env(t, v, .006, 1.1, .35, end);
    idx.gain.setValueAtTime(f*(1 + v*9 + (this.st===0 ? .5 : 0)), t); idx.gain.setTargetAtTime(f*(this.st===0 ? .6 : .22), t, .18); // plus on frappe fort, plus le son est brillant
    tg.gain.setValueAtTime(.12, t); tg.gain.setTargetAtTime(0, t+.004, .025); mo.connect(idx).connect(c.frequency); c.connect(g); tine.connect(tg).connect(g); g.connect(s.keys); if (echo) g.connect(s.echo);
    this.voice(s, [c,mo,tine], [c,mo,tine,idx,tg,g], t, end+.18);
  }
  // Lame de vibraphone / clochette
  bellNote(s, t, m, d, v) {
    const f = hz(m), dur = Math.min(2.2, Math.max(.5,d)), a = this.osc('sine', f), b = this.osc('sine', f*3.99), bg = this.ac.createGain(), g = this.env(t, v, .005, dur);
    bg.gain.setValueAtTime(.22, t); bg.gain.exponentialRampToValueAtTime(.01, t+.25); a.connect(g); b.connect(bg).connect(g); g.connect(s.keys); g.connect(s.echo);
    this.voice(s, [a,b], [a,b,bg,g], t, t+dur+.03);
  }
  pad(s, t, ms, d, v, cut) {
    const lp = this.filt('lowpass', cut*.6, .8), g = this.env(t, v, Math.min(.3,d*.3), d, .8, t+d), src = [];
    lp.frequency.setValueAtTime(cut*.6, t); lp.frequency.linearRampToValueAtTime(cut*1.25, t+d*.6);
    for (const m of ms) for (const k of [-8,8]) { const o = this.osc('sawtooth', hz(m), k + (this.rand()-.5)*4); o.connect(lp); src.push(o); }
    lp.connect(g).connect(s.pad); this.voice(s, src, [...src,lp,g], t, t+d+.25);
  }
  pluck(s, t, m, d, v, type, cut, echo) {
    const o = this.osc(type, hz(m)), lp = this.filt('lowpass', cut, 2), g = this.env(t, v, .004, Math.max(.12, d*1.6));
    lp.frequency.setValueAtTime(cut*(.8 + this.rand()*.4), t); lp.frequency.exponentialRampToValueAtTime(cut*.3, t+.15); o.connect(lp).connect(g).connect(s.bus); if (echo) g.connect(s.echo);
    this.voice(s, [o], [o,lp,g], t, t+Math.max(.12, d*1.6)+.03);
  }
  lead(s, t, m, d, v, type) {
    const end = t+d, a = this.osc(type, hz(m), -6), b = this.osc(type, hz(m), 7), vib = this.osc('sine', 5.4), depth = this.ac.createGain(), lp = this.filt('lowpass', 2800, 1.2), g = this.env(t, v, .025, d, .7, end);
    depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(14, t+Math.min(.45,d)); vib.connect(depth); depth.connect(a.detune); depth.connect(b.detune);
    a.connect(lp); b.connect(lp); lp.connect(g).connect(s.bus); g.connect(s.echo);
    this.voice(s, [a,b,vib], [a,b,vib,depth,lp,g], t, end+.2);
  }
  stab(s, t, ms, d, v) {
    const bp = this.filt('bandpass', 1300, .8), g = this.env(t, v*1.6, .006, Math.max(.1,d)), src = ms.map(m => this.osc('sawtooth', hz(m), (this.rand()-.5)*12));
    src.forEach(o => o.connect(bp)); bp.connect(g).connect(s.bus); this.voice(s, src, [...src,bp,g], t, t+Math.max(.1,d)+.04);
  }
}
