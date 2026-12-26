// Meubles à placer. w × d en mètres (encombrement), wall = se fixe au mur, slots = places d'exposition.
export const DECOR = {
  stand_goods:{ name:'Présentoir', text:'Expose 6 accessoires en libre-service.', price:190, w:1.2, d:.45, lvl:1, slots:6, cat:'sell' },
  stand_wall: { name:'Mur d’accessoires', text:'Panneau perforé, 10 accessoires.', price:460, w:1.6, d:.4, lvl:2, slots:10, cat:'sell' },
  table_pc:   { name:'Table d’exposition', text:'Montre un PC fini aux clients. Ils peuvent l’acheter.', price:240, w:1.3, d:.7, lvl:1, pc:1, cat:'sell' },
  setup_game: { name:'Poste gaming de démo', text:'Écran allumé, clavier lumineux. Les clients viennent essayer.', price:980, w:1.6, d:1.3, lvl:2, cat:'sell', charm:3 },
  plant:      { name:'Monstera', text:'Une grande plante en pot.', price:45, w:.55, d:.55, lvl:1, cat:'deco', charm:1 },
  cactus:     { name:'Cactus', text:'Il pardonne tout.', price:25, w:.35, d:.35, lvl:1, cat:'deco', charm:1 },
  rug:        { name:'Tapis bleu', text:'Laine épaisse.', price:90, w:2, d:1.4, lvl:1, flat:true, cat:'deco', charm:1 },
  sofa:       { name:'Canapé', text:'Pour les clients qui attendent.', price:390, w:1.7, d:.8, lvl:2, cat:'deco', charm:2 },
  lamp:       { name:'Lampadaire', text:'Lumière chaude.', price:85, w:.4, d:.4, lvl:1, cat:'deco', charm:1, glow:true },
  arcade:     { name:'Borne d’arcade', text:'Un classique restauré.', price:1200, w:.7, d:.8, lvl:3, cat:'deco', charm:4 },
  poster_gpu: { name:'Affiche GX', text:'Nvidor GX 4090.', price:18, w:.6, d:.06, lvl:1, wall:true, y:1.7, cat:'deco', charm:1 },
  poster_race:{ name:'Affiche Nitro', text:'Un jeu de course.', price:18, w:.6, d:.06, lvl:1, wall:true, y:1.7, cat:'deco', charm:1 },
  neon_sign:  { name:'Néon « GG »', text:'Il s’allume avec le courant.', price:160, w:.9, d:.08, lvl:2, wall:true, y:2.1, cat:'deco', charm:2, glow:true },
};
export const DECOR_CATS = [['sell','Vente'],['deco','Déco']];
