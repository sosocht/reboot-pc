# Registre de l’audit

Chaque ligne vient d’un essai ou d’une lecture du code. Le détail complet (étapes, attendu, cause, fichiers, essai) est dans `registre.jsonl`.

| Catégorie | Points | Corrigés | À faire |
|---|---|---|---|
| 1. Bugs avérés | 44 | 44 | 0 |
| 2. Performance | 16 | 14 | 2 |
| 3. Interface et expérience | 27 | 27 | 0 |
| 4. Architecture | 1 | 1 | 0 |
| 5. Sécurité | 0 | 0 | 0 |
| 6. Optimisations | 6 | 6 | 0 |
| 7. Recommandations non faites | 17 | 2 | 0 |
| 8. Contrôles réalisés, rien à corriger | 186 | 0 | 0 |
| **Total** | **297** | | |

## 1. Bugs avérés

| N° | Où | Problème | Gravité | Correction | Vérifié | État |
|---|---|---|---|---|---|---|
| DON-001 | js/data/people.js:castOf | Visage de commande illisible : chargement planté : look="toString" et prénom masculin : isWoman lève, le jeu ne s’ouvre pas | critique | castOf tolérant + look remis à 0 par repair | tests/donnees.test.mjs ; fuzz migrate 6×8000 parties : 0 exception | corrigé |
| DON-002 | js/core/repair.js:order | Demande de commande illisible : exception NEED_TEXT : need=[{}] → NEED_TEXT[k] is not a function ; need absent → Object.keys(undefined) | critique | demande filtrée, ou celle du modèle | tests/donnees.test.mjs | corrigé |
| DON-004 | js/core/repair.js | Salaire en texte : caisse NaN puis remise à 2000 € : team.wage="x" → endDay écrit money NaN ; au chargement suivant money repart à 2000 | critique | salaire par défaut du rôle | tests/donnees.test.mjs | corrigé |
| DON-011 | js/core/save.js:follows | hist non-liste : plus aucun enregistrement : (a.hist//[]).filter is not a function dans save() quand une autre partie illisible est sur l’appareil | critique | Array.isArray | tests/donnees.test.mjs ; fuzz brut 58/6000 avant, 0 après | corrigé |
| DON-013 | js/core/save.js:push | Envoi lent : l’ancienne partie écrase celle reprise d’un autre appareil : envoi en cours, adopt() arrive, puis set() ou le nouvel essai écrit la partie périmée sur le compte | critique | compteur gen : l’envoi périmé s’abandonne | tests/donnees.test.mjs | corrigé |
| DON-024 | app/app.js:garder | Garde IndexedDB lente : la vraie partie écrasée par une neuve : mémoire vidée + base répondant après 5 s : garder() réécrit n=1 par-dessus n=500 (reproduit : argent 1 au lieu de 9999) | critique | sans lecture réussie, jamais par-dessus une partie plus récente | Playwright, faux jeu, réseau simulé (net.mjs) avant/après + tests/donnees.test.mjs | corrigé |
| JEU-001 | js/world/acts.js (actions, this.fusing) | Nouvelle partie dans le noir sans disjoncteur après un chargement pendant le geste : Plus aucune action sur le disjoncteur : la partie neuve est bloquée jusqu’au rechargement de la page | critique | forget() baisse les drapeaux quand la partie change | Chrome avant : disjoncteur [] ; après : ["Remettre le courant"]. tests/jeu.test.mjs | corrigé |
| RES-014 | js/core/save.js setAside | Des parties gardées sur le compte pouvaient disparaître en mettant de côté une partie illisible : liste raccourcie avant d’être copiée ici ; liste abîmée remplacée par une vide | critique | copie locale d’abord, liste illisible recopiée telle quelle | 2 tests node, rouges sur l’ancien code, verts sur le nouveau | corrigé |
| RES-015 | app/app.js garder | Appli : une session entière pouvait être remplacée au lancement suivant : garde plus avancée mais illisible au lancement : rien n’était plus écrit | critique | garde mise de côté, la session devient la référence | test node (490 → session gardée, ancienne dans « avant ») | corrigé |
| COD-001 | js/main.js:291 (I.on.click) | À l’établi, impossible d’ouvrir le site (l’ordinateur) : Rien ne se passe ; en vue de montage l’écran est hors de l’image (x=1347 pour une image de 852) | haute | Bouton « Ordinateur » dans la barre + écran touchable (lancer de rayon) | Chrome invisible 852×393 au doigt (essai site.mjs) : bouton, panneau ouvert, fermeture, montage identique ; aussi 1440×900 à la souris | corrigé |
| COD-003 | js/ui/desk.js:368 + js/shop/place.js:73 | Depuis le site ouvert à l’établi, « Placer » un meuble mélangeait deux modes : mode=place alors que bench.active | haute | Gardés dans Bench.guard() | Chrome invisible 852×393 au doigt (essai site.mjs) : message, mode bench conservé | corrigé |
| DON-003 | js/core/repair.js | Personnage inconnu dans la sauvegarde : skin.who inconnu passe jusqu’à dressPerson (preuve par le code, main.js applySkin) | haute | champs de skin vérifiés | tests/donnees.test.mjs | corrigé |
| DON-005 | js/core/repair.js | Comptes du jour ou salaires des partis illisibles : book.gone/in/out non numériques contaminent la caisse | haute | remis à 0 et signalés | tests/donnees.test.mjs | corrigé |
| DON-006 | js/core/repair.js | Panier négatif rapporte de l’argent, panier à 1,5 plante : cart={x:-3} → total négatif ; 1.5 → Array(1.5) RangeError dans buyCart | haute | quantités entières 1 à 20 | tests/donnees.test.mjs | corrigé |
| DON-014 | js/core/save.js:push | Contenu illisible écrit pendant le jeu : écrasé sans copie : d.json illisible ignoré puis remplacé | haute | mis de côté dans kept.unread avant d’écrire | tests/donnees.test.mjs | corrigé |
| DON-015 | js/core/save.js:pushKept | Liste des parties gardées > 256 Ko : refusée à jamais : 8 grandes parties = 425 Ko ; limite d’un document 256 Ko (doc de la capacité db) | haute | fit() allège la copie du compte, la copie locale garde tout | tests/donnees.test.mjs | corrigé |
| DON-026 | app/app.js:worker | Mise à jour : l’onglet en pleine partie se rechargeait : second onglet au titre → skipWaiting → controllerchange recharge aussi l’onglet qui joue | haute | il attend l’écran titre | Playwright, faux jeu, réseau simulé (net.mjs) avant/après | corrigé |
| JEU-002 | js/world/acts.js (pricing, this.cadre) + js/main.js findNear | Plus aucune action après un chargement pendant le cadrage du prix : cadre reste vrai, findNear ne propose plus rien | haute | remis à faux par forget() | prouvé par le code (tween abandonné) et test node de forget ; non reproduit dans Chrome | corrigé |
| RES-012 | js/ui/dom.js gameSelect | Le nouveau menu déroulant plantait sur un navigateur sans popover : sélecteur :popover-open refusé | haute | fermeture sans ce sélecteur, règle CSS séparée | essai sans popover : ouvre, trie, ferme | corrigé |
| RES-013 | js/core/assets.js base, app/sw.js | Sans réseau, le jeu pouvait rester bloqué sur « Ton magasin arrive… » : images du corps jamais prises d’avance à une mise à jour, nouvel essai sans fin | haute | pris avant de remplacer l’ancienne version ; après 5 échecs, vêtements unis | paquets bloqués : le jeu s’ouvre, personnage et vendeur unis | corrigé |
| RES-018 | js/player/looks.js dress | Un personnage introuvable faisait planter l’arrivée de l’équipe : TypeError dans clothes(), équipe absente | haute | retour au corps de base | paquets bloqués : aucune erreur, vendeur présent | corrigé |
| COD-002 | js/assembly/bench.js siteWire | Toucher l’écran ouvrait aussi une fiche produit (clic fantôme) : La vue rapprochée s’ouvrait derrière le site et bloquait ensuite l’établi (test sans fin) | moyenne | Ouverture sur l’évènement click | Chrome invisible 852×393 au doigt (essai site.mjs) : inspect.open=false après la correction, true avant | corrigé |
| COD-014 | js/assembly/bench.js blowProg | Poussière impossible à enlever après retrait de la pièce qui portait la dernière zone : Les ronds restent, souffler ne fait rien, dust > 0 | moyenne | b.blown remis à zéro si toutes les zones présentes sont déjà soufflées | prouvé par le code (inc = 0 quand toutes les zones restantes ont blown > .99) ; pas rejoué en jeu | corrigé |
| DON-007 | js/core/repair.js | Stock négatif ou fractionnaire conservé : stock −2 restait affiché | moyenne | quantités entières positives | tests/donnees.test.mjs | corrigé |
| DON-008 | js/core/repair.js | Commandes en double et numéro nid en retard : deux commandes de même id ; nid trop petit redonne un id existant | moyenne | doublon retiré (signalé), nid remonté | tests/donnees.test.mjs | corrigé |
| DON-009 | js/core/state.js | Position du joueur hors des murs conservée : x=1e9 accepté (preuve par le code) | moyenne | x et z bornés à la grille de déplacement | tests/donnees.test.mjs | corrigé |
| DON-012 | js/core/save.js:gidOf | gid non texte casse « Mes parties » : gidOf(a).slice n’existe pas sur un nombre | moyenne | type vérifié | tests/donnees.test.mjs | corrigé |
| DON-016 | js/core/save.js | Version future écrasée : v:3 : copie de côté puis partie neuve écrite par-dessus | moyenne | frozen / canWrite=false + message « Recharge la page » | tests/donnees.test.mjs | corrigé |
| DON-017 | js/core/save.js:local | Seconde partie illisible remplace la copie de la première : KEY.unread réécrit | moyenne | première copie gardée, les suivantes dans .original | tests/donnees.test.mjs | corrigé |
| DON-019 | js/core/save.js:push | Refus définitif réessayé toutes les 15 s : quota plein : lecture + écriture en boucle | moyenne | recul 15 s → 5 min ; 5 min d’emblée si refus non passager | tests/donnees.test.mjs | corrigé |
| DON-020 | js/core/save.js:push | Copie en mémoire prise pour le compte : get() fromCache pouvait faire écraser un compte plus avancé (preuve : doc de la capacité) | moyenne | jusqu’à 3 lectures fromCache refusées | tests/donnees.test.mjs | corrigé |
| DON-025 | app/app.js:rendre | Partie rendue : on effaçait avant d’écrire : quota pendant la restauration laissait sans partie (preuve par le code) | moyenne | écrire puis enlever | preuve par le code ; le cas « quota plein » n’est pas simulé | corrigé |
| DON-027 | app/app.js:start | Hors ligne au premier lancement : bloqué après retour du réseau : le message restait, rien ne reprenait | moyenne | rechargement au signal online | Playwright, faux jeu, réseau simulé (net.mjs) avant/après | corrigé |
| DON-028 | app/app.js:rendre | Stockage interdit : sessionStorage inutilisable, remise à neuf sans garde : setItem remplacé lisait localStorage interdit et levait : le drapeau neuf ne s’écrivait pas | moyenne | remplacement seulement si localStorage accessible | tests/donnees.test.mjs ; Playwright, faux jeu, réseau simulé (net.mjs) | corrigé |
| JEU-003 | js/world/acts.js | Drapeaux de geste gardés d’une partie à l’autre (présentoir, « appuie encore », caméra de nettoyage, recul de l’œil) : stocking, keepAsk, player.cine/posed/nez restaient levés | moyenne | forget() | test node ; non reproduit dans Chrome | corrigé |
| JEU-006 | js/world/acts.js stockStand / js/shop/orders.js planDay | Présentoir posé en cours de journée : aucun client avant le lendemain : Le conseil dit « Les clients se servent » mais personne ne vient | moyenne | 3 visites ajoutées au premier remplissage, seulement tant que la quête n’est pas finie, une fois par jour | tests/jeu.test.mjs ; pas vu dans Chrome | corrigé |
| RES-005 | js/core/assets.js pack | Deux échecs de suite sur un paquet le rendaient introuvable jusqu’au rechargement : jamais de nouvel essai réel | moyenne | adresse différente à chaque essai | lecture du code, pas reproduit | corrigé |
| RES-016 | js/main.js cartons | Des cartons du rayonnage restaient sans image jusqu’au rechargement : face unie mémorisée si les photos n’étaient pas là | moyenne | attente des photos, secours jamais mémorisé | photos retardées puis arrivées : rayons remplis | corrigé |
| RES-017 | js/world/acts.js tapScene | Au doigt, toucher l’écran pendant le cadrage du prix reprenait le PC en main : question du prix perdue | moyenne | tapScene sort aussi pendant le cadrage et au disjoncteur | lecture du code | corrigé |
| UI-003 | js/ui/dom.js | Échap dans un menu déroulant fermait le panneau entier (risque évité par le nouveau menu) : — | moyenne | les touches sont prises par le menu ouvert seul | Échap : menu fermé, ordinateur et pause restent ouverts | corrigé |
| UI-020 | css/bench.css | Rond de vis en partie couvert par le halo invisible du voisin : 1 point sur 7 répondait au voisin sur 2 ronds | moyenne | le rond visible passe devant (z-index) | 7 points par rond : 5 ronds sur 6 entiers, 1 point sur 42 encore au voisin | corrigé |
| DON-010 | js/core/repair.js | Employé en double : deux vendeurs dans team | basse | un par rôle | tests/donnees.test.mjs | corrigé |
| DON-021 | js/core/save.js:pushKept | Deux écritures simultanées du document kept : keep() puis drop() lançaient deux read-modify-write | basse | file d’attente ; rien si inchangé | tests save.test existants au vert | corrigé |
| JEU-007 | js/data/goals.js HELD | Quête « présentoir » réussie en avance puis perdue si on revend le présentoir : La quête redemande un présentoir | basse | ajouté à HELD | tests/jeu.test.mjs « dans le désordre » | corrigé |

## 2. Performance

| N° | Où | Problème | Gravité | Correction | Vérifié | État |
|---|---|---|---|---|---|---|
| RES-001 | js/ui/photo.js makePhotos | Première ouverture du site de l’ordinateur très lente : 25,9 s avant de voir les produits (PC : 24,7 s) | critique | 129 photos fabriquées une fois (tools/photos.mjs), livrées toutes prêtes | tools/essais/demarrage.mjs, téléphone simulé 800×360, processeur ×4, dessins 3D neutralisés : 25 912 ms avant, 3 508 puis 3 190 ms après | corrigé |
| RES-003 | js/core/assets.js loadAssets | Images des personnages attendues avant l’écran titre, où personne n’apparaît : 972 Ko inutiles à cet instant | haute | paquet corps.js demandé après le titre ; Jouer l’attend si besoin | paquets retardés de 30 s : « Ton magasin arrive… », puis joueur, vendeuse et 6 photos en rayon corrects | corrigé |
| RES-019 | js/main.js warmWall | Les 5 photos du mur de rêve étaient refaites en 3D à chaque lancement : jusqu’à 1,05 s figée par photo (×4) | haute | 5 photos toutes prêtes dans photos.js, refaites par tools/photos.mjs si dreams.js change | photo du mur identique ; plus aucun appel 3D | corrigé |
| RES-020 | js/main.js load | Le personnage était habillé d’un bloc juste après le titre : clic sur Jouer en retard | haute | behind() s’en charge | clic pris en compte en 0,03 à 0,16 s | corrigé |
| VIT-001 | js/main.js syncStock | Au démarrage, chaque carton du rayonnage rendait sa photo 3D avant l'écran titre : load -> syncStock 2125 ms dont 1926 ms dans photo.js take() (modèle 3D + rendu) | haute | carton à la couleur de la marque, face imprimée posée après le titre, une à la fois (cartons()) ; avec les photos toutes prêtes de main le coût restant est le dessin du canevas | profil après : syncStock 7 ms | corrigé |
| VIT-002 | js/main.js load / applySkin | Le personnage du joueur était habillé (textures, crâne, mèches) avant l'écran titre alors qu'il y est invisible : applySkin -> dress 1700 ms (paint 600, skullGeo 500, hairGeo 266, strands 221) | haute | reporté au démarrage : warm() par étapes dans behind(), play() l'habille au besoin | profil après : load 572-620 ms contre 4476 | corrigé |
| VIT-009 | js/main.js premiere() | La première image bloquait le téléphone 5 à 6 s (tous les programmes de la carte graphique compilés d'un coup) : plus long blocage 6,7 / 6,5 s ; écran titre 22,4 / 18,6 s | haute | compileAsync (cube des reflets puis écran) avant la première image | A/B : avec 15,0 / 13,6 s et 3,8 / 3,0 s ; sans premiere() 15,3 / 15,7 s et 6,5 / 6,4 s. Processeur x4, cartes graphique imitée : valeurs relatives | corrigé |
| VIT-013 | js/main.js boot, behind | Démarrage sur téléphone modeste : de 18-23 s à 8,4-9,8 s, blocage le plus long de 4,7-7,5 s à 1,6-2,2 s : objectif de 5 s non atteint sur cette mesure | haute | VIT-001 à 004, 009 ; reste à faire : mesurer sur un vrai téléphone, découper la construction du garage (js/world/garage.js, périmètre jeu), étaler la prise des reflets | mesure ci-dessus | à faire |
| RES-004 | js/ui/photo.js | Photos du catalogue chargées avant l’écran titre : 1,1 Mo de plus avant le titre | moyenne | import à la demande, trois essais, puis secours en 3D | même essai que RES-003 | corrigé |
| VIT-003 | js/world/batch.js add/bakeWork | Chaque forme fusionnée fabriquait d'abord une forme par défaut (geometry.clone) : clone() d'une forme paramétrée construit une forme par défaut puis recopie | moyenne | new BufferGeometry().copy(g) | profil après | corrigé |
| VIT-010 | js/world/light.js dress | 16 programmes recherchés à chaque image au magasin (crasse, toiles, abat-jour double face transparents) : 160 recherches en 10 images (version de matière changée à chaque image) | moyenne | forceSinglePass sur ces matières du magasin | journal après : 0 recherche | corrigé |
| VIT-012 | js/core/audio.js:76-100 | Sons de fond calculés au moment de « Jouer » s'il est touché tout de suite : wave/nz/bed environ 800 ms dans les 3,4 s | moyenne | bruits de fond calculés couche par couche, le fond arrive en douceur | navigateur muet : les 3 boucles démarrent et contiennent du son | corrigé |
| VIT-014 | js/main.js need()/play | « Jouer » touché dès l'apparition du titre attend encore (2,8 à 5,4 s) ; après 25 s il répond en 0,5 à 0,8 s : « Ton magasin arrive… » attend le corps du joueur, l'équipe et toutes les photos du catalogue | moyenne | « Jouer » n’attend plus ni le corps ni les photos (sauf PC en main ou vue de dos) | ×4 : clic pris en compte en 0,03 à 0,12 s, magasin en 0,7 à 0,8 s | corrigé |
| VIT-019 | js/main.js update, Three.js | Calcul par image au magasin avec 4 clients : environ 39-45 ms en x4 sur cette machine, pas amélioré de façon mesurable : écarts dans le bruit (±4 ms) ; le reste est le rendu (matrices, envoi des valeurs, 280 formes, 486 os) | moyenne | pistes non faites : matrices figées pour le décor fixe (gain estimé 1 à 2 %, non retenu), moins de dessins par client | mesuré | à faire |
| VIT-004 | js/assembly/monitor.js azerty | Le clavier de l'établi construisait une forme arrondie par touche : Monitor 530 ms dont ~340 ms de RoundedBoxGeometry | basse | formes mises en réserve par largeur | à mesurer dans le A/B | corrigé |
| VIT-011 | js/ui/dom.js:4 show, js/ui/ui.js:42 prompt, :69 way, :72 dot | Les repères (rond, flèche, invite) réécrivent leur attribut hidden à chaque image : un recalcul de style par image : 6 attributs hidden réécrits à chaque image (30/30) ; dot() pèse environ 1 ms par image en x4 | basse | show() n’écrit que si la valeur change | tests au vert ; gain non mesuré | corrigé |

## 3. Interface et expérience

| N° | Où | Problème | Gravité | Correction | Vérifié | État |
|---|---|---|---|---|---|---|
| JEU-004 | js/main.js:291 I.on.click | Au doigt, toucher le rond blanc ou l’objet ne fait rien : Rien : seul le bouton d’action agit | haute | tapScene branché dans main.js ; un toucher dans le vide ne fait rien | vrai toucher simulé : vide → magasin, ordinateur → site ouvert | corrigé |
| JEU-005 | js/assembly/bench.js (barre de l’établi) | À l’établi, l’ordinateur du magasin n’est pas accessible : L’écran est hors champ (projeté à x=1349 sur 852 px) : le toucher est impossible | haute | bouton « Ordinateur » à l’établi, écran touchable, montage gardé | parcours complet au doigt (800×360) et à la souris (1440×900) : montage identique, achat, retour, rouvert | corrigé |
| RES-009 | css/desk.css | Commandes sur téléphone : ce que veut le client était caché sous les boutons : une seule demande à moitié visible | haute | demandes en premier, état redondant masqué, marges réduites | photos avant et après : 4 demandes visibles sur 4 | corrigé |
| UI-004 | css/desk.css | Médaille posée sur l’ordinateur, elle cachait la croix de la comparaison et un nom d’employé : photo avant 800x360-comparaison : médaille sur la croix | haute | la médaille attend la fermeture de l’ordinateur (animation en pause) | visibility hidden vérifiée + photos après | corrigé |
| UI-019 | css/bench.css | Étiquettes de vis empilées sans lien avec leur rond : 6 étiquettes, ronds à 100 px | haute | trait du rond à son étiquette | photo après 667x375-etabli-ronds | corrigé |
| RES-010 | css/desk.css .cmpCard | Comparaison sur téléphone : 3 lignes visibles sur 5 : ventirad, radiateur et stock cachés | moyenne | vignettes à l’horizontale, bandeau compact | photo : 5 lignes sur 5 | corrigé |
| UI-001 | js/ui/list.js | Menu de tri natif hors style : menu gris du système | moyenne | menu du jeu (gameSelect) : liste en coins concentriques, coche sur le choix | 667x375 doigt : ouvrir, choisir « Moins cher » → prix 6, 8, 11, 12 €, focus rendu au bouton | corrigé |
| UI-002 | js/ui/ui.js | Menu Graphismes natif hors style : menu gris du système | moyenne | même menu du jeu, le <select> reste caché avec sa valeur | clavier : Entrée, flèche, Entrée → prefs.quality = med, nom accessible « Graphismes : Moyens » | corrigé |
| UI-005 | css/mobile.css | Bilan du soir : croix 37 px et « Jour suivant » 38 px au doigt : zoom .84 sous 700 px de haut | moyenne | tailles comptées avant le rétrécissement | photos après 800x360 et 667x375 ; mesure des 37/38 px avant | corrigé |
| UI-006 | css/mobile.css | Bouton Menu 40 px au doigt : 74x40 | moyenne | --tap = max(44px,2.75rem) | mesure navigateur 800x360 doigt | corrigé |
| UI-007 | css/mobile.css | Quitter et boutons de l’établi 40 px au doigt : 44x40 | moyenne | --tap | mesure navigateur 800x360 doigt | corrigé |
| UI-008 | css/mobile.css | « Voir un indice » 40 px au doigt : 429x40 | moyenne | --tap | mesure navigateur 800x360 doigt | corrigé |
| UI-009 | css/base.css | Zone morte entre les puces de rayons et filtres : appui entre deux puces sans effet | moyenne | l’écart appartient à la puce de droite | elementFromPoint au milieu de l’écart de 5,8 px → « Élite » | corrigé |
| UI-010 | css/desk.css | Zone morte entre les rubriques de la barre latérale : écart de 5 px mort à la souris | moyenne | l’écart appartient au bouton du dessous | elementFromPoint entre Pièces et Commandes → Commandes | corrigé |
| UI-011 | css/bench.css | Zone morte entre les cases de l’établi : écart .25rem mort | moyenne | ::after sur chaque case sauf la première | pas testé au doigt, lecture du CSS | corrigé |
| UI-012 | css/radio.css | Zone morte entre les stations de radio : écart .4rem mort | moyenne | l’écart appartient à la station | pas testé au doigt | corrigé |
| UI-014 | css/desk.css | Étapes d’une commande distinguées par la seule couleur : fait / en attente : bordure verte ou orange | moyenne | ✓ et ! devant le mot | pas photographié (partie sans commande) | corrigé |
| UI-015 | css/desk.css | Demandes d’un client : rempli ou non par la seule couleur (vert / rouge) : deux pastilles pleines identiques | moyenne | ✓ ou ✕ dans la pastille | pas photographié (partie sans commande) | corrigé |
| COD-004 | js/ui/desk.js:368 | Le bouton Placer et « balayer » pourraient être grisés quand le site est ouvert depuis l’établi | basse | « Placer » grisé avec sa raison ; balayage ignoré à l’établi | lecture du code | corrigé |
| JEU-008 | js/data/goals.js hire | Quête « embauche » : rien ne disait qu’il faut 2 étoiles quand on les a perdues : Conseil sur les salaires, embauche refusée | basse | conseil selon les étoiles | test node | corrigé |
| JEU-009 | js/data/goals.js expo | Quête « expose » : « monte un PC » alors qu’un PC à soi fini est sur l’établi : Le conseil demandait d’en monter un | basse | cas établi ajouté | test node | corrigé |
| UI-013 | css/base.css | Puces : le focus clavier pouvait finir sous le fondu : pas de scroll-padding | basse | scroll-padding-inline:3rem | pas testé au clavier | corrigé |
| UI-016 | css/inspect.css | Boutons ronds de la vue de près dans un cadre à coins moins ronds : rayon 22 dans 15, marge 3 | basse | cadre en pilule (.glass.s l’écrasait) | mesure de concentricité avant/après | corrigé |
| UI-017 | css/desk.css | Portrait d’équipe aussi arrondi que sa carte : 15 dans 15 | basse | moitié du rayon de la carte | mesure navigateur 800x360 doigt | corrigé |
| UI-018 | js/ui/list.js | Face à face : des lignes passaient à côté des boutons collés en bas : bandeau collé sur 2 colonnes sur 3 | basse | case vide collée aussi, étirée | photo après 667x375-comparaison | corrigé |
| UI-021 | css/bench.css | Rond de vis sans retour à l’appui : survol seulement | basse | état :active | pas testé visuellement | corrigé |
| UI-022 | js/core/save.js | Confirmation « sauvegarde illisible » : deux boutons qui font pareil (Compris / Fermer) : vu en donnant un stock inconnu à la partie d’essai | basse | un seul bouton pour un simple avis | photo ; Échap ferme toujours | corrigé |

## 4. Architecture

| N° | Où | Problème | Gravité | Correction | Vérifié | État |
|---|---|---|---|---|---|---|
| COD-016 | js/shop/shop.js:22, laptop.js:16, bench.js/lapbench.js | Code mort et doublon : import ROLES, constante FLOOR, conseil « passer l’animation » écrit deux fois | basse |  | ESLint + 157 tests | corrigé |

## 5. Sécurité

| N° | Où | Problème | Gravité | Correction | Vérifié | État |
|---|---|---|---|---|---|---|

## 6. Optimisations

| N° | Où | Problème | Gravité | Correction | Vérifié | État |
|---|---|---|---|---|---|---|
| DON-018 | js/core/save.js:push | Écriture du compte même sans changement : chaque saveNow écrivait le compte même identique (seul savedAt change) | moyenne | comparaison sans savedAt | tests/donnees.test.mjs | corrigé |
| RES-002 | assets/packs/models.js META.env | La lumière d’ambiance pesait 705 Ko au téléchargement : 705 Ko | moyenne | deux images WebP sans perte (couleur et exposant), 235 Ko | écart relatif maximal 0,39 %, vérifié par l’outil ; photo du magasin contrôlée | corrigé |
| COD-015 | js/assembly/laptop.js show() | L’image de l’écran d’un portable restait sur la carte graphique après le rangement | basse | tx.dispose() à l’extinction, renvoyée au prochain allumage | prouvé par le code (scrap() ne libère que les géométries, assets.js:110) ; mémoire non mesurée | corrigé |
| DON-022 | js/core/save.js:cloud | Lecture du compte relancée toutes les 20 s sans fin : compte injoignable : toutes les 20 s | basse | recul jusqu’à 2 min | preuve par le code, pas de test dédié | corrigé |
| DON-023 | js/core/save.js | Retour du réseau ignoré par l’envoi : attendait la minuterie | basse | envoi au signal online | preuve par le code, non testé | corrigé |
| DON-029 | app/app.js:garder | Carnet rempli de « garde ratée » : base bloquée : une ligne à chaque écriture chassait le reste (40 lignes) | basse | une seule fois | preuve par le code | corrigé |

## 7. Recommandations non faites

| N° | Où | Problème | Gravité | Correction | Vérifié | État |
|---|---|---|---|---|---|---|
| DON-030 | tools/site.py | Si app.js ne se charge pas, écran sans message ni reprise : app.js coupé au réseau : ni barre, ni message, ni réessai après 14 s (observé) | moyenne | écran « Réessayer », reprise seule au retour du réseau (tools/site.py) | app.js bloqué : message, puis bouton → le jeu charge | corrigé |
| COD-059 | index.html:8-9 | Three.js de la version artifact chargé d’un CDN sans empreinte d’intégrité | basse | Ajouter "integrity" à l’importmap et aux modulepreload (empreintes calculées depuis node_modules) | prouvé par le code (0 attribut integrity) | recommandation |
| COD-060 | app/ + tools/site.py | Pas de politique de contenu (CSP) sur le site GitHub Pages | basse | meta Content-Security-Policy dans la page fabriquée : self, fonts.googleapis/gstatic ; à essayer avant mise en ligne (scripts en ligne) | grep | recommandation |
| COD-061 | index.html:6 | Polices chargées chez Google : adresse IP du joueur vue par un tiers | basse | Héberger les polices dans l’appli (demander avant tout téléchargement) | lecture | recommandation |
| COD-062 | eslint complexity | Fonctions très complexes, à découper seulement avec des essais : npc.update 223, radio.writeBar 162, avatar.update 147, bench.update 127, shop.hint 110 | basse |  | ESLint complexity | recommandation |
| COD-063 | eslint | require-atomic-updates : 53 alertes relues dans bench/lapbench/shop/team (objets partagés après await), pas de cas réel trouvé ; celles de acts.js et app.js ne sont pas de mon périmètre | basse |  | lecture partielle | recommandation |
| COD-064 | eslint no-unused-vars | Variables locales inutilisées restantes (elite.js:97 X,Y,Z ; dreams.js F,O ; bench/lapbench v, p, list) : sans effet | basse |  | ESLint | recommandation |
| DON-031 | app/app.js:fill | Page, CSS et icônes téléchargés deux fois au premier lancement : index.html et les css demandés par la page puis redemandés avec ?h= (CSS et page, environ 140 Ko au plus) | basse | ranger la réponse de la page plutôt que redemander | compteur de requêtes (net.mjs) | recommandation |
| DON-032 | js/main.js:226 | buyUpgrade ne refuse pas un travail déjà acheté : un second appel repaie (l’ordinateur cache le bouton et calm() bloque le double clic) | basse | refus « C’est déjà fait. » | lecture du code | corrigé |
| DON-033 | js/core/save.js:push(last) | Fermeture de page : envoi au compte sans vérification : push(true) n’a pas le temps de lire : un appareil en retard peut écrire ; l’autre appareil renvoie la sienne tant qu’il existe | basse | aucune sans lecture synchrone | preuve par le code | recommandation |
| DON-034 | js/data/upgrades.js | Argent sans emploi en fin de partie : bot moyen : 56 000 € au jour 40, 235 000 € au jour 100 | basse | ajouter des dépenses tardives (choix du propriétaire) | bots.mjs 300×100 jours | recommandation |
| DON-035 | js/shop/orders.js | Aucune faillite même pour un joueur faible : 0 faillite sur 500 parties de 40 jours par profil | basse | rien à changer sauf si le risque doit peser | bots.mjs | recommandation |
| DON-036 | js/data/catalog.js | Cartes mères et ventilateurs de luxe purement décoratifs : aucune caractéristique ne les distingue au même socket | basse | assumer (apparence) ou leur donner un effet | lecture du catalogue | recommandation |
| JEU-010 | js/world/acts.js actions() (if (pc) … return L) | PC dans les bras : ordinateur, stock et radio disparaissent sans explication : Aucun bouton, aucun message | basse | non fait (ajouter des boutons pourrait gêner la pose sur l’établi voisin) | lu dans le code | recommandation |
| JEU-011 | js/shop/place.js targets/blocks | Un décor peut être enfermé par d’autres meubles : La borne n’est plus déplaçable tant qu’on n’a pas bougé les meubles autour | basse | non fait : réversible en déplaçant les autres | balayage node : 1 à 2 meubles hors de portée sur des poses aléatoires | recommandation |
| JEU-012 | js/shop/place.js | Petites poches fermées entre meubles : Poches de 0,03 à 0,2 m² inaccessibles au joueur | basse | aucune | balayage node au pas de 4 cm | recommandation |
| UI-024 | css/dialogs.css | Bilan à 800x360 : la dernière ligne passe sous le bouton et demande de défiler sur les très petits écrans : — | basse | à surveiller | photo | recommandation |

## 8. Contrôles réalisés, rien à corriger

| N° | Où | Problème | Gravité | Correction | Vérifié | État |
|---|---|---|---|---|---|---|
| COD-005 | js/assembly/bench.js | Site ouvert avec une pièce en main : la pièce reste en main au retour | basse |  | Chrome invisible 852×393 au doigt (essai site.mjs) : hand=azuro_b650 avant et après | sain |
| COD-006 | js/assembly/bench.js | Pièce disparue du stock pendant qu’on la tenait : reposée au retour (pas de stock −1) | basse |  | Chrome invisible 852×393 au doigt (essai site.mjs) : hand=null | sain |
| COD-007 | js/assembly/bench.js | Site demandé en plein geste (pose) : le geste finit puis le site s’ouvre | basse |  | Chrome invisible 852×393 au doigt (essai site.mjs) : wantSite=true, puis mode panel, pièce posée | sain |
| COD-008 | js/assembly/bench.js | Pendant le test, toucher l’écran passe l’animation sans ouvrir le site | basse |  | Chrome invisible 852×393 au doigt (essai site.mjs) : mode reste bench | sain |
| COD-009 | js/assembly/bench.js | Résultat affiché : le premier toucher hors fenêtre le ferme, sans ouvrir le site | basse |  | Chrome invisible 852×393 au doigt (essai site.mjs) : result caché, desk fermé | sain |
| COD-010 | js/assembly/bench.js | Fermer le site remet le mode établi, montage identique | basse |  | Chrome invisible 852×393 au doigt (essai site.mjs) : build inchangé (JSON de même taille et contenu) | sain |
| COD-011 | js/assembly/bench.js | PC portable : bouton Ordinateur, test et sortie de l’établi | basse |  | Chrome invisible 852×393 au doigt (essai site.mjs) : parcours complet sans erreur | sain |
| COD-012 | js/assembly/bench.js | Souris : le curseur devient une main sur l’écran de l’ordinateur | basse |  | Chrome invisible 852×393 au doigt (essai site.mjs) : cursor=pointer | sain |
| COD-013 | js/assembly/bench.js | Le bouton « Ordinateur » tient à 667×375 sans CSS ajouté | basse |  | Chrome invisible 852×393 au doigt (essai site.mjs) : photo /home/user/wt/photos/code/etabli-bouton.png | sain |
| COD-017 | js/assembly/rules.js | Règles : 1 822 800 combinaisons boîtier×carte×processeur×refroidissement×mémoire×alim×carte graphique, aucune exception | basse |  | script combos.mjs ; 776 776 montages terminés | sain |
| COD-018 | js/assembly/rules.js | Règles : jamais une pièce dite compatible puis refusée, ni l’inverse | basse |  | 0 écart sur toutes les combinaisons | sain |
| COD-019 | js/assembly/rules.js | Règles : montage complet => progress() au maximum | basse |  | 0 écart | sain |
| COD-020 | js/assembly/rules.js | Règles : tout échec du test a un symptôme et un indice | basse |  | 0 échec muet | sain |
| COD-021 | js/assembly/rules.js | Règles : un montage qui échoue au test avait un avis « attention » (watts, chaleur), et un montage sans avis réussit | basse |  | 597 568 réussis, 127 416 watts, 51 792 chaleur ; aucun contre-exemple | sain |
| COD-022 | js/assembly/rules.js | Règles : démontage complet dans l’ordre, l’avancement retombe à 0 | basse |  | échantillon 1 sur 97 + test dédié | sain |
| COD-023 | js/assembly/rules.js | Règles : portables, 48 combinaisons de pièces montées et testées avec succès | basse |  | aucun refus | sain |
| COD-024 | js/assembly/rules.js | Règles : speed() positif sur tout PC qui réussit | basse |  | 0 écart | sain |
| COD-025 | tests/code.test.mjs | Essais automatiques des combinaisons ajoutés au dépôt | basse |  | node --test : 157/157 | sain |
| COD-026 | js/assembly/bench.js place() | Poser une pièce : le stock n’est retiré qu’une fois la pose finie, et la règle est revérifiée avant | basse |  | lecture | sain |
| COD-027 | js/assembly/bench.js takeOff() | Retirer une pièce : le stock est rendu avant l’animation (une sauvegarde au milieu ne perd rien) | basse |  | lecture | sain |
| COD-028 | js/assembly/bench.js place()/dangling()/clear() | Objets 3D d’une pièce posée, fantôme et fil pendant libérés | basse |  | lecture : scrap/dispose sur chaque chemin | sain |
| COD-029 | js/assembly/bench.js skippable()/fail()/halt() | Écouteurs « passer l’animation » retirés à la fin, à l’échec et au chargement d’une autre partie | basse |  | lecture | sain |
| COD-030 | js/assembly/bench.js screwProg() | Divisions de la jauge de vis protégées (au moins une vis, holdK borné) | basse |  | lecture | sain |
| COD-031 | js/core/audio.js:286 | Écoute audio : boucles arrêtées puis débranchées (onended) | basse |  | lecture | sain |
| COD-032 | js/core/audio.js:7-10 | Son coupé quand l’onglet est caché ou le jeu en pause | basse |  | lecture ; rien joué | sain |
| COD-033 | js/core/radio.js:217-229 | Radio : minuterie arrêtée et nœuds débranchés à l’arrêt | basse |  | lecture | sain |
| COD-034 | js/shop/shop.js v_goods | Client « accessoire » : article noté v.took, rendu au stock si la partie est quittée avant paiement | basse |  | lecture + tests shop | sain |
| COD-035 | js/shop/shop.js v_buypc | Acheteur d’un PC exposé : le PC reste noté à sa place tant qu’il n’a pas payé | basse |  | lecture | sain |
| COD-036 | js/shop/shop.js cash() | Argent noté dès le début du paiement : quitter pendant le geste ne perd rien | basse |  | lecture | sain |
| COD-037 | js/shop/shop.js reset(), team.js reset() | Rechargement : attentes, personnes, PC en route et demandes remis à zéro | basse |  | lecture + tests | sain |
| COD-038 | js/shop/shop.js run() | Visite qui lève une erreur : demande, comptoir et PC remis en place, la journée continue | basse |  | lecture | sain |
| COD-039 | js/shop/shop.js close() | Fin de journée enregistrée d’un bloc avant le rideau : recharger ne la rejoue pas | basse |  | lecture | sain |
| COD-040 | js/shop/team.js giveBack() | Technicien renvoyé avec un PC en cours : rendu à l’étagère ou au comptoir, refus clair s’il n’y a pas de place | basse |  | lecture | sain |
| COD-041 | js/shop/team.js serve() | Vendeur : PC pas pris ou demande annulée en route, le PC revient sur l’étagère | basse |  | lecture | sain |
| COD-042 | js/shop/team.js stockUp() | Magasinier : article retiré du stock au moment où il le prend en main et enregistré | basse |  | lecture | sain |
| COD-043 | js/shop/team.js give() | Technicien : travail, pièces et PC enregistrés dès qu’on le lui confie | basse |  | lecture | sain |
| COD-044 | js/shop/team.js open() | Carton ouvert par le magasinier : contenu rangé et enregistré d’un bloc avant la suite du geste | basse |  | lecture | sain |
| COD-045 | js/shop/team.js anime()/update() | Courant coupé : l’atelier du technicien et les corvées s’arrêtent et reprennent | basse |  | lecture | sain |
| COD-046 | js/ui/radio.js:14, js/shop/place.js:68 | Aucun innerHTML avec une donnée de sauvegarde ou du joueur (2 gabarits fixes) | basse |  | grep + lecture | sain |
| COD-047 | js/ui/dom.js:3 | Les textes passent par textContent (el()) | basse |  | lecture | sain |
| COD-048 | js/, app/, index.html | Aucun eval, new Function, document.write, postMessage de fenêtre, sendBeacon ni WebSocket | basse |  | grep + ESLint no-eval/no-implied-eval/no-new-func | sain |
| COD-049 | historique git | Aucune clé ni jeton dans les fichiers ni dans les 61 commits (3 faux positifs : base64 de assets/packs) | basse |  | motifs sk-, ghp_, github_pat_, AKIA, AIza, clés privées, Bearer | sain |
| COD-050 | git log | Aucune adresse électronique autre que les adresses noreply dans l’historique | basse |  | grep | sain |
| COD-051 | app/app.js:25-29 | Rien n’est envoyé par le jeu : le carnet de bord ne part que si le joueur le copie ou le partage | basse |  | lecture | sain |
| COD-052 | tools/site.py:18-26 | L’appli GitHub Pages sert Three.js elle-même (aucun CDN de script) | basse |  | lecture | sain |
| COD-053 | app/sw.js:22 | Service worker : fichiers différés vérifiés par SHA-256 avant d’être gardés | basse |  | lecture | sain |
| COD-054 | index.html:8 | Three.js à version fixe (0.187.0) | basse |  | lecture | sain |
| COD-055 | js/ | Aucun appel réseau dans js/ (hors modules et images) | basse |  | grep fetch/XHR | sain |
| COD-056 | garage.js, shop.js:206 | Fonctions « jamais appelées » signalées par le script : appelées par nom calculé (s_*, v_*) | basse |  | vérification à la main | sain |
| COD-057 | js/ | Identifiants HTML « absents » signalés : ce sont des sélecteurs de balise | basse |  | vérification à la main | sain |
| COD-058 | js/assembly | Imports circulaires models↔elite et models↔laptop : sans effet (aucun usage au chargement) | basse |  | tests et jeu chargés | sain |
| COD-065 | js/, app/ | ESLint : aucun no-undef, no-unreachable, no-dupe-keys, no-self-assign réel (ImageData et Storage : globales du navigateur) | basse |  | eslint 10 | sain |
| COD-066 | js/ | TypeScript --checkJs : 9 800 messages de typage attendus sans types ; les appels à mauvais nombre d’arguments relus sont des promesses sans paramètre | basse |  | tsc 6, filtre TS2554/2349/2769 | sain |
| COD-067 | css/ | Aucun sélecteur CSS de mon périmètre sans élément (les t-*, n-*, fit-bad sont composés en JS) | basse |  | script + vérification | sain |
| DON-037 | js/core/repair.js | Partie saine : aucun champ modifié ni signalé : vérifié bon | basse |  | tests/donnees.test.mjs | sain |
| DON-038 | js/core/state.js | Migration rejouée deux fois : même résultat : vérifié bon | basse |  | fuzz 6000 | sain |
| DON-039 | js/core/state.js | Partie très grande (45 Ko) chargée en 0,8 ms : vérifié bon | basse |  | size.mjs, node | sain |
| DON-040 | js/core/save.js | Partie coupée : original gardé, rien écrit avant de jouer : vérifié bon | basse |  | tests/save.test.mjs | sain |
| DON-041 | js/core/repair.js | Aucun prototype pollué par une partie piégée : vérifié bon | basse |  | tests/donnees.test.mjs | sain |
| DON-042 | js/core/repair.js | Stock, meuble, pièce inconnus retirés et signalés ; original copié : vérifié bon | basse |  | tests/repair.test.mjs | sain |
| DON-043 | js/shop/orders.js:tidyOwners | Commande sans PC ou PC sans commande remis d’aplomb : vérifié bon | basse |  | fuzz (tidyOwners), tests existants | sain |
| DON-044 | js/core/save.js | Jamais d’écriture sur le compte avant de l’avoir lu : vérifié bon | basse |  | tests/save.test.mjs | sain |
| DON-045 | js/core/save.js | Trois appareils : la partie la plus avancée gagne, sans boucle d’envoi : vérifié bon | basse |  | tests/save.test.mjs | sain |
| DON-046 | js/core/save.js:choose | Horloge en retard sur un appareil : pas de retour en arrière : vérifié bon | basse |  | tests/save.test.mjs | sain |
| DON-047 | js/core/save.js:drop | Partie supprimée ne revient pas d’un autre appareil : vérifié bon | basse |  | tests/save.test.mjs | sain |
| DON-048 | js/core/save.js:save | Navigateur plein : pas d’écrasement, message dans le menu : vérifié bon | basse |  | tests/save.test.mjs + lecture de main.js saveLabel | sain |
| DON-049 | js/shop/orders.js | Argent = départ + entrées − sorties (1500 parties de 40 j, 900 de 100 j) : vérifié bon | basse |  | bots.mjs, 0 écart | sain |
| DON-050 | js/shop/orders.js | Argent toujours entier, stock jamais négatif : vérifié bon | basse |  | bots.mjs | sain |
| DON-051 | js/shop/orders.js:unpack | Carton ouvert : aucune pièce n’apparaît ni ne disparaît : vérifié bon | basse |  | bots.mjs | sain |
| DON-052 | js/shop/orders.js:buyCart | Panier : second « Commander » refusé (panier vidé d’un bloc) : vérifié bon | basse |  | lecture + test panier | sain |
| DON-053 | js/shop/orders.js:room | Découvert borné : achat refusé sous −1000 € : vérifié bon | basse |  | tests existants shop | sain |
| DON-054 | js/shop/shop.js:238 | Vente d’un PC exposé : encaissement et retrait du post-it dans la même image : vérifié bon | basse |  | lecture du code | sain |
| DON-055 | js/shop/shop.js:254 | Article pris au présentoir rendu si la partie est quittée avant paiement : vérifié bon | basse |  | lecture du code | sain |
| DON-056 | js/data/catalog.js | Aucun prix nul ni vente à perte dans catalog et goods : vérifié bon | basse |  | pieces.mjs | sain |
| DON-057 | js/data/catalog.js | Aucune pièce dominée (même rayon, meilleure et moins chère) : vérifié bon | basse |  | pieces.mjs | sain |
| DON-058 | js/data/people.js | Les 11 commandes modèles sont rentables et remplissent leur demande : vérifié bon | basse |  | pieces.mjs + bots | sain |
| DON-059 | js/shop/orders.js:STARS | Étoiles : bot bon 10★ au j22, moyen j25, faible j39 (31 %) puis j42 : vérifié bon | basse |  | bots.mjs | sain |
| DON-060 | app/app.js | Démarrage wifi/4G/perte 10 % : réussit, 2,8 à 4,7 s avec le faux jeu : vérifié bon | basse |  | Playwright, faux jeu, réseau simulé (net.mjs) | sain |
| DON-061 | app/app.js | 4G dégradée (300 ms + gigue, 300 Ko/s) : réussit en 21 s avec la barre de progression : vérifié bon | basse |  | Playwright, faux jeu, réseau simulé (net.mjs) | sain |
| DON-062 | app/app.js | Téléchargement coupé : message puis « Réessayer » démarre : vérifié bon | basse |  | Playwright, faux jeu, réseau simulé (net.mjs) | sain |
| DON-063 | app/sw.js | Deuxième lancement hors ligne : démarre, partie gardée, 0 requête servie par le réseau : vérifié bon | basse |  | Playwright, faux jeu, réseau simulé (net.mjs) | sain |
| DON-064 | app/app.js | Cache plein ou interdit : le jeu démarre par le réseau : vérifié bon | basse |  | Playwright, faux jeu, réseau simulé (net.mjs) | sain |
| DON-065 | app/app.js | IndexedDB muette : démarre après 5 s d’attente : vérifié bon | basse |  | Playwright, faux jeu, réseau simulé (net.mjs) | sain |
| DON-066 | app/app.js | Stockage interdit : l’accueil puis le jeu démarrent : vérifié bon | basse |  | Playwright, faux jeu, réseau simulé (net.mjs) | sain |
| DON-067 | app/sw.js | Mise à jour au titre : rechargement unique : vérifié bon | basse |  | Playwright, faux jeu, réseau simulé (net.mjs) (deux onglets) | sain |
| DON-068 | app/app.js | Aucune boucle de rechargement après un démarrage raté (une remise à neuf) : vérifié bon | basse |  | Playwright, faux jeu, réseau simulé (net.mjs) | sain |
| DON-069 | app/app.js:rapport | Carnet de bord : pas de donnée personnelle, rien envoyé sans geste : vérifié bon | basse |  | lecture du code | sain |
| DON-070 | js/ui/radio.js:14 | Contenu d’une sauvegarde affiché par textContent ; les innerHTML sont des gabarits fixes : vérifié bon | basse |  | grep innerHTML | sain |
| DON-071 | app/sw.js:one | sw.js n’accepte un fichier que si son empreinte correspond : vérifié bon | basse |  | lecture du code | sain |
| JEU-013 | js/data/goals.js | Quête 1 « power » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-014 | js/data/goals.js | Quête 2 « door » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-015 | js/data/goals.js | Quête 3 « case » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-016 | js/data/goals.js | Quête 4 « build » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-017 | js/data/goals.js | Quête 5 « test » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-018 | js/data/goals.js | Quête 6 « shelf » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-019 | js/data/goals.js | Quête 7 « sell » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-020 | js/data/goals.js | Quête 8 « fix » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-021 | js/data/goals.js | Quête 9 « clean » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-022 | js/data/goals.js | Quête 10 « vitrine » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-023 | js/data/goals.js | Quête 11 « order » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-024 | js/data/goals.js | Quête 12 « stand » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-025 | js/data/goals.js | Quête 13 « paint » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-026 | js/data/goals.js | Quête 14 « expo » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-027 | js/data/goals.js | Quête 15 « stars » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-028 | js/data/goals.js | Quête 16 « hire » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-029 | js/data/goals.js | Quête 17 « showroom » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-030 | js/data/goals.js | Quête 18 « salle » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-031 | js/data/goals.js | Quête 19 « bijou » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-032 | js/data/goals.js | Quête 20 « luxe » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-033 | js/data/goals.js | Quête 21 « crown » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-034 | js/data/goals.js | Quête 22 « lapduo » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-035 | js/data/goals.js | Quête 23 « laphot » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-036 | js/data/goals.js | Quête 24 « lapmax » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-037 | js/data/goals.js | Quête 25 « lapruin » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-038 | js/data/goals.js | Quête 26 « lapchamp » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-039 | js/data/goals.js | Quête 27 « pcmess » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-040 | js/data/goals.js | Quête 28 « pclast » : active à son tour, identique après rechargement, terminée par les vraies règles : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-041 | js/data/goals.js | Quête 29 « legend » : active à son tour, identique après rechargement : conforme | basse |  | tests/jeu.test.mjs « 29 quêtes à la suite » (node, sans 3D) | sain |
| JEU-042 | js/data/goals.js early | Toutes les conditions remplies dans le désordre puis perdues : la suite passe quand même : conforme | basse |  | tests/jeu.test.mjs | sain |
| JEU-043 | js/shop/shop.js run/room | Première cliente : PC laissé au comptoir puis rechargement, « Prendre le PC » reste proposé : conforme | basse |  | lu dans le code | sain |
| JEU-044 | js/world/acts.js actions | Fermer le magasin impossible avant la première réparation : aucune journée sans client de la quête 8 : conforme | basse |  | lu dans le code | sain |
| JEU-045 | js/shop/orders.js planDay | Quêtes 22 à 28 : le client vient dans la journée si la caisse peut avancer les pièces : conforme | basse |  | tests existants quetes-*.test.mjs et tests/jeu.test.mjs | sain |
| JEU-046 | js/player/controller.js collide | Sans meubles, garage d’origine : ni poche, ni tremblement, toutes les actions à portée : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide | sain |
| JEU-047 | js/player/controller.js collideHeld | PC dans les bras, meublé, garage d’origine : marche au hasard depuis le départ, jamais coincé (1re et 3e personne) : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide, 6000 trajets | sain |
| JEU-048 | js/shop/place.js reason | garage d’origine : chacun des 13 meubles trouve une place valable : conforme | basse |  | Chrome, placer.reason réel | sain |
| JEU-049 | js/player/controller.js collide | Sans meubles, après nettoyage : ni poche, ni tremblement, toutes les actions à portée : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide | sain |
| JEU-050 | js/player/controller.js collideHeld | PC dans les bras, meublé, après nettoyage : marche au hasard depuis le départ, jamais coincé (1re et 3e personne) : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide, 6000 trajets | sain |
| JEU-051 | js/shop/place.js reason | après nettoyage : chacun des 13 meubles trouve une place valable : conforme | basse |  | Chrome, placer.reason réel | sain |
| JEU-052 | js/player/controller.js collide | Sans meubles, vitrine : ni poche, ni tremblement, toutes les actions à portée : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide | sain |
| JEU-053 | js/player/controller.js collideHeld | PC dans les bras, meublé, vitrine : marche au hasard depuis le départ, jamais coincé (1re et 3e personne) : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide, 6000 trajets | sain |
| JEU-054 | js/shop/place.js reason | vitrine : chacun des 13 meubles trouve une place valable : conforme | basse |  | Chrome, placer.reason réel | sain |
| JEU-055 | js/player/controller.js collide | Sans meubles, grandes étagères + étagère à finir + comptoir bois : ni poche, ni tremblement, toutes les actions à portée : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide | sain |
| JEU-056 | js/player/controller.js collideHeld | PC dans les bras, meublé, grandes étagères + étagère à finir + comptoir bois : marche au hasard depuis le départ, jamais coincé (1re et 3e personne) : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide, 6000 trajets | sain |
| JEU-057 | js/shop/place.js reason | grandes étagères + étagère à finir + comptoir bois : chacun des 13 meubles trouve une place valable : conforme | basse |  | Chrome, placer.reason réel | sain |
| JEU-058 | js/player/controller.js collide | Sans meubles, showroom : ni poche, ni tremblement, toutes les actions à portée : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide | sain |
| JEU-059 | js/player/controller.js collideHeld | PC dans les bras, meublé, showroom : marche au hasard depuis le départ, jamais coincé (1re et 3e personne) : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide, 6000 trajets | sain |
| JEU-060 | js/shop/place.js reason | showroom : chacun des 13 meubles trouve une place valable : conforme | basse |  | Chrome, placer.reason réel | sain |
| JEU-061 | js/player/controller.js collide | Sans meubles, devanture de luxe : ni poche, ni tremblement, toutes les actions à portée : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide | sain |
| JEU-062 | js/player/controller.js collideHeld | PC dans les bras, meublé, devanture de luxe : marche au hasard depuis le départ, jamais coincé (1re et 3e personne) : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide, 6000 trajets | sain |
| JEU-063 | js/shop/place.js reason | devanture de luxe : chacun des 13 meubles trouve une place valable : conforme | basse |  | Chrome, placer.reason réel | sain |
| JEU-064 | js/player/controller.js collide | Sans meubles, tous travaux + technicien : ni poche, ni tremblement, toutes les actions à portée : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide | sain |
| JEU-065 | js/player/controller.js collideHeld | PC dans les bras, meublé, tous travaux + technicien : marche au hasard depuis le départ, jamais coincé (1re et 3e personne) : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide, 6000 trajets | sain |
| JEU-066 | js/shop/place.js reason | tous travaux + technicien : chacun des 13 meubles trouve une place valable : conforme | basse |  | Chrome, placer.reason réel | sain |
| JEU-067 | js/player/controller.js | Marche sans PC contre tous les obstacles (16 directions) : aucun tremblement, meublé ou non : conforme | basse |  | balayage node avec les vrais obstacles extraits du jeu (Chrome) et Player.collide | sain |
| JEU-068 | js/player/controller.js collide | Le saut ne change pas les collisions : pas de saut coincé sur un meuble : conforme | basse |  | lu dans le code (collide ignore la hauteur du joueur) | sain |
| JEU-069 | js/core/state.js migrate | Chaque meuble : rempli, sauvegardé puis relu à l’identique : conforme | basse |  | tests/jeu.test.mjs | sain |
| JEU-070 | js/shop/orders.js endDay | 40 jours × 40 parties avec vendeur et technicien : argent entier, loyer+salaires exacts, faillite seulement sous -1,000 € : conforme | basse |  | tests/jeu.test.mjs | sain |
| JEU-071 | js/world/acts.js gesture, place.js placedAt | Double appui : un seul geste à la fois (verrou), meuble non repris par un second appui : conforme | basse |  | lu dans le code | sain |
| JEU-072 | js/world/acts.js actions | Courant coupé : établi, ordinateur, radio et caisse disent pourquoi : conforme | basse |  | lu dans le code | sain |
| JEU-073 | js/world/acts.js actions | Étagère pleine et étagère à finir pleine : message au lieu d’un refus muet : conforme | basse |  | lu dans le code | sain |
| JEU-074 | js/shop/place.js store | Revente d’un meuble : deux appuis, PC exposé à reprendre d’abord, articles rendus à la réserve : conforme | basse |  | lu dans le code | sain |
| JEU-075 | js/world/acts.js | Partie neuve au téléphone : courant, rideau, boîtier, pose à l’établi, sans verrou resté : conforme | basse |  | Chrome 852×393, actions déclenchées par le code | sain |
| RES-021 | tools/essais/campagne.mjs | Campagne de jeu accélérée : 206 641 images de jeu, 0 erreur, 0 valeur impossible, 0 blocage | basse |  | sans dessin 3D ; aucune journée terminée par le robot | sain |
| RES-022 | tools/essais | Parcours atelier → site → rayon → recherche → fiche → achat → retour : un seul achat malgré un double-clic (20 000 → 19 251 €), montage identique, sauvegarde à jour | basse |  | 2 passages complets | sain |
| RES-023 | reboot-pc/js, app, tools | Revue de sécurité des lignes ajoutées : un seul HTML, fixe ; aucun envoi ; aucun secret ni adresse privée | basse |  | lecture et recherche | sain |
| UI-023 | js/ui/inspect.js | Fiche pièce : la pièce 3D restait invisible sur la photo 0,9 s après ouverture : fond seul (rendu logiciel) | basse | rien à corriger : la pièce s’affiche, le rendu sans carte graphique était seulement lent | photo 2,5 s après l’ouverture | sain |
| UI-025 |  | Contraste des textes ≥ 4,5:1 (3:1 en grand) : conforme | basse | — | calcul approché du fond composé : aucun sous le seuil | sain |
| UI-026 |  | Contraste des textes, ordinateur 1440x900 : conforme | basse | — | même calcul : aucun sous le seuil | sain |
| UI-027 |  | Aucun texte coupé : conforme | basse | — | scrollWidth > clientWidth sur les textes : aucun | sain |
| UI-028 |  | Aucun texte coupé : conforme | basse | — | aucun | sain |
| UI-029 |  | Tous les contrôles ont un nom accessible : conforme | basse | — | aucun bouton sans texte, aria-label, label ou title | sain |
| UI-030 |  | Rubrique active bien visible (fond blanc plein) : conforme | basse | — | photos | sain |
| UI-031 |  | Flèche des rayons : reste à sa place en fin de course (retournée), ne disparaît pas sous le doigt : conforme | basse | — | lecture list.js fade() | sain |
| UI-032 |  | Fondu au bord des puces défilantes : conforme | basse | — | photo | sain |
| UI-033 |  | Croix toujours en haut à droite des fenêtres : conforme | basse | — | photos | sain |
| UI-034 |  | Une seule action blanche par fenêtre : conforme | basse | — | photos | sain |
| UI-035 |  | Animations réduites prises en compte : conforme | basse | — | lecture | sain |
| UI-036 |  | Focus clavier visible (contour bleu) : conforme | basse | — | lecture et photos | sain |
| UI-037 |  | Montants avec signe, pas la couleur seule : conforme | basse | — | photos | sain |
| UI-038 |  | Lignes de compatibilité avec icône : conforme | basse | — | lecture bench.css | sain |
| UI-039 |  | Chiffres tabulaires : conforme | basse | — | lecture | sain |
| UI-040 |  | Champs à 16 px au moins au doigt (pas de zoom iPhone) : conforme | basse | — | lecture | sain |
| UI-041 |  | Accueil au doigt : réglages derrière leur bouton, rien hors écran : conforme | basse | — | photos | sain |
| UI-042 |  | Dialogue client entier et boutons de 44 px ou plus : conforme | basse | — | photos | sain |
| UI-043 |  | État vide des commandes et du panier avec une action : conforme | basse | — | photos | sain |
| UI-044 |  | Radio entière sans défiler : conforme | basse | — | photos | sain |
| UI-045 |  | Établi : halo de 46 px au PC, 58 px au doigt autour de chaque rond : conforme | basse | — | lecture | sain |
| UI-046 |  | Tests du projet au vert : conforme | basse | — | 154 sur 154 | sain |
| VIT-005 | js/main.js play/start | Aucun rechargement de page déclenché par « Jouer » : reload seulement : carte graphique perdue (bouton « Recharger »), mise à jour de l'appli (app/app.js), appli neuve après échec de démarrage | basse |  | lecture du code | sain |
| VIT-006 | js/assembly/bench.js, js/ui/* | Pas de fuite mémoire : établi, ordinateur, fiche, personnage, PC de rêve (20 cycles) : formes et textures stables (±2), tas JS +1 à 2 Mo, noeuds et écouteurs stables ; programmes +5 après 20 cycles PC de rêve / personnage (variantes compilées une fois) | basse |  | Chrome sans écran, dessins neutralisés | sain |
| VIT-007 | js/world/acts.js pickUp/toBench | Pas de fuite mémoire : 30 PC pris et reposés à l'établi : formes 918 -> 918, textures 275 -> 277, objets 697 -> 697, écouteurs 680 -> 680 | basse |  | idem | sain |
| VIT-008 | js/shop/shop.js close | Pas de fuite mémoire sur 10 journées closes d'affilée : formes 919 -> 920, textures 248, objets 697 | basse |  | journées enchaînées sans clients simulés | sain |
| VIT-015 | js/main.js toQuality, auto | Changer de qualité en jeu ne recompile que si les effets changent, et prépare avant de basculer : ombres et résolution sans recompilation (le soleil garde son ombre) ; compile() puis attente des programmes avant applyQuality | basse |  | lecture du code, pas mesuré | sain |
| VIT-016 | js/main.js:78 et askLost, app/app.js neuf()/controllerchange | Retour à zéro possible seulement si justifié : perte de la carte graphique, mise à jour à l'écran titre, démarrage raté : contexte perdu : partie enregistrée puis reprise ou bouton Recharger ; mise à jour appliquée seulement menu titre visible ; neuf() une fois par ouverture | basse |  | lecture du code, pas reproduit | sain |
| VIT-017 | js/core/assets.js sharpen, js/main.js behind | Textures fines (17 Mo) jamais demandées au téléphone ; sur PC chargées après le titre, une à la fois : small : return ; sinon après 900 ms, décodage à part, pause entre deux images ; pas d'annulation (inutile, pas de changement de scène) | basse |  | lecture du code | sain |
| VIT-018 | mesure.mjs, qualité med | Dessins par image au magasin sous la limite de 400, image inchangée : établi 339 -> 332, 4 clients ~299 -> 294, rue 177-181 -> 139-141 ; photo du magasin avant/après : écart 0 (photos/vitesse/avant-apres-*.png) | basse |  | mesure.mjs + comparaison de photos | sain |
