// Aides de test, à charger dans la console de l'aperçu : fetch('tests/helpers.js').then(r=>r.text()).then(eval)
window.go=(x,z,tx,ty,tz)=>{const p=game.player;p.pos.set(x,0,z);const dx=tx-x,dz=tz-z;p.yaw=Math.atan2(-dx,-dz);p.pitch=Math.atan2(ty-1.62,Math.hypot(dx,dz));p.vel.set(0,0,0)};
window.draw=()=>game.q.post?game.composer.render(.03):game.renderer.render(game.scene,game.camera);
window.step=async s=>{for(let i=0;i<s*30;i++){game.time+=1/30;game.update(1/30);for(let j=0;j<16;j++)await 0;if(i%30==0)await new Promise(r=>setTimeout(r))}draw()};
window.fire=async(id,extra=.9)=>{const B=game.bench,s=B.spots.find(x=>x.id===id);if(!s)throw Error('no spot '+id+' in '+B.spots.map(x=>x.id));const e=game.ui.spotEls.get(id),ev=t=>e.dispatchEvent(new PointerEvent(t,{pointerId:1,bubbles:true}));ev('pointerdown');if(s.hold){for(let i=0;i<200&&s.down;i++)await step(.1);ev('pointerup')}else{ev('pointerup');e.click()}await step(extra)};
window.res=()=>document.getElementById('result').hidden?null:document.getElementById('resTitle').textContent;
window.fullBuild=async(o={})=>{const R=await import('/js/assembly/rules.js'),b=R.newBuild();b.panel=false;const ids={motherboard:'azuro_b650',cpu:'amdor_r5',cooler:'calme_tower',ram:'corsaro_d5',ssd:'sumsang_1t',psu:'corsaro_750',gpu:'nvidor_60',fan:'zenix_f120',...o};for(const s of['motherboard','cpu','paste','cooler','ram','ssd','psu','gpu','fan']){if(s==='paste'){R.applyPaste(b);continue}R.install(b,ids[s]);b.parts[s].secured=true}for(const c of R.availableCables(b))R.plug(b,c);return b};
// Fige la boucle ; cam(x,y,z, tx,ty,tz) photographie la scène depuis un point libre
window.freeze=()=>game.renderer.setAnimationLoop(null);
window.cam=(x,y,z,tx,ty,tz,fov=50)=>{const c=game.camera,A=game.player.avatar;const v=A.visible;A.visible=true;A.headless=false;c.clearViewOffset();c.fov=fov;c.position.set(x,y,z);c.lookAt(tx,ty,tz);c.updateProjectionMatrix();c.updateMatrixWorld();[game.garage.sun,game.garage.tubes[0].l].forEach(l=>l.shadow.needsUpdate=true);draw();A.visible=v};
// Lance une action sans l'attendre, puis avance de s secondes
window.go2=async(f,s)=>{f();await step(s)};
// Partie neuve de test, boucle figée
window.fresh=async(o={})=>{const S=await import('/js/core/state.js');localStorage.removeItem('reboot-pc.test');game.load({...S.newState(),...o});document.getElementById('bPlay').click();freeze();await step(.2)};
window.err=()=>{const A=game.player.avatar,T=game.player.pos.constructor;return ['L','R'].map(S=>{const h=A.H[S],w=new T();h.ha.getWorldPosition(w);const g=h.pos.clone().addScaledVector(h.f,-.075).addScaledVector(h.p,-.022).applyQuaternion(A.quaternion).add(A.position);return h.on?+w.distanceTo(g).toFixed(3):null})};
window.press=async(id,s)=>{const x=game.bench.spots.find(q=>q.id===id);if(!x)throw Error('no '+id+' '+game.bench.spots.map(q=>q.id));if(x.hold)x.down=true;else x.run();await step(s)};
window.build=async(o={})=>{const b=await fullBuild(o);await fresh({power:true,door:true,build:b});go(-1,-1.9,-1.05,1,-3);game.enterBench();await step(1.5)};
