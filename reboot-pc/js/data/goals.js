// Objectifs : une seule étape à la fois, dans l'ordre. Logique pure (testée dans tests/goals.test.mjs).
// done reste vrai une fois l'étape passée (s.goals[id]). at montre où aller, sub donne l'avancement.
import { mille } from './money.js';
import { level, questFits, questShort } from '../shop/orders.js';
import { QUESTS } from './people.js';
import { cost } from '../assembly/rules.js';
import { DECOR } from './decor.js';
import { UPGRADES } from './upgrades.js';

// Sans importer Three : on reprend le constructeur de la position du joueur
const V = (g,x,y,z) => new g.player.pos.constructor(x,y,z);
const PC = g => V(g,.22,1.25,-3.16), BENCH = g => V(g,-1.05,1,-2.98), SHELF = g => V(g,4.12,1.15,-1.24), COUNTER = g => V(g,2.2,1.15,1.3), DOOR = g => V(g,-.6,1.2,3.5);
const made = s => (s.stats.built||0) > 0 || !!s.goals.shelf;
const stand = s => s.deco.find(d => DECOR[d.id]?.slots);
const shown = s => (s.win||[]).filter(Boolean).length + s.deco.filter(d => d.pc).length, JEWEL = 3000; // un PC de luxe : ses pièces coûtent au moins 3,000 €
const exposed = s => (s.win||[]).some(Boolean) || s.deco.some(d => d.pc);

// À qui sont les PC finis, et reste-t-il une place où en montrer un ?
const mine = s => s.shelf.some(b => b?.tested && !b.order), room = s => (s.use.front ? (s.win||[]).filter(b => !b).length : 0) + s.deco.filter(d => DECOR[d.id]?.pc && !d.pc).length;
// Travaux : ce qui manque d'abord (étoiles, puis argent), sinon le conseil. ids : la moins chère suffit
const low = ids => ids.map(id => UPGRADES[id]).reduce((a,b) => b.price < a.price ? b : a), lack = (s, ids) => { const U = low(ids); return level(s) < U.lvl ? 'stars' : s.money < U.price ? 'money' : null; };
const work = (ids, text) => s => { const k = s && lack(s,ids), U = low(ids); return k==='stars' ? `Il te faut ${U.lvl} étoiles : des clients contents t’en donnent.` : k==='money' ? `Il te manque ${mille(U.price-s.money)} € : vends et répare des PC.` : text; };
const workAt = ids => g => lack(g.state,ids) ? null : PC(g);
const PAINT = Object.keys(UPGRADES).filter(id => /^(wall|floor)_/.test(id));

// hint : phrase, ou fonction de la partie quand le conseil change en route (boîtier déjà dans les bras)
const goal = (id, text, hint, done, at, sub=() => null) => { let seen; return { id, text, get hint() { return typeof hint==='function' ? hint(seen) : hint; }, done:(s,R) => { seen = s; return !!s.goals[id] || !!s.deja?.[id] || !!done(s,R); }, at, sub }; };

// Conseil du premier montage : la pièce suivante
const NEXT = { motherboard:'La carte mère d’abord : presque tout se branche dessus.', cpu:'Au tour du processeur.', cooler:'Mets la pâte, puis le refroidisseur.', ram:'Au tour de la mémoire.', ssd:'Au tour du SSD.', psu:'Au tour de l’alimentation.', gpu:'Au tour de la carte graphique.', fan:'Il reste le ventilateur.' };

// Quêtes d'après 5 étoiles : le conseil dit si le client est déjà passé, s'il arrive, ou s'il manque de l'argent
const hardGoal = (id, text, tip) => { const n = QUESTS.find(q => q.id===id).n, mine = s => s.orders.find(o => questFits(s,id,o));
  return goal(id, text, s => { if (!s) return tip; const o = mine(s), miss = questShort(s,id); return o ? o.state==='ready' ? `Son ${id.startsWith('lap') ? 'portable' : 'PC'} est prêt : ${o.name} va repasser le chercher.` : tip : miss && !s.today?.list?.some(v => v.fault===id) ? `Il te manque ${mille(miss)} € pour ses pièces : vends un PC.` : s.today?.list?.some(v => v.fault===id) ? `Un client l’apporte aujourd’hui. ${tip}` : `Un client l’apportera demain. ${tip}`; },
    s => (s.stats[id]||0) >= n, g => { const s = g.state, o = mine(s); return !o || o.state==='ready' ? null : [s.build,s.held].some(b => b?.order===o.id) ? BENCH(g) : s.shelf.some(b => b?.order===o.id) ? SHELF(g) : s.counter?.order===o.id ? COUNTER(g) : null; }, n>1 ? s => ({ done:Math.min(n,s.stats[id]||0), total:n }) : undefined); };

