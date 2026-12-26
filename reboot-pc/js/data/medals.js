// Succès : des paliers honnêtes, calculés sur la partie. Logique pure.
import { level } from '../shop/orders.js';
const kinds = s => new Set(s.deco.map(d => d.id)).size, shown = s => (s.win||[]).filter(Boolean).length + s.deco.filter(d => d.pc).length;
const M = (id, name, text, test) => ({ id, name, text, test });
export const MEDALS = [
  M('first_pc', 'Premier montage', 'Un PC monté par toi.', s => s.stats.built >= 1),
  M('ten_pc', 'Atelier qui tourne', '10 PC montés.', s => s.stats.built >= 10),
  M('fix_5', 'Docteur PC', '5 PC de clients réparés.', s => s.stats.fixed >= 5),
  M('fix_20', 'Rien ne résiste', '20 PC de clients réparés.', s => s.stats.fixed >= 20),
  M('orders_5', 'Sur mesure', '5 commandes livrées.', s => s.stats.orders >= 5),
  M('sold_25', 'As de la vente', '25 PC vendus.', s => s.stats.sold >= 25),
  M('goods_20', 'Tout pour jouer', '20 accessoires vendus.', s => s.stats.goods >= 20),
  M('money_10k', 'Caisse bien remplie', '10,000 € en caisse.', s => s.money >= 10000),
  M('earned_50k', 'Gros chiffre', '50,000 € encaissés en tout.', s => s.stats.earned >= 50000),
  M('week', 'Une semaine ouverte', '7 journées terminées.', s => s.day >= 8),
  M('decor_6', 'Comme à la maison', '6 meubles différents en place.', s => kinds(s) >= 6),
  M('expo_3', 'Salle d’exposition', '3 PC exposés en même temps.', s => shown(s) >= 3),
  M('team_3', 'Chef d’équipe', 'Trois employés travaillent pour toi.', s => s.team.length >= 3),
  M('stars_5', 'Cinq étoiles', 'Toute la ville te connaît.', s => level(s) >= 5),
  M('stars_10', 'Dix étoiles', 'Il n’y a pas mieux que ton magasin.', s => level(s) >= 10),
  M('quests', 'Place aux portables', 'On t’apporte aussi des PC portables. Leurs pièces sont en vente.', s => !!s.goals.crown),
  M('laps_5', 'Mains de fée', '5 portables réparés.', s => (s.stats.laps||0) >= 5),
  M('lapchamp', 'Maître des portables', 'Les cinq quêtes des portables sont finies.', s => !!s.goals.lapchamp),
  M('pclast', 'Maître de l’atelier', 'Même le PC impossible est reparti réparé.', s => !!s.goals.pclast),
  M('luxe', 'Devanture de rêve', 'Ton garage est devenu un magasin de luxe.', s => !!s.up.luxe),
];
