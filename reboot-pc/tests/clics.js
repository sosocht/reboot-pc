// Robot des clics : ouvre chaque écran du jeu et contrôle tout ce qui se clique.
// Chargement (adresse avec ?test=nom obligatoire, pour ne jamais toucher la vraie partie) :
//   (0,eval)(await(await fetch('/tests/clics.js?'+Date.now())).text());
//   await clics({w:1280,h:720});          // → [{ecran, element, probleme}]
//   await croix();                        // croix, Échap et clic à côté de chaque fenêtre
// La taille de la fenêtre se règle dehors ; w et h servent seulement à vérifier qu'on y est.
// Options : ecrans:['radio'] ou /ordi/ pour limiter, clic:false pour ne contrôler que l'affichage.
// Un appel long peut dépasser la limite de l'outil : bg(clics({...})) puis lire MO.out.
(()=>{
const $=id=>document.getElementById(id), sleep=(ms=0)=>new Promise(r=>setTimeout(r,ms));

// Fin immédiate des animations (l'onglet en arrière-plan ne les fait pas avancer)
const fin=()=>{for(const a of document.getAnimations())try{a.finish()}catch{}};
const tick=async(s=.3)=>{await step(s);fin();await sleep(0);fin()};

async function outilsPrets(){
  if(!new URLSearchParams(location.search).has('test'))throw Error('Ouvre le jeu avec ?test=nom : le robot efface la partie de test.');
  if(!window.fresh||!window.doneB){if(!window.outils)(0,eval)(await(await fetch('/tests/outils.js?'+Date.now())).text());await outils()}
}

// ---------- Remettre le jeu à zéro
async function raz(o={}){
  const g=game;
  g.placer.cancel(); g.skin.close(); g.radioP.close(); g.inspect.close(true); g.dream.onBack=null; g.dream.close(); g.desk.close();
  g.dlg.after=null; g.dlg.close(); g.ui.picker(null); g.ui.result(null); g.ui.hush();
  $('confirm').hidden=true; document.body.classList.remove('talking','skinning','inspecting','dreaming','testing','benching');
  g.paused=false; document.activeElement?.blur?.();
  // réglages d'affichage gardés d'un écran à l'autre : filtres, tri, fiche « Ton PC » dépliée
  g.ui.lists={}; $('pcinfo').classList.remove('shut'); $('pcinfoTog').setAttribute('aria-expanded',true);
  await fresh(o);
}

// ---------- Les états à préparer
const R=()=>import('/js/assembly/rules.js');
const OO=()=>import('/js/shop/orders.js');
const BASE=()=>({...FULL,money:60000});
const PANIER={nvidor_60:2,corsaro_d5:1,sumsang_1t:1,calme_tower:1};
async function ordi(tab,extra={}){
  const O=await OO(), s={...BASE(),...extra};
  await raz(s);
  const st=game.state, a=O.newOrder(st,()=>.3), b=O.newRepair(st,()=>.6); a.state='open'; b.state='drop';
  st.orders=[a,b]; st.team=[{role:'stock',wage:60,name:'Jonas'}];
  st.hist=[{day:1,in:400,out:120,rent:0,wages:0},{day:2,in:900,out:650,rent:0,wages:60}];
  st.book={in:640,out:210,list:[{l:'PC vendu',n:640,k:'in'},{l:'Commande de 3 articles',n:-210,k:'parts'}]};
  game.desk.open(tab); await tick();
}
async function etabli(build,extra={}){
  await raz({...BASE(),build,stock:{nvidor_60:1,corsaro_d5:1},...extra});
  go(-1,-1.9,-1.05,1,-3); game.enterBench(); await tick(2);
}
async function resultat(casse){
  const b=await fullBuild(); if(casse)casse(b);
  await etabli(b); game.bench.goTest(); await tick(4);
  await until(()=>game.bench.spots.some(s=>s.id==='power'),20); game.bench.spots.find(s=>s.id==='power').run();
  await until(()=>!$('result').hidden,90); await tick(.5);
}

// id, open() → écran affiché ; root : où chercher les boutons ; on : la fenêtre est ouverte ; back : mode attendu après fermeture
const ECRANS=[
  {id:'hud',root:['#hud'],fenetre:false,open:async()=>{await raz(BASE());await tick(1)}},
  {id:'titre',root:['#menu'],fenetre:false,open:async()=>{await raz(BASE());game.mode='menu';game.menu('title');await tick()}},
  {id:'pause',root:['#menu'],open:async()=>{await raz(BASE());game.pause();await tick()},on:()=>!$('menu').hidden,panel:'#menu .panel'},
  {id:'confirmation',root:['#confirm'],open:async()=>{await raz(BASE());game.pause();$('bNew').click();await tick()},on:()=>!$('confirm').hidden,panel:'#confirm .glass',back:'menu'},
  {id:'dialogue',root:['#talk'],open:async()=>{await raz(BASE());game.talk({name:'Léa',say:'Je voudrais un PC pour jouer le soir avec mes amis.',lines:['60 images par seconde au moins','16 Go de mémoire','Un SSD de 1 To'],money:[['Prix proposé','1 250 €']],yes:['Accepter',()=>{}],no:['Refuser',()=>{}]});await tick()},on:()=>!$('talk').hidden,panel:'#talk'},
  {id:'prix',root:['#talk'],open:async()=>{await raz(BASE());const b=await doneB();game.dlg.price(b);await tick()},on:()=>!$('talk').hidden,panel:'#talk'},
  {id:'bilan du jour',root:['#talk'],open:async()=>{await raz(BASE());game.panel();game.dayEnd({day:3,in:1240,out:480,rent:80,wages:60});await tick()},on:()=>!$('talk').hidden},
  {id:'stock',root:['#picker'],open:async()=>{await raz(BASE());game.stockPanel();await tick()},on:()=>!$('picker').hidden,panel:'#picker'},
  {id:'choix de pièce',root:['#picker'],back:'bench',open:async()=>{const b=await fullBuild();delete b.parts.gpu;delete b.cables.pcie;await etabli(b);game.bench.pick('gpu');await tick()},on:()=>!$('picker').hidden,panel:'#picker'},
  {id:'choix du boîtier',root:['#picker'],back:'bench',open:async()=>{await etabli(null,{cases:['zenix_h5','zenix_x9']});if($('picker').hidden){game.bench.pick('case');await tick()}},on:()=>!$('picker').hidden,panel:'#picker'},
  {id:'panier vide (liste)',root:['#picker'],back:'bench',open:async()=>{const b=await fullBuild();delete b.parts.gpu;delete b.cables.pcie;await etabli(b);game.openCart(()=>game.bench.choose('gpu'));await tick()},on:()=>!$('picker').hidden,panel:'#picker'},
  {id:'panier plein (liste)',root:['#picker'],back:'bench',open:async()=>{const b=await fullBuild();delete b.parts.gpu;delete b.cables.pcie;await etabli(b,{cart:{...PANIER}});game.openCart(()=>game.bench.choose('gpu'));await tick()},on:()=>!$('picker').hidden,panel:'#picker'},
  {id:'ordi panier vide',root:['#desk'],open:async()=>{await ordi('parts');game.desk.cart(true);await tick()},on:()=>game.desk.isOpen,panel:'#desk .dWin',echap:2},
  {id:'ordi panier plein',root:['#desk'],open:async()=>{await ordi('parts',{cart:{...PANIER}});game.desk.cart(true);await tick()},on:()=>game.desk.isOpen,panel:'#desk .dWin',echap:2},
  ...['parts','orders','works','furniture','team','books'].map(t=>({id:'ordi '+t,root:['#desk'],open:()=>ordi(t),on:()=>game.desk.isOpen,panel:'#desk .dWin',limite:t==='parts'||t==='works'||t==='furniture'?14:30})),
  {id:'inspecteur',root:['#inspect'],horsClic:false,/* à côté, on fait tourner la pièce */open:async()=>{await raz(BASE());game.panel();game.inspect.show('nvidor_60',()=>{},()=>game.closePanel());await tick(1)},on:()=>game.inspect.open,panel:'#inspect aside'},
  {id:'pièce dans un PC',root:['#inspect'],horsClic:false,open:async()=>{await raz(BASE());game.panel();game.inspect.show('glacia_green',()=>{},()=>game.closePanel());$('insIn').click();await tick(2)},on:()=>game.inspect.open,panel:'#inspect aside'},
  {id:'accessoire sur un bureau',root:['#inspect'],horsClic:false,open:async()=>{await raz(BASE());game.panel();game.inspect.show('casque_g',null,()=>game.closePanel());$('insIn').click();await tick(2)},on:()=>game.inspect.open,panel:'#inspect aside'},
  {id:'galerie',root:['#dream'],horsClic:false,/* plein écran : glisser fait tourner le PC */open:async()=>{await raz(BASE());game.lookDream(0);await tick(1)},on:()=>game.dream.open,panel:'#dream'},
  {id:'personnage',root:['#skin'],horsClic:false,/* plein écran : glisser à côté fait tourner le personnage */open:async()=>{await raz(BASE());game.skin.open();await tick(1)},on:()=>game.skin.isOpen,panel:'#skin aside',limite:30},
  {id:'radio',root:['#radio'],open:async()=>{await raz(BASE());game.radioP.open();await tick()},on:()=>game.radioP.isOpen,panel:'#radio .rad'},
  {id:'pose de meuble',root:['#placeBar','#hud'],horsClic:false,open:async()=>{await raz(BASE());go(-1,1.5,1.5,0,-.5);await tick();game.placer.start('plant');await tick(.6)},on:()=>game.mode==='place',panel:'#placeBar'},
  {id:'établi vide',root:['#bench'],fenetre:false,back:'bench',open:async()=>{await etabli(null,{cases:['zenix_h5']});game.ui.picker(null);await tick()}},
  {id:'établi en cours',root:['#bench'],fenetre:false,back:'bench',open:async()=>{const b=await fullBuild();delete b.parts.gpu;delete b.cables.pcie;await etabli(b)}},
  {id:'établi test',root:['#bench'],fenetre:false,back:'bench',open:async()=>{await etabli(await fullBuild());game.bench.goTest();await tick(4)}},
  {id:'résultat ok',root:['#result','#bench'],back:'bench',open:()=>resultat(),on:()=>!$('result').hidden,panel:'#result'},
  {id:'résultat ko',root:['#result','#bench'],back:'bench',open:()=>resultat(b=>b.parts.ram.loose=true),on:()=>!$('result').hidden,panel:'#result'},
];

// ---------- Ce qui se clique
const SEL='button,select,input,textarea,summary,a[href],[role=button],[role=tab]';
function visible(e){
  if(!e.getClientRects().length)return false;
  const r=e.getBoundingClientRect(); if(r.width<1||r.height<1)return false;
  for(let n=e;n&&n.nodeType===1;n=n.parentElement){const s=getComputedStyle(n);if(s.display==='none'||(n===e&&s.visibility==='hidden')||+s.opacity===0)return false}
  return getComputedStyle(e).visibility!=='hidden';
}
const cliquables=roots=>[...new Set(roots.flatMap(s=>[...document.querySelectorAll(s)].flatMap(r=>[...(r.matches(SEL)?[r]:[]),...r.querySelectorAll(SEL)])))].filter(visible);
const texte=e=>(e.textContent||'').replace(/\s+/g,' ').trim();
function libelle(e){
  const by=e.getAttribute('aria-labelledby');
  return (e.getAttribute('aria-label')||(by&&by.split(' ').map(i=>$(i)?.textContent||'').join(' '))||(e.matches('input,select,textarea')?[...(e.labels||[])].map(l=>l.textContent).join(' '):texte(e))||e.title||e.querySelector('img[alt]:not([alt=""])')?.alt||'').trim();
}
const nom=e=>{const l=libelle(e)||texte(e);return `${e.tagName.toLowerCase()}${e.id?'#'+e.id:e.classList.length?'.'+[...e.classList].join('.'):''}${l?` « ${l.slice(0,40)} »`:''}`};
const cle=e=>[e.tagName,e.id,libelle(e),e.dataset.k||'',e.dataset.a||'',e.dataset.st||''].join('|');
const cles=L=>{const n={};return L.map(e=>{const k=cle(e);n[k]=(n[k]||0)+1;return k+'#'+n[k]})};

// Rectangle réellement visible : découpé par les zones qui défilent ou masquent
function coupe(e){
  let {left:x0,top:y0,right:x1,bottom:y1}=e.getBoundingClientRect();
  let fixe=getComputedStyle(e).position==='fixed';
  for(let n=e.parentElement;n&&n!==document.body&&!fixe;n=n.parentElement){const s=getComputedStyle(n);if(s.overflowX!=='visible'||s.overflowY!=='visible'){const r=n.getBoundingClientRect();x0=Math.max(x0,r.left);y0=Math.max(y0,r.top);x1=Math.min(x1,r.right);y1=Math.min(y1,r.bottom)}fixe=s.position==='fixed'}
  return {x0,y0,x1,y1};
}

// ---------- Couleurs
const cv=document.createElement('canvas');cv.width=cv.height=1;const cx=cv.getContext('2d',{willReadFrequently:true});
function rgba(c){cx.clearRect(0,0,1,1);cx.fillStyle='rgba(0,0,0,0)';cx.fillStyle=c;cx.fillRect(0,0,1,1);const d=cx.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255]}
const melange=(haut,bas)=>[0,1,2].map(i=>haut[i]*haut[3]+bas[i]*(1-haut[3])).concat(1);
const lum=c=>{const f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])};
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
// Fond sous un élément : couches unies jusqu'à un fond opaque ou un panneau de verre (supposé sombre). null = fond non uni
function fond(e){
  const couches=[];
  for(let n=e;n;n=n.parentElement){
    const s=getComputedStyle(n);
    if(n.classList.contains('glass')){couches.push([30,35,47,1]);break}
    const c=rgba(s.backgroundColor);
    if(s.backgroundImage!=='none'&&!(n.matches('select')&&s.backgroundImage.startsWith('url'))&&!(n.matches('input[type=range]')))return null;
    if(c[3]>0){couches.push(c);if(c[3]>=.99)break}
  }
  if(!couches.length||couches.at(-1)[3]<.99)return null;
  return couches.reverse().reduce((bas,h)=>melange(h,bas));
}
function contraste(e){
  if(e.disabled||e.getAttribute('aria-disabled')==='true'||e.matches('input[type=range]'))return null;
  let pire=null;
  for(const n of [e,...e.querySelectorAll('*')]){
    if(![...n.childNodes].some(t=>t.nodeType===3&&t.textContent.trim())||!visible(n))continue;
    const s=getComputedStyle(n),f=fond(n);if(!f||parseFloat(s.fontSize)<1)continue;
    const c=melange(rgba(s.color),f),r=ratio(c,f),gros=parseFloat(s.fontSize)>=18.6&&+s.fontWeight>=600||parseFloat(s.fontSize)>=24,min=gros?3:4.5;
    if(r<min-.05&&(!pire||r<pire.r))pire={r,min,t:texte(n).slice(0,24)};
  }
  return pire;
}
function texteCoupe(e){
  if(e.matches('input,textarea'))return null;
  if(e.matches('select')){const s=getComputedStyle(e);cx.font=`${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;const w=cx.measureText(e.selectedOptions[0]?.textContent||'').width,d=e.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight);return w>d+3?'choix coupé':null}
  const r=e.getBoundingClientRect();
  for(const n of [e,...e.querySelectorAll('*')]){
    const s=getComputedStyle(n);if(!visible(n)||!texte(n)||parseFloat(s.fontSize)<1)continue;
    if((s.overflowX!=='visible'&&n.scrollWidth>n.clientWidth+1)||(s.overflowY!=='visible'&&!/auto|scroll/.test(s.overflowY)&&n.scrollHeight>n.clientHeight+2))return `texte coupé « ${texte(n).slice(0,30)} »`;
    for(const t of n.childNodes){if(t.nodeType!==3||!t.textContent.trim())continue;const g=document.createRange();g.selectNodeContents(t);const q=g.getBoundingClientRect();if(q.width&&(q.left<r.left-2||q.right>r.right+2||q.top<r.top-3||q.bottom>r.bottom+3))return `texte qui déborde du bouton « ${t.textContent.trim().slice(0,30)} »`}
  }
  return null;
}

// ---------- Contrôle de l'affichage d'un écran
function controle(E,add){
  const L=cliquables(E.root), W=innerWidth, H=innerHeight;
  if(!L.length)add(E.id,'(écran)','aucun élément cliquable visible');
  // chevauchements, d'après ce qu'on voit sans rien faire défiler
  const vus=L.map(e=>[e,coupe(e)]).filter(([,r])=>r.x1-r.x0>1&&r.y1-r.y0>1);
  for(let i=0;i<vus.length;i++)for(let j=0;j<i;j++){
    const [a,p]=vus[i],[b,q]=vus[j]; if(a.contains(b)||b.contains(a)||a.matches('.spot')&&b.matches('.spot'))continue;
    // voulu : une petite action posée tout entière sur la vignette de sa propre carte (loupe, « Ajouter »)
    const dedans=(i,o)=>i.x0>=o.x0-1&&i.y0>=o.y0-1&&i.x1<=o.x1+1&&i.y1<=o.y1+1,carte=a.closest('.optRow,.item');
    if(carte&&carte===b.closest('.optRow,.item')&&(dedans(p,q)||dedans(q,p)))continue;
    const dx=Math.min(p.x1,q.x1)-Math.max(p.x0,q.x0),dy=Math.min(p.y1,q.y1)-Math.max(p.y0,q.y0);
    if(dx>2&&dy>2)add(E.id,nom(a),`chevauche ${nom(b)} (${Math.round(dx)}×${Math.round(dy)} px)`);
  }
  const defile=[...document.querySelectorAll('*')].filter(n=>n.scrollTop||n.scrollLeft).map(n=>[n,n.scrollTop,n.scrollLeft]);
  for(const e of L){
    e.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    const r=e.getBoundingClientRect(), n=nom(e);
    if(r.left<-1||r.top<-1||r.right>W+1||r.bottom>H+1)add(E.id,n,`hors de l’écran (${[r.left,r.top,r.right,r.bottom].map(Math.round).join(', ')})`);
    else{
      const x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);
      if(!t||!(e===t||e.contains(t)||t.closest('label')?.contains(e)))add(E.id,n,`recouvert par ${t?nom(t):'rien'}`);
    }
    if(r.width<39.5||r.height<(e.closest('.chips')?36.5:37.5))add(E.id,n,`trop petit : ${Math.round(r.width)}×${Math.round(r.height)} px`);
    const tc=texteCoupe(e); if(tc)add(E.id,n,tc);
    const c=contraste(e); if(c)add(E.id,n,`contraste ${c.r.toFixed(1)} au lieu de ${c.min} (« ${c.t} »)`);
    if(!libelle(e))add(E.id,n,'pas de libellé accessible');
  }
  for(const [n,t,l] of defile){n.scrollTop=t;n.scrollLeft=l}
}

// ---------- Clic réel
const DESTRUCTEUR=/tout recommencer|reprendre celle-là|effacer la partie/i;
const RACINES=['#hud','#bench','#picker','#inspect','#dream','#result','#talk','#menu','#confirm','#desk','#skin','#radio','#placeBar','#say'];
// Empreinte de ce que le joueur peut voir ou garder
function empreinte(){
  const g=game, dom=RACINES.map(s=>{const e=document.querySelector(s);if(!e||e.hidden)return'';return e.innerHTML.replace(/ style="[^"]*"/g,'')+e.className+[...e.querySelectorAll('input,select')].map(i=>i.value).join()+[...e.querySelectorAll('.scroll,main')].map(n=>n.scrollTop).join()}).join('§');
  const s={...g.state}; delete s.savedAt; delete s.player;
  const b=g.bench, x=g.inspect, k=g.skin;
  return JSON.stringify([s,g.mode,g.paused,g.player.view,dom,b.active&&[b.phase,b.mode,b.hand?.slot,b.busy,b.goalCam],x.open&&[x.id,x.spin,x.fan,x.sel,x.inside],g.dream.open&&g.dream.at,k.isOpen&&[k.look,k.mode],g.placer.cur&&[g.placer.cur.r,g.placer.cur.id],document.body.className]);
}
const echap=()=>{const t=document.activeElement||document.body;for(const type of['keydown','keyup'])t.dispatchEvent(new KeyboardEvent(type,{code:'Escape',key:'Escape',bubbles:true,cancelable:true}))};
const croixDe=roots=>roots.map(s=>document.querySelector(s)).filter(e=>e&&!e.hidden).flatMap(e=>[...e.querySelectorAll('button.x,#pickClose,#insBack,#bCloseMenu,[data-k=cancel],[data-a=close],.dClose,#bExit')]).filter(visible);
const ouvert=()=>!$('talk').hidden||!$('picker').hidden||game.inspect.open||game.desk.isOpen||game.radioP.isOpen||game.skin.isOpen||!$('confirm').hidden||!$('result').hidden||game.mode==='place'||game.mode==='panel';
// Le joueur peut-il revenir en jeu avec les croix et Échap seulement ?
async function sortie(){
  for(let i=0;i<8;i++){
    if(!ouvert()&&(game.mode==='world'||game.mode==='bench'||game.mode==='menu'))return true;
    if(!$('talk').hidden&&game.dlg.locked){$('talk').querySelector('button')?.click();await tick(.5);continue} // bilan : verrouillé exprès
    const x=croixDe(['#confirm','#skin','#radio','#inspect','#picker','#talk','#desk','#placeBar','#result'])[0];
    if(x&&i%2===0)x.click();else echap();
    await tick(.5);
  }
  return !ouvert();
}

function erreurs(){
  const L=[], w=e=>L.push(e.message||String(e.reason?.stack||e.reason||e)), c=console.error;
  addEventListener('error',w); addEventListener('unhandledrejection',w); console.error=(...a)=>{L.push(a.map(x=>x?.message||String(x)).join(' '));c.apply(console,a)};
  return {L,fini(){removeEventListener('error',w);removeEventListener('unhandledrejection',w);console.error=c}};
}

async function cliquer(E,add){
  const limite=E.limite||40;
  await E.open();
  // un seul élément par famille répétée (vignettes, lignes de pièces) au-delà de quelques exemplaires
  const L=cliquables(E.root), K=cles(L), familles={}, cibles=[];
  L.forEach((e,i)=>{if(e.disabled||e.matches('input,select,textarea')||DESTRUCTEUR.test(libelle(e)))return;const f=[e.tagName,e.className,e.parentElement?.className,e.parentElement?.parentElement?.className].join('/');familles[f]=(familles[f]||0)+1;if(familles[f]<=(E.fam||6))cibles.push(K[i])});
  for(const k of cibles.slice(0,limite)){
    const err=erreurs(); let n=k.split('|')[2]||k.split('|')[1]||k;
    try{
      await E.open();
      const M=cliquables(E.root), e=M[cles(M).indexOf(k)];
      if(!e){add(E.id,n,'introuvable quand on rouvre l’écran');continue}
      n=nom(e); e.scrollIntoView({block:'nearest',behavior:'instant'});
      const deja=e.matches('[aria-pressed=true],[aria-current],.on'), avant=empreinte();
      const p={bubbles:true,cancelable:true,pointerId:1,button:0};
      if(e.matches('.spot')){e.dispatchEvent(new PointerEvent('pointerdown',p));await tick(1.5);e.dispatchEvent(new PointerEvent('pointerup',p))}
      e.click(); await tick(.1); const juste=empreinte(); await tick(.9);
      if(!deja&&juste===avant&&empreinte()===avant)add(E.id,n,'clic sans effet visible');
      if(!await sortie())add(E.id,n,`écran bloqué après le clic (mode ${game.mode}, ni croix ni Échap)`);
    }catch(x){add(E.id,n,'erreur pendant le clic : '+(x.message||x))}
    finally{err.fini();for(const m of new Set(err.L))add(E.id,n,'erreur JS : '+m.slice(0,160))}
  }
}

const choisir=f=>ECRANS.filter(E=>!f||(f instanceof RegExp?f.test(E.id):f.includes(E.id)));
function collecte(){const out=[],vus=new Set();return{out,add:(ecran,element,probleme)=>{const k=ecran+element+probleme;if(!vus.has(k)){vus.add(k);out.push({ecran,element,probleme})}}}}
// Pas de capture de souris pendant le robot (elle mettrait le jeu en pause toute seule)
async function sansSouris(f){const I=game.input,l=I.lock;I.lock=()=>{};try{return await f()}finally{I.lock=l;await raz()}}

window.clics=async({w,h,ecrans,clic=true}={})=>{
  await outilsPrets();
  const {out,add}=collecte();
  if(w&&(Math.abs(innerWidth-w)>2||Math.abs(innerHeight-h)>2))add('(fenêtre)','',`taille ${innerWidth}×${innerHeight} au lieu de ${w}×${h}`);
  await sansSouris(async()=>{
    for(const E of choisir(ecrans)){
      window.CLICS_ECRAN=E.id;
      const err=erreurs();
      try{await E.open();if(E.on&&!E.on())add(E.id,'(écran)','ne s’ouvre pas');else{controle(E,add);if(clic)await cliquer(E,add)}}
      catch(x){add(E.id,'(écran)','impossible à préparer : '+(x.message||x))}
      err.fini();for(const m of new Set(err.L))add(E.id,'(ouverture)','erreur JS : '+m.slice(0,160));
    }
  });
  window.CLICS=out; return out;
};

// ---------- Croix, Échap, clic à côté
function aCote(panel){
  const p=document.querySelector(panel); if(!p)return null;
  const r=p.getBoundingClientRect(), W=innerWidth, H=innerHeight;
  for(const [x,y] of[[6,H/2],[W-6,H/2],[W/2,6],[W/2,H-6],[6,6],[W-6,H-6],[r.left-12,H/2],[r.right+12,H/2]]){
    if(x<0||y<0||x>=W||y>=H||(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom))continue;
    const t=document.elementFromPoint(x,y); if(!t||t.closest(SEL)||p.contains(t))continue;
    return{t,x,y};
  }
  return null;
}
window.croix=async({ecrans}={})=>{
  await outilsPrets();
  const {out,add}=collecte();
  await sansSouris(async()=>{
    for(const E of choisir(ecrans)){
      if(!E.on||E.verrou)continue;
      for(const moyen of['croix','Échap','clic à côté']){
        if(moyen==='clic à côté'&&E.horsClic===false)continue;
        try{
          await E.open(); if(!E.on()){add(E.id,moyen,'ne s’ouvre pas');continue}
          if(moyen==='croix'){
            const x=croixDe(E.root).filter(e=>e.id!=='bExit')[0];
            if(!x){add(E.id,moyen,'pas de croix');continue}
            const r=x.getBoundingClientRect(),q=document.querySelector(E.panel||E.root[0]).getBoundingClientRect();
            if(E.id!=='pose de meuble'&&(r.right<q.right-q.width*.2||r.top>q.top+Math.max(90,q.height*.15)))add(E.id,moyen,'la croix n’est pas en haut à droite');
            x.click();
          }else if(moyen==='Échap')for(let i=0;i<(E.echap||1)&&E.on();i++){echap();await tick(.3)}
          else{
            const c=aCote(E.panel||E.root[0]);
            if(!c){add(E.id,moyen,'aucune place à côté (plein écran)');continue}
            const o={bubbles:true,cancelable:true,clientX:c.x,clientY:c.y,pointerId:1,button:0,pointerType:'mouse'};
            for(const [C,n] of[[PointerEvent,'pointerdown'],[MouseEvent,'mousedown'],[PointerEvent,'pointerup'],[MouseEvent,'mouseup'],[MouseEvent,'click']])c.t.dispatchEvent(new C(n,o));
          }
          await tick(1.2);
          if(E.on()){add(E.id,moyen,'la fenêtre reste ouverte');continue}
          const veut=E.back||'world';
          if(game.mode!==veut)add(E.id,moyen,`le jeu ne reprend pas : mode ${game.mode} au lieu de ${veut}`);
        }catch(x){add(E.id,moyen,'erreur : '+(x.message||x))}
      }
    }
  });
  window.CROIX=out; return out;
};
window.ECRANS_CLICS=ECRANS.map(E=>E.id);
window.ROBOT={ECRANS,choisir,tick,sansSouris,outilsPrets,visible,cliquables,nom,coupe,raz,ordi,etabli,BASE,contraste,texteCoupe,fond};
})();
