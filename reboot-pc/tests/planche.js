// Planche des bras à l'établi : un robot monte des PC, une image toutes les `every` secondes de jeu
window.planche=async({cols=5,rows=4,every=1.15,skip=0,days=1,cases}={})=>{
 window.ERR=[];window.PIRE=[];addEventListener('error',e=>ERR.push(e.message));addEventListener('unhandledrejection',e=>ERR.push(String(e.reason?.stack||e.reason)));
 const get=async f=>(0,eval)(await(await fetch('/tests/'+f+'.js?'+Date.now())).text());
 await get('outils');await outils();await get('film');if(typeof autoPlay==='undefined')await get('auto');
 sheet0(cols,rows);window.CAS=cases;const u=game.update.bind(game);let t=0,s=skip;
 game.update=dt=>{u(dt);if(game.mode==='bench'&&F.n<cols*rows&&game.bench.blend>.9){t+=dt;if(t>every){t=0;if(s-->0)return;const B=game.bench;game.composer.render(.03);snap((B.hand?.slot||B.moving?.slot||'')+' '+(B.held||B.pick2||'')+(()=>{const m=mesBras();PIRE.push([B.hand?.slot||B.moving?.slot||B.held||B.pick2||'',m.L[1],m.L[0],m.R[1],m.R[0]]);return' G'+m.L[0]+' D'+m.R[0]})())}}};
 window.MO=window.MO||{};autoPlay({days}).then(r=>MO.auto=r,e=>MO.auto='ERR '+(e.stack||e));
};
window.plein=async(n)=>{for(let i=0;i<n&&F.n<F.cols*F.rows&&!MO.auto;i++)await new Promise(f=>setTimeout(f,1000));return[F.n,typeof MO.auto==='string'?MO.auto:!!MO.auto,ERR]};
// Une seule scène, plusieurs gestes tenus : la main droite aux points donnés (repère du boîtier), en grand
window.mesBras=()=>{const B=game.bench,A=game.player.avatar,o={};for(const S of['L','R']){const h=A.H[S],w=x=>x.getWorldPosition(game.player.pos.clone());const E=w(h.fo),W=w(h.ha),s=w(h.up);let m=0;for(let i=0;i<=20;i++)m=Math.max(m,B.arms.sink(E.clone().lerp(W,i/20),.03+.02*(1-i/20)));const c=game.camera,p=s.clone().project(c);o[S]=[+(m*1000).toFixed(0),h.key,[p.x,p.y].map(n=>+n.toFixed(2)),+w(h.up).distanceTo(E).toFixed(2)]}return o};

