# Cahier des charges et matrice de tests (audit L19)

Le détail de chaque point est dans [REGISTRE.md](REGISTRE.md). Conditions de référence :
- **Téléphone modeste simulé** : Chrome, 800 × 360 au doigt, processeur du serveur ralenti ×4, dessins 3D neutralisés, fichiers locaux (le réseau n'est pas compté), joueur qui touche tout sans attendre.
- **PC simulé** : 1440 × 900, processeur ×1, mêmes conditions.
- **Réseau simulé** : débit et latence imposés par le navigateur sur le vrai lien GitHub. Ce n'est pas une vraie 4G ; les pertes de paquets ne sont pas simulables ainsi.

## Objectifs et résultats

| Priorité | Objectif | Critère | Avant | Après | État |
|---|---|---|---|---|---|
| 1 | Démarrage, PC | ≤ 5 s | 5,6 s | 2,4 à 3,0 s | atteint |
| 1 | Démarrage, téléphone modeste | ≤ 5 s | 13,6 s | 7,9 à 8,3 s | **pas atteint** |
| 1 | « Jouer » touché dès le titre, téléphone | réponse immédiate | 0,4 s mais titre bien plus tard | clic pris en 0,03 à 0,12 s, magasin en 0,7 à 0,8 s | atteint |
| 1 | Première ouverture du site de l'ordinateur, téléphone | ≤ 5 s | 21,0 s | 1,7 à 2,7 s | atteint |
| 1 | Première ouverture du site, PC | ≤ 5 s | 4,9 s | 0,4 à 0,5 s | atteint |
| 1 | Site ouvert depuis l'établi | montage gardé | impossible | bouton « Ordinateur » | atteint |
| 1 | Aucune partie perdue | essais de coupure | 3 cas de perte trouvés | corrigés et testés | atteint |
| 2 | Premier téléchargement | le plus léger possible | 7,4 Mo | 4,9 Mo | atteint |
| 2 | Toucher un objet ou le rond | même action que le bouton | rien | action | atteint |
| 2 | Menus du jeu | aucun menu gris du système | 2 | 0 | atteint |
| 3 | Calcul par image, 4 clients, téléphone | ≤ 16 ms | — | 39 à 45 ms | **pas atteint** |

## Matrice de tests

| Scénario | Téléphone | PC | Résultat |
|---|---|---|---|
| Établi → site → rayon → recherche → fiche → retour → achat en double-clic → fermeture → rouvrir → sauvegarde | oui | oui | bon, un seul achat, montage identique |
| Tri, comparaison, commandes, avis, menu sans `popover` (vieux navigateur) | oui | oui | bon |
| « Jouer » avec paquets en retard de 20 à 30 s, ou introuvables | oui | — | bon |
| Geste demandé avant l'arrivée du corps ; PC en main au lancement | oui | — | bon, le geste attend |
| Robot : 3 parties, 206 641 images de jeu | oui | — | 0 erreur, 0 blocage ; aucune journée terminée par le robot |
| 29 quêtes à la suite et dans le désordre (règles) | — | — | bon, sans 3D |
| 40 jours × 40 parties, argent exact ; 1 822 800 montages ; 48 000 parties abîmées | — | — | bon, sans 3D |
| Vrai lien : fermeture brutale, réouverture, réouverture sans internet | oui | — | argent retrouvé |
| Vrai lien : réseau coupé pendant le premier téléchargement, puis revenu | oui | — | message, puis le jeu démarre |
| Vrai lien, téléchargement : Wi-Fi 30 Mb/s ; 4G 9 Mb/s ; latence 600 ms ; 1,6 Mb/s | oui | — | 3,5 s ; 5,5 s ; 15,6 s ; 27,1 s |
| 189 tests automatiques | — | — | tous bons |

## Jamais testé
Un vrai iPhone ou Android, un lecteur d'écran, une vraie 4G, les pertes de paquets, la vraie base du compte Claude (volontairement : elle contient de vraies parties), les quêtes 5 à 29 jouées en 3D.
