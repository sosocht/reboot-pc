// Le poste de radio du magasin : 26 × 15 × 9 cm, façade vers +z, posé sur y = 0.
import * as THREE from 'three';
import { Batch, G } from './batch.js';
import { STATIONS } from '../core/radio.js';
import { ears, SPOT, ambient } from '../core/audio.js';

let shared;
const std = (color, roughness=.5, metalness=0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const DIAL = { x:.073, y:.098, w:.092, h:.044 }, fx = f => DIAL.x + DIAL.w*(-.43 + (f-88)/20*.86);
function mats(M) {
  return shared ||= {
    body:std('#235350',.3,.1), cream:std('#d8d0ba',.55), chrome:std('#d4d6da',.2,1), alu:std('#a9acb1',.34,1),
    cloth:M?.black || std('#17181a',.9), black:M?.black || std('#17181a',.55), rubber:M?.rubber || std('#121213',.92), leather:std('#3b2317',.62), red:std('#c5341d',.4),
    dial:canvas(512, 248, (x, w, h) => {
      const g = x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#ffe6ab'); g.addColorStop(1,'#e6a23a'); x.fillStyle = g; x.fillRect(0,0,w,h);
      const X = f => w*(.07 + (f-88)/20*.86); x.fillStyle = x.strokeStyle = '#2a1b06'; x.textAlign = 'center'; x.font = '700 40px "Barlow Condensed","Arial Narrow",sans-serif';
      for (let f=88;f<=108;f+=4) x.fillText(f, X(f), 56);
      for (let f=88;f<=108;f+=.5) { x.lineWidth = f%2 ? 2 : 4; x.beginPath(); x.moveTo(X(f), 72); x.lineTo(X(f), f%2 ? (f%1 ? 90 : 100) : 112); x.stroke(); }
      x.lineWidth = 3; x.beginPath(); x.moveTo(X(88), 72); x.lineTo(X(108), 72); x.stroke();
      for (const s of STATIONS) { x.beginPath(); x.arc(X(s.freq), 134, 8, 0, 7); x.fill(); }
      x.font = '700 38px "Barlow Condensed","Arial Narrow",sans-serif'; x.fillText('FM · MHz', w/2, 196);
      x.font = '600 26px "Barlow Condensed","Arial Narrow",sans-serif'; x.fillText('STÉRÉO', w/2, 230);
    }),
    badge:canvas(256, 48, (x, w, h) => { x.fillStyle = '#d8d0ba'; x.fillRect(0,0,w,h); x.fillStyle = '#4a3a24'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 700 38px "Barlow Condensed","Arial Narrow",sans-serif'; x.fillText('O N D I N E', w/2, h/2+2); }),
  };
}

export function radioModel(M) {
  const m = mats(M), g = new THREE.Group(), b = new Batch(), PI = Math.PI;
  // Coque, jonc chromé et façade
  b.add(G.rbox(.26,.132,.084,.022,4), m.body, 0,.074,-.002);
  b.add(G.rbox(.246,.118,.008,.016,3), m.chrome, 0,.074,.038);
  b.add(G.rbox(.24,.112,.008,.014,3), m.cream, 0,.074,.0395);
  for (const x of [-.095,.095]) for (const z of [-.028,.024]) b.add(G.cyl(.009,.009,16,.011), m.rubber, x,.0045,z);
  // Haut-parleur : cadre, toile sombre, lames chromées
  b.add(G.rbox(.132,.092,.004,.012,3), m.chrome, -.044,.08,.0435);
  b.add(G.rbox(.126,.086,.004,.01,3), m.cloth, -.044,.08,.0445);
  for (let i=0;i<10;i++) b.add(G.rbox(.118,.0032,.0035,.0015), m.alu, -.044,.0436+i*.0081,.0475);
  for (const x of [-.074,-.014]) b.add(G.rbox(.003,.084,.0035,.0015), m.chrome, x,.08,.0478);
  // Cadran : lunette
  b.add(G.rbox(DIAL.w+.008,DIAL.h+.008,.005,.006,3), m.chrome, DIAL.x,DIAL.y,.0432);
  // Collerettes des boutons
  for (const x of [.05,.096]) b.add(G.tor(.0172,.0012), m.chrome, x,.047,.0437);
  // Vis, poussoirs sur le dessus
  for (const [x,y] of [[-.112,.026],[.112,.026],[-.112,.122],[.112,.122]]) b.add(G.cyl(.0022,.002,10), m.alu, x,y,.044, PI/2);
  for (let i=0;i<3;i++) b.add(G.rbox(.014,.006,.014,.002), i ? m.chrome : m.red, -.02+i*.019,.141,.012);
  // Poignée en cuir et ses attaches
  const curve = new THREE.CatmullRomCurve3([[-.092,.142],[-.082,.162],[-.055,.169],[0,.17],[.055,.169],[.082,.162],[.092,.142]].map(([x,y]) => new THREE.Vector3(x,y,-.022)));
  b.add(new THREE.TubeGeometry(curve, 40, .0048, 10), m.leather);
  for (const x of [-.092,.092]) { b.add(G.cyl(.0085,.007,18), m.chrome, x,.142,-.022); b.add(G.sph(.0055,12), m.chrome, x,.146,-.022); }
  // Antenne télescopique, sortie à l'arrière droit
  b.push(.114,.136,-.033, 0,0,-.42);
  b.add(G.sph(.006,12), m.chrome, 0,0,0);
  let y = 0; for (const [r,l] of [[.0028,.072],[.0021,.066],[.0015,.062]]) { b.add(G.cyl(r,l,10), m.chrome, 0,y+l/2,0); b.add(G.cyl(r*1.25,.004,10), m.alu, 0,y+l,0); y += l; }
  b.add(G.sph(.0038,12), m.chrome, 0,y+.004,0); b.pop();
  b.flush(g);

  const mesh = (geo, mat, x, y, z, parent=g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x,y,z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const dial = new THREE.MeshStandardMaterial({ map:m.dial, emissiveMap:m.dial, emissive:'#ffffff', emissiveIntensity:.8, color:'#3a3428', roughness:.18 });
  mesh(G.plane(DIAL.w,DIAL.h), dial, DIAL.x,DIAL.y,.0461);
  // À chaque image dessinée, la caméra devient « les oreilles » : la radio et les bruits viennent du bon côté
  const lobe = mesh(G.box(.001,.001,.001), m.black, 0,.02,0); lobe.frustumCulled = false; lobe.castShadow = false;
  // et le fond du garage suit l'état du magasin (rideau, néons, PC exposés), relu une image sur vingt
  let frame = 0;
  const surroundings = () => { const game = globalThis.game, s = game?.state, G = game?.garage; if (!s || !G) return;
    ambient({ open:G.front === 'A' ? G.doorOpen : s.door ? .45 : .15, neon:G.lightKind ? 0 : G.tubes[0].k, pcs:s.power ? game.expos().filter(e => e.get()).length : 0 }); };
  lobe.onBeforeRender = (r, sc, cam) => { if (cam.isPerspectiveCamera) { ears(cam); SPOT.radio.x = g.position.x; SPOT.radio.z = g.position.z; if (frame++ % 20 === 0) surroundings(); } };
  const needle = mesh(G.box(.0012,DIAL.h*.94,.0008), m.red, fx(STATIONS[0].freq),DIAL.y,.0468);
  mesh(G.plane(.05,.0094), new THREE.MeshStandardMaterial({ map:m.badge, roughness:.4, polygonOffset:true, polygonOffsetFactor:-1 }), -.044,.0262,.0438);
  // Deux boutons crantés : volume (gauche) et stations (droite)
  const knob = x => {
    const k = new THREE.Group(); k.position.set(x,.047,.0435); g.add(k);
    const kb = new Batch(); kb.add(G.cyl(.0142,.012,32,.0132), m.black, 0,0,.006, PI/2);
    for (let i=0;i<30;i++) { const a = i/30*PI*2; kb.add(G.box(.0014,.0022,.0105), m.black, Math.cos(a)*.0141, Math.sin(a)*.0141, .0058, 0,0,a+PI/2); }
    kb.add(G.cyl(.0095,.0022,32,.0088), m.chrome, 0,0,.013, PI/2); kb.add(G.box(.0014,.0062,.0006), m.black, 0,.0045,.0143);
    kb.flush(k); return k;
  };
  const volume = knob(.05), tuner = knob(.096);
  g.userData = {
    dial, needle, knob:tuner, volume,
    // Met le poste dans l'état demandé : cadran allumé, aiguille sur la station, boutons tournés
    set(on, st=0, vol=.6) { const s = STATIONS[st] || STATIONS[0]; dial.emissiveIntensity = on ? .8 : .03; needle.position.x = fx(s.freq); tuner.rotation.z = -(s.freq-98)/10*2.2; volume.rotation.z = (.5-vol)*4.2; },
  };
  g.userData.set(true, 0, .6);
  return g;
}
