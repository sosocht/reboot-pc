// Joue tout seul plusieurs jours, de la partie neuve à l'embauche. À charger après helpers.js, shop-play.js et film.js.
window.autoPlay=async({days=3,view='fp',who=0,start={},turns=400}={})=>{
 const R=await import('/js/assembly/rules.js'),{TEMPLATES}=await import('/js/data/people.js'),{CATALOG}=await import('/js/data/catalog.js'),PL=await import('/js/player/looks.js'),{PCS}={};
 await fresh({...start});Object.assign(game.state,{skin:{...PL.PRESETS[who%2]}});game.applySkin();if(view==='tp')key('KeyV');await step(1);
 const log=[],S=()=>game.state,bad=[],say=t=>log.push(t);let low=1e9,held=9;
 const chk=()=>{const s=S();low=Math.min(low,s.money);if(s.money<0)bad.push('argent '+s.money);if(!Number.isFinite(game.player.pos.x+game.camera.position.x))bad.push('NaN');if(s.held&&!game.player.busy){const w=body?.();}};
 const has=re=>game.actions().some(a=>re.test(a.label)),at={door:()=>go(-.6,1.9,-.6,1.2,3.4),fuse:()=>go(3.5,1.74,4.5,1.4,1.74),till:()=>go(3.0,1.35,1.95,1.1,1.3),case_:()=>go(-2.6,.6,-3.95,.45,.56),box:()=>go(-1.2,1.7,-1.75,.4,2.5),bench:()=>go(-1.05,-1.6,-1.05,1,-3),shelf:i=>{const p=game.garage.shelfSpots[i];go(2.95,p.z,4.1,Math.min(1.5,p.y),p.z)},desk:()=>go(-.3,-2.2,-.1,1.15,-3.1)};
 const near=async(re,q,s)=>{const L=game.actions().filter(a=>re.test(a.label)).sort((a,b)=>(a.p??a.pos??a.at).distanceTo(q)-(b.p??b.pos??b.at).distanceTo(q));if(!L.length)throw Error('no '+re+' in '+acts());L[0].run();await step(s);for(let i=0;i<60&&game.lock;i++)await step(.25)},RE=/^(Prendre (le|ce) PC|Reprendre)/;
 const free=()=>S().shelf.findIndex(x=>!x);
 const work=async o=>{ // à l'établi : monter ou réparer, tester, reprendre, ranger
  if(game.mode!=='bench'){at.bench();await step(.3);await doit(/Travailler/,2.5)}const b=S().build;
  if(o.kind==='build'){const ids={};for(const id of TEMPLATES.find(t=>t.id===o.tpl).ref){const k=CATALOG[id].slot;if(k!=='case'){ids[k]=id;if(k==='cpu')ids.paste=1}}const L=await autoBuild(ids);if(!R.diagnose(b).ok){bad.push('montage '+o.name);say(L.join(' · '));say(JSON.stringify([ids,b.parts,S().stock,S().box]))}}
  else{const d=R.diagnose(b).code,c=game.shop.team.fix(b);S().money-=c;say('  panne '+d);game.view.sync(b);game.bench.refresh()}
  if(!R.diagnose(b).ok){bad.push('PC '+o.name+' '+R.diagnose(b).code);throw Error('arrêt')}
  game.bench.goTest();await step(3);await until(()=>game.bench.spots.some(s=>s.id==='power'),20);game.bench.spots.find(s=>s.id==='power').run();await until(()=>res(),90);await step(.5);if(!b.tested){bad.push('test '+res());[...document.querySelectorAll('#result button')].find(x=>/Retour/.test(x.textContent)).click();await step(3);say('retour montage : '+game.bench.phase);return}
  [...document.querySelectorAll('#result button')].find(x=>/porter le PC/.test(x.textContent)).click();await until(()=>S().held&&!game.lock,30)};
 let idle=0,waited=false; // idle : attentes d'affilée sans rien à faire (et non le total de la partie)

 try{for(let t=0;t<turns&&S().day<=days;t++){chk();window.LOG=log;if(!waited)idle=0;waited=false;for(let i=0;i<40&&game.lock;i++)await step(.25);const s=S(),before=JSON.stringify([s.money,s.day,s.orders.length,s.box.length,!!s.build,!!s.held,!!s.counter,s.goals,s.today?.n]);
  const dlg=[...document.querySelectorAll('#talk button,#confirm button')].filter(b=>b.offsetParent);
  if(dlg.length){const b=dlg.find(b=>/^Pour |Accepter|Prendre le PC|Commencer|Fermer|Je vais voir|OK|Continuer|post-it/.test(b.textContent))||dlg[0];say('['+b.textContent+']');b.click();await step(1.5);continue}
  if(game.mode==='bench'&&!s.build?.tested){const o=game.order?.(s.build)||{name:'moi',kind:'build',tpl:'student'};await work(o);say('monté '+o.name+' → '+game.mode+(S().held?', en main':''));continue}
  if(!s.power){at.fuse();await step(.3);await doit(/courant/,7);say('courant');continue}
  if(!s.door){at.door();await step(.3);await doit(/Ouvrir/,9);say('ouvre jour '+s.day);continue}
  if(s.held){const q=game.shop.ask,h=s.held;if(q?.pc?.(h)){at.till();await step(.3);await doit(/Donner|Proposer/,9);say('remis '+q.name);continue}
   if(!h.tested&&!s.build){at.bench();await step(.3);await doit(/établi/,9);say('pose établi');continue}
   const i=free();if(i<0){bad.push('étagère pleine');break}at.shelf(i);await step(.3);await near(/Ranger/,game.garage.shelfSpots[i],9);say('range');continue}
  const q=game.shop.ask;if(q){if(q.pc){const i=s.shelf.findIndex(b=>b&&q.pc(b));if(i>=0){at.shelf(i);await step(.3);await near(RE,game.garage.shelfSpots[i],9);say('prend étagère');continue}if(!q.first&&q.buy){at.till();await step(.3);await doit(/Parler/,1);const n=[...document.querySelectorAll('#talk button')].find(b=>/Rien/.test(b.textContent));if(n){n.click();say('rien de prêt');await step(2);continue}}}else{at.till();await step(.4);await doit(/Parler|Encaisser/,1.5);say('parle '+q.name);continue}}
  if(s.box.length){at.box();await step(.3);await doit(/carton/,9);say('carton');continue}
  if(s.build){const o=game.order?.(s.build)||{name:'moi',kind:'build',tpl:'student'};await work(o);say('monté '+o.name+' '+game.mode+(S().held?' en main':''));continue}
  if(s.counter){at.till();await step(.3);if(has(/Prendre le PC/)){await doit(/Prendre le PC/,9);say('prend comptoir');continue}}
  const w=s.shelf.findIndex(b=>b&&!b.tested);if(w>=0){at.shelf(w);await step(.3);await near(RE,game.garage.shelfSpots[w],9);continue}
  const o=s.orders.find(o=>o.kind==='build'&&o.state==='open')||(!s.goals.sell&&!s.shelf.some(Boolean)?{tpl:'student',name:'moi',kind:'build'}:null);
  if(o){const ref=TEMPLATES.find(t=>t.id===o.tpl).ref,miss=ref.filter(id=>CATALOG[id].slot==='case'?!s.cases.includes(id):!(s.stock[id]>0));
   if(miss.length){at.desk();await step(.3);await doit(/ordinateur/,2);if(!game.desk.isOpen){bad.push('ordi fermé '+acts());break}const m0=s.money;for(const id of miss)game.desk.add(id);game.desk.cart(true);await step(.2);[...document.querySelectorAll('#desk .cartGo .main')][0]?.click();say(o.name+' : '+miss.length+' pièces, -'+(m0-s.money)+' €');await step(.3);game.desk.close();await step(1);if(ref.some(id=>CATALOG[id].buy>s.money&&!s.box.length)){bad.push('plus assez d’argent');break}continue}
   at.case_();await step(.3);await doit(/boîtier/,8);const n=CATALOG[ref.find(id=>CATALOG[id].slot==='case')].name,pb=[...document.querySelectorAll('#picker button')].find(b=>b.offsetParent&&b.textContent.includes(n));if(pb){pb.click();await step(3)}say('boîtier');continue}
  if(s.today&&!s.today.fresh&&!s.today.list.length&&!game.shop.people.length&&s.goals.fix){at.door();await step(.3);await doit(/Fermer/,9);say('ferme jour '+s.day);continue}
  await step(2);waited=true;if(++idle>150){bad.push('bloqué');break}}}catch(e){bad.push(e.stack.split('\n').slice(0,3).join(' '))}
 const s=S();return{log,bad:[...new Set(bad)],low,day:s.day,money:s.money,rep:s.rep,stats:s.stats,goals:Object.keys(s.goals),ask:game.shop.ask?.name,today:s.today,mode:game.mode,idle}};
