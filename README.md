# Zapette

La télé ou l'ordinateur affiche le jeu, et chaque téléphone devient une manette. De 2 à 8 joueurs, rien à installer, aucun compte, 0 €.

**Jouer : https://louis75aubin-prog.github.io/zapette/**

1. Ouvre cette adresse sur l'écran qui sera la télé, et touche « Activer le son ».
2. Chacun scanne le QR code avec l'appareil photo de son téléphone, met son prénom et touche « Je le tiens bien ».
3. Le premier arrivé lance la partie depuis son téléphone.

La télé et les téléphones doivent être sur le même Wi-Fi. Touches utiles sur l'ordinateur : `F` pour le plein écran, `D` pour le détail des délais, `Échap` pour revenir au menu.

## Mettre l'image sur la télé

| Depuis | Comment | À savoir |
| --- | --- | --- |
| **Un ordinateur (le mieux)** | Un câble HDMI. Ou, sur un Mac : centre de contrôle, « Recopie de l'écran », puis la télé. | Tous les téléphones restent libres pour jouer. |
| Un iPhone ou un iPad | Centre de contrôle, « Recopie de l'écran », puis la télé. Tourner l'appareil à l'horizontale. | Il faut une télé compatible AirPlay ou une Apple TV. Cet appareil devient l'écran : il ne peut pas servir de manette. |
| Un Android | Réglages rapides, « Caster » ou « Smart View ». | Pareil : il devient l'écran. |
| La télé seule | Son navigateur Internet, s'il est assez récent. | Pas encore essayé sur une vraie télé. |

AirPlay et Chromecast affichent l'image avec un peu de retard. Le réglage « Ma télé est en AirPlay ou en Chromecast », dans « Sur la télé », laisse alors plus de temps pour réagir.

## Les jeux

Chacun tient en une phrase et se rejoue d'un bouton. Une manche dure moins de deux minutes (cinq au Casse) ; quand le gagnant reste, plusieurs manches s'enchaînent, une par joueur au plus. Seul devant la télé, on joue contre des robots (sauf au Casse et à « 1, 2, 3, soleil »).

| Jeu | Le geste | Joueurs |
| --- | --- | --- |
| **Le Casse** (dès 15 ans) | Se parler : chaque téléphone a un rôle et des secrets. Voler le musée ensemble, sortir à temps. | 2 à 8 |
| **Course de fusées** | Pencher le téléphone comme un volant. Le premier sur la Lune gagne. | 1 à 8 |
| **Course de voitures** | Pencher pour tourner, trois tours, trois circuits : la plage, la forêt, la ville. | 1 à 8 |
| **Arsenal** | Viser avec le téléphone et toucher Feu. Le baisser pour se cacher et recharger. | 1 à 8 |
| **Duel au sabre** | Le téléphone est un sabre : trois frappes, trois gardes. Le gagnant reste, les autres attendent leur tour. | 1 à 8, deux à la fois |
| **1, 2, 3, soleil** | Secouer pour avancer, ne plus bouger quand le soleil regarde. | 1 à 8 |

**Tiens bien ton téléphone.** Au Duel, reste aussi à deux mètres des autres. Frapper fort ne rapporte rien : seuls comptent le bon geste et le bon moment.

### Le Casse, plus en détail

La télé montre le musée vu du dessus, le chrono et l'alarme. Le reste est réparti entre les téléphones.

| Rôle | Ce qu'il fait | Ce que lui seul voit |
| --- | --- | --- |
| Infiltré | Vole les œuvres, compose le code, emporte le butin | Ce que son personnage peut faire |
| Perceur | Perce les portes blindées et le coffre, sans faire chauffer la perceuse | La chaleur de sa perceuse |
| Guetteur | Prévient les autres | Les gardes et leur lampe |
| Hackeur | Coupe un laser à la fois, répond au système | Les lasers et la question du système |

- **Les secrets.** Les quatre chiffres du code, la bonne sortie, l'œuvre piégée et les mots de passe sont partagés entre tous les joueurs.
- **La taupe.** À partir de quatre joueurs, l'un d'eux veut tout faire rater. Un seul vote par partie, après 40 secondes.
- **Le final.** Chacun choisit en secret : partager ou trahir. Un seul traître prend tout. Deux traîtres, et la police saisit tout.
- **Trois variantes.** « Le casse » (tout), « Sans taupe », et « Une salle » (un voleur, les autres guettent), pour apprendre.
- **Le nombre de joueurs.** À deux ou trois, chacun a plusieurs rôles. À partir de six, deux guetteurs ou deux hackeurs se partagent le musée.
- **Le plan** est tiré au hasard à chaque partie. Avant de l'afficher, le programme cherche un trajet complet sans être vu ; s'il n'y en a pas, il en tire un autre.
- **Si quelqu'un part**, ses rôles et ses secrets passent aux autres. Il les reprend en revenant.

