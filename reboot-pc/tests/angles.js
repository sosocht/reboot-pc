// L'établi vu sous tous les angles que le joueur peut choisir (à charger après film.js + boot)
window.look=async(th,el,r,s=.7)=>{const B=game.bench;Object.assign(B.goalCam,{th,el,r});B.ownView=true;await step(s)};
window.grid=async(ths,els,rs,pre)=>{sheet0(ths.length,els.length*rs.length);for(const r of rs)for(const el of els)for(const th of ths){await look(th,el,r);pre?.();real(`${th} / ${el} / ${r}`)}};
// Une situation : 'gpu' pièce en main, 'vis' vissage, 'cable', 'repos'
window.scene1=async(kind='gpu',who)=>{const b=await fullBuild();b.panel=false;if(kind==='gpu'){delete b.parts.gpu;delete b.cables.pcie}if(kind==='vis'){b.parts.motherboard.secured=false}if(kind==='vent'){b.parts.fan.secured=false}
 await fresh({power:true,door:true,build:b,stock:{nvidor_60:1,corsaro_d5:1}});if(who){const PL=await import('/js/player/looks.js');game.state.skin={...PL.PRESETS[who%2]};game.applySkin()}go(-1,-1.9,-1.05,1,-3);game.enterBench();await step(1.5);const B=game.bench;if(kind==='gpu'){B.take('nvidor_60');await step(1)}if(kind==='vis'||kind==='vent'){const s=B.spots.find(x=>x.id.startsWith('sc'));s.hold=1e9;s.down=true;s.k=.3;await step(1)}};
// charge tout puis joue f
window.reload=async()=>{for(const f of['film','angles'])(0,eval)(await fetch('/tests/'+f+'.js?'+Date.now()).then(r=>r.text()));await boot()};
window.VIEWS=[[-1.25,.35,1.9],[-1.25,.35,1.2],[-1.25,.6,.7],[-1.25,.6,.42],[-1.25,1.4,1.9],[-.9,.35,1.9],[-.9,.6,1.4],[-.9,.6,.8],[-.76,.6,1.9],[-.76,.9,1],[-.6,1,1.9],[-.6,1,.6],[0,1,1.9],[0,1.2,.98],[0,1.36,1],[0,1.5,1.9],[0,1.5,1.2],[.6,1,1.9],[.76,.6,1.9],[.76,.9,1],[.9,.35,1.9],[.9,.6,1],[1.25,.35,1.9],[1.25,.6,.6],[1.25,1.2,1.2]];
window.views=async(V=VIEWS)=>{sheet0(5,Math.ceil(V.length/5));for(const [a,b,c] of V){await look(a,b,c,1);real(a+' / '+b+' / '+c)}};
window.NEARV=[[-.25,1,.96],[-.44,1,.96],[-.55,1,.96],[-.8,.7,.8],[0,1,.96],[.25,1,.96],[.44,1,.96],[.55,1,.96],[.8,.7,.8]];
window.sheet3=async(l,V=NEARV)=>{sheet0(3,3);for(const v of V){await look(...v,1);real(l+' '+v.join(' / '))}};
// l'état « corps visible » ne doit pas osciller quand la caméra ne bouge pas
window.flicker=async()=>{const B=game.bench,out=[];for(const r of[.6,.8,.96,1.2,1.9])for(const el of[.35,.6,.85,1,1.2,1.4,1.5])for(let th=-1.2;th<=1.21;th+=.2){await look(th,el,r,.8);let n=0,last=B.sideK;for(let i=0;i<20;i++){await step(1/30);if(B.sideK!==last)n++;last=B.sideK}if(n)out.push([th.toFixed(1),el,r,n])}return out};
