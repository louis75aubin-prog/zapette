// Transforme les capteurs du téléphone en deux nombres simples, les mêmes sur iPhone et sur Android :
//   force : la secousse à cet instant, en m/s² (la pesanteur est retirée) ;
//   elan  : tout ce qui a été secoué depuis le début, en m/s. Comme c'est un total, un message perdu ne coûte rien,
//           et un téléphone qui mesure deux fois plus souvent n'avance pas deux fois plus vite.

import { depuisAngles, depuisPesanteur } from './orientation.js';

const FORCE_MAX = 30;   // au-delà, certains téléphones saturent : tout le monde est plafonné pareil
const REPOS = 0.8;      // en dessous, c'est le tremblement normal de la main
const TROU_MAX_S = 0.1; // après une pause des capteurs, on ne compte pas le temps perdu

export class Secousses {
  constructor() { this.elan = 0; this.dernier = null; this.pesanteur = null; }

  // m : { acceleration, accelerationIncludingGravity } comme dans un événement « devicemotion ». t en millisecondes.
  ajoute(m, t) {
    const a = this.sansPesanteur(m);
    if (!a) return null;
    const norme = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
    const force = norme < REPOS ? 0 : Math.min(FORCE_MAX, norme);
    if (this.dernier !== null) this.elan += force * Math.min(TROU_MAX_S, Math.max(0, (t - this.dernier) / 1000));
    this.dernier = t;
    return { force, elan: this.elan };
  }

  sansPesanteur(m) {
    const a = m.acceleration;
    if (a && a.x !== null && a.x !== undefined) return a;
    // Certains Android n'ont pas de gyroscope : on retire la pesanteur nous-mêmes, par une moyenne lente.
    const g = m.accelerationIncludingGravity;
    if (!g || g.x === null || g.x === undefined) return null;
    const p = this.pesanteur || (this.pesanteur = { x: g.x, y: g.y, z: g.z });
    for (const axe of ['x', 'y', 'z']) p[axe] += (g[axe] - p[axe]) * 0.05;
    return { x: g.x - p.x, y: g.y - p.y, z: g.z - p.z };
  }
}

// À appeler pendant un toucher : c'est la règle sur iPhone. Rend 'ok', 'refuse' ou 'absent'.
export async function autoriser() {
  if (typeof DeviceMotionEvent === 'undefined') return 'absent';
  if (typeof DeviceMotionEvent.requestPermission !== 'function') return 'ok'; // Android : pas de question posée
  try {
    const reponse = DeviceMotionEvent.requestPermission();
    // L'orientation suit la même autorisation : une seule question est posée. On la demande quand même, au cas où.
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') DeviceOrientationEvent.requestPermission().catch(() => {});
    return (await reponse) === 'granted' ? 'ok' : 'refuse';
  } catch (e) {
    return 'refuse';
  }
}

// Écoute les capteurs. surGeste reçoit la secousse, l'orientation (ou null) et l'heure.
// surSilence est appelé si rien n'arrive : le navigateur a coupé les capteurs sans le dire.
export function ecouter(surGeste, surSilence) {
  const secousses = new Secousses();
  const attente = setTimeout(surSilence, 2000);
  let premier = true, g = null, q = null, boussole = false, neufG = false, neufQ = false;
  // Secousse et orientation arrivent par deux événements jumeaux, dans un ordre qui dépend du téléphone :
  // on envoie au second des deux, avec les valeurs les plus fraîches.
  const envoie = t => { neufG = neufQ = false; surGeste(g, q, t); };
  const surMouvement = e => {
    const r = secousses.ajoute(e, e.timeStamp);
    if (!r) return;
    if (premier) { premier = false; clearTimeout(attente); }
    g = r;
    if (!boussole) {
      const p = secousses.pesanteur || e.accelerationIncludingGravity;
      q = p && p.x !== null && p.x !== undefined ? depuisPesanteur(p.x, p.y, p.z) : null;
    }
    if (!boussole || neufQ || neufG) envoie(e.timeStamp); else neufG = true;
  };
  const surOrientation = e => {
    if (e.beta === null || e.beta === undefined || e.gamma === null || e.alpha === null) return;
    boussole = true;
    q = depuisAngles(e.alpha, e.beta, e.gamma);
    if (g && (neufG || neufQ)) envoie(e.timeStamp); else neufQ = true;
  };
  window.addEventListener('devicemotion', surMouvement);
  window.addEventListener('deviceorientation', surOrientation);
  return {
    saitViser: () => boussole,
    arrete() {
      clearTimeout(attente);
      window.removeEventListener('devicemotion', surMouvement);
      window.removeEventListener('deviceorientation', surOrientation);
    },
  };
}
