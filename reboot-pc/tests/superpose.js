// Détecteur de textes superposés, coupés ou hors de l'écran. Il ouvre chaque écran, clique sur chaque sorte de bouton, et recontrôle après CHAQUE clic.
// Contrôle aussi : panneaux l'un sur l'autre, boutons cachés, texte coupé sans « … » ou sorti de son cadre, contraste, éléments vides, « undefined/NaN », ponctuation doublée.
// Les situations de jeu (messages, établi, clients, pose…) sont dans tests/superpose-jeu.js.
//   for (const f of ['outils','clics','superpose']) (0,eval)(await(await fetch('/tests/'+f+'.js?'+Date.now())).text());
//   await superpose({ecrans:['choix de pièce']})   → [{ecran, apres, probleme}]     (taille de la fenêtre : la régler dehors)
(()=>{
const alpha=c=>{const m=/rgba?\(([^)]+)\)/.exec(c);if(!m)return c==='transparent'?0:1;const p=m[1].split(/[ ,/]+/);return p[3]===undefined?1:+p[3]};
// tout élément opaque ou flouté qui cache ce qui est dessous
const mur=n=>{const s=getComputedStyle(n);return alpha(s.backgroundColor)*+s.opacity>.82||(s.backdropFilter&&s.backdropFilter!=='none')};
const CONTROLE='button,select,input:not([type=range]),.x,[role=button]';
function morceaux(){
  const {coupe,visible}=ROBOT,L=[],W=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),r=document.createRange();
  for(let n;n=W.nextNode();){if(!n.data.trim())continue;const e=n.parentElement;if(!e||e.closest('script,style,noscript,option,#film,svg')||!visible(e))continue;const c=coupe(e);r.selectNodeContents(n);
    for(const q of r.getClientRects()){const x0=Math.max(q.left,c.x0),y0=Math.max(q.top,c.y0),x1=Math.min(q.right,c.x1),y1=Math.min(q.bottom,c.y1),pad=(y1-y0)*.16;if(x1-x0>3&&y1-y0>5)L.push({e,t:n.data.trim().replace(/\s+/g,' ').slice(0,46),x0,y0:y0+pad,x1,y1:y1-pad,q})}}
  for(const e of document.querySelectorAll(CONTROLE)){if(!visible(e))continue;const c=coupe(e),t=(e.textContent||'').trim();if(e.tagName==='SELECT'){L.push({e,t:'menu « '+(e.selectedOptions[0]?.text||'')+' »',...c,q:e.getBoundingClientRect(),k:1})}else if((!t||e.classList.contains('x'))&&c.x1-c.x0<90)L.push({e,t:'bouton « '+(e.getAttribute('aria-label')||e.id||e.className)+' »',...c,q:e.getBoundingClientRect(),k:1})}
  return L;
}
const chaine=e=>{const L=[];for(let n=e;n;n=n.parentElement)L.push(n);return L};
function controle(){
  const L=morceaux(),out=[],vus=new Set(),say=m=>{if(!vus.has(m)){vus.add(m);out.push(m)}};
  for(let i=0;i<L.length;i++){const A=L[i];
    if(A.q.right>innerWidth+2||A.q.left<-2||A.q.bottom>innerHeight+3||A.q.top<-3){let s=0;for(let n=A.e;n;n=n.parentElement){const c=getComputedStyle(n);if(/auto|scroll|hidden|clip/.test(c.overflowX+c.overflowY)&&n!==document.body&&n!==document.documentElement)s=1}if(!s)say(`« ${A.t} » sort de l’écran`)}
    const s=getComputedStyle(A.e);if(!A.k&&A.e.scrollWidth>A.e.clientWidth+2&&A.e.clientWidth>0&&s.overflowX!=='visible'&&!/auto|scroll/.test(s.overflowX)&&s.textOverflow!=='ellipsis')say(`« ${A.t} » est coupé`);
    for(let j=i+1;j<L.length;j++){const B=L[j];if(A.e===B.e&&!A.k&&!B.k)continue;if(A.e.contains(B.e)||B.e.contains(A.e)||permis(A.e,B.e))continue;
      const x=Math.min(A.x1,B.x1)-Math.max(A.x0,B.x0),y=Math.min(A.y1,B.y1)-Math.max(A.y0,B.y0);if(x<3||y<3)continue;
      const a=chaine(A.e),b=chaine(B.e),com=a.find(n=>b.includes(n)),cx=(Math.max(A.x0,B.x0)+Math.min(A.x1,B.x1))/2,cy=(Math.max(A.y0,B.y0)+Math.min(A.y1,B.y1))/2;
      const couvre=c=>c.slice(0,c.indexOf(com)).some(n=>{const r=n.getBoundingClientRect();return cx>=r.left&&cx<=r.right&&cy>=r.top&&cy<=r.bottom&&mur(n)});
      const voile=c=>c.slice(0,c.indexOf(com)).some(n=>getComputedStyle(n).position==='sticky');
      if(couvre(a)||couvre(b)||voile(a)||voile(b))continue;say(`« ${A.t} » et « ${B.t} » se chevauchent (${Math.round(x)}×${Math.round(y)} px)`)}
  }
  return out;
}
// ---------- Panneaux, boutons, textes
const PANNEAUX='.goal,.purse,.corner,.prompt,#help,#say,#banner,#medal,#picker,#talk,#result,#pcinfo,#bench .dock,#bench .top .grp,#bench .top>button,#bTools,.spot .lab,.spot .ring,#wayD,#placeBar,#stick,#act,#act2,#radio .rad,.dPick,.dNote,.dWin,#skin aside,.skViews,.skHint,#inspect aside,.insTop,#inspect .tag.sel span,.drTitle,.drText,.drNav,#dream .x,#menu .panel,#confirm>div,.saves>div,.cmpBox,.tip';
const VOILES='#desk,#radio,#menu,#confirm,.saves,.dCmp,#talk,#result';
// recouvrements voulus : seulement ces paires-là, tout le reste (un message sur la liste, la liste sur la caisse) reste signalé
const PERMIS=[['#picker','#bTest,#bExit,#bTools,#bench .top .grp'],['#menu','#bench .dock,.spot,#picker'],['.saves,#confirm','.panel']];
const permis=(a,b)=>PERMIS.some(([d,f])=>{const x=(p,q)=>p.closest(d)&&q.closest(f)&&!q.closest(d);return x(a,b)||x(b,a)});
const vu=e=>{if(e.hidden||!e.getClientRects().length)return false;for(let n=e;n&&n.nodeType===1;n=n.parentElement){const s=getComputedStyle(n);if(s.display==='none'||+s.opacity<.05)return false}return getComputedStyle(e).visibility!=='hidden'};
const libel=e=>(e.id?'#'+e.id:'')+(e.classList.length?'.'+[...e.classList].filter(c=>!/^(glass|s|pop|on)$/.test(c)).join('.'):'')+' « '+(e.textContent||'').trim().replace(/\s+/g,' ').slice(0,30)+' »';
// bulles des clients : leur texte est un ::before, invisible au parcours du document
function bulles(){return [...document.querySelectorAll('.bubble')].filter(e=>e.style.visibility!=='hidden'&&vu(e)).map(e=>{const s=getComputedStyle(e,'::before'),f=k=>parseFloat(s[k])||0,w=f('width')+f('paddingLeft')+f('paddingRight'),h=f('height')+f('paddingTop')+f('paddingBottom'),r=e.getBoundingClientRect(),y=r.top-f('bottom');return{e,nom:'bulle « '+e.dataset.t.slice(0,30)+' »',x0:r.left-w/2,y0:y-h,x1:r.left+w/2,y1:y}})}
// un message ne doit rien couvrir, même par-dessus une fenêtre ; ailleurs, une fenêtre posée sur un voile cache le reste, c'est voulu
const MESSAGE='#say,#banner,#medal,.dNote';
function panneaux(say){
  const L=[...document.querySelectorAll(PANNEAUX)].filter(vu).map(e=>{const q=ROBOT.coupe(e);return{e,nom:libel(e),...q}}).concat(bulles()).filter(a=>a.x1-a.x0>1&&a.y1-a.y0>1);
  for(const a of L){const msg=a.e.matches(MESSAGE+',.bubble,.prompt,#help,#placeBar,.spot .lab,#wayD');if(msg&&(a.x0<-1||a.y0<-1||a.x1>innerWidth+1||a.y1>innerHeight+1))say(`${a.nom} dépasse de l’écran`)}
  const haut=dessus();
  for(let i=0;i<L.length;i++)for(let j=0;j<i;j++){const A=L[i],B=L[j];if(A.e.contains(B.e)||B.e.contains(A.e)||permis(A.e,B.e))continue;
    const x=Math.min(A.x1,B.x1)-Math.max(A.x0,B.x0),y=Math.min(A.y1,B.y1)-Math.max(A.y0,B.y0);if(x<4||y<4)continue;
    if(!A.e.matches(MESSAGE)&&!B.e.matches(MESSAGE)){const va=A.e.closest(VOILES),vb=B.e.closest(VOILES);
      if(haut&&haut.contains(A.e)!==haut.contains(B.e))continue;
      if(A.e.matches('.spot .ring')&&B.e.matches('.spot .ring,.spot .lab')||B.e.matches('.spot .ring')&&A.e.matches('.spot .lab'))continue;}
    say(`panneaux l’un sur l’autre : ${A.nom} et ${B.nom} (${Math.round(x)}×${Math.round(y)} px)`)}
}
// la fenêtre du dessus : ce qui est derrière son voile est caché exprès
const dessus=()=>['.saves','#confirm','#desk .dCmp','#picker .dCmp','#menu','#radio','#desk'].map(q=>document.querySelector(q+':not([hidden])')).find(e=>e&&vu(e));
// bouton visible mais sous autre chose : le clic n'arrive pas
function caches(say){
  const haut=dessus();
  for(const e of document.querySelectorAll('button,select,input,summary')){if(!vu(e)||haut&&!haut.contains(e)||getComputedStyle(e).pointerEvents==='none'||e.matches('.spot'))continue;
    const q=ROBOT.coupe(e),w=q.x1-q.x0,h=q.y1-q.y0;if(w<14||h<14)continue;
    let n=0,par=null;for(const [fx,fy] of[[.5,.5],[.2,.3],[.8,.3],[.2,.7],[.8,.7]]){const x=q.x0+w*fx,y=q.y0+h*fy;if(x<0||y<0||x>=innerWidth||y>=innerHeight)continue;const t=document.elementFromPoint(x,y);if(t&&t!==e&&!e.contains(t)&&!permis(e,t)&&!t.closest('label')?.contains(e)){n++;par=t}}
    if(n>=2&&!par.closest('.acts')&&!(e.matches('.opt')&&par.closest('.optRow')===e.closest('.optRow'))&&!par.closest('.cartEnd,.sticky'))say(`bouton ${libel(e)} caché sous ${libel(par)} (${n} points sur 5)`)}
}
const MAUVAIS=/(^|[^\p{L}])(undefined|NaN|null|Infinity)($|[^\p{L}])|\[object|\$\{/u, DOUBLE=/(?<![.])[,;:]\s*[,;:.!?]|[!?]\s*[,;:]|(?<!\.)\.\.(?!\.)|[^.!?«»·]*[^\s\d]\s?: [^.!?«»·:]*[^\s\d]\s?: |€\s*€/, ACCORD=/(^|[^\d,.\s\u00a0\u202f])?(?<![\d][\s\u00a0\u202f]?)\b[01][\s\u00a0](étoiles|points|articles|jours|pièces|câbles|clients|commandes|succès obtenus)\b/;
function textes(say){
  const W=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),r=document.createRange(),vus=new Set();
  const lire=(t,ou)=>{if(!t)return;if(MAUVAIS.test(t))say(`valeur ratée « ${t.slice(0,50)} » (${ou})`);if(DOUBLE.test(t))say(`ponctuation doublée « ${t.slice(0,70)} »`);if(ACCORD.test(t))say(`accord « ${t.slice(0,50)} »`)};
  for(let n;n=W.nextNode();){if(!n.data.trim())continue;const e=n.parentElement;if(!e||e.closest('script,style,noscript,option,#film,svg,pre')||!ROBOT.visible(e))continue;
    lire(n.data.trim().replace(/\s+/g,' '),'texte');
    r.selectNodeContents(n);const rs=[...r.getClientRects()].filter(q=>q.width>2);if(!rs.length)continue;const t=n.data.trim().slice(0,40);
    const q=ROBOT.coupe(e);if(q.x1<=q.x0||q.y1<=q.y0||q.y0>innerHeight||q.y1<0)continue;
    // coupé par un parent qui masque sans faire défiler
    for(let p=e;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p),b=p.getBoundingClientRect();const scrollX=/auto|scroll/.test(s.overflowX),scrollY=/auto|scroll/.test(s.overflowY);if(scrollX||scrollY)break;
      const cx=/hidden|clip/.test(s.overflowX)&&rs.some(q=>q.right>b.right+1.5||q.left<b.left-1.5),cy=/hidden|clip/.test(s.overflowY)&&rs.some(q=>q.bottom>b.bottom+3||q.top<b.top-3);
      if((cx&&s.textOverflow!=='ellipsis'&&(s.webkitLineClamp==='none'||!s.webkitLineClamp))||(cy&&(s.webkitLineClamp==='none'||!s.webkitLineClamp))){if(!vus.has(p)){vus.add(p);say(`« ${t} » coupé sans « … » par ${libel(p)}`)}break}
      if(s.position==='fixed')break}
    // sorti de son cadre (bouton, pastille, panneau) ; les repères de la vue de près (.tag) débordent exprès
    if(!e.closest('.tag'))for(let p=e;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);if(/auto|scroll|hidden|clip/.test(s.overflowX+s.overflowY))break;if(p.matches('button,.glass,.fit,.kind,.well,.item,.optRow,.dSec,.tile,.lab,.prompt')){const b=p.getBoundingClientRect();if(rs.some(q=>q.right>b.right+2||q.left<b.left-2||q.bottom>b.bottom+3||q.top<b.top-3))say(`« ${t} » sort de son cadre ${libel(p)}`);break}}
    // contraste (texte non grisé)
    if(!e.closest(':disabled,[aria-disabled=true]')){const f=ROBOT.fond(e);if(f){const s=getComputedStyle(e),c=parle(s.color,f),x=rap(c,f),gros=parseFloat(s.fontSize)>=24||parseFloat(s.fontSize)>=18.6&&+s.fontWeight>=600,min=gros?3:3.9;if(x<min&&parseFloat(s.fontSize)>1)say(`contraste ${x.toFixed(1)} : « ${t} »`)}}
  }
  for(const e of document.querySelectorAll('[title],[aria-label],input,option,[data-t],[data-price]'))if(ROBOT.visible(e.closest('select')||e))for(const [k,v] of[['titre',e.title],['libellé',e.getAttribute('aria-label')],['valeur',e.matches('input,option')?e.matches('option')?e.text:e.value:''],['bulle',e.dataset.t]])lire(v,k);
  // boîtes visibles et vides
  for(const e of document.querySelectorAll('button,.glass,.well,.fit,.kind,li,p,h1,h2,h3,h4,dd,dt,small,.chips,.dList,.dGrid,.skList,.prompt,.row,.iAct,.iFoot,.plan,.needs,.wTodo,.tile,.dSec')){
    if(!vu(e)||e.textContent.trim()||e.querySelector('img[src],svg,canvas,input,select,i'))continue;const b=e.getBoundingClientRect();if(b.width<6||b.height<6)continue;
    const s=getComputedStyle(e),peint=alphaDe(s.backgroundColor)>.02||s.boxShadow!=='none'||s.borderTopWidth!=='0px'||s.backgroundImage!=='none';
    const orne=['::before','::after'].some(p=>{const c=getComputedStyle(e,p).content;return c!=='none'&&c!=='normal'});
    if(orne||e.matches('.bar,.kbar,#knob,#stick,.sep,.skSw'))continue; // .skSw : pastille de couleur
    if(peint||e.matches('button'))say(`élément vide ${libel(e)} (${Math.round(b.width)}×${Math.round(b.height)})`)}
}
const alphaDe=alpha;
const cv=document.createElement('canvas');cv.width=cv.height=1;const cx=cv.getContext('2d',{willReadFrequently:true});
function parle(col,f){cx.clearRect(0,0,1,1);cx.fillStyle=col;cx.fillRect(0,0,1,1);const d=cx.getImageData(0,0,1,1).data,a=d[3]/255;return[0,1,2].map(i=>d[i]*a+f[i]*(1-a))}
const lum=c=>{const f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])},rap=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
function tout(){
  const out=controle(),vus=new Set(out),say=m=>{if(!vus.has(m)){vus.add(m);out.push(m)}};
  panneaux(say);caches(say);textes(say);return out;
}
window.superposeIci=tout;
const sorte=e=>[e.tagName,e.id,[...e.classList].filter(c=>c!=='on').join('.'),e.dataset.k||'',e.dataset.a||'',e.id||e.closest('.acts')?'':(e.getAttribute('aria-label')||'').slice(0,12),e.parentElement?.className].join('|');
window.superpose=async({ecrans,max=45}={})=>{
  await ROBOT.outilsPrets();const {tick,sansSouris,choisir,cliquables,nom}=ROBOT,out=[],vus=new Set(),d0=window.draw;window.draw=()=>{};window.SUP={out,n:0,fini:false};
  const note=(E,apres)=>{SUP.n++;for(const p of tout()){const k=E.id+p.replace(/\d+×\d+/,'');if(!vus.has(k)){vus.add(k);out.push({ecran:E.id,apres,probleme:p})}}};
  try{await sansSouris(async()=>{for(const E of choisir(ecrans)){SUP.ecran=E.id;try{await E.open();await tick(.4);note(E,'ouverture');const fait={};
    for(let n=0;n<max;n++){const e=cliquables(E.root).find(b=>!b.disabled&&(fait[sorte(b)]||0)<(b.classList.contains('cmp')||b.tagName==='SELECT'?2:1)&&!/bExit|bQuit/.test(b.id));if(!e)break;const s=sorte(e),l=nom(e);fait[s]=(fait[s]||0)+1;
      if(e.tagName==='SELECT'){if(e.options.length>1){let m=0;[...e.options].forEach((o,i)=>{if(o.text.length>e.options[m].text.length)m=i});e.selectedIndex=m;e.dispatchEvent(new Event('change',{bubbles:true}))}}
      else if(e.tagName==='INPUT'&&/text|search/.test(e.type||'text')){e.value='MMMMMMMMMMMMMMMMMM';e.dispatchEvent(new Event('input',{bubbles:true}))}else{e.scrollIntoView({block:'nearest'});e.click()}
      await tick(.35);if(E.on?E.on():true)note(E,l);else{await E.open();await tick(.3)}}
  }catch(x){out.push({ecran:E.id,apres:'(robot)',probleme:'erreur : '+(x.message||x)})}}})}finally{window.draw=d0;SUP.fini=true}
  return out;
};
})();
