// Situations de jeu pour le détecteur (après outils.js, clics.js, superpose.js) :
//   await superposeJeu({jeux:['clients'], extreme:true})   → [{ecran, apres, probleme}]   sans jeux : toutes.
// extreme : sommes à 7 chiffres, 20 lignes au panier, nom du magasin le plus large, partie très longue.
(()=>{
const $=id=>document.getElementById(id);
const imp=p=>import(p);
let M;
const charger=async()=>M??={O:await imp('/js/shop/orders.js'),R:await imp('/js/assembly/rules.js'),C:await imp('/js/data/catalog.js'),G:await imp('/js/data/goods.js'),D:await imp('/js/data/decor.js'),P:await imp('/js/data/people.js'),S:await imp('/js/core/state.js')};

function extreme(o){
  const {C,G}=M, ids=[...Object.keys(C.CATALOG),...Object.keys(G.GOODS)], cart=Object.fromEntries(ids.filter(i=>C.CATALOG[i]).slice(0,20).map(i=>[i,20]));
  const h=Array.from({length:14},(_,i)=>({day:985+i,in:1234567+i,out:2345678,rent:80,wages:250}));
  return {...o, money:9876543, rep:99999, day:999, shop:'MMMMMMMMMMMMMMMM', cart, hist:h,
    book:{in:9876543,out:8765432,list:Array.from({length:30},(_,i)=>({l:'Commande de 400 articles pour Yasmine',n:i%2?-1234567:1234567,k:i%2?'parts':'in'}))},
    stats:{tests:99999,built:99999,sold:99999,fixed:99999,orders:99999,goods:99999,earned:98765432},
    stock:{...Object.fromEntries(ids.filter(i=>C.CATALOG[i]&&C.CATALOG[i].slot!=='case').map(i=>[i,99])),...(o.stock||{})},
    goods:Object.fromEntries(Object.keys(G.GOODS).map(i=>[i,99]))};
}

// ---------- outils
let note, out, vus, n;
const tick=s=>ROBOT.tick(s);
async function raz(o={}){ await ROBOT.raz({...ROBOT.BASE(),...o}); }
const monde=async(o={})=>{await raz(o);go(-1,1.2,1.5,1,-1);await tick(.4)};
const jusqua=async(f,max=40)=>{for(let i=0;i<max*4;i++){if(f())return true;await step(.25)}return false};

// Les clients sans la marche : le vrai code des visites, sans les trajets
function clientsImmobiles(){
  const sh=game.shop, p={say(){},look(){},remove(){},reach:async()=>{},take(){},av:null,pos:game.player.pos.clone().set(2.4,0,1),head:()=>game.player.pos.clone().set(2.4,1.6,1)};
  Object.assign(sh,{person:()=>p,enter:async()=>{},toCounter:async()=>{},leave:async()=>{},putDown:async()=>({removeFromParent(){},position:{},traverse(){},parent:null}),handOver:async()=>{},carryIn:()=>({removeFromParent(){},traverse(){}}),room:async()=>true});
  return ()=>{for(const k of['person','enter','toCounter','leave','putDown','handOver','carryIn','room'])delete sh[k]};
}
async function parler(E,label){ await jusqua(()=>game.shop.ask,3); if(!game.shop.ask){note(E,label+' (pas de demande)');return false} game.shop.ask.talk(); await tick(.5); note(E,label); return true; }
const fermer=async()=>{game.dlg.after=null;game.dlg.close();game.closePanel?.();game.shop.ask=null;$('talk').hidden=true;document.body.classList.remove('talking');game.ui.hush();await tick(.2)};
const bouton=async(re,E,label)=>{const b=[...document.querySelectorAll('#talk button')].find(b=>re.test(b.textContent));if(!b)return false;b.click();await tick(.6);note(E,label||b.textContent);return true};

const JEUX={
  async clients(E){
    const {O,P}=M; const noms=[...P.NAMES.f,...P.NAMES.m].sort((a,b)=>b.length-a.length);
    for(const t of P.TEMPLATES){
      await monde({rep:600}); const rendre=clientsImmobiles();
      try{
        const o=O.newOrder(game.state,()=>.3); Object.assign(o,{tpl:t.id,need:t.need,name:noms[0],say:[...t.say].sort((a,b)=>b.length-a.length)[0],price:window.EXTREME?1234567:o.price,haggled:0});
        const ref=t.ref.reduce((s,i)=>s+M.C.CATALOG[i].buy,0); if(!window.EXTREME)o.price=Math.round(ref*(1+t.margin));
        game.shop.v_order({t:'order',o},()=>true); if(!await parler(E,'commande '+t.id))continue;
        if(await bouton(/Proposer un autre prix/,E,'négocier '+t.id)){
          const i=$('priceIn'); if(i){i.value=Math.round(o.price*1.12);i.dispatchEvent(new Event('input',{bubbles:true}));await tick(.3);note(E,'prix +12 % '+t.id);await bouton(/Proposer|Coller/,E,'contre-offre '+t.id)}
        }
      }finally{rendre();await fermer()}
    }
    for(const fault of P.FAULTS){
      await monde({rep:600}); const rendre=clientsImmobiles();
      try{ const o=O.newRepair(game.state,()=>.4,fault.id); o.name=noms[0]; game.shop.v_repair({t:'repair',o},()=>true); await parler(E,'panne '+fault.id); }finally{rendre();await fermer()}
    }
    // garantie, client qui vient chercher un PC pas fini, acheteur
    { await monde(); const rendre=clientsImmobiles();
      try{const b=await fullBuild();game.state.sold=[{name:noms[0],look:1,build:b}];const o=O.newRepair(game.state,()=>.4,'os',game.state.sold[0]);o.name=noms[0];game.shop.v_repair({t:'return',o},()=>true,game.state.sold[0]);await parler(E,'garantie')}finally{rendre();await fermer()} }
    for(const ou of['held','shelf','build','counter','tech']){
      await monde(); const rendre=clientsImmobiles();
      try{const s=game.state,o=O.newOrder(s,()=>.3);o.name=noms[0];o.state='open';s.orders=[o];const b=await fullBuild();b.order=o.id;b.tested=false;if(ou==='shelf')s.shelf[0]=b;else if(ou==='tech'){o.job=10;o.jobB=b}else s[ou]=b;
        game.shop.v_pickup({t:'pickup',id:o.id},()=>true); await parler(E,'vient chercher ('+ou+')');}finally{rendre();await fermer()} }
    { await monde(); const rendre=clientsImmobiles();
      const rnd=Math.random;Math.random=()=>.9;
      try{game.shop.v_buypc({t:'buypc',first:false,purse:1},()=>true);Math.random=rnd;await parler(E,'acheteur sans PC à lire')}finally{Math.random=rnd;rendre();await fermer()} }
    // le post-it, prix au minimum, au maximum, champ vidé
    { await monde(); const b=await fullBuild();b.tested=true; game.dlg.price(b); await tick(.6); note(E,'post-it');
      for(const v of['1','99999','']){const i=$('priceIn');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));await tick(.2);note(E,'post-it à '+(v||'vide'))} await fermer(); }
    { await monde(); game.panel(); game.dayEnd(window.EXTREME?{day:999,in:9876543,out:8765432,rent:1234567,wages:2345678}:{day:3,in:1240,out:480,rent:80,wages:60}); await tick(.6); note(E,'bilan de journée'); await fermer(); }
    { await monde(); game.pause(); await tick(.3); note(E,'pause'); $('bNew').click(); await tick(.3); note(E,'confirmation nouvelle partie'); $('confNo').click(); await tick(.3);
      const a={...game.state,day:999,money:9876543,savedAt:Date.now()},b={...game.state,day:2,savedAt:0}; game.menu('title'); const k=document.getElementById('bKept'); k.hidden=false; k.textContent='Revenir à ma partie : jour 999, −9 876 543 €'; await tick(.4); note(E,'revenir à ma partie'); void a; void b; }
  },

  async messages(E){
    const textes=new Set(), exemples=window.EXTREME?'9\u202f876\u202f543\u00a0€':'1\u202f250\u00a0€';
    for(const f of['main.js','shop/shop.js','shop/team.js','shop/place.js','world/acts.js','assembly/bench.js','ui/desk.js']){
      const src=await(await fetch('/js/'+f+'?'+Date.now())).text();
      for(const m of src.matchAll(/(?:ui\.say|this\.say|\bbad|\bsay)\((?:[\w.?]+\s*\?\s*)?(['`])((?:\\.|(?!\1).){12,})\1/g)){
        textes.add(m[2].replace(/\$\{[^{}]*(\{[^{}]*\})?[^{}]*\}/g,x=>/name|de\(/.test(x)?'Yasmine':/eur|\$|cost|price/.test(x)?exemples:'Sumsang').replace(/\\u00a0|\\'/g,' '))}
    }
    const longs=[...textes].sort((a,b)=>b.length-a.length).slice(0,14); window.SUP_MSG=textes.size;
    const salve=async lieu=>{for(const [i,t] of longs.entries()){game.ui.say(t,['bad','tip',''][i%3]);await tick(.25);note(E,lieu+' : « '+t.slice(0,30)+' »')}
      game.ui.say(longs[0],'bad');game.ui.banner('Premier PC terminé','GeNova RTX 5090 Ultra Titan · 999 images/s');game.ui.medal('Collectionneur de machines','Vends vingt-cinq PC depuis le début de l’aventure.');await step(.5);for(const a of document.getAnimations())if(a.animationName&&['ban','medal','pose'].includes(a.animationName)){a.pause();a.currentTime=2000}note(E,lieu+' : message + bandeau + médaille');
      game.ui.say(longs[1],'tip');game.ui.say(longs[2],'bad');await tick(.2);note(E,lieu+' : deux messages à la suite');document.querySelectorAll('#banner,#medal').forEach(e=>e.classList.remove('on'));game.ui.hush()};
    await monde(); game.ui.help({},()=>{}); game.ui.prompt('Prendre le PC de Yasmine',false,'Changer le prix (9 876 543 €)'); await tick(.2); note(E,'invites + aide'); await salve('en boutique');
    const b=await fullBuild(); delete b.parts.gpu; delete b.cables.pcie; await ROBOT.etabli(b,ROBOT.BASE()); await salve('établi');
    game.bench.pick('gpu'); await tick(.6); await salve('établi, liste ouverte');
    await raz(); game.desk.open('parts'); await tick(.4); for(const t of longs.slice(0,6)){game.desk.say(t);await tick(.5);note(E,'ordinateur : « '+t.slice(0,30)+' »')}
  },

  async etabli(E){
    const {C}=M; await raz({stock:{}, cases:['zenix_h5','vertex_orla','zenix_pano_w'], build:null});
    const ids={motherboard:'azuro_b650',cpu:'amdor_r5',paste:0,cooler:'calme_tower',ram:'corsaro_d5',ssd:'sumsang_1t',psu:'corsaro_750',gpu:'nvidor_60',fan:'zenix_f120'};
    const stock=Object.fromEntries(Object.values(ids).filter(Boolean).map(i=>[i,2]));
    const R=M.R, neuf=R.newBuild('zenix_h5');
    const o=M.O.newOrder({...game.state,rep:600},()=>.3); Object.assign(o,{state:'open',name:'Yasmine'}); neuf.order=o.id;
    await ROBOT.etabli(neuf,{...ROBOT.BASE(),stock,orders:[o]}); const B=game.bench; game.state.tips={};
    note(E,'boîtier neuf fermé');
    const tenir=async s=>{ if(s.hold){s.down=true;await step(.4);note(E,'geste en cours : '+s.label);for(let i=0;i<120&&B.spots.includes(s)&&s.down;i++)await step(.1);s.down=false}else s.run(); await step(.5); note(E,'geste : '+s.label); for(let i=0;i<120&&B.busy;i++)await step(.1); await step(.4); };
    const ouvrir=B.spots.find(x=>x.id==='panel'); if(ouvrir)await tenir(ouvrir); note(E,'boîtier ouvert');
    for(const [slot,id] of Object.entries(ids)){
      if(slot==='paste'){B.pick('paste');await tick(.6);note(E,'pâte en main')}
      else{B.pick(slot);await tick(.6);note(E,'liste '+slot);B.take(id);game.ui.picker(null);await tick(.8);note(E,slot+' en main')}
      for(let k=0;k<9;k++){const s=B.spots.find(x=>x.id==='put'||x.id==='paste'||x.id.startsWith('sc'));if(!s)break;await tenir(s)}
    }
    B.pick('cables');await tick(.6);note(E,'câbles à brancher');
    for(let k=0;k<12;k++){const s=B.spots.find(x=>x.id.startsWith('cb'));if(!s)break;await tenir(s)}
    note(E,'montage fini');
    B.goTest();await tick(3);note(E,'prêt à allumer');
    const p=()=>B.spots.find(s=>s.id==='power'); if(await jusqua(p,20)){p().run();for(let i=0;i<40&&$('result').hidden;i++){await step(1.5);if(i%3===0)note(E,'test en cours '+i)}await tick(.6);note(E,'résultat');
      $('resHint').hidden||($('resHint').click(),await tick(.3),note(E,'indice')); }
    game.ui.result(null);
    // démontage
    B.phase='build';await ROBOT.etabli(await fullBuild(),{...ROBOT.BASE(),stock});note(E,'PC complet');
    game.bench.toggleRemove();await tick(.6);note(E,'démontage');
    for(const s of['fan','gpu','psu','ssd','ram','cooler']){const sp=game.bench.spots.find(x=>x.id==='rm'+s);if(!sp)continue;sp.run();await step(.4);note(E,'retrait '+s);for(let i=0;i<120&&game.bench.busy;i++)await step(.1);await step(.3);note(E,'retiré '+s);if(!game.bench.mode)game.bench.toggleRemove()}
    // pannes : ordre du client, vérifier, souffler, clé USB
    for(const fault of['dust','os','weakpsu']){
      await raz();const s=game.state,o=M.O.newRepair(s,()=>.4,fault);o.name='Yasmine';o.state='open';const b=o.build;b.order=o.id;o.build=null;
      await ROBOT.etabli(b,{...ROBOT.BASE(),orders:[o],stock});note(E,'réparation '+fault);
      const P=game.bench.spots.find(x=>x.id==='panel');if(P){await tenir(P)}
      for(const m of['check','blow']){game.bench.tool(m);await tick(.6);note(E,m+' '+fault);const sp=game.bench.spots[0];if(sp&&(m==='check'||m==='blow'))await tenir(sp);game.bench.tool(m);await tick(.3)}
      game.bench.tool('usb');await tick(1);note(E,'clé USB '+fault);await step(4);note(E,'clé USB fin '+fault);
    }
    // PC fini porté
    const f=await fullBuild();f.tested=true;await ROBOT.etabli(f);note(E,'PC testé');$('bPack').click();for(let i=0;i<12;i++){await step(.5);note(E,'porter le PC '+i)}
  },

  async boutique(E){
    const vue=async(l,o,x,z,tx,ty,tz)=>{await raz(o);go(x,z,tx,ty,tz);await tick(.8);note(E,l)};
    const b=await fullBuild();b.tested=true;b.price=window.EXTREME?99999:1800;
    const full={shelf:[b,structuredClone(b),structuredClone(b),null,null,null]};
    await vue('étagère avec prix',full,2,-1,3.4,1,-1);await vue('comptoir',full,.6,1.2,2.4,1,1.2);await vue('établi',{},-1,-1.4,-1.05,1,-3);
    await vue('PC dans les bras',{held:b},-1,1,2,1,1);await vue('PC dans les bras, devant l’étagère',{held:structuredClone(b),shelf:full.shelf},2.4,-1,3.4,1,-1);
    await vue('partie neuve',{money:1500},-1,1.5,1,1,-1);
    game.ui.help({},()=>{});await tick(.3);note(E,'partie neuve, aide');
    for(const v of['title','pause']){await raz();if(v==='title'){game.mode='menu';game.menu('title')}else game.pause();await tick(.5);note(E,'menu '+v)}
    // bulles au plus haut et invites
    await raz();game.ui.help({},()=>{});game.ui.bubbles([{id:'a',x:30,y:20,text:'Je voulais juste regarder, mais ce PC en vitrine est vraiment beau.',ok:true},{id:'b',x:innerWidth/2,y:40,text:'Vous n’avez pas moins cher ? Je repasserai la semaine prochaine.',ok:true},{id:'c',x:innerWidth-10,y:60,text:'Bonjour !',ok:true},{id:'d',x:innerWidth/2+10,y:innerHeight-40,text:'Je prends ça. 45 € ?',ok:true}]);note(E,'bulles');game.ui.bubbles([]);
  },

  async pose(E){
    for(const id of Object.keys(M.D.DECOR)){
      await raz({deco:[]});go(-1,1.5,1.5,0,-.5);await tick(.2);game.placer.start(id);await tick(.6);note(E,'pose '+id);
      go(-3.5,-2.5,-6,0,-4);await tick(.6);note(E,'pose '+id+' (ailleurs)');game.placer.cancel();
    }
    await raz({money:0});go(-1,1.5,1.5,0,-.5);game.placer.start('sofa');await tick(.6);note(E,'pose sans argent');game.placer.cancel();
    await raz();go(-1,1.5,1.5,0,-.5);const d={uid:5000,id:'plant',x:.5,z:0,r:0,charm:1};game.state.deco.push(d);game.placer.sync();game.placer.start('plant',d);await tick(.6);note(E,'déplacer un meuble');game.placer.store?.();await tick(.3);note(E,'revendre : confirmer');game.placer.cancel();
  },

  async ordinateur(E){
    const {O,P}=M;
    await raz({rep:99999});const s=game.state,L=P.TEMPLATES.map((t,i)=>{const o=O.newOrder(s,()=>.3);return Object.assign(o,{id:900+i,tpl:t.id,need:t.need,name:'Yasmine',say:[...t.say].sort((a,b)=>b.length-a.length)[0],price:window.EXTREME?1234567:o.price,urgent:i%2===0,late:i%3===0,state:'open'})});
    const r=O.newRepair(s,()=>.6);r.state='drop';r.name='Antoine';s.orders=[...L,r];s.team=[{role:'seller',wage:70,name:'Malik'},{role:'stock',wage:60,name:'Jonas'},{role:'tech',wage:120,name:'Bruno'}];s.box=Object.keys(M.C.CATALOG).slice(0,20);
    const b=await fullBuild();b.tested=true;s.shelf[0]=b;b.price=window.EXTREME?99999:1800;
    for(const t of['parts','orders','works','furniture','team','books']){
      game.desk.open(t);await tick(.6);note(E,'onglet '+t);
      const body=document.querySelector('.dBody');for(let y=body.clientHeight*.8;y<body.scrollHeight;y+=body.clientHeight*.8){body.scrollTop=y;await tick(.1);note(E,t+' défilé')}
      if(t==='orders'){for(const x of document.querySelectorAll('.planActs .quiet')){x.click();await tick(.2)}note(E,'idées de montage')}
      if(t==='team'){[...document.querySelectorAll('.mate button')].find(x=>/Se séparer/.test(x.textContent))?.click();await tick(.3);note(E,'se séparer')}
      game.desk.close();await tick(.2);
    }
    game.desk.open('parts');await tick(.4);game.desk.cart(true);await tick(.6);note(E,'panier');document.querySelector('.dBody').scrollTop=9999;note(E,'panier en bas');game.desk.close();
    await ROBOT.etabli(null,{...ROBOT.BASE(),cases:['zenix_h5','vertex_orla']});game.openCart(()=>{});await tick(.6);note(E,'panier à l’établi');
    for(const slot of['motherboard','cpu','cooler','ram','ssd','psu','gpu','fan']){const x=await fullBuild();delete x.parts[slot];x.cables={};await ROBOT.etabli(x,ROBOT.BASE());game.bench.choose(slot);await tick(.6);note(E,'choisir '+slot);
      const z=[...document.querySelectorAll('#picker .cmp')];if(z.length>2){z[0].click();await tick(.2);note(E,'comparer '+slot);[...document.querySelectorAll('#picker .cmp')][1].click();await tick(.3);note(E,'comparatif '+slot)}}
    await raz();game.stockPanel();await tick(.5);note(E,'stock');
  },
};

window.superposeJeu=async({jeux,extreme:x}={})=>{
  await ROBOT.outilsPrets();await charger();window.EXTREME=!!x;
  if(!window.fresh0){window.fresh0=window.fresh;window.fresh=o=>window.fresh0(window.EXTREME?extreme(o||{}):o)}
  const out=[],vus=new Set(),d0=window.draw;window.draw=()=>{};window.SUPJ={out,n:0,etapes:[],fini:false};
  note=(E,apres)=>{SUPJ.n++;SUPJ.ici=E+' : '+apres;SUPJ.etapes.push(E+' : '+apres);for(const p of superposeIci()){const k=E+p.replace(/\d+×\d+|[\d.]{3,}/g,'');if(!vus.has(k)){vus.add(k);out.push({ecran:E,apres,probleme:p})}}};
  try{await ROBOT.sansSouris(async()=>{for(const [E,f] of Object.entries(JEUX)){if(jeux&&!jeux.includes(E))continue;try{await f(E)}catch(e){out.push({ecran:E,apres:SUPJ.ici,probleme:'erreur du scénario : '+(e.stack||e).toString().slice(0,300)})}}})}
  finally{window.draw=d0;window.EXTREME=false;SUPJ.fini=true}
  return out;
};
})();
