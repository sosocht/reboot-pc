// Écriture des sommes d'argent : une virgule après les milliers (13,126 €), demandé par le joueur. À utiliser pour toutes les sommes affichées.
export const mille = n => (Math.round(n)||0).toLocaleString('fr-FR').replace(/[\s\u202f\u00a0]/g, ',');
