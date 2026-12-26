// Listes de pièces (stock, choix à l’établi, ordinateur) et panneau du stock. Méthodes ajoutées à UI par ui.js.
import { $, show, el, eur, focusMark, refocus } from './dom.js';
import { cartBar, cartView, stepper, label } from './cart.js';
import { CATALOG, SLOT_INFO, isCase } from '../data/catalog.js';
import * as O from '../shop/orders.js';
import { BRAND, logo } from '../assembly/brands.js';

// Le logo de la marque, coupé au plus juste, à la place de son nom en gris
const MARKS = {};
const brandMark = name => {
  if (!BRAND[name]) return el('span','',name||'');
  const im = new Image(); im.className = 'bLogo'; im.alt = name;
  im.src = MARKS[name] ??= (() => { const c = document.createElement('canvas'), x = c.getContext('2d'), o = { align:'left', wordColor:'#f6f8fc' }; c.height = 72; const w = logo(x,name,4,36,52,o); c.width = Math.ceil(w)+12; logo(x,name,4,36,52,o); return c.toDataURL(); })();
  return im;
};
// ---------- Recherche : chaque mot tapé doit commencer un mot de la fiche (« ram » ne trouve pas « Panorama »)
const plain = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/(\d) ?(to|go|mm|w)(?![a-z])/g,'$1$2'), wordsOf = t => plain(t).split(/[^a-z0-9]+/).filter(Boolean);
const ALIAS = { case:'boitier tour pc', motherboard:'carte mere', cpu:'processeur cpu', cooler:'refroidissement ventirad', ram:'memoire ram barrette', ssd:'stockage ssd disque', psu:'alimentation alim psu', gpu:'carte graphique gpu', fan:'ventilateur', lmb:'carte mere portable processeur', lbat:'batterie portable', lfan:'ventilateur portable', lram:'memoire ram barrette portable', lgpu:'carte graphique gpu portable', laptop:'boitier portable ordinateur', aio:'watercooling liquide eau', loop:'watercooling liquide eau' };
const hayOf = i => i.hay ??= (() => { const p = CATALOG[i.id], t = `${i.brand||''} ${i.name||''}`; return [...wordsOf(t), wordsOf(i.name||'').join(''), ...wordsOf([...(i.spec||[]).filter(s => !/max$/.test(s)), ALIAS[p?.slot]||'accessoire', p?.slot==='cpu' ? t.replace(/.*Core (\d).*/,'i$1') : '', ALIAS[p?.kind]||'', p?.tier==='elite'?'elite':''].join(' '))]; })();
const finds = (i, words) => words.every(w => hayOf(i).some(h => h.startsWith(w)));