### Ce qui les rend justes

- **On juge à l'heure du geste**, pas à l'heure où la télé le reçoit : un Wi-Fi lent ne fait perdre personne. En AirPlay ou en Chromecast, on juge ce que le joueur voyait à l'écran.
- **Course de fusées.** Mille ciels tirés au hasard ont tous un passage. Le dernier est aspiré vers l'avant : personne ne sort de l'image.
- **Arsenal.** Cinq armes : blaster, pompe, grenade, arc et sabre. Des robots se sont affrontés pour les équilibrer. Dans la vérification automatique, chacune gagne entre 47 et 54 % de ses duels, du débutant au bon joueur.
- **Duel.** Avec une main simulée, 297 frappes sur 300 sont bien reconnues, 64 ms après le début du geste, et aucune frappe n'est inventée.
- **Le Casse.** 120 musées tirés au hasard sont tous faisables sans être vu. Des équipes simulées réussissent plus d'une fois sur deux : de 42 à 79 % selon le nombre de joueurs (2, 3, 4, 5, 6 et 8), mesuré sur 24 parties chacun, donc à 20 points près.
- **1, 2, 3, soleil.** Chaque téléphone est réglé au départ, immobile. Avec cinq sortes de téléphones simulés, la même secousse donne la même avance à 6 % près. On a 0,7 seconde pour s'arrêter après le début de « Soleil ! ».

**Tout cela vient de téléphones et de joueurs simulés.** Les réglages restent à confirmer sur de vrais iPhone et Android. Deux écrans d'essai sont là pour ça : « Essai de visée » dans Arsenal, et l'essai des gestes dans Duel. Ils donnent la précision et le délai de chacun.

### Ce qu'on sent et ce qu'on entend

Android vibre. L'iPhone ne laisse pas une page web faire vibrer le téléphone : il joue un son grave et l'écran réagit.

La voix est celle de l'appareil, et seulement si elle parle sans Internet : les prénoms ne sortent pas de la pièce. Sans voix française, des sons la remplacent. La musique est fabriquée sur place.

## Où en est le projet

- [x] V1, connexion : QR code, prénom, capteurs, personnages, délai mesuré, reconnexion.
- [x] V2 : menu sur la télé, piloté par le téléphone du premier joueur, et 1, 2, 3, soleil.
- [x] V3 : course de fusées et course de voitures.
- [x] Duel au sabre, étapes 1 à 5.
- [x] Arsenal, étapes 1 à 5.
- [x] Le Casse, étapes 1 à 5.
- [ ] À essayer en vrai : iPhone et Android ensemble, sur une vraie télé.
- [ ] Ensuite : L'intrus, Le plateau, La bombe, et le tournoi.

## Comment les téléphones trouvent la télé

Les mouvements vont **directement** du téléphone à l'écran (WebRTC). Mais pour se parler en direct, les deux doivent d'abord s'échanger leurs adresses. Il faut donc un intermédiaire pendant environ une seconde.

Options comparées le 25 décembre 2026 :

| Option | Compte | Limites | Ce que l'intermédiaire voit | Essai |
| --- | --- | --- | --- | --- |
| **Trois relais MQTT publics à la fois, messages chiffrés (choisi)** : shiftr.io, HiveMQ, EMQX | non | Prévus pour des essais, sans garantie de service. D'où trois sociétés différentes : une seule suffit. | L'adresse Internet de chacun, l'heure, et un message illisible | Prêts en 0,2 à 0,4 s, 0 message perdu sur 45 |
| PeerJS Cloud | non | Un seul serveur, partagé par tout le monde, financé par des dons | Avec la bibliothèque standard : les adresses, en clair | Relié en 0,4 s |
| Trystero (relais Nostr) | non | Relie chaque téléphone à tous les autres, alors qu'il suffit de les relier à la télé. 46 Ko. | L'adresse Internet, et des messages chiffrés | 4 relais Nostr joignables sur 5, en 0,8 à 1,1 s |
| ntfy.sh | non | 250 messages par jour et par adresse : une seule soirée peut les épuiser | Tout message non chiffré | Pas essayé |
| test.mosquitto.org | non | « Ne comptez pas dessus », dit sa propre page | Comme les autres relais MQTT | En panne ce jour-là |
| Firebase, Supabase, Cloudflare | **oui** | Compte obligatoire pour l'organisateur | Selon le réglage | Écartés |

