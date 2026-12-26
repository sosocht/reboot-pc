// Catalogue de composants. Pour ajouter une pièce : une entrée ici suffit.
// Marques fictives volontaires (pas de logos réels).
export const CATALOG = {
  zenix_h5: { slot:'case', brand:'Zenix', name:'Flux 5', buy:79, sell:99, spec:['Moyen tour','Carte graphique 320 mm max'], maxGpu:320, maxCooler:165, rad:240, look:'black' },
  zenix_h3: { slot:'case', brand:'Zenix', name:'Flux 3 Mini', buy:49, sell:65, spec:['Compact','Carte graphique 260 mm max'], maxGpu:260, maxCooler:130, rad:0, look:'mini' },
  nordik_pin: { slot:'case', brand:'Nordik', name:'Pin 40', buy:129, sell:159, spec:['Façade en bois','Carte graphique 320 mm max'], maxGpu:320, maxCooler:165, rad:240, look:'wood' },
  zenix_x9: { slot:'case', brand:'Zenix', name:'X9 Cristal', buy:189, sell:235, spec:['Blanc','Carte graphique 400 mm max'], maxGpu:400, maxCooler:170, rad:240, look:'white' },

  azuro_b650: { slot:'motherboard', brand:'Azuro', name:'B650 Prime', buy:139, sell:169, spec:['Socket AM5','Mémoire DDR5'], socket:'AM5', ram:'DDR5', tint:'#14181c' },
  azuro_b660: { slot:'motherboard', brand:'Azuro', name:'B660 Classic', buy:104, sell:129, spec:['Socket LGA1700','Mémoire DDR4'], socket:'LGA1700', ram:'DDR4', tint:'#10261f' },
  azuro_z790: { slot:'motherboard', brand:'Azuro', name:'Z790 Élite', buy:229, sell:275, spec:['Socket LGA1700','Mémoire DDR5'], socket:'LGA1700', ram:'DDR5', tint:'#1a1620' },

  amdor_r5: { slot:'cpu', brand:'Amdor', name:'R5 7600', buy:179, sell:209, spec:['Socket AM5','6 cœurs','65 W'], socket:'AM5', cores:6, tdp:65, perf:1.0 },
  amdor_r7: { slot:'cpu', brand:'Amdor', name:'R7 7800X', buy:359, sell:409, spec:['Socket AM5','8 cœurs','120 W'], socket:'AM5', cores:8, tdp:120, perf:1.2 },
  intrel_i5: { slot:'cpu', brand:'Intrel', name:'Core 5 12400', buy:139, sell:165, spec:['Socket LGA1700','6 cœurs','65 W'], socket:'LGA1700', cores:6, tdp:65, perf:.92 },
  intrel_i7: { slot:'cpu', brand:'Intrel', name:'Core 7 12700K', buy:249, sell:289, spec:['Socket LGA1700','12 cœurs','125 W'], socket:'LGA1700', cores:12, tdp:125, perf:1.12 },

  calme_slim: { slot:'cooler', brand:'Calme!', name:'Slim 90', buy:24, sell:32, spec:['Compact','Jusqu’à 80 W'], cools:80, height:60, kind:'slim' },
  calme_tower: { slot:'cooler', brand:'Calme!', name:'Rock Tour 4', buy:49, sell:65, spec:['Grande tour','Jusqu’à 180 W'], cools:180, height:155, kind:'tower' },
  corsaro_h240: { slot:'cooler', brand:'Corsaro', name:'Hydro 240', buy:109, sell:139, spec:['Liquide','Jusqu’à 260 W'], cools:260, height:55, kind:'aio' },

  corsaro_d5: { slot:'ram', brand:'Corsaro', name:'Vengia 2×16 Go', buy:99, sell:119, spec:['DDR5','32 Go'], ram:'DDR5', gb:32, color:'#1b1d22' },
  kingstar_d5: { slot:'ram', brand:'Kingstar', name:'Furia 2×8 Go', buy:59, sell:75, spec:['DDR5','16 Go'], ram:'DDR5', gb:16, color:'#7a1720' },
  corsaro_d4: { slot:'ram', brand:'Corsaro', name:'Vengia 2×16 Go', buy:75, sell:92, spec:['DDR4','32 Go'], ram:'DDR4', gb:32, color:'#1b1d22' },
  kingstar_d4: { slot:'ram', brand:'Kingstar', name:'Furia 2×8 Go', buy:39, sell:52, spec:['DDR4','16 Go'], ram:'DDR4', gb:16, color:'#8b1a22' },

  sumsang_1t: { slot:'ssd', brand:'Sumsang', name:'Turbo 1 To', buy:79, sell:95, spec:['SSD M.2','1 To'], gb:1000 },
  sumsang_2t: { slot:'ssd', brand:'Sumsang', name:'Turbo Plus 2 To', buy:149, sell:179, spec:['SSD M.2','2 To'], gb:2000 },
  kingstar_500: { slot:'ssd', brand:'Kingstar', name:'Nano 500 Go', buy:35, sell:45, spec:['SSD M.2','500 Go'], gb:500 },

  calme_450: { slot:'psu', brand:'Calme!', name:'System 450', buy:49, sell:62, spec:['450 W'], watts:450 },
  corsaro_750: { slot:'psu', brand:'Corsaro', name:'Volt 750', buy:99, sell:119, spec:['750 W'], watts:750 },
  corsaro_1000: { slot:'psu', brand:'Corsaro', name:'Volt 1000', buy:189, sell:229, spec:['1000 W'], watts:1000 },

  nvidor_60: { slot:'gpu', brand:'Nvidor', name:'GX 4060', buy:299, sell:345, spec:['240 mm','115 W'], length:240, watts:115, fps:92, fans:2, color:'#1a1c20' },
  amdor_76: { slot:'gpu', brand:'Amdor', name:'RX 7600', buy:259, sell:299, spec:['204 mm','165 W'], length:204, watts:165, fps:84, fans:2, color:'#26282c' },
  amdor_78: { slot:'gpu', brand:'Amdor', name:'RX 7800 XT', buy:499, sell:569, spec:['267 mm','263 W'], length:267, watts:263, fps:134, fans:2, color:'#1c1d20' },
  nvidor_80: { slot:'gpu', brand:'Nvidor', name:'GX 4070 Ti', buy:749, sell:839, spec:['300 mm','285 W'], length:300, watts:285, fps:158, fans:3, color:'#a9adb4' },
  nvidor_90: { slot:'gpu', brand:'Nvidor', name:'GX 4090 Titan', buy:1799, sell:1990, spec:['357 mm','450 W'], length:357, watts:450, fps:240, fans:3, color:'#2b2520' },

  zenix_f120: { slot:'fan', brand:'Zenix', name:'F120 RGB', buy:15, sell:22, spec:['120 mm','Évacue l’air chaud'] },

  // ---------- Haut de gamme (tier 'elite') : disponibles dès le début, mais chers
  zenix_pano_w: { slot:'case', tier:'elite', brand:'Zenix', name:'Panorama 9 Blanc', buy:249, sell:309, spec:['Vitré panoramique','Carte graphique 420 mm max','Radiateur 360 mm'], maxGpu:420, maxCooler:175, rad:360, look:'pano_w', tone:'#2fb4ff' },
  zenix_pano_b: { slot:'case', tier:'elite', brand:'Zenix', name:'Panorama 9 Noir', buy:259, sell:319, spec:['Vitré panoramique','Carte graphique 420 mm max','Radiateur 360 mm'], maxGpu:420, maxCooler:175, rad:360, look:'pano_b', tone:'#a86bff' },
  vertex_orla: { slot:'case', tier:'elite', brand:'Vertex', name:'Orla Or', buy:449, sell:549, spec:['Noir et or, verre courbe','Carte graphique 430 mm max','Radiateur 360 mm'], maxGpu:430, maxCooler:175, rad:360, look:'gold', tone:'#ffb347' },
  vertex_prisme: { slot:'case', tier:'elite', brand:'Vertex', name:'Prisme Open', buy:389, sell:479, spec:['Tour ouverte à poignées','Carte graphique 450 mm max','Radiateur 360 mm'], maxGpu:450, maxCooler:175, rad:360, look:'open', tone:'#ff3b4a' },
  zenix_titane: { slot:'case', tier:'elite', lux:true, brand:'Zenix', name:'Panorama Titane', buy:899, sell:1040, spec:['Titane brossé et verre','Carte graphique 420 mm max','Radiateur 360 mm'], maxGpu:420, maxCooler:175, rad:360, look:'titane', tone:'#39d0ff' },
  vertex_royale: { slot:'case', tier:'elite', lux:true, brand:'Vertex', name:'Orla Royale', buy:1390, sell:1600, spec:['Blanc et or, verre courbe','Carte graphique 430 mm max','Radiateur 360 mm'], maxGpu:430, maxCooler:175, rad:360, look:'royale', tone:'#ffcf6b' },

  azuro_x870: { slot:'motherboard', tier:'elite', brand:'Azuro', name:'X870 Apex', buy:429, sell:499, spec:['Socket AM5','Mémoire DDR5','Haut de gamme'], socket:'AM5', ram:'DDR5', tint:'#0d0f14', silver:true },
  azuro_z890: { slot:'motherboard', tier:'elite', brand:'Azuro', name:'Z790 Apex', buy:389, sell:459, spec:['Socket LGA1700','Mémoire DDR5','Haut de gamme'], socket:'LGA1700', ram:'DDR5', tint:'#15100c' },
  azuro_x870x: { slot:'motherboard', tier:'elite', lux:true, brand:'Azuro', name:'X870 Extrême', buy:849, sell:980, spec:['Socket AM5','Mémoire DDR5','Blindage titane'], socket:'AM5', ram:'DDR5', tint:'#0b1017', heat:'titane' },
  azuro_z790x: { slot:'motherboard', tier:'elite', lux:true, brand:'Azuro', name:'Z790 Royale', buy:1190, sell:1370, spec:['Socket LGA1700','Mémoire DDR5','Blindage doré'], socket:'LGA1700', ram:'DDR5', tint:'#14100a', heat:'or' },

  amdor_r7x3d: { slot:'cpu', tier:'elite', brand:'Amdor', name:'R7 9800X3D', buy:469, sell:529, spec:['Socket AM5','8 cœurs','120 W'], socket:'AM5', cores:8, tdp:120, perf:1.42 },
  amdor_r9: { slot:'cpu', tier:'elite', brand:'Amdor', name:'R9 9950X', buy:569, sell:649, spec:['Socket AM5','16 cœurs','170 W'], socket:'AM5', cores:16, tdp:170, perf:1.36 },
  intrel_i9: { slot:'cpu', tier:'elite', brand:'Intrel', name:'Core 9 14900K', buy:499, sell:569, spec:['Socket LGA1700','24 cœurs','180 W'], socket:'LGA1700', cores:24, tdp:180, perf:1.3 },
  amdor_r9x3d: { slot:'cpu', tier:'elite', lux:true, brand:'Amdor', name:'R9 9950X3D', buy:899, sell:1030, spec:['Socket AM5','16 cœurs','170 W'], socket:'AM5', cores:16, tdp:170, perf:1.52 },
  intrel_i9x: { slot:'cpu', tier:'elite', lux:true, brand:'Intrel', name:'Core 9 14990KS', buy:1290, sell:1480, spec:['Socket LGA1700','32 cœurs','240 W'], socket:'LGA1700', cores:32, tdp:240, perf:1.6 },

  glacia_360: { slot:'cooler', tier:'elite', brand:'Glacia', name:'Vision 360', buy:249, sell:299, spec:['Liquide à écran','Jusqu’à 360 W','Radiateur 360 mm'], cools:360, height:55, kind:'aio', rad:360 },
  corsaro_h360: { slot:'cooler', tier:'elite', brand:'Corsaro', name:'Hydro 360 LCD', buy:229, sell:279, spec:['Liquide à écran','Jusqu’à 340 W','Radiateur 360 mm'], cools:340, height:55, kind:'aio', rad:360 },
  glacia_ice: { slot:'cooler', tier:'elite', brand:'Glacia', name:'Custom Glacier', buy:389, sell:459, spec:['Sur mesure, bleu glacé','Jusqu’à 450 W','Radiateur 360 mm'], cools:450, height:55, kind:'loop', rad:360, color:'#14a8ff', res:'tube' },
  glacia_green: { slot:'cooler', tier:'elite', brand:'Glacia', name:'Custom Émeraude', buy:449, sell:529, spec:['Sur mesure, vert','Jusqu’à 450 W','Radiateur 360 mm'], cools:450, height:55, kind:'loop', rad:360, color:'#22e05a', res:'tube' },
  glacia_orange: { slot:'cooler', tier:'elite', brand:'Glacia', name:'Custom Ambre', buy:549, sell:649, spec:['Sur mesure, orange','Jusqu’à 480 W','Plaque de distribution'], cools:480, height:55, kind:'loop', rad:360, color:'#ff7d14', res:'plate' },
  glacia_red: { slot:'cooler', tier:'elite', brand:'Glacia', name:'Custom Rubis', buy:649, sell:769, spec:['Sur mesure, rouge','Jusqu’à 500 W','Radiateur 360 mm'], cools:500, height:55, kind:'loop', rad:360, color:'#ff1f37', res:'tube' },
  glacia_violet: { slot:'cooler', tier:'elite', brand:'Glacia', name:'Custom Améthyste', buy:749, sell:899, spec:['Sur mesure, violet','Jusqu’à 520 W','Plaque de distribution'], cools:520, height:55, kind:'loop', rad:360, color:'#9b45ff', res:'plate' },
  glacia_diamant: { slot:'cooler', tier:'elite', lux:true, brand:'Glacia', name:'Custom Diamant', buy:1090, sell:1260, spec:['Sur mesure, blanc pur','Jusqu’à 600 W','Plaque de distribution'], cools:600, height:55, kind:'loop', rad:360, color:'#dff3ff', res:'plate', pale:true },
  glacia_soleil: { slot:'cooler', tier:'elite', lux:true, brand:'Glacia', name:'Custom Soleil', buy:1490, sell:1720, spec:['Sur mesure, or liquide','Jusqu’à 700 W','Radiateur 360 mm'], cools:700, height:55, kind:'loop', rad:360, color:'#ffc400', res:'tube', metal:'or' },

  corsaro_d5x: { slot:'ram', tier:'elite', brand:'Corsaro', name:'Dominor 2×32 Go', buy:269, sell:319, spec:['DDR5 RGB','64 Go'], ram:'DDR5', gb:64, color:'#c9ccd2', halo:true },
  corsaro_d5t: { slot:'ram', tier:'elite', lux:true, brand:'Corsaro', name:'Dominor Titane 2×64 Go', buy:690, sell:800, spec:['DDR5 RGB','128 Go'], ram:'DDR5', gb:128, color:'#7d8794', halo:true },
  kingstar_d5r: { slot:'ram', tier:'elite', lux:true, brand:'Kingstar', name:'Furia Royale 2×96 Go', buy:1190, sell:1370, spec:['DDR5 RGB','192 Go'], ram:'DDR5', gb:192, color:'#d6a640', ink:'#2a1c05' },

  sumsang_4t: { slot:'ssd', tier:'elite', brand:'Sumsang', name:'Turbo Pro 4 To', buy:309, sell:369, spec:['SSD M.2','4 To'], gb:4000 },
  sumsang_8t: { slot:'ssd', tier:'elite', lux:true, brand:'Sumsang', name:'Turbo Ultra 8 To', buy:890, sell:1025, spec:['SSD M.2','8 To'], gb:8000 },
  sumsang_16t: { slot:'ssd', tier:'elite', lux:true, brand:'Sumsang', name:'Turbo Ultra 16 To', buy:1790, sell:2060, spec:['SSD M.2','16 To'], gb:16000 },

  corsaro_1200: { slot:'psu', tier:'elite', brand:'Corsaro', name:'Volt 1200', buy:259, sell:309, spec:['1200 W'], watts:1200 },
  corsaro_1600: { slot:'psu', tier:'elite', brand:'Corsaro', name:'Volt Titane 1600', buy:449, sell:529, spec:['1600 W'], watts:1600 },
  corsaro_2000: { slot:'psu', tier:'elite', lux:true, brand:'Corsaro', name:'Volt Platine 2000', buy:690, sell:800, spec:['2000 W'], watts:2000 },
  corsaro_2500: { slot:'psu', tier:'elite', lux:true, brand:'Corsaro', name:'Volt Royal 2500', buy:990, sell:1140, spec:['2500 W'], watts:2500 },

  amdor_98: { slot:'gpu', tier:'elite', brand:'Amdor', name:'RX 9080 XTX', buy:1049, sell:1179, spec:['332 mm','355 W'], length:332, watts:355, fps:205, fans:3, color:'#17181b', accent:'#f26322' },
  nvidor_80i: { slot:'gpu', tier:'elite', brand:'Nvidor', name:'GX 5080 Givre', buy:1199, sell:1349, spec:['340 mm','360 W'], length:340, watts:360, fps:228, fans:3, color:'#e6e8ec', accent:'#9aa3ad', light:true },
  nvidor_59: { slot:'gpu', tier:'elite', brand:'Nvidor', name:'GX 5090 Astral', buy:2090, sell:2330, spec:['360 mm','575 W'], length:360, watts:575, fps:320, fans:3, color:'#111216', accent:'#d9b266' },
  amdor_99: { slot:'gpu', tier:'elite', lux:true, brand:'Amdor', name:'RX 9090 Infini', buy:3490, sell:3990, spec:['350 mm','520 W'], length:350, watts:520, fps:385, fans:3, color:'#4a0d14', accent:'#ff5a3c' },
  nvidor_69: { slot:'gpu', tier:'elite', lux:true, brand:'Nvidor', name:'GX 6090 Titan', buy:5990, sell:6890, spec:['365 mm','600 W'], length:365, watts:600, fps:480, fans:3, color:'#efe9dc', accent:'#d9a63f', light:true },

  glacia_halo: { slot:'fan', tier:'elite', brand:'Glacia', name:'Halo 120', buy:29, sell:39, spec:['120 mm','Double anneau lumineux'], style:'halo' },
  glacia_lcd: { slot:'fan', tier:'elite', brand:'Glacia', name:'Vision 120', buy:55, sell:72, spec:['120 mm','Écran au centre'], style:'screen' },
  glacia_nova: { slot:'fan', tier:'elite', lux:true, brand:'Glacia', name:'Nova 120', buy:99, sell:119, spec:['120 mm','Blanc, double anneau'], style:'halo', frame:'pano_w' },
  glacia_infini: { slot:'fan', tier:'elite', lux:true, brand:'Glacia', name:'Infini 120', buy:169, sell:199, spec:['120 mm','Cadre doré, écran'], style:'screen', frame:'or' },

  // PC portables : boîtiers vides à monter (les clients ont les trois premiers) et leurs pièces, à partir de 5 étoiles
  lap_silver: { slot:'laptop', brand:'Azuro', name:'Book 15', buy:149, sell:179, spec:['Boîtier vide, 15 pouces','Écran et clavier compris'], tone:'#c9cdd2', keys:'#1b1d21' },
  lap_night: { slot:'laptop', brand:'Nordik', name:'Air 15', buy:189, sell:225, spec:['Boîtier vide, 15 pouces','Écran et clavier compris'], tone:'#2f3f5e', keys:'#10131a' },
  lap_black: { slot:'laptop', brand:'Corsaro', name:'Strix 15', buy:249, sell:295, spec:['Boîtier vide, 15 pouces','Écran et clavier compris'], tone:'#26282c', keys:'#0d0e10' },
  lap_royal: { slot:'laptop', tier:'elite', brand:'Vertex', name:'Royale 15', buy:690, sell:795, spec:['Boîtier vide, 15 pouces','Doré, brossé'], tone:'#c9a045', keys:'#1b1d21' },
  azuro_lmb: { slot:'lmb', brand:'Azuro', name:'Carte Book 15', buy:179, sell:229, spec:['Pour portable','Processeur soudé'] },
  king_so16: { slot:'lram', brand:'Kingstar', name:'SO-DIMM 16 Go', buy:45, sell:59, spec:['Pour portable','16 Go'], gb:16 },
  cors_so32: { slot:'lram', brand:'Corsaro', name:'SO-DIMM 32 Go', buy:89, sell:112, spec:['Pour portable','32 Go'], gb:32 },
  azuro_bat: { slot:'lbat', brand:'Azuro', name:'Batterie 72 Wh', buy:59, sell:79, spec:['Pour portable','72 Wh'], wh:72 },
  calme_lap: { slot:'lfan', brand:'Calme!', name:'Ventilo portable', buy:39, sell:54, spec:['Pour portable','Caloduc en cuivre'] },
  amdor_lg66: { slot:'lgpu', brand:'Amdor', name:'RX 7600M', buy:149, sell:179, spec:['Pour portable','75 W'], fps:78, watts:75, color:'#2a2c31', accent:'#ee5f1c' },
  nvidor_lg40: { slot:'lgpu', brand:'Nvidor', name:'GX 4060M', buy:229, sell:269, spec:['Pour portable','85 W'], fps:104, watts:85, color:'#8d939b', accent:'#62b52c' },
  nvidor_lg50: { slot:'lgpu', tier:'elite', brand:'Nvidor', name:'GX 5090M', buy:990, sell:1150, spec:['Pour portable','140 W'], fps:236, watts:140, color:'#d9a94e', accent:'#d9b266' },
  kingstar_lap1: { slot:'ssd', lap:true, brand:'Kingstar', name:'Nano Portable 1 To', buy:69, sell:84, spec:['Pour portable','1 To'], gb:1000 },
  sumsang_lap2: { slot:'ssd', lap:true, brand:'Sumsang', name:'Turbo Portable 2 To', buy:159, sell:189, spec:['Pour portable','2 To'], gb:2000 },
};
export const LAPTOP = ['lmb','lbat','lfan','lgpu','lram','ssd']; // ce qui se change dans un portable