// Tous les boîtiers : un montage complet dans chacun, `par` images par boîtier, et les pires traversées
window.CASES=['zenix_h5','zenix_h3','nordik_pin','zenix_x9','zenix_pano_w','zenix_pano_b','vertex_orla','vertex_prisme'];
window.boitiers=async({list=CASES,cols=8,every=5.3,skin=0}={})=>{
 window.ERR=[];addEventListener('error',e=>ERR.push(e.message));addEventListener('unhandledrejection',e=>ERR.push(String(e.reason?.stack||e.reason)));
 const get=async f=>(0,eval)(await(await fetch('/tests/'+f+'.js?'+Date.now())).text());await get('outils');await outils();await get('film');await boot();
 const R=await import('/js/assembly/rules.js'),PL=await import('/js/player/looks.js');sheet0(cols,list.length);window.PIRES={};window.FINI=false;let cur='',t=0,row=0,k=0;
 const u=game.update.bind(game);game.update=dt=>{u(dt);if(game.mode!=='bench'||game.bench.blend<.9)return;const B=game.bench,m=mesBras(),what=(B.hand?.slot||B.moving?.slot||B.held||B.pick2||'')+' '+m.R[1];for(const S of['L','R']){const v=m[S][0],key=S+' '+(B.held||B.moving?.slot||B.hand?.slot||'')+' '+m[S][1];if(v>25){const P=PIRES[cur]??={};P[key]=[Math.max(v,P[key]?.[0]||0),+((P[key]?.[1]||0)+dt).toFixed(3)]}}
  t+=dt;if(t>every&&k<cols){t=0;k++;F.n=row*cols+k-1;game.composer.render(.03);snap(cur.replace(/^.*?_/,'')+' '+what)}};
 (async()=>{for(const c of list){cur=c;k=0;t=0;const b=R.newBuild(c),ids={motherboard:'azuro_b650',cpu:'amdor_r5',paste:1,cooler:'calme_tower',ram:'corsaro_d5',ssd:'sumsang_1t',psu:'corsaro_750',gpu:'nvidor_60',fan:'zenix_f120'};if(c==='zenix_h3')ids.motherboard=Object.keys((await import('/js/data/catalog.js')).CATALOG).includes('azuro_b650m')?'azuro_b650m':ids.motherboard;
  const stock={};for(const s in ids)if(s!=='paste')stock[ids[s]]=2;await fresh({power:true,door:true,build:b,stock});game.state.skin={...PL.PRESETS[skin%2]};game.applySkin();go(-1,-1.9,-1.05,1,-3);game.enterBench();await step(1.5);try{(window.LOGS??={})[c]=await autoBuild(ids)}catch(e){ERR.push(c+' '+e.message)}row++}FINI=true})();
};
// Trajet de la main droite à l'image, geste par geste : [t, x, y, distance à l'œil]
window.trajet=async(c='zenix_h5',upto='cooler')=>{await boitiers({list:[c],cols:1,every:1e9});window.TR=[];let T=0;const u=game.update.bind(game);game.update=dt=>{u(dt);if(game.mode!=='bench')return;T+=dt;const h=game.player.avatar.H.R,W=h.ha.getWorldPosition(game.player.pos.clone()),d=W.distanceTo(game.camera.position),p=W.project(game.camera),B=game.bench;TR.push([+T.toFixed(2),(B.held||B.pick2||B.hand?.slot||B.moving?.slot||'')+':'+h.key,+p.x.toFixed(2),+p.y.toFixed(2),+d.toFixed(2),+(h.s||0).toFixed(2)])}};
window.resume=async(c)=>{await trajet(c);for(let i=0;i<38&&!FINI;i++)await new Promise(f=>setTimeout(f,1000));const o=[];let l=null;for(const r of TR){if((r[3]>.95||r[4]<.45)){if(l&&l.k===r[1]&&r[0]-l.t1<.2){l.t1=r[0];l.ymax=Math.max(l.ymax,r[3]);l.dmin=Math.min(l.dmin,r[4])}else o.push(l={k:r[1],t0:r[0],t1:r[0],ymax:r[3],dmin:r[4]})}}return[FINI,ERR,+o.reduce((n,x)=>n+x.t1-x.t0,0).toFixed(1),o.map(x=>[x.k,x.t0,x.t1,x.ymax,x.dmin].join(' ')),Object.values(PIRES)[0]]};
// En grand, seulement les moments où un bras entre dans quelque chose
window.pires=async(c='zenix_h5',seuil=40)=>{await boitiers({list:[c],cols:4,every:1e9});sheet0(4,3);let t=9;const seen={};const u=game.update.bind(game);game.update=dt=>{u(dt);if(game.mode!=='bench'||game.bench.blend<.9||F.n>11)return;t+=dt;const m=mesBras(),v=Math.max(m.L[0],m.R[0]),k=m.R[1];if(v>seuil&&t>.35&&(seen[k]||0)<3){t=0;seen[k]=(seen[k]||0)+1;game.composer.render(.03);snap(k+' G'+m.L[0]+' D'+m.R[0])}};for(let i=0;i<38&&!FINI&&F.n<12;i++)await new Promise(f=>setTimeout(f,1000));return[FINI,F.n,ERR]};
