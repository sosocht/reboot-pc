// Scénarios du magasin joués par le code, boucle figée (après helpers.js)
window.acts=()=>game.actions().map(a=>a.label);
window.doit=async(re,s=4)=>{const a=game.actions().find(a=>re.test(a.label));if(!a)throw Error('no '+re+' in '+acts());a.run();await step(s);for(let i=0;i<60&&game.lock;i++)await step(.25)};
window.until=async(f,max=60)=>{for(let i=0;i<max*4;i++){if(f())return i/4;await step(.25)}throw Error('timeout '+f)};
window.click=async(txt,s=.5)=>{const b=[...document.querySelectorAll('#talk button,#picker button,.row button')].find(b=>b.offsetParent&&b.textContent.includes(txt));if(!b)throw Error('no button '+txt);b.click();await step(s)};
window.stock=()=>{const st={};return st};
window.sfxFill=async()=>{const {sfx}=await import('/js/core/audio.js');for(const k of['bell','card','cash','tape','car','coin'])sfx[k]??=()=>{}};
// Monte tout le PC avec les gestes de l'établi (maintien compris)
window.autoBuild=async(ids)=>{const B=game.bench,log=[];const hold=async s=>{if(s.hold){s.down=true;for(let i=0;i<120&&B.spots.includes(s)&&s.down;i++)await step(.1);s.down=false}else s.run();await step(.9);for(let i=0;i<90&&B.busy;i++)await step(.1)};
 for(const slot of['open',...Object.keys(ids),'cables']){let guard=0;if(slot==='open'){const s=B.spots.find(x=>/panel/.test(x.id));if(s)await hold(s);log.push('ouvert '+!game.state.build.panel);continue}
  const b=game.state.build;if(slot==='cables'){B.pick('cables');await step(.6)}else if(slot==='paste'){B.pick('paste');await step(.4)}else{B.pick(slot);await step(.3);B.take(ids[slot]);document.getElementById('picker').hidden||game.ui.picker(null);await step(.4)}
  while(guard++<9){const s=B.spots.find(x=>slot==='cables'?/^cb/.test(x.id):slot==='paste'?x.id==='paste':x.id==='put'||x.id.startsWith('sc'));if(!s)break;await hold(s)}
  log.push(slot+' '+(slot==='cables'?Object.keys(b.cables).join('+'):slot==='paste'?b.paste:JSON.stringify(b.parts[slot])))}
 return log};
