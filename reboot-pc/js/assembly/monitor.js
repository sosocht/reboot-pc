// Écran, clavier et souris de l'établi. L'image est dessinée en direct.
import * as THREE from 'three';
import { Batch, G } from '../world/batch.js';
import { K } from './models.js';
import { canvasTex } from '../world/textures.js';
import { logo } from './brands.js';
import * as R from './rules.js';
import { CATALOG } from '../data/catalog.js';
const W=1024,H=576,F='"Barlow Condensed","Arial Narrow",sans-serif',MONO='ui-monospace,Menlo,Consolas,monospace';
// Clavier AZERTY de bureau : [touche, largeur] par rang, 15 unités de large. Deux signes : le premier en haut, le second en bas.
const AZERTY=[
  [['Échap',1.25],...Array.from({length:12},(_,i)=>['F'+(i+1),1.04]),['Suppr',1.27]],
  [['²'],['1 &'],['2 é'],['3 "'],['4 \''],['5 ('],['6 -'],['7 è'],['8 _'],['9 ç'],['0 à'],['° )'],['+ ='],['⌫',2]],
  [['Tab',1.5],...[...'AZERTYUIOP'].map(k=>[k]),['¨ ^'],['£ $'],['Entrée',1.5]],
  [['Verr',1.75],...[...'QSDFGHJKLM'].map(k=>[k]),['% ù'],['µ *'],['↵',1.25]],
  [['Maj',1.25],['> <'],...[...'WXCVBN'].map(k=>[k]),['? ,'],['. ;'],['/ :'],['§ !'],['Maj',2.75]],
  [['Ctrl',1.35],['Fn'],['⊞',1.2],['Alt',1.2],['',5.85],['Alt Gr',1.3],['◀',1],['▲▼',1.1],['▶',1]],
];
function azerty(b){
  const U=.0268, P=.0232, D=AZERTY.length*P, tilt=.055, body=new THREE.MeshStandardMaterial({color:'#121316',roughness:.62}), cap=new THREE.MeshStandardMaterial({color:'#24262b',roughness:.58}), S=4000;
  const inks=canvasTex(Math.round(U*15*S),Math.round(D*S),(x,w,h)=>{ x.clearRect(0,0,w,h); x.fillStyle='#f4f6fa'; x.textAlign='center'; x.textBaseline='middle'; AZERTY.forEach((row,r)=>{ let u=0; for(const [k,l=1] of row){ const cx=(u+l/2)*U*S, cy=(r+.5)*P*S, two=k.split(' '); if(two.length===2&&k!=='Alt Gr'){ x.font=`700 32px ${F}`; x.fillText(two[0],cx,cy-18); x.fillText(two[1],cx,cy+20); } else { x.font=`700 ${k.length===1?58:k==='▲▼'?26:k.length<4?38:30}px ${F}`; x.fillText(k,cx,cy+2); } u+=l; } }); });
  inks.anisotropy=16; b.push(0,.0125,0,0,0,0); b.add(G.rbox(U*15+.014,.017,D+.014,.006),body,0,0,0,tilt);
  // chaque touche est une pièce à part : base large, dessus un peu plus étroit, comme les vraies
  const formes={}, touche=l=>formes[l]??=[G.rbox(l*U-.0026,.006,P-.0026,.0014,1),G.rbox(l*U-.0052,.005,P-.0054,.0016,2)]; /* une forme par largeur, pas par touche */
  AZERTY.forEach((row,r)=>{ let u=0; const z=-D/2+(r+.5)*P; for(const [,l=1] of row){ const x=(u+l/2-7.5)*U, [bas,haut]=touche(l); b.add(bas,cap,x,.0105-z*tilt,z,tilt); b.add(haut,cap,x,.0136-z*tilt,z-.0004,tilt); u+=l; } });
  b.add(G.plane(U*15,D),new THREE.MeshStandardMaterial({map:inks,transparent:true,depthWrite:false,roughness:.6,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),0,.01625,0,-Math.PI/2+tilt); b.pop();
}
export class Monitor {
  constructor(scene, pos) {
    const g=this.g=new THREE.Group(), b=new Batch(); g.position.copy(pos); g.rotation.y=-.14; scene.add(g);
    b.add(G.rbox(.25,.012,.18,.005),K.plastic,0,.006,0); b.add(G.rbox(.05,.26,.025,.006),K.grey,0,.13,-.035); b.add(G.rbox(.63,.375,.026,.008),K.plastic,0,.34,0); b.add(G.rbox(.3,.2,.03,.012),K.plastic,0,.34,-.022);
    const cv=document.createElement('canvas'); cv.width=W; cv.height=H; this.x=cv.getContext('2d'); this.t=new THREE.CanvasTexture(cv); this.t.colorSpace=THREE.SRGBColorSpace; this.t.anisotropy=8;
    this.mat=new THREE.MeshLambertMaterial({color:'#050506',emissive:'#fff',emissiveMap:this.t,emissiveIntensity:1.1}) /* mat : son propre halo y faisait une tache blanche, le noir était gris */; const s=new THREE.Mesh(G.plane(.606,.341),this.mat); s.position.set(0,.342,.0136); g.add(s);
    b.push(.02,0,.235,.06); azerty(b); b.pop();
    b.add(G.rbox(.3,.003,.24,.001),K.dark,.44,.002,.2); const m=G.sph(.034,22); m.scale(.9,.55,1.6); b.add(m,K.plastic,.43,.012,.2); b.add(G.cyl(.006,.008,14),K.grey,.43,.03,.172,0,0,Math.PI/2); b.flush(g);
    this.light=new THREE.PointLight('#8fb2ff',0,1.6,1.8); this.light.position.set(0,.34,.25); g.add(this.light); this.draw('off');
  }
  // kind : off (éteint) · desk (bureau du magasin) · nosignal · splash (marque de la carte mère) · post · bios · boot · bench · ok · oserr · install
  draw(kind,d={}) {
    if (d.name) this.name=d.name;
    const x=this.x; this.kind=kind; x.globalAlpha=1; x.textAlign='left'; x.textBaseline='alphabetic';
    const bg=c=>{x.fillStyle=c;x.fillRect(0,0,W,H)}, txt=(s,px,py,sz,c='#fff',f=F,w=600,a='left')=>{x.fillStyle=c;x.font=`${w} ${sz}px ${f}`;x.textAlign=a;x.fillText(s,px,py)};
    let lum=.5;
    if(kind==='off'){bg('#000');lum=0}
    else if(kind==='nosignal'){bg('#08090b');txt('Aucun signal',W/2,H/2+18,56,'#7c8088',F,600,'center');lum=.06}
    else if(kind==='splash'){const k=d.k??1;bg('#05060a');x.globalAlpha=Math.min(1,k*2.2);const br=CATALOG[this.pc?.b.parts.motherboard?.id]?.brand||d.brand;logo(x,br,W/2,H/2-70,190,{word:false});logo(x,br,W/2,H/2+120,84,{mark:false}); /* le vrai logo de la carte mère */x.globalAlpha=1;lum=.2+.2*Math.min(1,k)}
    else if(kind==='post'){bg('#000');const l=['REBOOT BIOS 1.0',`CPU   ${d.cpu}`,`RAM   ${d.ram}`,`GPU   ${d.gpu}`,`SSD   ${d.ssd}`,'','Tout répond. Démarrage…'];l.slice(0,d.n).forEach((s,i)=>{txt(s,60,96+i*58,36,i?'#cfd3da':'#fff',MONO,500);const e=i>0&&i<5&&this.pc?.b.parts[['','cpu','ram','gpu','ssd'][i]],p=e&&CATALOG[e.id];if(p)txt([,`${p.cores} cœurs`,`${p.gb} Go`,`${p.watts} W`,p.gb>=1000?`${p.gb/1000} To`:`${p.gb} Go`][i],W-130,96+i*58,34,'#8f98ab',F,600,'right');if(i>0&&i<5&&i<d.n-1)txt('✓',W-90,96+i*58,44,'#4fd08a',F,700,'center')});lum=.12}
    else if(kind==='bios'){bg('#1530c8');txt('REBOOT BIOS',60,100,58,'#fff',F,700);x.fillStyle='#fff';x.fillRect(60,132,W-120,4);txt(d.code,60,240,44,'#fff',MONO,600);txt(d.line,60,310,38,'#d5dcff',F,500);txt('Éteins le PC avant d’intervenir.',60,500,32,'#aab8ff',F,500);lum=.7}
    else if(kind==='boot'){bg('#1530c8');txt('REBOOT',W/2,H/2+20,150,'#fff',F,700,'center');x.fillStyle='rgba(255,255,255,.25)';x.fillRect(W/2-170,370,340,10);x.fillStyle='#fff';x.fillRect(W/2-170,370,340*d.k,10);lum=.7}
    else if(kind==='bench'){this.race(d);lum=.75}
    else if(kind==='ok'){this.result(d);lum=.8}
    else if(kind==='desk'){this.desktop(this.name||'REBOOT');lum=.45}
    else if(kind==='oserr'){bg('#0d3a9e');x.strokeStyle='#fff';x.lineWidth=10;x.beginPath();x.moveTo(125,92);x.lineTo(188,200);x.lineTo(62,200);x.closePath();x.stroke();txt('!',125,184,70,'#fff',F,700,'center');txt('Le système s’est arrêté',230,178,70,'#fff',F,700);txt('Un fichier de démarrage est abîmé. Le PC ne peut pas continuer.',62,286,34,'#e2e9ff',F,500);txt('ERREUR 0x1F : SYSTEME_INCOMPLET',62,356,32,'#fff',MONO,600);txt('Redémarrage impossible. Réinstalle le système.',62,410,32,'#c3d0ff',F,500);x.fillStyle='rgba(255,255,255,.25)';x.fillRect(62,468,W-124,8);x.fillStyle='#fff';x.fillRect(62,468,(W-124)*.13,8);txt('Collecte des informations : 13 %',62,528,28,'#aab8ff',F,500);lum=.65}
    else if(kind==='install'){bg('#10152e');const k=d.k||0, steps=['Lecture de la clé','Copie des fichiers','Réglage du système','Dernières vérifications'], i=Math.min(3,k*4|0);txt('Installation du système',W/2,150,76,'#fff',F,700,'center');txt(k>=1?'Terminé':`${steps[i]}…`,W/2,260,42,'#c9d3ff',F,500,'center');x.fillStyle='rgba(255,255,255,.18)';x.beginPath();x.roundRect(162,320,700,26,13);x.fill();x.fillStyle=k>=1?'#3fbf7a':'#4f6bff';x.beginPath();x.roundRect(162,320,Math.max(26,700*k),26,13);x.fill();txt(`${Math.round(k*100)} %`,W/2,420,60,'#fff',F,700,'center');txt('Ne retire pas la clé.',W/2,520,30,'#8d97c4',F,500,'center');lum=.6}
    this.light.intensity=lum*1.3; this.t.needsUpdate=true;
  }
  desktop(name){ // bureau de l'ordinateur du magasin
    const x=this.x, sky=x.createLinearGradient(0,0,0,H); sky.addColorStop(0,'#0b1552'); sky.addColorStop(.55,'#2438b8'); sky.addColorStop(1,'#f08a5a'); x.fillStyle=sky; x.fillRect(0,0,W,H);
    x.fillStyle='rgba(255,236,190,.9)'; x.beginPath(); x.arc(760,392,58,0,7); x.fill();
    for (const [c,y0,amp,f] of [['#27245e',420,42,.011],['#1a1942',462,30,.017],['#10102a',500,18,.026]]) { x.fillStyle=c; x.beginPath(); x.moveTo(0,H); for (let i=0;i<=W;i+=16) x.lineTo(i,y0+Math.sin(i*f+y0)*amp+Math.sin(i*f*2.7)*amp*.35); x.lineTo(W,H); x.fill(); }
    x.textAlign='center'; x.textBaseline='alphabetic'; x.fillStyle='#fff'; x.font=`700 132px ${F}`; x.fillText(/\bPC\b/i.test(name) ? name : `${name} PC`,W/2+60,210,700); x.font=`600 34px ${F}`; x.fillStyle='#cdd6ff'; x.fillText('L’ordinateur du magasin',W/2+60,260);
    const icon=(y,label,col,draw)=>{ x.fillStyle=col; x.beginPath(); x.roundRect(48,y,76,76,16); x.fill(); x.fillStyle='#fff'; x.strokeStyle='#fff'; x.lineWidth=6; draw(48,y); x.fillStyle='#fff'; x.font=`600 24px ${F}`; x.textAlign='center'; x.fillText(label,86,y+102); };
    icon(34,'Commandes','#e2603a',(a,b)=>{ for(let i=0;i<3;i++) x.fillRect(a+20,b+22+i*14,36,6); });
    icon(166,'Boutique','#12965c',(a,b)=>{ x.strokeRect(a+19,b+30,38,28); x.beginPath(); x.arc(a+38,b+30,12,Math.PI,0); x.stroke(); });
    icon(298,'Comptes','#7a46c4',(a,b)=>{ x.fillRect(a+19,b+42,9,18); x.fillRect(a+34,b+28,9,32); x.fillRect(a+49,b+18,9,42); });
    x.fillStyle='rgba(10,12,34,.86)'; x.fillRect(0,H-52,W,52); x.fillStyle='#4f6bff'; x.beginPath(); x.roundRect(14,H-42,32,32,7); x.fill(); x.fillStyle='#fff'; x.textAlign='center'; x.font=`700 26px ${F}`; x.fillText(name[0]||'R',30,H-17);
    const t=9+9*(globalThis.game?.shop?.hour()||0); x.textAlign='right'; x.font=`600 28px ${F}`; x.fillText(`${t|0} h ${String(Math.floor(t%1*6)*10).padStart(2,'0')}`,W-20,H-17); // l'heure du magasin, de 9 h à 18 h
  }
  // Le PC posé sur l'établi, et ce qu'il doit tenir : les mesures affichées sont les siennes
  get pc(){ const g=globalThis.game, b=g?.bench?.b; return b?.parts ? { b, goal:b.want?.fps || (o=>o?.kind==='build' && o.need?.fps)(g.order?.(b)) || 0 } : null; }
  race(d){ // petit jeu de course servant de test. Une carte plus puissante dessine plus de choses ; peu d'images par seconde, et ça saccade pour de vrai
    const x=this.x, q=this.pc, S=q && R.sensors(q.b,d.k), max=q && R.speed(q.b) || d.fps, rich=max>=200?3:max>=120?2:max>=85?1:0, beat=Math.max(5,Math.min(24,d.fps/4.5)), t=Math.floor(d.t*beat)/beat, hy=250;
    if(!this.curve||d.k<this.last) this.curve=[]; this.last=d.k; this.curve.push(d.fps); if(this.curve.length>70) this.curve.shift();
    const lin=(y0,y1,...c)=>{const g=x.createLinearGradient(0,y0,0,y1);c.forEach((k,i)=>g.addColorStop(i/(c.length-1),k));return g}, sun=W/2+Math.sin(t*.4)*90;
    x.textBaseline='alphabetic'; x.fillStyle=lin(0,hy,'#191c4d','#6b3f86','#ff9a62');x.fillRect(0,0,W,hy);
    if(rich){const g=x.createRadialGradient(sun,hy-30,20,sun,hy-30,300);g.addColorStop(0,'rgba(255,226,160,.75)');g.addColorStop(1,'rgba(255,170,110,0)');x.fillStyle=g;x.fillRect(0,0,W,hy)} x.fillStyle='#ffe9b8';x.beginPath();x.arc(sun,hy-30,56,0,7);x.fill();
    if(rich>1){x.fillStyle='rgba(255,196,170,.35)';for(let i=0;i<5;i++){const cx=((i*267-t*6)%1300+1300)%1300-130,cy=60+i*23;for(let j=0;j<4;j++){x.beginPath();x.ellipse(cx+j*44,cy+(j%2)*7,46,11,0,0,7);x.fill()}}}
    x.fillStyle='#4a3568';x.beginPath();x.moveTo(0,hy);for(let i=0;i<=W;i+=32)x.lineTo(i,hy-34-Math.abs(Math.sin(i*.009+t*.05))*46-Math.abs(Math.sin(i*.023+t*.05))*14);x.lineTo(W,hy);x.fill();
    for(let i=0;i<16;i++){const h=34+Math.abs(Math.sin(i*4.7))*92,bx=((i*80-t*14)%1280+1280)%1280-120;x.fillStyle='#2c2349';x.fillRect(bx,hy-h,58,h);if(rich){x.fillStyle='#ffcf7a';for(let r=0;r<h/16-1;r++)for(let c=0;c<4;c++)if((i*7+r*5+c*3)%4===0)x.fillRect(bx+8+c*12,hy-h+9+r*15,6,7)}}
    // route en perspective
    const bend=Math.sin(t*.8)*160, at=p=>[W/2+bend*(1-p)*(1-p),30+p*470]; for(let y=hy;y<H;y+=4){const p=(y-hy)/(H-hy),z=1/(p+.02),s=Math.floor(z*2.2+t*9)%2,[cx,w]=at(p);x.fillStyle=s?'#2f6b4a':'#2a6043';x.fillRect(0,y,W,4);x.fillStyle=s?'#ececec':'#c93d28';x.fillRect(cx-w*1.1,y,w*2.2,4);x.fillStyle=s?'#393b44':'#363841';x.fillRect(cx-w,y,w*2,4);if(rich>1){x.fillStyle=`rgba(255,176,120,${.045*(1-p)})`;for(let q=.12;q<.7;q+=.12)x.fillRect(cx-w*q,y,w*q*2,4)}if(s){x.fillStyle='#f5f5f5';x.fillRect(cx-w*.02,y,w*.04,4)}}
    x.fillStyle=lin(hy,hy+70,'rgba(255,154,98,.4)','rgba(255,154,98,0)');x.fillRect(0,hy,W,70);
    // bords de route : arbres, puis lampadaires allumés, du plus loin au plus près
    const n=[5,8,10,12][rich]; for(let i=0;i<n;i++){const u=((i/n+t*.16)%1),p=u*u*u,y=hy+p*(H-hy),[cx,w]=at(p),k=.05+p*1.15;for(const sd of [-1,1]){const px=cx+sd*(w*1.1+26*k+60*p),lamp=rich>1&&i%3===0;if(px<-160||px>W+160)continue;
      if(lamp){x.strokeStyle='#1c1d28';x.lineWidth=Math.max(1,11*k);x.beginPath();x.moveTo(px,y);x.lineTo(px,y-250*k);x.lineTo(px-sd*70*k,y-262*k);x.stroke();x.fillStyle='rgba(255,220,150,.28)';x.beginPath();x.arc(px-sd*70*k,y-256*k,46*k,0,7);x.fill();x.fillStyle='#fff1c4';x.beginPath();x.arc(px-sd*70*k,y-256*k,13*k,0,7);x.fill()}
      else{x.fillStyle='#3b2a2a';x.fillRect(px-8*k,y-70*k,16*k,70*k);for(let j=0;j<3;j++){x.fillStyle=['#17442f','#1d5438','#266847'][j];x.beginPath();x.moveTo(px-(74-j*15)*k,y-(48+j*50)*k);x.lineTo(px,y-(160+j*46)*k);x.lineTo(px+(74-j*15)*k,y-(48+j*50)*k);x.fill()}}}}
    // la voiture : posée sur la route, elle penche dans les virages
    const cx=W/2-bend*.35,tilt=Math.cos(t*.8)*.035; x.fillStyle='rgba(0,0,0,.42)';x.beginPath();x.ellipse(cx,524,132,15,0,0,7);x.fill(); x.save();x.translate(cx,520);x.rotate(tilt*.5);
    x.fillStyle='#0d0d11';for(const s of [-1,1]){x.beginPath();x.roundRect(s*82-22,-34,44,38,8);x.fill()} x.fillStyle=lin(-80,-10,'#5f86ff','#2546d8','#14256f');x.beginPath();x.moveTo(-116,-14);x.lineTo(-112,-60);x.quadraticCurveTo(-108,-78,-84,-80);x.lineTo(84,-80);x.quadraticCurveTo(108,-78,112,-60);x.lineTo(116,-14);x.closePath();x.fill();
    x.fillStyle=lin(-132,-76,'#2b3f9c','#14225e');x.beginPath();x.moveTo(-86,-78);x.lineTo(-62,-122);x.quadraticCurveTo(-56,-130,-44,-130);x.lineTo(44,-130);x.quadraticCurveTo(56,-130,62,-122);x.lineTo(86,-78);x.fill(); x.fillStyle=lin(-122,-82,'#ffc59a','#6e83c9','#33406f');x.beginPath();x.moveTo(-70,-82);x.lineTo(-52,-120);x.lineTo(52,-120);x.lineTo(70,-82);x.fill();
    x.fillStyle='#0f1534';x.fillRect(-116,-26,232,12);x.fillStyle='#10183f';x.beginPath();x.roundRect(-104,-100,208,9,4);x.fill();x.fillRect(-70,-96,8,18);x.fillRect(62,-96,8,18);x.fillStyle='#e9ecf4';x.beginPath();x.roundRect(-30,-48,60,18,3);x.fill();x.fillStyle='#1b2350';x.font=`700 16px ${F}`;x.textAlign='center';x.fillText('REBOOT',0,-34);
    for(const s of [-1,1]){if(rich){x.fillStyle='rgba(255,60,40,.3)';x.beginPath();x.ellipse(s*84,-55,38,20,0,0,7);x.fill()}x.fillStyle='#ff5a40';x.beginPath();x.roundRect(s*84-20,-62,40,13,5);x.fill();x.fillStyle='#ffd0c4';x.fillRect(s*84-14,-58,28,4)} x.restore();
    if(rich>2){x.fillStyle='rgba(255,255,255,.16)';for(let i=0;i<14;i++){const p=((i*.137+t*.9)%1),a=i*2.4;x.fillRect(W/2+Math.cos(a)*(120+p*620),hy+40+Math.sin(a)*(40+p*320),2+p*26,2)}}
    this.hud(d,S,q);
    x.fillStyle='rgba(255,255,255,.3)';x.fillRect(0,H-10,W,10);x.fillStyle='#fff';x.fillRect(0,H-10,W*d.k,10);
    if(d.glitch) this.glitch(d.glitch);
  }
  // Mesures : images par seconde et leur courbe à gauche, chaleur et courant à droite. Rouge : c'est là qu'il faut regarder
  hud(d,S,q){
    const x=this.x, box=(a,b,w,h)=>{x.fillStyle='rgba(8,9,20,.72)';x.beginPath();x.roundRect(a,b,w,h,18);x.fill()}, txt=(s,a,b,sz,c='#fff',al='left',w=600)=>{x.fillStyle=c;x.font=`${w} ${sz}px ${F}`;x.textAlign=al;x.fillText(s,a,b)};
    box(22,22,318,188); txt(d.fps,42,96,82,'#fff','left',700); const w=x.measureText(d.fps).width; txt('images/s',54+w,94,36,'#c9cfe4');
    const top=Math.max(60,(q?.goal||0)*1.15,...this.curve)*1.05, Y=v=>194-v/top*78; x.strokeStyle='#7fb0ff';x.lineWidth=5;x.lineJoin='round';x.beginPath();this.curve.forEach((v,i)=>x[i?'lineTo':'moveTo'](42+i*4,Y(v)));x.stroke();
    if(q?.goal){x.setLineDash([10,8]);x.strokeStyle=d.fps>=q.goal*.96?'#5fe39a':'#ffc46b';x.lineWidth=3;x.beginPath();x.moveTo(42,Y(q.goal));x.lineTo(322,Y(q.goal));x.stroke();x.setLineDash([])}
    const L=[['Processeur',`${d.temp} °C`,d.temp/100,d.temp>90?2:d.temp>78?1:0]]; if(S) L.push(['Carte',`${S.gpu} °C`,S.gpu/100,S.gpu>90?2:S.gpu>86?1:0],['Courant',`${S.watts} / ${S.max} W`,S.watts/S.max,S.watts>S.safe?2:S.watts>S.max*R.SPARE?1:0]);
    box(W-372,22,350,20+L.length*56); L.forEach(([n,v,k,lv],i)=>{const y=62+i*56,c=['#5fe39a','#ffc46b','#ff6a55'][lv];txt(n,W-352,y,34,'#c9cfe4');txt(v,W-42,y,36,lv===2?'#ff8a78':'#fff','right',700);x.fillStyle='rgba(255,255,255,.18)';x.beginPath();x.roundRect(W-352,y+9,310,8,4);x.fill();x.fillStyle=c;x.beginPath();x.roundRect(W-352,y+9,Math.max(8,310*Math.min(1,k)),8,4);x.fill()});
  }
  // Bilan : ce que le PC sait faire, puis son soin (il compte pour la réputation)
  result(d){
    const x=this.x,q=this.pc,b=q?.b,c=b&&R.care(b), txt=(s,a,y,sz,k='#fff',al='left',w=600)=>{x.fillStyle=k;x.font=`${w} ${sz}px ${F}`;x.textAlign=al;x.fillText(s,a,y)}, g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#1c3fe0');g.addColorStop(1,'#101c7a');x.fillStyle=g;x.fillRect(0,0,W,H);
    const mark=(a,y,ok)=>{x.fillStyle=ok?'#3fd98a':'#ffb84d';x.beginPath();x.arc(a,y,23,0,7);x.fill();x.strokeStyle=x.fillStyle='#0d1656';x.lineWidth=6;x.lineCap=x.lineJoin='round';if(ok){x.beginPath();x.moveTo(a-10,y+1);x.lineTo(a-3,y+9);x.lineTo(a+11,y-8);x.stroke()}else{x.beginPath();x.moveTo(a,y-11);x.lineTo(a,y+3);x.stroke();x.beginPath();x.arc(a,y+11,3.6,0,7);x.fill()}};
    txt('Test réussi',60,104,72,'#fff','left',700); txt(d.fps,60,300,190,'#fff','left',700); const w=x.measureText(d.fps).width; txt('images/s',76+w,296,52,'#c9d3ff'); if(q?.goal){mark(84,372,d.fps>=q.goal);txt(`${q.goal} demandées`,124,386,42,'#e3e8ff')}
    if(!c){txt(`${d.temp} °C  ·  ${d.load} W`,60,470,46,'#c9d3ff');return}
    const spare=Math.round(100-d.load/CATALOG[b.parts.psu.id].watts*100); x.fillStyle='rgba(255,255,255,.1)';x.beginPath();x.roundRect(524,150,452,330,26);x.fill();
    [[c.cool,`${d.temp} °C`,c.cool?'bien frais':'un peu chaud'],[c.spare,`${spare} % en réserve`,c.spare?'alimentation à l’aise':'alimentation juste'],[c.clean,c.clean?'Propre':'Poussiéreux',c.clean?'l’air passe bien':'un coup de souffleur ?']].forEach(([ok,t,u],i)=>{const y=206+i*106;mark(568,y,ok);txt(t,612,y+4,48,'#fff','left',700);txt(u,612,y+40,33,'#c3ceff')});
  }
  glitch(n){ // carte graphique abîmée : carrés de couleur et bandes décalées
    const x=this.x, r=Math.random, C=['#ff00d4','#00f0ff','#39ff14','#ffe600','#000','#6a00ff'];
    for(let i=0;i<4;i++){ const y=r()*(H-60)|0, h=8+r()*40|0; x.drawImage(x.canvas,0,y,W,h,(r()-.5)*140,y,W,h); }
    for(let i=0;i<n*55;i++){ const s=16<<(r()*2|0); x.fillStyle=C[r()*C.length|0]; const bx=(r()*W/16|0)*16, by=(r()*H/16|0)*16; x.fillRect(bx,by,s,r()<.7?s:16); }
    for(let i=0;i<n*3;i++){ const bx=r()*W, by=r()*H; for(let j=0;j<24;j++){ x.fillStyle=C[(i+j)%4]; x.fillRect(bx+(j%6)*16,by+(j/6|0)*16,16,16); } }
  }
}
