// Marques inventées : un logo dessiné par marque, réutilisé sur les pièces, les cartons et l'interface.
const C = '"Barlow Condensed","Arial Narrow",sans-serif', B = 'Barlow,Arial,sans-serif';
const poly = (x, p) => { x.beginPath(); p.forEach(([a,b],i) => i ? x.lineTo(a,b) : x.moveTo(a,b)); x.closePath(); };
const MARK = { // dans un carré de côté 1 centré sur 0
  nvidor(x) { poly(x,[0,1,2,3,4,5].map(i => [Math.sin(i*Math.PI/3)*.5,-Math.cos(i*Math.PI/3)*.5])); x.moveTo(-.2,.24); x.lineTo(-.2,-.24); x.lineTo(-.06,-.24); x.lineTo(.09,.03); x.lineTo(.09,-.24); x.lineTo(.2,-.24); x.lineTo(.2,.24); x.lineTo(.07,.24); x.lineTo(-.09,-.04); x.lineTo(-.09,.24); x.closePath(); x.fill('evenodd'); },
  amdor(x) { poly(x,[[-.5,.42],[-.1,-.44],[.1,-.44],[.5,.42],[.27,.42],[0,-.16],[-.27,.42]]); x.fill(); poly(x,[[-.16,.42],[0,.08],[.16,.42]]); x.fill(); },
  intrel(x) { x.beginPath(); x.roundRect(-.46,-.46,.92,.92,.16); x.rect(-.08,-.12,.16,.4); x.rect(-.08,-.32,.16,.13); x.fill('evenodd'); },
  corsaro(x) { x.lineCap = 'round'; for (const s of [-1,1]) { x.lineWidth = .1; x.beginPath(); x.moveTo(s*.32,.36); x.quadraticCurveTo(s*.12,-.16,s*-.42,-.46); x.stroke(); x.lineWidth = .07; x.beginPath(); x.moveTo(s*.4,.14); x.lineTo(s*.14,.3); x.stroke(); } },
  kingstar(x) { poly(x,Array.from({length:10},(_,i) => { const r=i%2?.21:.5,a=i*Math.PI/5; return [Math.sin(a)*r,-Math.cos(a)*r]; })); x.fill(); },
  sumsang(x) { x.lineWidth = .1; x.lineCap = 'round'; for (let i=-1;i<2;i++) { x.beginPath(); x.moveTo(-.44,i*.24+.05); x.bezierCurveTo(-.2,i*.24-.22,.2,i*.24+.3,.44,i*.24-.05); x.stroke(); } },
  azuro(x) { poly(x,[[-.5,.4],[-.05,-.42],[.14,-.42],[-.3,.4]]); x.fill(); poly(x,[[-.16,.4],[.18,-.22],[.5,.4],[.3,.4],[.17,.14],[.03,.4]]); x.fill(); },
  calme(x) { x.beginPath(); x.arc(0,0,.46,-1.15,2.7,false); x.arc(-.17,-.12,.36,2.35,-.8,true); x.closePath(); x.fill(); },
  glacia(x) { x.lineWidth = .075; x.lineCap = 'round'; for (let i=0;i<3;i++) { const a = i*Math.PI/3, c = Math.cos(a), n = Math.sin(a); x.beginPath(); x.moveTo(-c*.46,-n*.46); x.lineTo(c*.46,n*.46); x.stroke(); for (const s of [-1,1]) { const px = s*c*.3, py = s*n*.3; for (const t of [-.8,.8]) { x.beginPath(); x.moveTo(px,py); x.lineTo(px+Math.cos(a+t)*s*.14, py+Math.sin(a+t)*s*.14); x.stroke(); } } } },
  vertex(x) { poly(x,[[-.5,-.4],[-.26,-.4],[0,.14],[.26,-.4],[.5,-.4],[.08,.44],[-.08,.44]]); x.fill(); poly(x,[[-.1,-.4],[.1,-.4],[0,-.18]]); x.fill(); },
  zenix(x) { poly(x,[[-.42,-.42],[.46,-.42],[.46,-.22],[-.1,.22],[.42,.22],[.42,.42],[-.46,.42],[-.46,.22],[.1,-.22],[-.42,-.22]]); x.fill(); },
  ankora(x) { x.lineWidth = .1; x.beginPath(); x.arc(0,0,.43,0,7); x.stroke(); poly(x,[[.07,-.32],[-.2,.06],[-.02,.06],[-.08,.33],[.2,-.07],[.02,-.07]]); x.fill(); },
  logitop(x) { x.lineWidth = .15; x.lineCap = 'butt'; x.beginPath(); x.arc(0,0,.38,.55,5.75); x.stroke(); x.beginPath(); x.arc(.1,0,.13,0,7); x.fill(); },
  rezor(x) { for (const [a,b] of [[-.42,.86],[-.12,1],[.18,.86]]) { poly(x,[[a+.24,-b/2],[a+.34,-b/2+.1],[a+.06,b/2],[a,b/2-.2]]); x.fill(); } },
  nordik(x) { for (const [y,w,h] of [[-.5,.2,.36],[-.28,.32,.4],[-.02,.42,.42]]) { poly(x,[[0,y],[w,y+h],[-w,y+h]]); x.fill(); } x.fillRect(-.06,.38,.12,.12); },
};
export const BRAND = {
  Nvidor:  { k:'nvidor', w:'NVIDOR', f:`700 1px ${B}`, sp:.02, c:'#6fce2f', bg:'#0c0f0b' },
  Amdor:   { k:'amdor', w:'AMDOR', f:`700 1px ${B}`, sp:.05, c:'#f26322', bg:'#17181a' },
  Intrel:  { k:'intrel', w:'intrel', f:`600 1px ${B}`, sp:0, c:'#1f7fe0', bg:'#0d2f66' },
  Corsaro: { k:'corsaro', w:'CORSARO', f:`700 1px ${C}`, sp:.09, c:'#f4c81c', bg:'#141414' },
  Kingstar:{ k:'kingstar', w:'Kingstar', f:`italic 700 1px ${C}`, sp:.02, c:'#e3202b', bg:'#f0f0ee' },
  Sumsang: { k:'sumsang', w:'SUMSANG', f:`600 1px ${B}`, sp:.07, c:'#5b86ff', bg:'#0b1030' },
  Azuro:   { k:'azuro', w:'AZURO', f:`italic 700 1px ${B}`, sp:.08, c:'#4cc3ea', bg:'#101418' },
  'Calme!':{ k:'calme', w:'calme!', f:`600 1px ${B}`, sp:0, c:'#e9e4d6', bg:'#1a1b1d' },
  Nordik:  { k:'nordik', w:'NORDIK', f:`600 1px ${C}`, sp:.18, c:'#c99a63', bg:'#1f1a15' },
  Glacia:  { k:'glacia', w:'GLACIA', f:`600 1px ${B}`, sp:.14, c:'#7fdcff', bg:'#0a1620' },
  Vertex:  { k:'vertex', w:'VERTEX', f:`700 1px ${C}`, sp:.2, c:'#d9b266', bg:'#121110' },
  Ankora:  { k:'ankora', w:'ankora', f:`700 1px ${B}`, sp:.01, c:'#2fb8ff', bg:'#0b1c2c' },
  Logitop: { k:'logitop', w:'logitop', f:`600 1px ${B}`, sp:0, c:'#1fd1b0', bg:'#1c2227' },
  Rezor:   { k:'rezor', w:'REZOR', f:`700 1px ${C}`, sp:.16, c:'#ff5a36', bg:'#121013' },
  Zenix:   { k:'zenix', w:'ZENIX', f:`600 1px ${B}`, sp:.28, c:'#ffffff', bg:'#15161a' },
};
// Dessine symbole + nom. h = hauteur du symbole ; renvoie la largeur occupée.
export function logo(x, brand, cx, cy, h, { color, word=true, mark=true, wordColor, align='center' }={}) {
  const b = BRAND[brand]; x.save(); const fs = h*.86; x.font = b.f.replace('1px', `${fs}px`); try { x.letterSpacing = `${b.sp*fs}px`; } catch {}
  const tw = word ? x.measureText(b.w).width : 0, gap = word && mark ? h*.3 : 0, W = (mark?h:0)+gap+tw, x0 = align==='left' ? cx : align==='right' ? cx-W : cx-W/2;
  if (mark) { x.save(); x.translate(x0+h/2,cy); x.scale(h,h); x.fillStyle = x.strokeStyle = color || b.c; MARK[b.k](x); x.restore(); }
  if (word) { x.fillStyle = wordColor || color || '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(b.w, x0+(mark?h+gap:0), cy+h*.05); }
  x.restore(); return W;
}
const urls = {};
// onDark : lettrage clair, pour les fonds sombres (vue rapprochée). Par défaut : lettrage foncé pour fond blanc.
export const logoURL = (brand, { onDark=false }={}) => urls[brand+(onDark?'|dark':'')] ??= (() => { const c = document.createElement('canvas'); c.width = 460; c.height = 88; const x = c.getContext('2d'); logo(x, brand, 6, 44, 64, onDark ? { align:'left', wordColor:'#f6f8fc' } : { align:'left', wordColor:'#141518', color:{ 'Calme!':'#6b665a', Zenix:'#141518', Corsaro:'#c79a00', Glacia:'#1f7fa8', Vertex:'#8a6a24' }[brand] }); return c.toDataURL(); })();
