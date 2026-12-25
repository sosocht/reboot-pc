// Chargement des outils de test dans l'aperçu : (0,eval)(await (await fetch('/tests/outils.js')).text())
window.outils=async()=>{for(const f of['angles','motion'])await(0,eval)('(async()=>{'+(await fetch('/tests/'+f+'.js?'+Date.now()).then(r=>r.text())).replace(/^(async )?function (\w+)/gm,'window.$2=$1function $2')+'})()');await reload();document.getElementById('film')?.remove()};
