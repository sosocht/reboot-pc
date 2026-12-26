// Boîtes de dialogue du magasin : parler à un client, bilan de la journée.
import { $, show, el, eur, typo } from './dom.js';
import * as O from '../shop/orders.js';
import { de } from '../data/people.js';
import { LEVEL_NAME, shopLevel } from '../data/upgrades.js';
// ni « ? » ni « € » seuls à la ligne
export class Dialogs {
  constructor(g) { this.g = g; this.locked = false; $('confX')?.addEventListener('click', () => $('confNo').click()); }
  close() { this.locked = false; show($('talk'),false); const f = this.after; this.after = null; f?.(); }
  // Toute boîte a sa croix, sauf si elle est verrouillée (il faut alors choisir)
  open(title, parts, row, { kind='', locked=false }={}) {
    const g = this.g, b = $('talk'); g.panel(); this.locked = locked; b.className = `glass pop ${kind}`;
    const head = el('header'), h = el('h2','',typo(title)); h.id = 'talkName'; head.append(h);
    if (!locked) { const x = el('button','x'); x.type = 'button'; x.setAttribute('aria-label','Fermer'); x.onclick = () => g.closePanel(); head.append(x); }
    const r = el('div','row'); row.filter(Boolean).forEach(([t,f],i) => { const x = el('button',i?'':'main',typo(t)); x.onclick = () => { g.closePanel(); f?.(); }; r.append(x); });
    b.replaceChildren(head,...parts.filter(Boolean),r); show(b,true); b.scrollTop = 0;
    // Le bouton ne prend le clavier qu'après la touche en cours : sinon Entrée ouvrait la boîte et validait aussitôt
    setTimeout(() => { if (r.isConnected && !b.hidden && kind!=='whofor' /* choix égaux : aucun d'avance */) r.firstChild.focus({ preventScroll:true }); });
    r.onkeydown = e => { if (e.repeat && e.key==='Enter') e.preventDefault(); };
  }
  dl(rows, cls) { const d = el('dl',cls); for (const [k,v,c] of rows) d.append(el('dt',c||'',k), el('dd',c||'',v)); return d; }
  // o : { name, say, lines, money:[[libellé,valeur]], yes:[texte,fn], no:[texte,fn] }
  talk(o) {
    let needs = null, hero = null; if (o.lines?.length) { needs = el('ul','needs well'); needs.append(...o.lines.map(t => el('li','',typo(t)))); }
    const [first,...rest] = o.money || []; if (first) { hero = el('p','hero'); hero.append(el('span','',typo(first[0])), el('b','price',typo(first[1]))); }
    this.open(o.name, [el('p','said',typo(o.say)), needs, hero, rest.length ? this.dl(rest.map(([k,v,c]) => [typo(k),typo(v),c])) : null], [o.yes,o.no]);
  }
  // Pour qui monter ce PC : une commande en attente, ou soi-même. Rend l'id, null (pour moi), ou undefined si on ferme sans choisir
  who(b, orders) {
    return new Promise(res => {
      let out; const row = orders.map(o => [o.name, () => { out = o.id; }]); row.push(['Pour moi', () => { out = null; }]);
      this.open('Ce PC est pour qui ?', [], row, { kind:'whofor' }); this.after = () => setTimeout(() => res(out));
      [...$('talk').querySelectorAll('.row button')].forEach((x,i) => { const o = orders[i], t = el('span'); x.className = 'choice'; x.setAttribute('aria-pressed', o ? b.order===o.id : !!b.mine);
        t.append(el('b','',o ? `Pour ${o.name}` : 'Pour moi'), el('small','',typo(o ? O.checkNeeds(o.need,null).map(n => n.text).join(' · ') : 'À vendre ou à exposer en vitrine'))); if (o?.need.case && o.need.case!==b.caseId) t.append(el('small','warn','Il faut un autre boîtier')); x.replaceChildren(t, ...(o ? [el('em','price',eur(o.price))] : [])); });
    });
  }
  // Prix d'un PC à vendre. Rend le prix choisi, ou null si on ferme sans valider
  price(b, base=0 /* prix proposé par un client : on négocie avec lui */) {
    return new Promise(res => {
      const x = O.sellPrice(b), c = O.buyCost(b), max = Math.max(c+100, Math.ceil(x*1.6/5)*5); let out = null;
      const i = el('input'); i.type = 'number'; i.inputMode = 'numeric'; i.min = 1; i.max = 99999; i.value = O.priceOf(b); i.id = 'priceIn'; i.setAttribute('aria-label','Ton prix en euros');
      const s = el('input'); s.type = 'range'; s.id = 'priceRange'; s.min = c; s.max = max; s.step = 1; s.setAttribute('aria-label','Régler le prix');
      const g = el('p','gain'), chip = el('span','fit'); g.setAttribute('aria-live','polite'); g.append(chip);
      const est = el('button','','Estimation ');
      const val = () => Math.max(1,Math.min(99999,Math.round(i.value.trim() ? +i.value||0 : O.priceOf(b)))), /* champ vidé : on garde le prix, pas 1 € */ draw = () => { i.style.width = `${Math.max(2,Math.min(5,i.value.length || 4))*.93+.12}ch`; /* le € suit le dernier chiffre, et 5 chiffres tiennent */ const v = val(), n = v-c; chip.textContent = n>=0 ? `Bénéfice ${eur(n)}` : `Tu perds ${eur(-n)}`; const m = n<0 ? 0 : base ? (v > base*(1.12+.02*O.level(this.g.state)) ? 2 : v > base ? 1 : 0) : b.tested ? O.priceMood(this.g.state,b,v) : 0; if (m) chip.textContent += base ? m>1 ? ' · refus assuré' : ' · refus possible' : m>1 ? ' · personne ne paiera' : ' · cher'; /* un prix qui le fait partir s’affichait en vert */ chip.classList.toggle('bad',n<0 || m===2); chip.classList.toggle('warn',m===1); s.value = v; s.style.setProperty('--v',`${Math.max(0,Math.min(1,(v-c)/(max-c)))*100}%`); est.setAttribute('aria-pressed',v===x); };
      const set = v => { i.value = v; draw(); }, by = (t,l,d) => { const k = el('button','',t); k.type = 'button'; k.setAttribute('aria-label',l); k.onclick = () => set(Math.max(1,(d<0?Math.ceil(val()/10):Math.floor(val()/10))*10+d)); return k; };
      const w = el('div','setPrice'), amount = el('label','amount'); amount.append(i, el('span','','€')); w.append(by('−','Baisser de 10 €',-10), amount, by('+','Monter de 10 €',10));
      const marks = el('div','marks'), cost = el('p','','Coût '); cost.append(el('b','',eur(c))); est.type = 'button'; est.append(el('b','',eur(x))); est.onclick = () => set(x); marks.append(cost, est);
      i.oninput = () => { if (+i.value > 99999) i.value = 99999; if (+i.value < 0) i.value = -i.value; /* « -5 » restait affiché et proposait 1 € */ draw(); }; i.onchange = () => set(val()); /* le champ montre toujours le prix qui sera collé : ni 99999999, ni centimes */ s.oninput = () => set(Math.max(c,Math.min(max,Math.round(+s.value/5)*5))); draw();
      // Pas encore testé : il n'existe pas, c'est le montage qu'on négocie avec le client (les PC à étiqueter sont toujours testés)
      const [titre,valider] = b.tested ? ['Quel prix pour ce PC ?','Coller le post-it'] : ['Ton prix pour ce montage ?','Proposer'];
      this.open(titre, [w, g, s, marks], [[valider,() => { out = val(); }]], { kind:'pricing' });
      this.after = () => setTimeout(() => res(out));
      // Le clavier des champs ne remonte pas au jeu : Entrée valide, Échap ferme. Au curseur, les flèches vont de 5 en 5 € (un pas de 1 € était aussitôt ré-arrondi)
      i.onkeydown = s.onkeydown = e => { const k = e.target===s && { ArrowRight:5, ArrowUp:5, ArrowLeft:-5, ArrowDown:-5 }[e.key]; if (k) { e.preventDefault(); set(Math.max(c,Math.min(max,val()+k))); } else if (e.key==='Enter') { e.preventDefault(); $('talk').querySelector('.row .main').click(); } else if (e.key==='Escape') this.g.closePanel(); e.stopPropagation(); };
    });
  }
  // Découvert atteint : l'entreprise ferme, il ne reste qu'à recommencer
  broke() {
    const g = this.g, s = g.state; if (!s.broke) return;
    this.open('Faillite', [el('p','said',typo(`Ton découvert a dépassé ${eur(O.FLOOR)}. Le magasin ferme.`)), this.dl([['En caisse',eur(s.money)],['Jours tenus',`${s.broke}`],['PC vendus',`${s.stats.sold}`],['PC réparés',`${s.stats.fixed}`]],'well')], [['Nouvelle partie', () => g.restart()]], { kind:'broke', locked:true });
  }
  day(rec) {
    const g = this.g, s = g.state, net = rec.in-rec.out, n = O.level(s), next = O.STARS[n], head = el('p','net');
    head.append(el('b', net>0?'up':net<0?'down':'', `${net>0?'+':''}${eur(net)}`), el('span','','Résultat du jour'));
    this.open(`Fin du jour ${rec.day}`, [head, this.dl([['Entrées',eur(rec.in)],['Sorties',eur(rec.out)],...(rec.out>rec.rent+rec.wages && rec.rent+rec.wages?[['dont achats',eur(rec.out-rec.rent-rec.wages),'sub']]:[]),...(rec.rent?[['dont loyer',eur(rec.rent),'sub']]:[]),...(rec.wages?[['dont salaires',eur(rec.wages),'sub']]:[]),[s.money<0?'À découvert':'En caisse',eur(s.money)],['Réputation',`${n} étoile${n>1?'s':''}${next?`, encore ${next-s.rep} point${next-s.rep>1?'s':''}`:''}`],['Ton magasin',LEVEL_NAME[shopLevel(s)]]],'well'), ...(rec.late||[]).map(o => el('p','said',typo(`Le PC ${de(o.name)} n’était pas prêt à temps : ${eur(o.to)} au lieu de ${eur(o.from)}.`))), s.money<0 && !s.broke && el('p','said',typo(`Encore ${eur(s.money-O.FLOOR)} avant la faillite. Vends un PC ou répare-en un.`))], [[s.broke ? 'Continuer' : `Commencer le jour ${s.day}`]], { kind:'day' });
    const low = O.STARS[n-1]||0, dl = $('talk').querySelector('dl'); [...dl.children].forEach((e,i) => e.style.setProperty('--n',i>>1));
    if (next) { const bar = el('div','bar rep'), f = el('div'); f.style.width = `${Math.max(0,Math.min(1,(s.rep-low)/(next-low)))*100}%`; bar.append(f); [...dl.children].find(e => e.textContent==='Réputation')?.nextElementSibling.after(bar); } // sous sa ligne
    // le résultat compte jusqu'à sa valeur
    if (net && !globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches) { const b = head.firstChild, end = b.textContent, t0 = performance.now(), f = t => { const k = Math.max(0,Math.min(1,(t-t0-150)/850)); b.textContent = k<1 ? `${net>0?'+':''}${eur(Math.round(net*(1-Math.pow(1-k,3))))}` : end; if (k<1 && b.isConnected) requestAnimationFrame(f); }; f(t0); }
    this.after = () => { s.bilan = 0; g.garage.daylight(.1); g.goals(true); g.saveNow(); if (s.broke) setTimeout(() => this.broke()); }; // croix, Échap ou clic à côté : le jour suivant commence pareil
  }
}
