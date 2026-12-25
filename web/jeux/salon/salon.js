// Le salon : huit barres de mire, une par joueur. On secoue, sa barre monte et son personnage saute.
import { PERSONNAGES, dessine, anime } from '../../js/personnages.js';

export const fiche = { id: 'salon', nom: 'Le salon', regle: 'Secoue ton téléphone pour faire sauter ton personnage.' };

const FORCE_PLEINE = 22; // une bonne secousse à la main, en m/s²
const SEUIL_HAUT = 12, SEUIL_BAS = 6; // il faut redescendre entre deux secousses pour en compter une nouvelle

export function creer() {
  let scene, places, barres;

  function installe(b, j) {
    b.joueur = j;
    b.vif = b.niveau = 0;
    b.cote = 1;
    b.haut = false;
    b.secousses = 0;
    b.el.classList.toggle('prise', !!j);
    b.el.classList.remove('absente');
    b.porteur.innerHTML = j ? dessine(j.place) : '';
    b.svg = b.porteur.querySelector('svg');
    b.prenom = '';
    b.nom.textContent = '';
  }

  return {
    demarrer(s, p) {
      scene = s;
      places = p;
      scene.classList.add('salon');
      barres = PERSONNAGES.map(perso => {
        const el = document.createElement('div');
        el.className = 'barre';
        el.style.setProperty('--couleur', perso.couleur);
        el.innerHTML = '<div class="porteur"></div><div class="colonne"></div><div class="pied"><div class="titre"><span class="nom"></span></div><span class="mesure"></span></div>';
        scene.append(el);
        const b = { el, porteur: el.children[0], colonne: el.children[1], nom: el.querySelector('.nom'), joueur: null };
        installe(b, null);
        return b;
      });
    },

    recevoir(joueur, geste) {
      const b = barres[joueur.place];
      if (b.joueur !== joueur) installe(b, joueur);
      b.vif = Math.max(b.vif, Math.min(1, geste.force / FORCE_PLEINE));
      if (!b.haut && geste.force > SEUIL_HAUT) { b.haut = true; b.secousses++; b.cote = -b.cote; }
      else if (b.haut && geste.force < SEUIL_BAS) b.haut = false;
    },

    afficher(maintenant, ecart) {
      barres.forEach((b, i) => {
        const j = places[i];
        if (b.joueur !== j) installe(b, j);
        if (!j) return;
        if (b.prenom !== j.prenom) {
          b.prenom = b.nom.textContent = j.prenom;
          // Un long prénom rétrécit juste ce qu'il faut pour tenir dans la barre.
          b.nom.style.fontSize = '';
          b.nom.style.fontSize = Math.min(1, b.el.offsetWidth * 0.9 / b.nom.offsetWidth) + 'em';
        }
        b.el.classList.toggle('absente', !j.present);
        // Le personnage part tout de suite (c'est ce qu'on ressent) et retombe en douceur.
        b.niveau += (b.vif - b.niveau) * (1 - Math.exp(-ecart / 180));
        const saut = b.vif * 17, hauteur = 12 + b.niveau * 34;
        b.colonne.style.transform = `scaleY(${hauteur / 46})`;
        b.porteur.style.transform = `translateY(${-(hauteur + saut)}vh)`;
        anime(b.svg, b.vif, b.cote);
        b.vif *= Math.exp(-ecart / 220);
      });
    },

    scores() {
      return barres.filter(b => b.joueur).map(b => ({ id: b.joueur.id, points: b.secousses }));
    },

    arreter() {
      scene.classList.remove('salon');
      scene.textContent = '';
    },
  };
}
