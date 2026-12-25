# Ajouter un jeu

Un jeu est un dossier ici, avec un programme et un style du même nom : `jeux/course/course.js` et `jeux/course/course.css`. Il ne touche à aucun autre jeu. Pour qu'il entre au menu, on ajoute son nom dans `liste.js`, et c'est tout.

Il exporte une `fiche` et une fonction `creer()` qui rend toujours les mêmes fonctions :

| Fonction | Quand | Rôle |
| --- | --- | --- |
| `demarrer(scene, places, outils)` | une fois | `scene` est un élément vide à remplir. `places` est la liste des 8 places (un joueur ou `null`), tenue à jour toute seule. `outils` : voir plus bas. |
| `recevoir(joueur, geste)` | à chaque geste, environ 60 fois par seconde et par joueur | `geste` = `{ force, elan, quand }`. `force` et `elan` sont expliqués dans `js/gestes.js` ; `quand` est le moment où la main a bougé, à l'heure de la télé. |
| `afficher(maintenant, ecart)` | à chaque image | `ecart` : temps écoulé depuis l'image d'avant, en millisecondes. |
| `scores()` | à tout moment | `[{ id, points }]`, un par joueur, de 0 à 100. Le podium est fait par la console. |
| `arreter()` | une fois | vide la scène et arrête les sons. |

Un joueur a `id`, `prenom`, `place` (0 à 7, qui donne sa couleur et son personnage) et `present` (faux s'il a décroché).

La `fiche` contient `id`, `nom`, `regle` (une seule phrase, lue à voix haute avant de jouer) et `vignette` (le dessin SVG du menu).

## Les outils

| Outil | Rôle |
| --- | --- |
| `montre(joueur, { fond, titre, texte, bouge })` | Ce qu'affiche son téléphone. `fond` : `joueur` (sa couleur), `nuit` ou `alerte`. `bouge` : faux quand le téléphone doit se taire si on le secoue. |
| `sens(joueur, effet)` | Ce qu'il sent dans la main : `depart`, `stop`, `pris`, `gagne`. |
| `son.effet(nom)`, `son.musique(tempo)`, `son.silence()` | Les sons de la télé, fabriqués sur place : aucun fichier. |
| `voix.dis(texte, { debit, hauteur, auDebut })` | La voix de l'appareil. `auDebut` est appelé quand elle se fait vraiment entendre. |
| `rejoue` | Vrai si on vient de rejouer : inutile de redire la règle. |
| `retard` | Millisecondes à laisser en plus, quand la télé est en AirPlay ou en Chromecast. |
| `fini()` | À appeler à la fin : la console passe au podium. |

Ne mets pas de `style="…"` dans le HTML : la règle de sécurité de la page l'interdit. Écris-le dans le fichier `.css`, ou change-le depuis le programme (`element.style.top = …`).

`salon/` (l'accueil) est le plus simple à lire, `soleil/` est un jeu complet : ses règles sont à part, dans `partie.js`, pour pouvoir les vérifier sans écran. `tests/jeu.test.mjs` vérifie que chaque dossier respecte ce contrat.
