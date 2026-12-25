# Zapette

La télé ou l'ordinateur affiche le jeu, et chaque téléphone devient une manette. De 2 à 8 joueurs, rien à installer, aucun compte, 0 €.

**Jouer : https://louis75aubin-prog.github.io/zapette/**

1. Ouvre cette adresse sur la télé ou sur un ordinateur branché à la télé.
2. Chacun scanne le QR code avec l'appareil photo de son téléphone, met son prénom et touche « Je le tiens bien ».
3. Secoue : ton personnage saute sur ta barre de couleur.

La télé et les téléphones doivent être sur le même Wi-Fi. Touches utiles sur l'ordinateur : `F` pour le plein écran, `D` pour le détail des délais.

## Où en est le projet

- [x] V1, connexion : QR code, prénom, capteurs, personnages, délai mesuré, reconnexion.
- [ ] Menu sur la télé, piloté par le téléphone du premier joueur. Il arrive avec le premier jeu.
- [ ] Les jeux, dans cet ordre : 1, 2, 3, soleil ; L'intrus ; La course ; Le plateau ; La bombe. Un jeu n'entre au menu que si le précédent a vraiment amusé.
- [ ] Tournoi : les jeux s'enchaînent, scores et podium.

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
| Adresses pour se trouver | Par les trois relais, chiffrées | La télé et le téléphone. Les relais voient l'adresse Internet et du bruit. |
| « Quelle est mon adresse ? » (STUN) | Google et Cloudflare | Eux : l'adresse Internet, rien du jeu |
| Les pages du site | GitHub | GitHub : l'adresse Internet, comme pour tout site |

La clé de chiffrement est dans le QR code, après le `#`. Les navigateurs n'envoient jamais cette partie à un serveur. Une fois relié, le téléphone raccroche des relais.

Rien n'est enregistré : le prénom et le numéro de place restent dans l'onglet et disparaissent quand on le ferme. Une règle de sécurité dans chaque page (`Content-Security-Policy`) lui interdit de se connecter ailleurs qu'aux trois relais.

## Le délai entre le geste et l'image

La télé l'affiche en continu, sous chaque joueur et en haut. Il part du moment où le téléphone signale le mouvement et va jusqu'à l'image qui le montre. Les deux horloges sont accordées par des allers-retours, comme le font les serveurs de temps.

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
| `web/js/` | La console : `ecran.js` (télé), `manette.js` (téléphone), `lien-*.js` (liaison directe et reconnexion), `relais.js` et `coffre.js` (mise en relation chiffrée), `gestes.js` (capteurs), `horloge.js` et `delai.js` (mesure) |
| `web/jeux/` | Un dossier par jeu, tous avec les mêmes fonctions : voir [`web/jeux/LISEZMOI.md`](web/jeux/LISEZMOI.md) |
| `essais/` | Serveur local et faux téléphones, jamais publiés |
| `tests/` | Vérifications automatiques |

```bash
node --test tests/*.test.mjs
```

```bash
node essais/serveur.mjs
```

Puis http://localhost:8123/essais/parc.html?n=4 ouvre l'écran et quatre téléphones qui se secouent tout seuls.

Merci à [lean-qr](https://github.com/davidje13/lean-qr) (MIT) pour le QR code et à [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) (OFL) pour les lettres.
