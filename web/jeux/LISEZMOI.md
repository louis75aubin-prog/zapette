# Ajouter un jeu

Un jeu est un dossier ici, avec un fichier du même nom : `jeux/course/course.js`. Il ne touche à rien d'autre.
Il exporte une `fiche` et une fonction `creer()` qui rend toujours les mêmes fonctions :

| Fonction | Quand | Rôle |
| --- | --- | --- |
| `demarrer(scene, places)` | une fois | `scene` est un élément vide à remplir. `places` est la liste des 8 places (un joueur ou `null`), tenue à jour toute seule. |
| `recevoir(joueur, geste)` | à chaque geste, environ 60 fois par seconde et par joueur | `geste` = `{ force, elan }`, expliqués dans `js/gestes.js`. |
| `afficher(maintenant, ecart)` | à chaque image | `ecart` : temps écoulé depuis l'image d'avant, en millisecondes. |
| `scores()` | à tout moment | `[{ id, points }]`, un par joueur assis. |
| `arreter()` | une fois | vide la scène et arrête les sons. |

Un joueur a `id`, `prenom`, `place` (0 à 7, qui donne sa couleur et son personnage) et `present` (faux s'il a décroché).

La `fiche` contient `id`, `nom` et `regle` : une seule phrase, lue à voix haute avant de jouer.

`salon/` sert de modèle. `tests/jeux.test.mjs` vérifie que chaque dossier respecte ce contrat.
