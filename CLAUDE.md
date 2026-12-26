# REBOOT PC

Simulateur 3D de magasin de PC. Le jeu est dans `reboot-pc/` ; lis `reboot-pc/README.md` avant de coder.

## Avec qui tu parles
Deux personnes, dont Sofian, qui joue. Réponds en français simple, en le tutoyant, avec peu de texte. Ne devine pas qui écrit.

## Règles à tenir
- **Ne jamais remettre la partie à zéro** ni abîmer une sauvegarde : ne change pas la clé, le chemin ni `VERSION` (2) ; un nouveau champ d'état est rempli par `migrate()`. N'écris jamais dans la base de l'artifact. Pas de vraie partie dans le dépôt.
- **Tout travail fini va en ligne sur l'artifact** (voir plus bas). Dis « mis à jour » ou « en ligne ».
- **Mises à jour pendant que Sofian joue** : mets chaque changement en ligne dès qu'il est fini et vérifié, un par un, sans attendre la fin de tout. La page ouverte se recharge seule et `hot()` (`js/main.js`) remet le joueur dans sa partie : garde ça en état de marche.
- **Pas de serveur local.** Les essais donnent les fichiers à Chrome par le débogueur (`tools/essais/`).
- **Aucun son ni souris réelle** pendant les essais : Chrome invisible et muet, toujours par `tools/essais/chrome.py`.
- **Pas d'agents sans demander d'abord** (quota).
- Nouveau téléchargement : demander avant.
- En attente jusqu'à nouvel ordre : la chasse aux 500 bugs, la 2e passe de relecture et de simplification.

## Ce que doit être le jeu
- Réaliste : pièces aux vraies dimensions, mains visibles et naturelles, rien qui traverse rien. Qualité avant quantité.
- Marques et logos inventés seulement. Aucune musique ni image sous droits, rien copié de GTA, pas de voix de synthèse.
- Pas de revenu passif, pas de minuterie d'attente, pas de fausse interaction.
- Interface en verre liquide, peu de texte, prix simples. Chaque fenêtre se ferme par sa croix, Échap ou un clic à côté. PC : écrans de 14 à 32 pouces. Téléphone : paysage uniquement (debout, un seul message « Tourne ton téléphone », rien d'autre à optimiser), gros boutons, tout dans `css/mobile.css` sans jamais changer le PC. Clavier AZERTY.
- Personnages : inspirés seulement, jamais la photo d'une vraie personne ; noms neutres.
- Contenu dans `js/data/`. Tiens `README.md` à jour.

## Méthode
Lis `reboot-pc/METHODE.md` : boucle développer → tester → regarder → critiquer → améliorer → vérifier, limites de performance, règles d'interface au téléphone. Priorité : téléphone irréprochable, Android modestes compris. Prends l'initiative de corriger une faiblesse que tu vois ; mesure avant d'accuser.

## Vérifier
Dans `reboot-pc/` : `node --test --test-timeout=60000 tests/*.test.mjs` (189 tests), puis les essais de `tools/essais/` (README, « Vérifier »). Regarde les photos. Dis honnêtement ce qui n'a pas été testé.
Dans le cloud, une fois par session, avant les essais 3D (jsdelivr y est bloqué) : `cd reboot-pc && npm i --no-save --no-package-lock three@0.187.0`. Sans carte graphique, tout est lent (environ 1 image par seconde) : `rayon.mjs` passe, `robot.mjs` dépasse 9 minutes.

## Mettre à jour le jeu en ligne
Artifact « REBOOT PC », slug `7d7f1957-2694-4176-8ec4-3ea83bc26acc`, https://claude.ai/artifact/GVpNXeSxmqvaK2X5mrsm23. Il est public, réglé par les utilisateurs : ne touche pas au partage.
1. `get_artifact` pour la version, `list_files` pour les empreintes.
2. `publish_files` avec seulement les fichiers changés de `index.html`, `css/`, `js/`, `assets/packs/` (jamais `tests/`, `tools/`, README, `package.json`, textures sources), `base_version`, `shared_live: "public"`, `artifact_title: "REBOOT PC"`.
3. Compare les empreintes sha256 après l'envoi. Puis commit et push.
Après un nouveau fichier dans `js/` : `python3 tools/preload.py`. Après un produit ou un modèle 3D changé : `tools/photos.mjs` (README). L'audit complet est dans `audit/` : lis `audit/REGISTRE.md` avant de rouvrir un sujet.
4. Mets aussi à jour l'appli (branche `gh-pages`, https://sosocht.github.io/reboot-pc/) : README, « Le jeu en appli ». Jamais de donnée privée dans ce dépôt : il est fait pour être public.