Avec neuf téléphones d'un coup derrière la même box, shiftr.io a refusé des connexions. Les deux autres ont pris la suite et les joueurs n'ont rien vu.

### Ce qui circule

| Quoi | Où | Lisible par |
| --- | --- | --- |
| Prénom, mouvements | Du téléphone à la télé, en direct et chiffré | La télé seulement |
| Au Casse : le rôle et les secrets d'un joueur | De la télé à son téléphone, en direct et chiffré | Ce téléphone seulement. Les autres ne les reçoivent jamais. |
| Adresses pour se trouver | Par les trois relais, chiffrées | La télé et le téléphone. Les relais voient l'adresse Internet et du bruit. |
| « Quelle est mon adresse ? » (STUN) | Google et Cloudflare | Eux : l'adresse Internet, rien du jeu |
| Les pages du site | GitHub | GitHub : l'adresse Internet, comme pour tout site |

La clé de chiffrement est dans le QR code, après le `#`. Les navigateurs n'envoient jamais cette partie à un serveur. Une fois relié, le téléphone raccroche des relais.

Rien n'est enregistré : le prénom et le numéro de place restent dans l'onglet et disparaissent quand on le ferme. Une règle de sécurité dans chaque page (`Content-Security-Policy`) lui interdit de se connecter ailleurs qu'aux trois relais.

## Le délai entre le geste et l'image

La télé l'affiche à l'accueil, sous chaque joueur et en haut. Il part du moment où le téléphone signale le mouvement et va jusqu'à l'image qui le montre. Les deux horloges sont accordées par des allers-retours, comme le font les serveurs de temps.

Avec de 4 à 8 téléphones simulés sur le même ordinateur : 26 ms au milieu, 95 % sous 34 ms. Le trajet y prend moins de 1 ms : c'est donc un plancher, un vrai Wi-Fi s'y ajoute.

Ce chiffre ne compte pas le retard propre à la télé (mode « Jeu » conseillé), ni celui du capteur. AirPlay et Chromecast ajoutent aussi le leur : préférer un câble HDMI. Pour tout mesurer, filme au ralenti le téléphone et la télé ensemble.

## Si ça coupe

- Le téléphone s'aperçoit d'une coupure en 2,5 s au plus et se relie tout seul. Le joueur retrouve sa place, sa couleur et son personnage.
- Sur la télé, un joueur coupé s'endort. Sa place lui est réservée 15 s, puis peut aller à quelqu'un qui attend ; elle se libère au bout de 2 minutes.
- Recharger la page de la télé garde le même QR code : les téléphones reviennent.

## Le code

Pas d'outil de construction ni de dépendance à installer : le dossier `web/` est publié tel quel à chaque envoi sur `main`.

| Dossier | Contenu |
| --- | --- |
| `web/js/` | La console : `ecran.js` (télé), `manette.js` (téléphone), `lien-*.js` (liaison directe et reconnexion), `relais.js` et `coffre.js` (mise en relation chiffrée), `gestes.js` (capteurs), `orientation.js` (volant et viseur), `toile.js` et `panneau.js` (dessin des jeux), `file.js` (le gagnant reste), `son.js`, `voix.js` et `sens.js` (ce qu'on entend et ce qu'on sent), `horloge.js` et `delai.js` (mesure) |
| `web/jeux/` | Un dossier par jeu, tous avec les mêmes fonctions : voir [`web/jeux/LISEZMOI.md`](web/jeux/LISEZMOI.md) |
| `essais/` | Serveur local et faux téléphones, jamais publiés |
| `tests/` | Vérifications automatiques |

```bash
node --test tests/*.test.mjs
```

```bash
node essais/serveur.mjs
```

Puis http://localhost:8123/essais/parc.html?n=4&simule=joue&rate=0.1 ouvre l'écran et quatre faux téléphones qui jouent vraiment, en oubliant de s'arrêter une fois sur dix. Ajoute `&jeu=arsenal&variante=2` pour ouvrir directement un jeu et sa variante, `&vue=tel` pour voir les téléphones en grand.

Merci à [lean-qr](https://github.com/davidje13/lean-qr) (MIT) pour le QR code. L'effet de verre de la barre vient d'un script sous licence MIT, jointe dans `web/tiers/`.