export const SLOT_INFO = {
  case:{ label:'Boîtier', tip:'Le boîtier tient toutes les pièces. Il fixe la longueur maximum de la carte graphique.' },
  motherboard:{ label:'Carte mère', secure:'Visser', tip:'La carte mère relie toutes les pièces entre elles.' },
  cpu:{ label:'Processeur', tip:'Le processeur fait les calculs. C’est le cerveau du PC.' },
  paste:{ label:'Pâte thermique', tip:'La pâte aide la chaleur à passer du processeur au refroidissement.' },
  cooler:{ label:'Ventirad', secure:'Visser', tip:'Le ventirad évacue la chaleur du processeur.' },
  ram:{ label:'Mémoire RAM', tip:'La RAM permet d’utiliser plusieurs programmes en même temps.' },
  ssd:{ label:'SSD', secure:'Visser', tip:'Le SSD garde les jeux et les fichiers, même PC éteint.' },
  psu:{ label:'Alimentation', secure:'Visser', tip:'L’alimentation donne du courant à toutes les pièces.' },
  gpu:{ label:'Carte graphique', secure:'Visser', tip:'La carte graphique dessine les images à l’écran.' },
  fan:{ label:'Ventilateur', secure:'Visser', tip:'Il pousse l’air chaud hors du boîtier.' },
  cables:{ label:'Câbles', tip:'' },
  laptop:{ label:'Portable' },
  lmb:{ label:'Carte mère', secure:'Visser', tip:'Dans un portable, le processeur est soudé dessus : on change le tout.' },
  lbat:{ label:'Batterie', secure:'Visser', tip:'La batterie donne le courant quand le chargeur est débranché.' },
  lfan:{ label:'Ventilateur', secure:'Visser', tip:'Le tube en cuivre emmène la chaleur jusqu’au ventilateur.' },
  lgpu:{ label:'Carte graphique', secure:'Visser', tip:'Dans un portable, c’est une petite plaque posée sur la carte mère.' },
  lram:{ label:'Mémoire RAM', tip:'Une barrette deux fois plus courte que dans un gros PC.' },
};
export const TRAY = ['case','motherboard','cpu','paste','cooler','ram','ssd','psu','gpu','fan','cables'], LAPTRAY = ['laptop','lmb','lgpu','lram','ssd','paste','lfan','lbat'];

