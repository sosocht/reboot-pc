# REBOOT PC

Simulateur 3D de magasin d'informatique, dans le navigateur (Mac, Windows, téléphone). Three.js 0.187, modules ES, aucune compilation.

## Lancer
`python3 -m http.server 8123` dans ce dossier, puis http://localhost:8123. Ajouter `?test=1` pour jouer sans toucher à sa vraie partie.

## Où est quoi
| Dossier | Rôle |
|---|---|
| `js/data/` | Les données : `catalog.js` (pièces), `explain.js` (textes des repères), `people.js` (clients et commandes), `goods.js` (accessoires), `upgrades.js` (travaux), `decor.js` (meubles), `goals.js` (29 objectifs), `medals.js` (20 succès). Ajouter du contenu = ajouter une entrée. |
| `js/assembly/rules.js` | Règles pures : compatibilité et avis avant achat, ordre de montage, pannes, watts, performances. |
| `js/assembly/bench.js`, `pcview.js`, `monitor.js` | Gestes à l'établi, outils (Vérifier, Souffler, Clé USB), poussière, écran de test. |
| `js/assembly/laptop.js`, `lapbench.js` | PC portables : modèle 3D (capot, écran, sacoche) et gestes propres à l'établi (retourner, ouvrir, tester). |
| `js/assembly/models.js`, `brands.js`, `art.js` | Modèles 3D aux dimensions réelles, logos inventés, étiquettes. |
| `js/shop/orders.js` | Règles pures : commandes, pannes des clients, prix, réputation, loyer, journées. |
| `js/shop/shop.js`, `team.js`, `place.js` | Journée et visites des clients, employés, pose des meubles. |
| `js/ui/` | Interface : ordinateur (`desk.js`), fiche du PC (`pcinfo.js`), vue rapprochée (`inspect.js`), personnage (`skin.js`), radio, dialogues. |
| `js/world/` | Magasin et ses finitions, rue, passants, déplacements (`nav.js`), gestes du joueur (`acts.js`). |
| `js/player/` | Personnage, tenues et cheveux (`looks.js`), caméras, commandes. |
| `js/core/` | Chargement, sauvegarde, sons et radio de synthèse, animations. |
| `assets/` | Textures sources WebP (`tex`, `mod`) et `packs/`, la version compactée que charge le jeu (`python3 tools/pack-textures.py` après un changement ; `tools/pack-people.py` pour les personnes `p_*.js`). (Poly Haven CC0, Rocketbox MIT). Licences : `assets/CREDITS.txt`. |

