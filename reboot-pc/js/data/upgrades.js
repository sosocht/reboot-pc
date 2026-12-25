// Travaux du magasin. group : une seule option active par groupe. lvl = niveau de réputation demandé.
export const UPGRADES = {
  clean:   { group:'clean', name:'Grand nettoyage', text:'Débarrasse les vieux cartons, pneus et bidons. Libère de la place.', price:80, lvl:1 },
  vitrine: { group:'front', name:'Vitrine et porte vitrée', text:'Le rideau rouillé laisse place à une vraie devanture. On voit la rue vivre.', price:900, lvl:1, need:['clean'] },
  luxe:    { group:'front', name:'Devanture de luxe', text:'Verre du sol au plafond, cadre noir et or. Plus de clients, et des commandes d’exception.', price:9000, lvl:4, need:['vitrine','showroom'] },
  wall_white:{ group:'wall', name:'Murs blancs', text:'Enduit lisse, plinthes neuves.', price:240, lvl:1, need:['clean'], sw:'#e9e7e1' },
  wall_blue: { group:'wall', name:'Murs bleu nuit', text:'Ambiance gaming.', price:320, lvl:1, need:['clean'], sw:'#26386f' },
  wall_green:{ group:'wall', name:'Murs vert sauge', text:'Calme et chaleureux.', price:320, lvl:1, need:['clean'], sw:'#8ba08a' },
  wall_dark: { group:'wall', name:'Murs anthracite', text:'Lames de bois sombres et peinture mate.', price:890, lvl:2, need:['clean'], sw:'#2c2f35' },
  floor_smooth:{ group:'floor', name:'Béton ciré', text:'Gris clair, facile à nettoyer.', price:380, lvl:1, need:['clean'], sw:'#a7aaad' },
  floor_oak:   { group:'floor', name:'Parquet en chêne', text:'Lames larges.', price:850, lvl:2, need:['clean'], sw:'#b58a5a' },
  floor_marble:{ group:'floor', name:'Marbre', text:'Grandes dalles brillantes.', price:3200, lvl:3, need:['clean'], sw:'#dcdad6' },
  ceil_white:{ group:'ceil', name:'Toit blanc', text:'Plafond lisse et clair, sans tôle ni poutres.', price:220, lvl:1, need:['clean'], sw:'#efeeea' },
  ceil_black:{ group:'ceil', name:'Toit noir', text:'Plafond mat, les lumières ressortent mieux.', price:260, lvl:1, need:['clean'], sw:'#1b1d22' },
  ceil_oak:  { group:'ceil', name:'Toit en chêne', text:'Lames de bois clair d’un mur à l’autre.', price:780, lvl:2, need:['clean'], sw:'#b58a5a' },
  ceil_stars:{ group:'ceil', name:'Toit étoilé', text:'Bleu nuit, avec des centaines de petits points de lumière.', price:1900, lvl:3, need:['clean'], sw:'#0d1534' },
  light_led:  { group:'light', name:'Dalles LED', text:'Lumière blanche et régulière.', price:260, lvl:1, need:['clean'] },
  light_rail: { group:'light', name:'Rails et rubans lumineux', text:'Spots orientés et rubans de couleur au plafond.', price:1400, lvl:3, need:['clean'] },
  desk_wood:  { group:'desk', name:'Comptoir en chêne', text:'Remplace les planches et les caisses.', price:420, lvl:1, need:['clean'] },
  desk_luxe:  { group:'desk', name:'Comptoir en marbre', text:'Marbre noir et ruban lumineux.', price:2600, lvl:3, need:['desk_wood'] },
  bench_pro:  { group:'bench', name:'Établi professionnel', text:'Plateau en bois massif, pied en acier, tapis antistatique.', price:650, lvl:2, need:['clean'] },
  shelf_big:  { group:'store', name:'Grande étagère de vente', text:'Six places au lieu de trois.', price:480, lvl:2, need:['clean'] },
  shelf_wip:  { group:'wip', name:'Étagère des PC à finir', text:'Quatre places pour poser un PC en cours et le reprendre plus tard.', price:690, lvl:3, need:['clean'] },
  showroom:   { group:'room', name:'Showroom', text:'Une deuxième salle pour exposer et vendre.', price:4800, lvl:3, need:['vitrine'] },
};
export const UP_GROUPS = [['front','Façade'],['clean','Nettoyage'],['wall','Murs'],['floor','Sol'],['ceil','Toit'],['light','Lumière'],['desk','Comptoir'],['bench','Établi'],['store','Rangement'],['wip','Atelier'],['room','Agrandir']];
export const has = (s, id) => !!s.up[id];
// Option active d'un groupe
export const active = (s, group) => s.use[group] || null;
export const RENT = s => s.up.luxe ? 180 : s.up.showroom ? 110 : s.up.vitrine ? 45 : 0;
export const shopLevel = s => s.up.luxe ? 3 : s.up.showroom ? 2 : s.up.vitrine ? 1 : 0;
export const LEVEL_NAME = ['Garage','Boutique','Grand magasin','Magasin de luxe'];