export const CABLES = {
  atx:   { label:'Carte mère', needs:['psu','motherboard'], tip:'Le gros câble 24 broches alimente la carte mère.' },
  eps:   { label:'Processeur', needs:['psu','motherboard'], tip:'Ce câble alimente le processeur.' },
  pcie:  { label:'Carte graphique', needs:['psu','gpu'], tip:'La carte graphique a besoin de son propre câble.' },
  cpufan:{ label:'Ventirad', needs:['cooler','motherboard'], tip:'Sans ce câble, le ventirad ne tourne pas.' },
  sysfan:{ label:'Ventilateur', needs:['fan','motherboard'], tip:'Le ventilateur arrière peut maintenant tourner.' },
  front: { label:'Bouton power', needs:['motherboard'], tip:'Ce petit câble relie le bouton d’allumage.' },
};

// lap : un SSD du rayon « Pour PC portable ». Il va aussi dans un gros PC, mais personne ne le propose pour ça
export const idsFor = slot => Object.keys(CATALOG).filter(id => CATALOG[id].slot === slot && !CATALOG[id].lap), lapFor = slot => Object.keys(CATALOG).filter(id => CATALOG[id].slot === slot);
// Un boîtier, de gros PC ou de portable : il attend sur la palette (s.cases), pas dans le stock
export const isCase = id => ['case','laptop'].includes(CATALOG[id]?.slot);
// Tout ce qui se vend « pour PC portable »
export const forLap = id => { const p = CATALOG[id]; return !!p && (p.slot==='laptop' || !!p.lap || LAPTOP.includes(p.slot) && p.slot!=='ssd'); }, LAPITEMS = Object.keys(CATALOG).filter(forLap);
export const fullName = id => `${CATALOG[id].brand} ${CATALOG[id].name}`;
