// Clients : prénoms, caractères et phrases. Aucun texte ne donne la panne.
import { CATALOG } from './catalog.js';
// « de Karim », « d’Antoine »
export const petit = t => /^.[A-Z]/.test(t) ? t : t[0].toLowerCase()+t.slice(1); // dans une phrase : « affiche GX », « SSD de 1 To »
export const de = n => /^[aeiouhéèêâîôû]/i.test(n) ? `d’${n}` : `de ${n}`; // « d’Hugo », mais « de Yanis », « de Yasmine »
// Humeur d'une phrase : elle donne le geste (mains, tête, pas), jamais les règles
export const moodOf = t => /trop cher|trop, |de mon budget|Tu rêves|Tant pis|Dommage|Non\b|pas plus(?! loin)/i.test(t) ? 'fache' : /merci|super|parfait|content|bonne journée|allure|pas mal|propre, chez|reviendrai|D’accord/i.test(t) ? 'content' : /\?/.test(t) ? 'demande' : null;
// Qui est ce client ? Son « look » choisit un corps ; son prénom suit. LOOKS_N visages sont préparés au chargement.
export const LOOKS_N = 16, CAST = ['m06','f12','m07','f14','m17','m04'];
export const castOf = look => CAST[(Math.abs(Math.trunc(look))%LOOKS_N||0)%CAST.length] /* un numéro abîmé donne quand même quelqu'un */, isWoman = look => castOf(look)[0]==='f';
export const NAMES = { f:['Inès','Camille','Sarah','Léa','Nadia','Julie','Yasmine','Claire','Lina','Sophie','Amel','Manon'], m:['Karim','Lucas','Hugo','Yanis','Marc','Théo','Bilal','Antoine','Mehdi','Paul','Rayan','Olivier','Samir','Gilles','Adem','Nathan'] };
export const TEMPLATES = [ // commandes de PC
  { id:'student', lvl:1, w:3, need:{ fps:75 }, ref:['zenix_h3','azuro_b660','intrel_i5','calme_slim','kingstar_d4','kingstar_500','calme_450','amdor_76','zenix_f120'], margin:.2, say:['Je veux jouer avec mes amis, mais j’ai un petit budget.','C’est pour mes études. Et pour jouer un peu, aussi.'] },
  { id:'office', lvl:1, w:2, need:{ gb:16, ssd:1000 }, ref:['zenix_h3','azuro_b660','intrel_i5','calme_slim','kingstar_d4','sumsang_1t','calme_450','amdor_76','zenix_f120'], margin:.2, say:['Je travaille de chez moi. J’ai beaucoup de dossiers à garder.'] },
  { id:'gamer', lvl:1, w:3, need:{ fps:130 }, ref:['zenix_h5','azuro_b650','amdor_r5','calme_tower','kingstar_d5','sumsang_1t','corsaro_750','amdor_78','zenix_f120'], margin:.19, say:['Je veux que ce soit fluide. Très fluide.','Mon ancien PC rame. Je veux passer au niveau au-dessus.'] },
  { id:'streamer', lvl:2, w:2, need:{ fps:90, gb:32 }, ref:['nordik_pin','azuro_b650','amdor_r7','calme_tower','corsaro_d5','sumsang_1t','corsaro_750','nvidor_60','zenix_f120'], margin:.2, say:['Je joue et je diffuse en direct en même temps.'] },
  { id:'creator', lvl:2, w:2, need:{ gb:32, ssd:2000, cores:8 }, ref:['nordik_pin','azuro_z790','intrel_i7','calme_tower','corsaro_d5','sumsang_2t','corsaro_750','nvidor_60','zenix_f120'], margin:.2, say:['Je monte des vidéos toute la journée. Les fichiers sont énormes.'] },
  { id:'brand', lvl:2, w:2, need:{ fps:85, gpuBrand:'Nvidor' }, ref:['zenix_h5','azuro_b650','amdor_r5','calme_tower','kingstar_d5','sumsang_1t','corsaro_750','nvidor_60','zenix_f120'], margin:.2, say:['Je veux une Nvidor. Pas une autre marque.'] },
  { id:'style', lvl:3, w:2, need:{ fps:130, case:'zenix_x9', liquid:true }, ref:['zenix_x9','azuro_b650','amdor_r7','corsaro_h240','corsaro_d5','sumsang_1t','corsaro_750','amdor_78','zenix_f120'], margin:.21, say:['Il doit être blanc, avec un refroidissement liquide. Je le pose sur mon bureau.'] },
  // PC d'exception : rares, chers, pour les magasins réputés (3 étoiles et plus)
  { id:'aquarium', lvl:3, w:.5, need:{ case:'zenix_pano_w', coolant:'glacia_ice', fps:240 }, ref:['zenix_pano_w','azuro_x870','amdor_r7x3d','glacia_ice','corsaro_d5x','sumsang_2t','corsaro_1000','nvidor_80i','glacia_halo'], margin:.14, say:['Je veux un aquarium. Sans les poissons, mais avec de l’eau bleue.','Blanc, vitré, et un liquide bleu glacier. Mon chat doit être jaloux.'] },
  { id:'lingot', lvl:4, w:.5, need:{ case:'vertex_orla', loop:true, gb:64, fps:400 }, ref:['vertex_orla','azuro_x870','amdor_r9','glacia_orange','corsaro_d5x','sumsang_4t','corsaro_1200','nvidor_59','glacia_lcd'], margin:.13, say:['Du noir, de l’or, et zéro discrétion. Comme moi.','Je veux qu’on croie que j’ai braqué une banque. Une banque d’ordinateurs.'] },
  { id:'demon', lvl:5, w:.5, need:{ case:'vertex_prisme', coolant:'glacia_red', fps:400 }, ref:['vertex_prisme','azuro_z890','intrel_i9','glacia_red','corsaro_d5x','sumsang_4t','corsaro_1600','nvidor_59','glacia_halo'], margin:.13, say:['Une tour ouverte, du rouge rubis. Elle doit faire peur à mon ancien PC.','Je veux un PC qui a l’air d’un moteur de course. Et qui en fait le bruit, presque.'] },
  { id:'elite', lvl:4, w:1, need:{ fps:230, gb:32, ssd:2000 }, ref:['zenix_x9','azuro_b650','amdor_r7','corsaro_h240','corsaro_d5','sumsang_2t','corsaro_1000','nvidor_90','zenix_f120'], margin:.18, say:['Je veux le meilleur, et je sais ce que ça coûte.'] },
];
export const NEED_TEXT = { fps:v => `Au moins ${v} images/s en jeu`, gb:v => `${v} Go de mémoire ou plus`, ssd:v => `SSD de ${v>=1000?`${v/1000} To`:`${v} Go`} ou plus`, cores:v => `Processeur ${v} cœurs ou plus`, gpuBrand:v => `Carte graphique ${v}`, case:v => v==='zenix_x9' ? 'Boîtier X9 Cristal blanc' : `Boîtier ${CATALOG[v].brand} ${CATALOG[v].name}`, liquid:() => 'Refroidissement liquide', loop:() => 'Watercooling sur mesure', coolant:v => `Watercooling ${CATALOG[v].name.replace('Custom ','')}` };
// Pannes : ce que dit le client (un symptôme, jamais la cause)
// Pannes des PC portables, à partir de 5 étoiles
export const LAPFAULTS = [
  { id:'lapram', labor:110, say:'Il est tombé de mon sac. Depuis, il bipe et l’écran reste noir.' },
  { id:'lapbadram', labor:115, say:'Il bipe trois fois et rien ne s’affiche.' },
  { id:'lapbat', labor:120, say:'Dès que j’enlève le chargeur, il s’éteint d’un coup.' },
  { id:'lapssd', labor:125, say:'Il me dit qu’il ne trouve plus son disque.' },
  { id:'lapdust', labor:115, say:'Il souffle comme un avion et il me brûle les genoux.' },
  { id:'lappaste', labor:135, say:'Il s’éteint tout seul après quelques secondes.' },
  { id:'lapmb', labor:190, say:'Il est mort d’un coup. Même avec le chargeur, rien ne s’allume.' },
  { id:'lapgpu', labor:150, say:'Des carrés de toutes les couleurs dansent sur l’écran dès que je joue.' },
  { id:'lapfan', labor:135, say:'Il est brûlant, et je n’entends plus le ventilateur.' },
];
// Portables difficiles, apportés par les quêtes (un par quête). ids : les pièces à prévoir ; rep : réputation gagnée en plus
export const LAPHARD = [
  { id:'lapduo', labor:210, rep:8, ids:[], say:'Un autre magasin l’a déjà réparé, et c’est pire qu’avant. Il a deux pannes.' },
  { id:'lapmax', labor:170, rep:12, ids:['cors_so32','sumsang_2t'], want:{ gb:32, ssd:2000 }, say:'Il marche, mais il est trop petit pour mon travail. Je veux 32 Go de mémoire et 2 To.' },
  { id:'lapruin', labor:340, rep:25, ids:['azuro_bat','calme_lap'], keep:'ssd', say:'Il a passé l’hiver sur un chantier et plus rien ne marche. Mes photos sont dedans : garde mon disque.' },
  { id:'lapchamp', labor:300, rep:40, ids:['azuro_bat','calme_lap','cors_so32','sumsang_2t'], want:{ gb:32, ssd:2000 }, urgent:true, say:'Je joue la finale ce soir et il me lâche ! Répare-le, avec 32 Go de mémoire et 2 To.' },
];
// Les deux PC fixes les plus durs, après les portables : tout est mal fixé, en panne ou incompatible. ref : ses pièces ; bad : ce que breakIt abîme ; off : pièces jamais vissées
export const PCHARD = [
  { id:'pcmess', labor:240, rep:45, ids:['calme_450','intrel_i5'], ref:['zenix_h3','azuro_b660','intrel_i7','calme_slim','kingstar_d4','sumsang_1t','calme_450','amdor_76','zenix_f120'], bad:['badpsu','front','ramloose','gpuloose','paste','fanoff'], off:['motherboard','ssd','gpu'], say:'Je l’ai monté sans aide ni mode d’emploi. Rien ne tient, rien ne marche. Et je veux garder ce petit boîtier.' },
  { id:'pclast', labor:340, rep:60, ids:['corsaro_d4','kingstar_500','calme_tower','corsaro_750','nvidor_80'], ref:['zenix_h5','azuro_b660','intrel_i7','calme_slim','corsaro_d4','kingstar_500','calme_450','amdor_78','zenix_f120'], swap:{ ram:'corsaro_d5' }, bad:['ramloose','paste','badssd','eps','fanoff'], off:['psu','gpu'], want:{ gb:32, fps:180 }, say:'J’ai acheté des pièces au hasard sur Internet, et elles ne vont pas ensemble. Je veux 32 Go de mémoire et 180 images/s, dans ce boîtier.' },
];
// Les 7 quêtes d'après 5 étoiles, dans l'ordre : combien il en faut. laphot : n'importe quelle panne, mais rendu avant la fermeture
export const QUESTS = [{ id:'lapduo', n:2 },{ id:'laphot', n:3 },{ id:'lapmax', n:1 },{ id:'lapruin', n:1 },{ id:'lapchamp', n:1 },{ id:'pcmess', n:1 },{ id:'pclast', n:1 }];
export const FAULTS = [
  { id:'ramloose', lvl:1, labor:55, say:'Je l’ai transporté en voiture. Depuis, il bipe et l’écran reste noir.' },
  { id:'gpuloose', lvl:1, labor:55, say:'Il s’allume, mais l’écran ne montre rien.' },
  { id:'eps', lvl:1, labor:55, say:'Mon cousin a voulu nettoyer dedans. Depuis, écran noir.' },
  { id:'pcie', lvl:1, labor:55, say:'Les ventilateurs tournent, mais je n’ai pas d’image.' },
  { id:'dust', lvl:1, labor:65, say:'Il souffle très fort et mes jeux ralentissent.' },
  { id:'fanoff', lvl:1, labor:55, say:'Au bout de dix minutes de jeu, tout ralentit.' },
  { id:'rgb', lvl:1, labor:45, say:'Il marche bien, mais les lumières ne s’allument plus.' },
  { id:'paste', lvl:2, labor:85, say:'Il s’éteint tout seul après quelques secondes.' },
  { id:'badssd', lvl:2, labor:75, say:'Il affiche un message bleu et ne va pas plus loin.' },
  { id:'os', lvl:2, labor:70, say:'Il démarre, puis un écran d’erreur revient toujours.' },
  { id:'badram', lvl:2, labor:75, say:'Il bipe sans arrêt. J’ai déjà tout rebranché.' },
  { id:'badpsu', lvl:3, labor:85, say:'Il est mort. Plus aucun voyant.' },
  { id:'badgpu', lvl:3, labor:95, say:'Je vois des carrés de couleur partout pendant mes jeux.' },
  { id:'weakpsu', lvl:3, labor:85, say:'J’ai changé la carte graphique. Il s’éteint dès que je joue.' },
];