## Sauvegarde
Copie immédiate dans le navigateur, puis sur le compte Claude quand le jeu tourne en artifact. Un seul joueur, trois parties au plus (`SLOTS`, `games`, `roomFor` dans `save.js`, liste « Mes parties » du menu : `slots` dans `main.js`). Une seule est en cours : chaque appareil la suit en direct et reprend tout seul la plus avancée. Les autres attendent dans `kept`, reconnues par leur `gid` (« n… » créée par le joueur, « g… » d'avant). Une partie supprimée est notée dans `gone`, pour qu'un autre appareil ne la fasse pas revenir. Les copies de secours d'une même partie ne prennent pas de place.

Les parties de la phase 1 (format 1) sont converties au chargement.

## Vérifier
- Règles, magasin, objectifs, déplacements, sauvegarde : `node --test tests/*.test.mjs`
- Jeu simulé, dans la console avec `?test=x` : `tests/helpers.js` (gestes), `tests/shop-play.js` (clients), `tests/film.js` (planche photo de chaque geste, en 1re et 3e personne), `tests/auto.js` (joue seul plusieurs jours : `await autoPlay({days:4})`), `tests/perf.js` (coût d'une image).
- Pages isolées : `tests/bench.html`, `desk.html`, `place.html`, `radio.html`, `skin.html`, `head.html`, `viewer.html`.

- Vrais essais dans un Chrome invisible et muet, sans serveur : `python3 tools/essais/chrome.py node tools/essais/robot.mjs robot clics` (joue 3 jours, clique partout), et avec `"$PWD" - PORT` : `quete.mjs … 0 à 6` (une quête entière), `rayon.mjs … ferme|ouvert`, `carte.mjs … A|B`, `bur.mjs … vrai|quete`. Photos dans le dossier temporaire `reboot-essais/`. `commun.mjs` trouve Chrome et fabrique la partie d'essai.

## État : phases 1 à 6 en place
1. Montage complet, test et pannes.
2. Clients, commandes, achat de pièces livrées en carton, argent, loyer.
3. Réparations : symptôme, recherche avec les outils, garantie si la panne revient. La panne n'est jamais donnée d'avance.
4. Travaux, meubles à poser, vitrine, showroom, magasin de luxe.
5. Rue animée derrière la vitre, clients variés, radio à 4 stations.
6. Vendeur, magasinier, technicien, succès, choix du personnage.

### Dernière version
- Téléphone : `index.html` pose `html.tactile` (écran tactile) ; tout le style est dans `css/mobile.css`, un PC n'a jamais cette classe. Joystick, `#act`, `#act2`, `#jump`, message « Tourne ton téléphone » (`#tourne`). Plein écran sous l'encoche et sous les boutons de l'app Claude (`viewport-fit=cover`) : toute position se cale sur `--st --sr --sb --sl`. Textures légères seulement : 17 Mo de moins.
- En haut à gauche : images par seconde (`meter` dans `main.js`) et version du jeu (`js/data/version.js`, une ligne par grosse mise à jour, le numéro suit).
- Sommes d'argent : toujours `mille()` (`js/data/money.js`) ou `eur()`, avec une virgule après les milliers (13,126 €), choix du joueur.
- PC portables à monter soi-même : boîtiers vides (`slot:'laptop'`, rangés dans `s.cases` comme les autres, `isCase`), carte graphique `lgpu`, SSD `lap:true`. `LAPITEMS` et `forLap` disent ce qui est « pour PC portable » (sous cadenas avant la quête 21). `lapFor(slot)` ajoute les SSD de portable, que `idsFor` ne propose pas. En vente, un portable est montré ouvert et allumé (`expo`), et dans sa housse dès qu'on le prend. `repair.js` ajoute sa carte graphique au portable d'un client d'avant, jamais à celui du joueur.
- Pièces de luxe (`lux:true` dans `catalog.js`) : deux par rayon, au-dessus de tout le reste, jusqu'à 5,990 € (GX 6090 Titan). Looks `titane` et `royale` dans `elite.js`, blindages `heat` dans `models.js`.
- Réputation : 10 étoiles (`O.STARS`). Au-delà de la 5e, les réparations sont mieux payées.
- Quêtes d’après 5 étoiles (`QUESTS` dans `people.js`) : cinq de portables (`LAPHARD`), puis deux de PC fixes très abîmés (`PCHARD` : `bad` les pannes, `off` les pièces non vissées, `swap` la mauvaise pièce). `planDay` envoie leurs clients, `R.asks` dit ce que le client veut en plus (`b.want`, `b.keep`). Le technicien ne prend pas ces deux PC (`O.master`).
- PC portables : clients et rayon « Portables » dès la quête des 5 étoiles (`O.laps`). Pannes `lap*` dans `people.js`, cases `LAPTOP` dans `catalog.js`. Le technicien n'y touche pas. Leurs pièces (`R.LAPONLY`, dont la carte mère `lmb`) se voient tout en bas de chaque rayon, sous cadenas avant cette quête (`O.locked`). Un vieux portable sans `lmb` la reçoit au chargement (`repair.js`).
- Étagère des PC à finir (`s.wip`, 4 places) : 690 € dans Travaux › Atelier à 3 étoiles. `O.canPark` dit ce qui peut y aller. Dans Commandes, « Confier à Bruno » envoie le technicien y chercher un PC.
- Accessoires : 27 fiches dans `goods.js` (rayon, marque, boîte), modèles dans `js/world/decor3d.js` et `js/world/gadgets.js`.
- Après un nouveau produit, ou un modèle 3D retouché : `python3 tools/essais/chrome.py node tools/photos.mjs` refait sa photo (catalogue et mur de rêve). Un test le rappelle.
- Chronométrer le démarrage, « Jouer » et le site de l'ordinateur : `python3 tools/essais/chrome.py node tools/essais/demarrage.mjs [dossier] [tel|pc]`. Faire jouer un robot et surveiller chaque image : `… tools/essais/campagne.mjs neuve|avancee [graine]`.
- Après l'ajout d'un fichier dans `js/` : `python3 tools/preload.py` met à jour le préchargement de `index.html`.
- Découvert : l'argent descend jusqu'à `O.FLOOR` (−1 000 €) ; en dessous le soir, faillite et nouvelle partie. `O.risk` prévient avant l'achat (panier), en magasin (pastille « Faillite ce soir ») et avant de fermer.
- Commandes : le joueur choisit pour quel client il travaille. PC sans panneau vitré ni toit jouables, clavier AZERTY complet.
- Interface refaite : un fichier CSS par écran (`base.css` porte le style commun), `js/ui/` découpé en `dom.js`, `list.js` (stock, panier), `tray.js` (établi), `pcinfo.js` (prix, watts, compatibilité). Chaque fenêtre se ferme par sa croix, Échap ou un clic à côté.
- Haut de gamme : `js/assembly/elite.js` (boîtiers panoramiques, circuits d'eau sur mesure).
- PC en vente : branchés et allumés (`expoTick` dans `js/world/acts.js`), éteints quand on coupe le courant.
- Établi : prix de chaque pièce et total ; touche R « Échanger » (`swap` dans `js/world/acts.js`).
- Le courant se coupe et se remet à tout moment.
- Tri « Récent » dans toutes les listes de pièces : `s.bought` garde le rang d'achat de chaque modèle, le dernier acheté passe en premier.
- Photos du catalogue : `js/ui/photo.js` cadre tous les produits pareil (angle, taille, lumière, ombre).
- Vue rapprochée : `js/ui/stage.js` montre la pièce dans un PC fini (`js/shop/showcase.js` choisit des pièces compatibles) ou l'accessoire sur un bureau.
- PC de rêve de Souheil : modèles dans `js/assembly/dreams.js`, mur dans `js/world/dreamwall.js`, visite plein écran dans `js/ui/dream.js`.
- `tests/clics.js` clique tous les boutons à une taille donnée ; `tests/elite.js` fournit des PC haut de gamme.

### Limites connues
- Deux personnages au choix : un homme et une femme. Coiffure, barbe et teint ne se règlent que sur l'homme ; lunettes, couleurs et taille sur les deux. Les quatre autres corps servent aux clients et aux employés.
- Personnages de qualité jeu vidéo (Rocketbox), pas des scans de films : les cheveux et les plis du visage restent simplifiés.
- Le joueur ne sort pas dans la rue (choix voulu).
- Radio et sons mesurés, mais jamais jugés à l'oreille.
- Téléphone vérifié par émulation, pas encore sur un vrai appareil.
- L'équilibrage (prix, réputation) est vérifié par calcul, pas par de longues parties.

## Mettre à jour l'artifact
Envoyer `index.html`, `css/`, `js/` et `assets/packs/` (pas `tests/`, `tools/`, ni les textures sources).

## Le jeu en appli, sans Claude (GitHub Pages)
Lien : https://sosocht.github.io/reboot-pc/, servi par la branche `gh-pages` de ce dépôt. Tout y est fabriqué par `python3 tools/site.py /dossier/de/la/branche-gh-pages` (ne rien y écrire à la main) : le jeu, Three.js pris dans `node_modules`, et `app/` (icône, bouton « Installer le jeu », `sw.js` qui garde tout dans le téléphone). `app/` ne va jamais dans l'artifact. Après chaque mise en ligne sur l'artifact : `git worktree add ../../site gh-pages`, relancer `site.py` dessus, commit et push de `gh-pages`. Les parties y restent dans l'appareil (pas de compte), écrites deux fois : `localStorage` (que le navigateur ne pose sur le disque qu'après quelques secondes) et, tout de suite, IndexedDB `reboot-garde` ; au lancement, la plus récente gagne (compteur `reboot-app.n`). GitHub sert l'ancienne page jusqu'à dix minutes après une mise en ligne : l'appli repère le mélange de versions et repart du neuf seule (`neuf()`), sans toucher à la partie. Réglages → « Signaler un problème » : le joueur copie ou partage le carnet de bord technique (rien ne part tout seul). Sur téléphone, un accueil léger propose d'abord d'installer : rien de lourd n'est chargé avant. `app.js` télécharge l'essentiel (6 Mo) une seule fois et montre où il en est ; clients et textures fines sont gardés quand le jeu les demande. Si le démarrage échoue ou dépasse une minute, l'écran le dit avec une ligne technique à photographier. Une mise à jour s'installe à l'écran titre, jamais en pleine partie.

Mesurer : `SCENES=2,3 python3 tools/essais/chrome.py timeout 100 node tools/essais/mesure.mjs [dossier] [low|med|high]` (dessins, triangles, calcul par image avec processeur ralenti ×4 ; compare deux dossiers). Règles et limites : `METHODE.md`.