// ---------- Face à face (ordinateur et établi). Ligne, clé, écriture, sens (1 : plus grand = mieux, -1 : plus petit, 0 : sans avis)
const u = x => v => v ? `${v}\u00a0${x}` : 'Aucun', size = v => v>=1000 ? `${v/1000}\u00a0To` : `${v}\u00a0Go`;
const COMPARE = {
  gpu:[['Images par seconde','fps',u('i/s'),1],['Consommation','watts',u('W'),-1],['Longueur','length',u('mm'),-1]],
  cpu:[['Puissance en jeu','perf',v => String(Math.round(v*100)),1],['Cœurs','cores',String,1],['Chaleur','tdp',u('W'),-1],['Socket','socket',String,0]],
  cooler:[['Refroidit jusqu’à','cools',u('W'),1],['Hauteur','height',u('mm'),-1],['Radiateur','rad',u('mm'),0]],
  ram:[['Capacité','gb',size,1],['Type','ram',String,0]], ssd:[['Capacité','gb',size,1]], lram:[['Capacité','gb',size,1]], lbat:[['Réserve','wh',u('Wh'),1]], psu:[['Puissance','watts',u('W'),1]],
  case:[['Carte graphique max','maxGpu',u('mm'),1],['Ventirad max','maxCooler',u('mm'),1],['Radiateur max','rad',u('mm'),1]],
};
// o : { thumb(id), advise(id), close(), changed() }
export function cmpPanel(s, ids, cur, o) {
  const k = boost(o.build ?? s.build), P = ids.map(i => CATALOG[i]).map(p => p.slot==='gpu' ? { ...p, fps:Math.round(p.fps*(k||1)) } : p), panel = el('div','glass cmpBox pop'), head = el('header'), x = el('button','x','Fermer'), grid = el('div','cmpGrid');
  x.type = 'button'; x.onclick = o.close; x.setAttribute('aria-label','Fermer la comparaison'); panel.setAttribute('role','dialog'); panel.setAttribute('aria-label','Comparer'); head.append(el('h2','',`Comparer : ${SLOT_INFO[P[0].slot].label.replace(/^\p{Lu}(?=\p{Ll})/u, c => c.toLowerCase())}` /* « mémoire RAM », « SSD » : les sigles restent en capitales */), x);
  grid.append(el('span'));
  ids.forEach(id => { const p = CATALOG[id], c = el('div','cmpCard'), im = new Image(), fit = o.advise(id); im.src = o.thumb(id); im.alt = ''; c.append(im, el('small','',p.brand), el('b','',label(p))); if (id===cur) c.append(el('i','mine','Sur l’établi')); else if (fit) { const f = el('span',`fit ${fit.level==='ok'?'':fit.level}`,nb(short(fit.text))); f.title = fit.text; c.append(f); } grid.append(c); });
  for (const [name,k,write,way] of [['Prix','buy',eur,-1], ...COMPARE[P[0].slot]]) {
    const v = P.map(p => p[k] ?? 0); if (v.every(q => !q) ) continue; grid.append(el('span','cmpName',name));
    v.forEach((q,i) => { const other = v[1-i], best = way && q!==other && (q>other)===(way>0), c = el('span',`cmpVal${best?' best':''}`), diff = q-other; c.append(el('b','',write(q))); if (i===1 && way && diff && typeof q==='number') c.append(el('em',best?'up':'down',`${diff>0?'+':'−'}${k==='perf' ? Math.abs(Math.round(q*100)-Math.round(other*100)) : write(Math.abs(diff))}`)); grid.append(c); });
  }
  grid.append(el('span','cmpName','En stock')); ids.forEach(id => { const n = isCase(id) ? s.cases.filter(q => q===id).length : s.stock[id]||0; grid.append(el('span','cmpVal',String(n))); });
  grid.append(el('span')); ids.forEach(id => { const cell = el('div','cmpBuy'), draw = () => { if (s.cart[id]) return cell.replaceChildren(stepper(s,id,() => { draw(); o.changed(); })); const b = el('button','main','Ajouter'); b.type = 'button'; b.onclick = () => { O.addCart(s,id); draw(); o.changed(); cell.querySelector('button')?.focus(); }; cell.replaceChildren(b); }; draw(); grid.append(cell); });
  panel.append(head, grid); return panel;
}

