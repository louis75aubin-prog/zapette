// Ce qu'on sent dans la main. Android sait vibrer depuis une page web ; l'iPhone ne le permet pas :
// il a donc un choc grave dans le haut-parleur et l'écran qui réagit.
import { effet } from './son.js';

const VIBRE = {
  tic: 16, touche: 10, arrive: [40, 60, 40], depart: 60,
  stop: 70, // court exprès : le vibreur ne doit pas passer pour un mouvement
  pris: [160, 70, 160, 70, 260], gagne: [50, 40, 50, 40, 50, 40, 260],
  tour: [40, 30, 80], tir: 14, choc: [90, 40, 60], 'touche-recue': [120, 40, 120], parade: [25, 30, 60], turbo: [20, 20, 20, 20, 90], elimine: [220, 60, 220],
};
const saitVibrer = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

export function sens(nom) {
  if (!VIBRE[nom]) return;
  effet(nom);
  if (saitVibrer) navigator.vibrate(VIBRE[nom]);
  const b = document.body;
  b.classList.remove('choc-' + nom);
  void b.offsetWidth; // relance l'animation même si la précédente n'est pas finie
  b.classList.add('choc-' + nom);
}