// Réussis en avance, ils restent acquis : un PC exposé puis vendu, un PC de luxe sorti des 5 dernières ventes, 3 étoiles perdues depuis
const HELD = ['stand','expo','stars','hire','salle','bijou','crown'];
export const early = (s,R) => { for (const g of GOALS) if (HELD.includes(g.id) && !s.goals[g.id] && !s.deja?.[g.id] && g.done(s,R)) (s.deja ??= {})[g.id] = 1; };

export const GOALS = [
  goal('power', 'Remets le courant', 'Le disjoncteur est sur le mur de droite, près de la porte.',
    s => s.power, g => g.garage.fusePos),
  goal('door', 'Ouvre le rideau du garage', s => s?.held ? 'Pose d’abord le boîtier sur l’établi : il faut tes deux mains.' : 'Sans porte ouverte, aucun client n’entre.',
    s => s.door || made(s), g => g.state.held ? BENCH(g) : DOOR(g)),
  goal('case', 'Prends un boîtier et pose-le sur l’établi', s => s?.held ? 'Pose-le sur l’établi.' : 'Les boîtiers neufs sont sur la palette en bois. Suis le point bleu.',
    s => s.build || made(s), g => g.state.held ? BENCH(g) : V(g,-3.95,.45,.56)),
  goal('build', 'Monte le PC', s => { const b = s?.build; if (!b && s?.held) return 'Pose-le sur l’établi.'; const k = Object.keys(NEXT).find(k => !b?.parts[k]); return k ? NEXT[k] : 'Il reste des vis à serrer ou des câbles à brancher.'; },
    (s,R) => made(s) || s.stats.tests > 0 || (s.build && R && R.progress(s.build).done === R.progress(s.build).total), BENCH,
    (s,R) => s.build && R ? R.progress(s.build) : null),
  goal('test', 'Allume le PC et passe le test', 'Un PC qui ne démarre pas te dit ce qui cloche. Lis le symptôme.',
    s => s.build?.tested || made(s), BENCH),
  goal('shelf', 'Range le PC sur l’étagère', 'Elle est à droite, sous le panneau bleu. Un PC avec un prix y est en vente.',
    s => s.shelf.some(Boolean) || made(s), g => g.state.held ? SHELF(g) : BENCH(g)),
  goal('sell', 'Vends le PC au comptoir', s => !s || mine(s) || s.held?.tested || s.counter || !s.build || exposed(s) ? 'Attends qu’un client entre, puis apporte-lui le PC.' : 'Il te faut un PC fini et testé sur l’étagère.',
    s => s.stats.sold > 0, g => { const s = g.state; return mine(s) || s.held || s.counter || !s.build || exposed(s) ? COUNTER(g) : BENCH(g); }),
  goal('fix', 'Répare le PC d’un client', s => { const o = s?.orders.find(o => o.state==='ready'); return o ? `Son PC est prêt : ${o.name} va repasser le chercher.` : 'Un client va l’apporter au comptoir. Teste d’abord : la panne se voit à l’allumage.'; },
    s => s.stats.fixed > 0, COUNTER),
  goal('clean', 'Fais le grand nettoyage', work(['clean'],'Les travaux se commandent sur l’ordinateur de l’établi.'),
    s => s.up.clean, workAt(['clean'])),
  goal('vitrine', 'Installe une vraie vitrine', work(['vitrine'],'Une vitrine attire plus de monde. Garde de quoi payer le loyer.'),
    s => s.up.vitrine, workAt(['vitrine'])),
  goal('order', 'Livre ta première commande', s => { const L = s?.orders.filter(o => o.kind==='build') || [], o = L.find(o => o.state==='ready'), j = L.find(o => o.job); return o ? `Son PC est prêt : ${o.name} va repasser le chercher.` : j ? `Ton technicien monte le PC. ${j.name} repassera le chercher.` : 'Accepte une demande au comptoir et respecte chaque ligne.'; },
    s => s.stats.orders > 0, COUNTER),
  goal('stand', 'Pose un présentoir et vends 3 accessoires', s => { const d = s && stand(s); return !d ? 'Choisis un présentoir sur l’ordinateur, dans Meubles.' : d.items?.some(Boolean) ? 'Les clients se servent, puis paient au comptoir.' : 'Achète des accessoires, ouvre le carton, puis remplis le présentoir.'; },
    s => stand(s) && s.stats.goods >= 3, g => { const d = stand(g.state); return d ? V(g,d.x,1,d.z) : PC(g); },
    s => stand(s) ? { done:Math.min(3,s.stats.goods), total:3 } : null),
  goal('paint', 'Refais les murs ou le sol', work(PAINT,'Une peinture ne coûte pas cher et change tout.'),
    s => Object.keys(s.up).some(k => k.startsWith('wall_') || k.startsWith('floor_')), workAt(PAINT)),
  goal('expo', 'Expose un PC fini', s => !s || s.held ? 'Sur la banquette de la vitrine ou sur une table d’exposition.' : mine(s) ? 'Prends un PC de l’étagère, puis pose-le en vitrine ou sur une table.' : s.build?.tested && !s.build.order ? 'Ton PC est sur l’établi : range-le, puis expose-le.' : 'Monte et teste un PC pour toi, sans commande.',
    exposed, g => { if (!g.state.held) return mine(g.state) ? SHELF(g) : BENCH(g); const d = g.state.deco.find(d => DECOR[d.id]?.pc); return d ? V(g,d.x,.95,d.z) : g.state.use.front ? V(g,2.6,.7,3.1) : PC(g); }),
  goal('stars', 'Atteins 3 étoiles', 'Un PC frais et sans poussière plaît plus : l’écran de test te le dit.',
    s => level(s) >= 3, () => null, s => ({ done:Math.min(3,level(s)), total:3 })),
  goal('hire', 'Embauche quelqu’un', s => s && level(s) < 2 ? 'Il te faut 2 étoiles pour embaucher : des clients contents t’en donnent.' : 'Les salaires sont payés chaque soir. Vérifie ta caisse avant.',
    s => s.team.length > 0, PC),
  goal('showroom', 'Ouvre le showroom', work(['showroom'],'La deuxième salle donne de la place pour tes plus beaux PC.'),
    s => s.up.showroom, workAt(['showroom'])),
  goal('salle', 'Expose 4 PC en même temps', s => !s || !room(s) ? 'Il te faut une table d’exposition de plus : regarde dans Meubles.' : mine(s) ? 'Il reste une place libre : expose un PC de l’étagère.' : 'Il reste une place libre : monte un PC de plus.',
    s => shown(s) >= 4, g => !room(g.state) ? PC(g) : mine(g.state) ? SHELF(g) : BENCH(g), s => ({ done:Math.min(4,shown(s)), total:4 })),
  goal('bijou', 'Vends un PC de luxe', 'Au moins 3,000 € de pièces : sur commande, ou exposé dans ta salle.',
    s => s.sold.some(x => cost(x.build) >= JEWEL), () => null),
  goal('luxe', 'Offre-toi la devanture de luxe', work(['luxe'],'Tu peux te l’offrir : elle est dans Travaux, sur l’ordinateur.'),
    s => s.up.luxe, workAt(['luxe'])),
  goal('crown', 'Atteins 5 étoiles', 'Un PC frais, avec du courant en réserve et sans poussière, fait parler de toi.',
    s => level(s) >= 5, () => null, s => ({ done:Math.min(5,level(s)), total:5 })),
  // Après 5 étoiles : cinq quêtes de portables, puis deux PC fixes, de plus en plus durs
  hardGoal('lapduo', 'Répare 2 portables à deux pannes', 'La seconde se cache : refais le test.'),
  hardGoal('laphot', 'Rends 3 portables urgents à temps', 'Il doit être prêt avant la fermeture.'),
  hardGoal('lapmax', 'Booste un portable à fond', 'Il lui faut 32 Go de mémoire et un SSD de 2 To.'),
  hardGoal('lapruin', 'Sauve le portable du chantier', 'Cinq pannes, et son SSD doit rester dedans.'),
  hardGoal('lapchamp', 'Prépare le portable de la finale', 'Tout pour ce soir : deux pannes, 32 Go et 2 To.'),
  hardGoal('pcmess', 'Rattrape le PC monté de travers', 'Presque tout est mal fixé, et une pièce ne va pas dans un si petit boîtier.'),
  hardGoal('pclast', 'Dompte le PC impossible', 'Ses pièces ne vont pas ensemble : lis chaque fiche avant d’acheter.'),
  // Dernière étape sans fin : un palier de ventes après l'autre
  { id:'legend', get text() { return this.rank ? `Légende, niveau ${this.rank+1}` : 'Fais de ton magasin une légende'; }, hint:'Décore, expose, vends : c’est chez toi.', done:() => false, at:() => null,
    sub(s) { this.rank = Math.floor((s.stats.sold||0)/10); return { done:(s.stats.sold||0)%10, total:10 }; } }, // un niveau toutes les 10 ventes
];
// Numéro d'une quête, comme sur la carte en haut de l'écran
export const questNo = id => GOALS.findIndex(g => g.id===id)+1;
