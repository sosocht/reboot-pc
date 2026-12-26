// Explications de la vue rapprochée : une phrase simple par repère. Même ordre que points() dans assembly/models.js.
export const EXPLAIN = {
  case:['La vitre laisse voir l’intérieur. Deux vis et elle s’enlève.','L’air frais entre par ces trous. S’ils sont bouchés, le PC chauffe.','Le bouton envoie un signal à la carte mère grâce à un petit câble.','Les cartes se fixent ici, prises tournées vers l’arrière.'],
  motherboard:['La place du processeur. Il doit avoir le même socket que la carte.','On y clipse la mémoire. DDR4 et DDR5 ne se mélangent pas.','La longue fente où se met la carte graphique.','Le SSD se glisse ici, à plat, avec une seule vis.','Le plus gros câble de l’alim : il donne du courant à toute la carte.','Le chef d’orchestre entre les disques, l’USB et le processeur.','Ici on branche clavier, souris, internet et casque.'],
  cpu:['La puce est dessous. Ce métal évacue la chaleur vers le ventirad.','Ne les touche pas : une trace de doigt peut créer une panne.'],
  tower:['Elle se pose sur le processeur, avec un peu de pâte entre les deux.','Plus il y a de métal dans l’air, plus ça refroidit vite.','Il souffle dans le métal. Sans lui, le processeur surchauffe.','Un peu de liquide dedans monte la chaleur jusqu’aux ailettes.'],
  slim:['Elle touche le processeur, avec de la pâte entre les deux.','Ce petit radiateur suffit pour un processeur pas trop puissant.','Il souffle vers le bas pour refroidir les ailettes.'],
  loop:['Le liquide prend ici la chaleur du processeur, sous un couvercle transparent.','Il garde le liquide et la pompe le fait circuler. On voit tout.','Des tubes rigides coupés sur mesure, serrés par des raccords en métal.','Le liquide y refroidit, sous trois ventilateurs.'],
  aio:['Le liquide prend ici la chaleur du processeur. La pompe est dedans.','Un tuyau emmène le liquide chaud, l’autre le ramène froid.','Le liquide y refroidit. Il faut de la place en haut du boîtier.','Ils soufflent à travers le radiateur.'],
  ram:['Ils relient la barrette à la carte mère. Enfonce-les bien.','L’encoche t’empêche de la mettre à l’envers.','Il refroidit les puces. La RAM s’efface quand tu éteins.'],
  ssd:['Le système, tes jeux et tes photos restent là, même sans courant.','Il envoie les données à la carte mère. L’encoche donne le sens.','Une seule vis tient le SSD bien à plat.'],
  psu:['Le courant du mur arrive ici.','Sur 0, tout est coupé. Fais-le avant de démonter.','Chaque pièce gourmande a sa prise. Branche seulement l’utile.','Le maximum qu’elle donne. Garde 10 % de marge.','Il refroidit l’alimentation.'],
  gpu:['Ils refroidissent la puce, la pièce qui chauffe le plus en jeu.','L’écran se branche ici, pas sur la carte mère.','Ces contacts dorés se clipsent dans la longue fente.','Sans ce câble, l’écran reste noir.','Elle rend la carte solide et la protège.'],
  lmb:['Il fait les calculs. Il ne se change pas seul : il part avec la carte.','La barrette y entre de biais, puis se couche.','Le SSD se glisse ici, à plat, avec une seule vis.','Elle capte Internet grâce à deux petits fils, les antennes.','Débranche toujours la batterie avant de toucher à la carte.'],
  lbat:['Elle garde le courant dedans. Le portable marche alors sans chargeur.','Débranche-la toujours en premier : elle alimente tout.','Une batterie qui bouge finit par s’abîmer.'],
  lfan:['Il aspire l’air par-dessous et le souffle vers l’arrière.','Un peu de liquide dedans porte la chaleur jusqu’aux ailettes.','La poussière se coince là, et le portable chauffe.','Avec de la pâte thermique entre les deux, comme dans un gros PC.'],
  lgpu:['Elle calcule les images. La plaque de métal emmène sa chaleur.','Elle garde les images prêtes à afficher.','Elle s’enfonce là, puis deux vis la tiennent.'],
  lram:['Ils entrent dans le support, de biais, puis la barrette se couche.','L’encoche t’empêche de la mettre à l’envers.','Même travail que la grande barrette, deux fois plus courte.'],
  fan:['Les pales prennent l’air d’un côté et le poussent de l’autre.','Il tourne grâce au petit câble branché sur la carte mère.','L’air chaud sort ici. À l’arrière, on pousse toujours dehors.'],
};
// Textes propres à un modèle : façade du boîtier, alimentation aux câbles fixes
const FRONT = { mini:'Le métal est plein devant : l’air passe par ces fentes, sur les côtés.' }; // les façades vitrées ou ouvertes : FRONT dans ui/inspect.js
export function whyOf(p) {
  const w = [...(EXPLAIN[p.slot==='cooler' ? p.kind : p.slot] || [])];
  if (p.slot==='case' && FRONT[p.look]) w[1] = FRONT[p.look];
  if (p.slot==='psu' && p.watts<750) w[2] = 'Les câbles restent accrochés. Range ceux qui ne servent pas.';
  return w;
}
const n = x => x.toLocaleString('fr-FR');
// Caractéristiques d'une pièce : [nom, valeur, précision au survol]. Les valeurs manquantes sont ignorées.
export function facts(p) {
  const liquid = p.kind==='aio' || p.kind==='loop';
  const list = ({
    case:() => [['Carte graphique',p.maxGpu&&`${p.maxGpu} mm max`,'Une carte plus longue ne rentre pas.'],['Ventirad',p.maxCooler&&`${p.maxCooler} mm max`,'Plus haut, la vitre ne ferme plus.'],['Radiateur liquide',p.rad?`${p.rad} mm`:'Pas de place',p.rad?'Un refroidissement liquide peut se fixer en haut.':'Prends un ventirad à air.']],
    motherboard:() => [['Socket',p.socket,`Prends un processeur ${p.socket}.`],['Mémoire',p.ram,`Prends des barrettes ${p.ram}.`],['Inclus','Son, réseau, USB','Pas besoin de carte en plus.']],
    cpu:() => [['Socket',p.socket,`Il faut une carte mère ${p.socket}.`],['Cœurs',p.cores&&`${p.cores}`,'Plus de cœurs, plus de tâches en même temps.'],['Chaleur',p.tdp&&`${p.tdp} W`,'Le ventirad doit suivre.']],
    cooler:() => [['Refroidit',p.cools&&`${p.cools} W max`,'Compare avec la chaleur du processeur.'],liquid?['Radiateur',`${p.rad||240} mm`,'Le boîtier doit avoir la place en haut.']:['Hauteur',p.height&&`${p.height} mm`,'Compare avec la limite du boîtier.'],['Type',liquid?'Liquide':'Air','']],
    ram:() => [['Type',p.ram,`Il faut une carte mère ${p.ram}.`],['Capacité',p.gb&&`${p.gb} Go`,p.gb>=32?'À l’aise pour jouer et monter des vidéos.':'Suffisant pour jouer et travailler.'],['Barrettes','2','']],
    ssd:() => [['Capacité',p.gb&&(p.gb>=1000?`${p.gb/1000} To`:`${p.gb} Go`),''],['Gros jeux',p.gb&&`environ ${Math.round(p.gb/80)}`,''],['Format','M.2','Sur la carte mère, sans câble.']],
    psu:() => [['Puissance',p.watts&&`${n(p.watts)} W`,''],['Conseillé',p.watts&&`jusqu’à ${n(Math.round(p.watts*.9))} W`,'La marge évite les coupures en jeu.'],['Câbles',p.watts>=750?'Modulaires':'Fixes','']],
    gpu:() => [['Longueur',p.length&&`${p.length} mm`,'Compare avec la limite du boîtier.'],['Consommation',p.watts&&`${p.watts} W`,'Vérifie que l’alimentation suit.'],['En jeu',p.fps&&`${p.fps} images/s`,'Plus il y en a, plus c’est fluide.'],['Ventilateurs',p.fans&&`${p.fans}`,'']],
    laptop:() => [['Écran','15 pouces',''],['Pièces à monter','6','Carte mère, carte graphique, mémoire, SSD, ventilateur et batterie.'],['Processeur','Soudé','Il se change avec la carte mère.']],
    lmb:() => [['Processeur','Soudé','Il est vendu avec la carte.'],['Mémoire','SO-DIMM','La petite barrette des portables.'],['Pour','Portable','']],
    lbat:() => [['Réserve',`${p.wh} Wh`,'Plus il y en a, plus il tient sans chargeur.'],['Pour','Portable','']],
    lfan:() => [['Refroidit','45 W','Assez pour un processeur de portable.'],['Pour','Portable','']],
    lgpu:() => [['En jeu',`${p.fps} images/s`,'Plus il y en a, plus c’est fluide.'],['Consommation',`${p.watts} W`,''],['Pour','Portable','']],
    lram:() => [['Capacité',`${p.gb} Go`,''],['Format','SO-DIMM','Trop courte pour un gros PC.']],
    fan:() => [['Taille','120 mm','La taille standard à l’arrière.'],['Rôle','Sort l’air chaud',''],['Style',p.style==='screen'?'Écran au centre':p.style==='halo'?'Double anneau':'Lumières RGB','Il faut brancher le petit câble.']],
  })[p.slot]?.() || [];
  return list.filter(x => x[1]);
}
