# Ajouter un jeu

Un jeu est un dossier ici, avec un programme et un style du même nom : `jeux/course/course.js` et `jeux/course/course.css`. Il ne touche à aucun autre jeu. Pour qu'il entre au menu, on ajoute son nom dans `liste.js`, et c'est tout.

Il exporte une `fiche` et une fonction `creer()` qui rend toujours les mêmes fonctions :

| Fonction | Quand | Rôle |
| --- | --- | --- |
| `demarrer(scene, places, outils)` | une fois | `scene` est un élément vide à remplir. `places` est la liste des 8 places (un joueur ou `null`), tenue à jour toute seule. `outils` : voir plus bas. |
| `recevoir(joueur, geste)` | à chaque geste, environ 60 fois par seconde et par joueur | `geste` = `{ force, elan, q, quand }`. `force` et `elan` sont expliqués dans `js/gestes.js` ; `q` est l'orientation du téléphone, à donner à `Volant` ou `Viseur` (`js/orientation.js`) ; `quand` est le moment où la main a bougé, à l'heure de la télé. |
| `afficher(maintenant, ecart)` | à chaque image | `ecart` : temps écoulé depuis l'image d'avant, en millisecondes. |
| `scores()` | à tout moment | `[{ id, points, texte }]`, un par joueur, de 0 à 100. `texte` (facultatif) s'affiche sous le prénom. `titre` (facultatif) est ce que dit son téléphone à la fin, à la place de « Gagné ! » ou de son rang ; `perdu: true` enlève son rang du podium. Le podium est fait par la console. |
| `arreter()` | une fois | vide la scène et arrête les sons. |

Quatre fonctions de plus, seulement si le jeu en a besoin :

| Fonction | Quand | Rôle |
| --- | --- | --- |
| `touche(joueur, { id, bas, quand })` | un bouton du téléphone est touché (`bas` vrai) ou relâché | `quand` est l'heure du doigt. |
| `choix(joueur, ids)` | un choix secret est validé | Les autres joueurs ne le voient pas. |
| `message(joueur, d)` | l'écran du jeu sur le téléphone envoie `d` | Voir « Un écran à soi sur le téléphone ». |
| `verdict()` | au podium | Le grand titre, par exemple « Les bleus gagnent ! ». |

Un joueur a `id`, `prenom`, `place` (0 à 7, qui donne sa couleur et son personnage) et `present` (faux s'il a décroché). `vise` est faux si son téléphone ne sait pas viser : prévoir alors une aide. `robot` est vrai s'il est tenu par la télé.

La `fiche` contient `id`, `nom`, `regle` (une seule phrase, lue à voix haute avant de jouer) et `vignette` (le dessin SVG du menu). Elle peut aussi avoir des `modes`, `[{ id, nom, texte }]` : les variantes proposées sous le jeu.

## Les outils

| Outil | Rôle |
| --- | --- |
| `mode` | La variante choisie, ou `null`. |
| `robots(combien)` | Ajoute des joueurs tenus par la télé, dans les couleurs encore libres. Le jeu les fait bouger. |
| `montre(joueur, { fond, titre, texte, bouge, touches, choix })` | Ce qu'affiche son téléphone. `touches` : les boutons, `[{ id, nom, texte, petite, sens }]`. `choix` : un choix secret, `{ clef, options, nombre, pris }`. `fond` : `joueur` (sa couleur), `nuit` ou `alerte`. `bouge` : faux quand le téléphone doit se taire si on le secoue. |
| `envoie(joueur, d)` | Envoie `d` à l'écran du jeu sur le téléphone de ce joueur, et à lui seul. |
| `sens(joueur, effet)` | Ce qu'il sent dans la main. La liste est au début de `js/sens.js`. |
| `son.effet(nom)`, `son.musique(tempo)`, `son.silence()` | Les sons de la télé, fabriqués sur place : aucun fichier. |
| `voix.dis(texte, { debit, hauteur, auDebut })` | La voix de l'appareil. `auDebut` est appelé quand elle se fait vraiment entendre. |
| `rejoue` | Vrai si on vient de rejouer : inutile de redire la règle. |
| `retard` | Millisecondes à laisser en plus, quand la télé est en AirPlay ou en Chromecast. |
| `fini()` | À appeler à la fin : la console passe au podium. |

Ne mets pas de `style="…"` dans le HTML : la règle de sécurité de la page l'interdit. Écris-le dans le fichier `.css`, ou change-le depuis le programme (`element.style.top = …`).

## Un écran à soi sur le téléphone

Quand des boutons ne suffisent pas (une carte, un clavier, un manche), le jeu peut avoir son propre écran sur le téléphone, comme `casse/`. `montre(joueur, { ecran: 'casse' })` y charge `telephone.js` et `telephone.css` du dossier du jeu.

`telephone.js` exporte `creer(boite, { dit, sens })`, qui rend `{ recoit(d), arrete() }`. `dit(d)` arrive à la télé dans `message(joueur, d)`. Une fois prêt, et après chaque coupure, le téléphone envoie `{ pret: true }` : la télé doit alors tout lui renvoyer.

Pour un jeu à secrets, une seule fonction doit décider de ce qu'un téléphone reçoit : dans `casse/partie.js`, c'est `pour(id)`, et `tests/casse-secrets.test.mjs` fouille chaque message.

Pour dessiner : `js/toile.js` (un écran de 160 sur 90, les personnages, les éclats) et `js/panneau.js` (les textes et le compte à rebours). Pour un jeu à deux où le gagnant reste : `js/file.js`.

`salon/` (l'accueil) est le plus simple à lire, `soleil/` est un jeu complet : ses règles sont à part, dans `partie.js`, pour pouvoir les vérifier sans écran. `tests/jeu.test.mjs` vérifie que chaque dossier respecte ce contrat.
