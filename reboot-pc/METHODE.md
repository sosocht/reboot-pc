# Comment on travaille sur REBOOT PC

Tiré de quatre ressources lues en entier pour ce qui nous concerne (décembre 2026) : `gamedev-skills/awesome-gamedev-agent-skills` (game feel, interface, performance, Three.js), `Ahmad1765/claude-mobile-game-playbook` (Android modestes), `Xyloforge/claude-game-skills` (« detail bar » : 3D, menus, tactile), `Serion89/gamedev` (boucle et limite de temps par image). Rien n'est installé.

## La boucle, à chaque changement
Développer → tester → **regarder** → critiquer → améliorer → vérifier.
1. Mesurer ou photographier l'état actuel. Une seule chose changée à la fois.
2. Regarder comme quelqu'un qui cherche un défaut : où l'œil va d'abord ? texte coupé, boutons qui se touchent, deux choses qui crient aussi fort, élément sans utilité ?
3. Corriger, reprendre la même photo ou la même mesure. Pas de gain : on enlève.
4. Dire ce qui n'a pas été vérifié (vrai téléphone, chaleur, son).

## Limites à tenir (téléphone)
| Quoi | Limite | Mesure |
|---|---|---|
| Dessins par image, au magasin | 400, viser 300 | `tools/essais/mesure.mjs` (appels) |
| Triangles par image | 400 000 | idem |
| Calcul par image, processeur ×4 | 30 ms aujourd'hui, viser 16 | idem (js×4) |
| Blocage pendant le jeu | 50 ms | idem (pire) |
| À télécharger avant de jouer | 6 Mo | `tools/site.py` |
| Zone à toucher | 44 px ; texte des champs 16 px | photos à 667×375, 800×360, 932×430 |

## Ce qui coûte, chez nous (mesuré, pas supposé)
- Les **ombres** redessinent tout le magasin : au téléphone, seulement quand le décor change (`fige`).
- Chaque **matière** est un dessin : `bake()` met toutes les matières unies dans un seul (`UNI`). Un PC posé qu'on ne démonte pas doit être regroupé (`calme`).
- Une boîte à six matières fait six dessins.
- Les **textures** : 330 Mo en taille normale. Android de 4 Go ou moins : `modeste`, deux fois plus petites.
- Un calcul de plus de 5 ms pendant le jeu se découpe (`bakeSoft`, `bobWork`).
- **Ne coûtent rien de mesurable ici** : les petites lumières, le flou du verre. Ne pas les accuser sans mesure.

## Interface au téléphone
- Une seule chose blanche et grosse par écran : ce qui fait avancer. Le reste est sombre (`doux`).
- Agir est dans le coin du pouce droit ; le manche vient sous le pouce gauche.
- Un conseil des premières quêtes reste tant que ce n'est pas fait, pas sept secondes.
- L'accueil montre le magasin et « Jouer » ; les réglages sont derrière un bouton.
- Aucun texte ne parle de touches ou de souris.
- Mouvements de 150 à 300 ms ; le retour visuel d'un toucher est immédiat.

## Ce qu'on ne suit pas, et pourquoi
- « Jamais de panneau sombre arrondi » : le verre liquide est le style choisi pour ce jeu. On garde la leçon : le jeu doit se voir derrière.
- Tremblements d'écran et arrêts sur image : faits pour les jeux d'action, pas pour un atelier réaliste.