// Avis raccourcis pour la vignette ; la phrase complète reste au survol (title)
const SHORT = [
  [/^Trop petit de (\d+ mm).*/, 'Trop petit de $1'], [/^Cartes graphiques jusqu’à (.*)/, 'Jusqu’à $1'],
  [/^Le processeur est en (.*)/, 'Processeur en $1'], [/^La mémoire est en (.*)/, 'Mémoire en $1'], [/^La carte mère est en (.*)/, 'Carte mère en $1'],
  [/^Processeurs (.*), mémoire (.*)/, '$1 et $2'], [/^Le ventirad en place.*/, 'Ventirad trop faible'],
  [/^Va sur la carte mère \((.*)\)/, 'Compatible $1'], [/^Demande une carte mère (.*)/, 'Carte mère $1'],
  [/^Trop gourmande.*/, 'Alim trop faible'], [/^Ton processeur y chaufferait trop/, 'Processeur trop chaud'],
  [/^Il faut un radiateur (\d+) mm : ce boîtier s’arrête à (\d+)/, 'Radiateur $1\u00a0mm, max $2'], [/^Pas de place pour (?:le|ton) radiateur/, 'Radiateur : pas de place'], [/^Trop étroit pour ton ventirad/, 'Ventirad trop haut'], [/^Rentre, il reste (.*)/, 'Rentre, $1 libres'],
  [/^Trop faible : .*/, 'Trop faible'], [/^Trop juste : ce PC demande (.*)/, 'Juste : $1 demandés'], [/^Assez pour ce PC.*/, 'Assez puissante'],
  [/^Trop court pour ta .*/, 'Trop court pour ta carte'], [/^Toutes tes cartes graphiques rentrent/, 'Tes cartes graphiques rentrent'], [/^Ta .* rentre$/, 'Ta carte rentre'],
];
const short = t => { for (const [re,to] of SHORT) if (re.test(t)) return t.replace(re,to); return t; };
const NOTE = { 'Pièce du client. Elle est gratuite.':'Retirée de son PC', 'Déjà sur l’établi.':'Sur l’établi' };
// « 320 mm », « 115 W » : le chiffre et l'unité ne se séparent pas en fin de ligne
const nb = t => String(t).replace(/(\d) (?=(?:mm|cm|W|Go|To)(?![\wÀ-ÿ]))/g,'$1\u00a0').replace(/ (?=max(?![\wÀ-ÿ]))/g,'\u00a0');
// La mesure qui compte, rayon par rayon : [clé, mot, écriture, ce que la fiche dirait en double]
const go = v => v>=1000 ? `${v/1000}\u00a0To` : `${v}\u00a0Go`, unit = u => v => `${v}\u00a0${u}`;
export const METRIC = { gpu:['fps','En jeu',unit('i/s')], cpu:['perf','Puissance',v => String(Math.round(v*100))], cooler:['cools','Refroidit',unit('W'),/^Jusqu/], ram:['gb','Capacité',go,/Go$/], ssd:['gb','Capacité',go,/(To|Go)$/], lgpu:['fps','En jeu',unit('i/s')], lram:['gb','Capacité',go,/Go$/], lbat:['wh','Réserve',unit('Wh'),/Wh$/], psu:['watts','Fournit',unit('W'),/W$/], case:['maxGpu','Carte max',unit('mm'),/mm max$/] };
const TOP = {}; for (const p of Object.values(CATALOG)) { const m = METRIC[p.slot]; if (m) TOP[p.slot] = Math.max(TOP[p.slot]||0, p[m[0]]); }
// Une carte graphique ne donne pas le même chiffre partout : même calcul que le test (processeur, puis 32 Go de mémoire)
export const boost = b => { const cpu = CATALOG[b?.parts.cpu?.id]; return cpu ? cpu.perf*(CATALOG[b.parts.ram?.id]?.gb>=32 ? 1.04 : 1) : 0; };
// Barre de niveau + écart avec la pièce posée sur l'établi (cur)
function meter(p, cur, build) {
  const other = !!cur && cur!==p, K = p.slot==='gpu' ? boost(build) : 0, top = TOP[p.slot]*(K||1); if (K) { p = { ...p, fps:Math.round(p.fps*K) }; if (cur) cur = { ...cur, fps:Math.round(cur.fps*K) }; }
  const [k,label,write] = METRIC[p.slot], d = el('span','kpi'), bar = el('i','kbar'), fill = el('i'); d.append(el('small','',K ? 'Dans ton PC' : label), el('b','',write(p[k]))); if (p.slot==='gpu') d.title = K ? 'Avec le processeur et la mémoire posés' : 'Varie avec le processeur choisi';
  if (other) { const diff = p[k]-cur[k], n = p.slot==='cpu' ? Math.abs(Math.round(p[k]*100)-Math.round(cur[k]*100)) : Math.abs(diff); const e = el('em',!n?'same':diff>0?'up':'down',!n?'Pareil':`${diff>0?'+':'−'}${p.slot==='cpu' ? n : write(n)}`); e.title = `Par rapport à ta pièce : ${cur.name}`; d.append(e); }
  fill.style.width = `${p[k]/top*100}%`; bar.append(fill);
  if (other) { const mark = el('u'); mark.style.left = `${cur[k]/top*100}%`; bar.append(mark); }
  d.append(bar); return d;
}
export const glyph = d => { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns,'svg'), p = document.createElementNS(ns,'path'); s.setAttribute('viewBox','0 0 24 24'); s.setAttribute('aria-hidden','true'); p.setAttribute('d',d); s.append(p); return s; };
export const PADLOCK = 'M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5M5.5 10.5h13v9.5h-13zM12 14.2v2.4';
const lens = () => { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns,'svg'), p = document.createElementNS(ns,'path'); s.setAttribute('viewBox','0 0 24 24'); s.setAttribute('aria-hidden','true'); p.setAttribute('d','M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.4 15.4 20 20'); s.append(p); return s; };
// Fondu sur les bords d'une rangée de filtres qui dépasse
const fade = c => { c.classList.toggle('more-l', c.scrollLeft > 2); const r = c.scrollLeft+c.clientWidth < c.scrollWidth-2; c.classList.toggle('more-r', r);
  // une flèche dit qu'il y a d'autres rayons, et y mène
  const n = c.nextElementSibling; if (n?.classList.contains('chipNext')) { n.hidden = !r && c.scrollLeft <= 2; n.classList.toggle('back', !r); n.setAttribute('aria-label', r ? 'Rayons suivants' : 'Premiers rayons'); } };

export const listUI = {
  picker(title, items, cb, look, opt={}) {
    const p = $('picker'), box = $('pickList'); this.cmpClose(); if (!title) { this.cmpSel = null; show(p,false); return; }
    // à l'établi aussi on compare deux pièces (le même bouton que sur l'ordinateur)
    if (cb && !opt.compare) { const ids = new Set(items.map(i => i.id)); this.cmpSel = (this.cmpSel||[]).filter(id => ids.has(id)); opt = { ...opt, compare:{ has:id => this.cmpSel.includes(id), run:id => this.cmpPick(id, items, () => this.picker(title, items, cb, look, opt)) } }; }
    // La même liste redessinée (ajout au panier, retour du panier) garde sa place
    const same = !p.hidden && $('pickTitle').textContent===title, mark = same && focusMark(box), top = same ? box.scrollTop : this.kept?.title===title ? this.kept.top : 0; this.kept = null;
    $('pickTitle').textContent = title; box.classList.remove('inCart'); show(p,true); this.list($('pickTools'), box, items, id => { this.cmpSel = null; show(p,false); cb(id); }, look, { ...opt, pick:!!cb }); const T = $('pickTools'); if (T.querySelector('.chips')) p.querySelector('header').after(T); else $('pickClose').before(T); /* sans rayons, le tri vit dans la ligne du titre : rien ne peut passer dessous */ this.pickBar(opt.bar); $('pickSum').textContent = opt.sum ? `Valeur ${eur(opt.sum)}` : cb && this.cmpSel?.length===1 ? 'Choisis une 2e pièce' : ''; this.hush(); box.scrollTop = top; if (mark) refocus(box,mark); else if (cb) box.querySelector('button.opt:not(:disabled)')?.focus({ preventScroll:true });
  },
  cmpPick(id, items, redraw) {
    const s = this.state(), slot = CATALOG[id].slot, b = s.build, cur = b && (isCase(id) ? b.caseId : b.parts[slot]?.id), sel = this.cmpSel;
    this.cmpSel = sel.includes(id) ? sel.filter(x => x!==id) : sel.length ? [sel[0],id] : [id]; redraw();
    const ids = this.cmpSel.length===2 ? this.cmpSel : this.cmpSel[0]===id && CATALOG[cur] && cur!==id ? [cur,id] : null; if (!ids) return;
    const close = () => { this.cmpSel = []; this.cmpClose(); redraw(); $('pickList').querySelector(`[data-id="${id}"] .cmp`)?.focus({ preventScroll:true }); };
    const veil = el('div','dCmp'), panel = cmpPanel(s, ids, cur, { thumb:i => $('pickList').querySelector(`[data-id="${i}"] img`)?.src || window.game.thumb(i), advise:i => window.game.adviseFor(i), close, changed:() => { window.game.saveNow(); const sel = this.cmpSel, key = this.cmpKey; for (const it of items) if (sel.concat(ids).includes(it.id) && !it.qty && it.buttons?.length && s.cart[it.id]) it.buttons = [{ step:it.id, run:redraw }]; this.cmpVeil = this.cmpKey = null; redraw(); this.cmpSel = sel; this.cmpVeil = veil; this.cmpKey = key; $('picker').append(veil); } });
    veil.append(panel); veil.onclick = e => { if (e.target===veil) close(); };
    // Échap ferme d'abord le face à face, pas toute la liste
    this.cmpKey = e => { if (e.code==='Escape') { e.preventDefault(); e.stopImmediatePropagation(); close(); } }; addEventListener('keydown', this.cmpKey, true);
    this.cmpVeil = veil; $('picker').append(veil); panel.querySelector('header .x').focus({ preventScroll:true });
  },
  cmpClose() { this.cmpVeil?.remove(); this.cmpVeil = null; if (this.cmpKey) removeEventListener('keydown', this.cmpKey, true); this.cmpKey = null; },
  // Pied de la liste : le panier
  pickBar(open) { $('picker').querySelector('.cartBar')?.remove(); if (open) $('picker').append(cartBar(this.state(),open)); },
  cart(s, o) {
    this.cmpClose(); const box = $('pickList'), was = box.classList.contains('inCart'), top = box.scrollTop, mark = was && !$('picker').hidden && focusMark(box); if (!was && !$('picker').hidden) this.kept = { title:$('pickTitle').textContent, top };
    this.pickBar(null); $('pickTitle').textContent = 'Panier'; $('pickSum').textContent = ''; show($('pickTools'),false); box.classList.add('inCart'); box.replaceChildren(cartView(s,o)); show($('picker'),true); box.scrollTop = was ? top : 0;
    if (mark) refocus(box,mark); else (box.querySelector('.cartGo .main:not(:disabled)') || box.querySelector('button:not(:disabled)'))?.focus({ preventScroll:true });
  },
  // Liste de pièces triable et filtrable. item : { id, thumb, brand, name, spec, price, qty, cat, perf, fit:{level,text}, note, see, buttons }
  list(tools, box, all, cb, look, opt={}) {
    const key = opt.key || 'pick', st = (this.lists ??= {})[key] ??= { sort:'fit', cat:'all' }, cats = opt.cats || [], rank = { ok:0, warn:1, bad:2 }; if (opt.cat) { st.cat = opt.cat; st.q = ''; } if (st.cat!=='all' && !cats.some(c => c[0]===st.cat)) st.cat = 'all';
    const rec = i => this.state().bought?.[i.id] ?? -1e6; // jamais acheté : après, ceux en stock d'abord
    // « Puissance » ne compare pas des watts à des gigaoctets : dans « Tout », rayon par rayon
    const kind = i => cats.findIndex(c => c[0]===i.cat), own = i => String(i.id).startsWith('own:');
    // sub : un rayon qui a ses propres rayons (« Mes pièces » : seulement ceux où l'on possède quelque chose)
    const inCat = (i,k) => i.cat===k || opt.sets?.[k]?.has(i.id) || k==='elite' && CATALOG[i.id]?.tier==='elite';
    // Le champ de recherche reste en place pendant qu'on tape : seuls les rayons et les fiches se redessinent
    let find = null; if (opt.search) { find = el('div','find'); const f = el('input'), no = el('button','x','Effacer'); f.type = 'text'; f.placeholder = 'Chercher'; f.maxLength = 30; f.autocomplete = 'off'; f.spellcheck = false; f.setAttribute('aria-label','Chercher une pièce'); f.value = st.q||''; no.type = 'button'; no.setAttribute('aria-label','Effacer la recherche'); no.hidden = !f.value;
      f.oninput = () => { st.q = f.value; no.hidden = !f.value; if (f.value.trim() && st.cat!=='mine') st.cat = 'all'; draw(); box.scrollTop = 0; }; no.onclick = () => { f.value = ''; f.oninput(); f.focus({ preventScroll:true }); }; find.append(lens(), f, no); tools.replaceChildren(find); }
    const draw = () => {
      const words = opt.search ? wordsOf(st.q||'') : [], items = words.length ? all.filter(i => finds(i,words)) : all, solo = !!opt.solo?.(st.cat); // solo : fiches montrées sans les comparer au PC de l'établi
      let L = items.filter(i => st.cat==='all' || inCat(i,st.cat)); const base = L, within = (opt.sub?.[st.cat]||[]).filter(([k]) => base.some(i => inCat(i,k))), sum = I => I.reduce((n,i) => n+(i.qty||0),0), many = I => st.cat==='mine' ? sum(I) : I.length; if (!within.some(([k]) => k===st.sub)) st.sub = 'all'; if (st.sub!=='all') L = L.filter(i => inCat(i,st.sub)); const f = { fit:(a,b) => solo ? 0 : (rank[a.fit?.level]||0)-(rank[b.fit?.level]||0), cheap:(a,b) => a.price-b.price, dear:(a,b) => b.price-a.price, perf:(a,b) => kind(a)-kind(b) || (b.perf||0)-(a.perf||0) || b.price-a.price, recent:(a,b) => rec(b)-rec(a) || !!b.qty-!!a.qty }[st.sort]; L = opt.first && st.sort==='fit' ? L : [...L].sort(f);
      // pièces de portable dans le rayon d'un gros PC : toujours tout en bas
      const guest = i => i.cat!==st.cat && opt.sets?.[st.cat]?.has(i.id) && !['mine','need'].includes(st.cat); if (cats.length) L = [...L.filter(i => !guest(i)), ...L.filter(guest)];
      // la pièce du client reste en tête, quel que soit le tri
      if (st.sort!=='fit') L = [...L.filter(own), ...L.filter(i => !own(i))];
      const had = tools.contains(document.activeElement) && document.activeElement.tagName;
      for (const c of [...tools.children]) if (c!==find) c.remove(); let chips = null;
      if (cats.length) { chips = el('div','chips'); for (const [k,l] of [['all','Tout'],...cats]) { const b = el('button',st.cat===k?'on':'',l); if (opt.counts) b.append(el('small','',String(k==='all' ? items.length : k==='mine' ? sum(items.filter(i => inCat(i,k))) : items.filter(i => inCat(i,k)).length))); b.type = 'button'; if (words.length && k!=='all' && !items.some(i => inCat(i,k))) b.classList.add('none'); b.setAttribute('aria-pressed',st.cat===k); b.onclick = () => { st.cat = k; st.sub = 'all'; draw(); box.scrollTop = 0; }; chips.append(b); } tools.append(chips);
        const next = el('button','chipNext'); next.type = 'button'; next.hidden = true; next.onclick = () => { chips.scrollLeft = chips.classList.contains('more-r') ? chips.scrollLeft+chips.clientWidth*.7 : 0; fade(chips); }; /* réponse immédiate, flèche à jour */ tools.append(next);
        chips.onscroll = () => fade(chips); chips.addEventListener('wheel', e => { if (chips.scrollWidth <= chips.clientWidth) return; e.preventDefault(); chips.scrollLeft += e.deltaX+e.deltaY; }, { passive:false }); }
      if (all.length > 1) { const s = el('select','sort'); s.setAttribute('aria-label','Trier'); const first = opt.first ? 'Les tiens d’abord' : all.some(i=>i.fit) ? 'Compatibles' : 'Par défaut';
        for (const [k,l] of [['fit',first],['recent','Récent'],['cheap','Moins cher'],['dear','Plus cher'],['perf','Puissance']]) { const o = el('option','',l); o.value = k; s.append(o); } s.value = st.sort; s.onchange = () => { st.sort = s.value; draw(); box.scrollTop = 0; }; /* le jeu ignore les touches d'un menu : sans ça, Échap ne fermait plus le panneau */ s.onkeydown = e => { if (e.key==='Escape' && box.id==='pickList') { e.preventDefault(); e.stopPropagation(); $('pickClose').click(); } }; if (find) find.after(s); else tools.append(s); }
      show(tools, tools.children.length>0);
      // « Tout » : un titre par rayon, pour s'y retrouver d'un coup d'œil
      const groups = cats.length>1 && (st.cat==='all' || st.cat==='mine' && within.length>1 && st.sub==='all') && (st.sort==='fit' || st.sort==='perf') && !opt.first; if (groups) L = [...L].sort((a,b) => kind(a)-kind(b));
      box.replaceChildren(); let last = null;
      if (within.length) { const S = el('div','chips subs'); for (const [k,l] of [['all','Tout'],...within]) { const b = el('button',st.sub===k?'on':'',l); b.type = 'button'; b.append(el('small','',String(many(k==='all' ? base : base.filter(i => inCat(i,k)))))); b.setAttribute('aria-pressed',st.sub===k); b.onclick = () => { st.sub = k; draw(); box.querySelector('.subs .on')?.focus({ preventScroll:true }); }; S.append(b); } box.append(S); } for (const it of L) { if (groups && it.cat!==last) { last = it.cat; const name = cats.find(c => c[0]===last)?.[1]; if (name) { const h = el('h3','secHead',name); h.append(el('small','',String(st.cat==='mine' ? sum(L.filter(x => x.cat===last)) : L.filter(x => x.cat===last).length))); box.append(h); } } if (last!=='guest' && cats.length && guest(it)) { last = 'guest'; const h = el('h3','secHead','Pour PC portable'); h.append(el('small','',String(L.filter(guest).length))); box.append(h); } box.append(this.row(it, cb, look, { ...opt, alone:solo, owned:st.cat==='mine' })); } if (!L.length) box.append(el('p','empty',words.length ? `Rien pour «\u00a0${st.q.trim()}\u00a0»${st.cat==='all' ? '' : ' dans ce rayon'}.` : opt.empties?.[st.cat]||opt.empty||'Rien ici pour l’instant.'));
      if (chips) { const on = chips.querySelector('.on'); if (chips.clientWidth) { const a = on.getBoundingClientRect(), c = chips.getBoundingClientRect(); if (a.right > c.right || a.left < c.left) chips.scrollLeft += a.left-c.left-(c.width-a.width)/2; fade(chips); } else requestAnimationFrame(() => fade(chips)); }
      if (had && had!=='INPUT') tools.querySelector(had==='SELECT'?'select':'.on')?.focus({ preventScroll:true }); opt.onDraw?.(st.cat);
    }; draw();
  },
  // Une vignette : image, nom, deux caractéristiques, prix et compatibilité. Toute la surface est cliquable.
  row(it, cb, look, opt={}) {
    const p = it.id && CATALOG[String(it.id).replace('own:','')], view = opt.pick===false, see = it.see || (look && it.id ? () => look(it.id) : null);
    const row = el('div','optRow'+(it.fit && !opt.alone?` fit-${it.fit.level}`:'')); row.dataset.id = it.id; if (it.lock) row.classList.add('locked'); const b = el(view?'div':'button','opt'), pic = el('span','pic'), im = new Image(); im.src = it.thumb; im.alt = ''; pic.append(im); if (opt.owned && it.qty) { const n = el('b','qty',`× ${it.qty}`); n.setAttribute('aria-label',`Tu en as ${it.qty}`); pic.append(n); }
    if (it.lock) { const k = el('span','pad'); k.append(glyph(PADLOCK)); pic.append(k); }
    // les photos remplissent toutes le cadre : un boîtier mini est montré plus petit, au gabarit
    if (p?.slot==='case') im.style.scale = Math.min(1, .78+(p.maxGpu-260)*.0018).toFixed(3);
    const tx = el('span','tx'), top = el('span','brand'); top.append(brandMark(it.brand)); if ((it.tier||p?.tier)==='elite') top.append(el('i','elite','Élite')); tx.append(top, el('b','',it.name));
    const M = p && METRIC[p.slot], sp = el('span','spec'); (it.spec||[]).filter(t => !M?.[3]?.test(t)).slice(0,2).forEach(s => sp.append(el('em','',nb(s)))); tx.append(sp);
    // la pièce posée sur l'établi sert de repère
    const bd = p && !opt.alone ? this.state().build : null, curId = bd && (isCase(it.id) ? bd.caseId : bd.parts[p.slot]?.id), cur = CATALOG[curId], mine = cur && cur===p && !String(it.id).startsWith('own:');
    if (mine) { row.classList.add('cur'); top.append(el('i','mine','Sur l’établi')); }
    if (M) tx.append(meter(p, cur, bd)); if (this.state().cart[it.id]) row.classList.add('incart');
    const meta = el('span','meta'); if (it.price != null) meta.append(el('span','price',it.price ? eur(it.price) : 'Gratuit'));
    if (it.fit && !opt.alone) { const level = it.fit.level.split(' ')[0], f = el('span',`fit ${level==='ok'?'':level}`,nb(short(it.fit.text))); f.title = it.fit.text; meta.append(f); } tx.append(meta);
    const qty = it.lock ? it.lock : it.qty == null || opt.owned ? '' : it.qty ? `En stock : ${it.qty}` : view || /dans le carton/.test(it.note) ? '' : 'Pas en stock', note = it.note ? NOTE[it.note] || it.note.replace(', près de la porte','').replace(/\.$/,'') : '';
    const foot = el('span',`stock${it.qty ? ' has' : ''}`,[qty,note].filter(Boolean).join(' · ')); foot.title = it.note || ''; tx.append(foot); b.append(pic,tx);
    b.title = [it.name, ...(it.spec||[]), it.fit?.text, it.note].filter(Boolean).join('\n');
    if (view) { if (see) { b.classList.add('view'); b.onclick = see; } } else { b.type = 'button'; b.disabled = it.off ?? !it.qty; b.onclick = () => cb(it.id); } row.append(b);
    const ac = el('div','acts');
    if (opt.compare && M && !it.lock) { const z = el('button','cmp'), on = opt.compare.has(it.id); z.type = 'button'; z.classList.toggle('on',on); z.setAttribute('aria-pressed',on); z.title = 'Comparer'; z.setAttribute('aria-label',`Comparer ${it.name}`); z.append(glyph('M4 5.5h5.5v13H4zM14.5 5.5H20v13h-5.5zM12 3v18')); z.onclick = () => opt.compare.run(it.id); if (!String(it.id).startsWith('own:')) ac.append(z); }
    if (see) { const z = el('button','lookAt'); z.type = 'button'; z.title = 'Examiner'; z.setAttribute('aria-label',`Examiner ${it.name}`); z.append(lens()); z.onclick = see; ac.append(z); }
    (it.buttons||[]).forEach(x => { row.classList.add('buy'); if (x.step) { ac.append(stepper(this.state(),x.step,x.run)); return; } const add = x.label==='Mettre dans le panier', z = el('button','add',add?'Ajouter':x.label); z.type = 'button'; if (add) z.setAttribute('aria-label',`Ajouter ${it.name} au panier`); z.disabled = !!x.off; z.onclick = x.run; ac.append(z); });
    // en stock : un bouton dit ce que fait un appui sur la fiche
    if (!view && !b.disabled) { const z = el('button','take main',opt.verb || (p?.slot==='case' ? 'Prendre' : 'Monter')); z.type = 'button'; z.setAttribute('aria-label',`${z.textContent} : ${it.name}`); z.onclick = () => cb(it.id); row.classList.add('buy'); ac.append(z); }
    if (ac.children.length) row.append(ac); return row;
  },
};
