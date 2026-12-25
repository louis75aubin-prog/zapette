// Reconnaître les gestes du sabre. Le haut du téléphone est la pointe de la lame.
//   La garde : la lame est levée. Droite, elle protège le haut ; penchée à gauche ou à droite, elle protège ce côté.
//   La frappe : la pointe part vers la télé d'un coup sec. Elle vient du côté où la lame était penchée.
// Un seul signe sépare les deux : changer de garde déplace la pointe de côté, frapper l'envoie vers l'avant.
// La force ne compte pas : au-dessus du seuil, une frappe est une frappe.
import { lame, lacetDe, axeHaut } from '../../js/orientation.js';

export const COTES = ['haut', 'gauche', 'droite'];
export const SEUILS = {
  vitesse: 4.4,    // vitesse de la pointe vers la télé, en longueurs de lame par seconde : un petit coup de poignet suffit
  chemin: 0.3,     // et elle doit avoir vraiment avancé : un tremblement ne compte pas
  penche: 26,      // au-delà, la lame est penchée
  retour: 20,      // en deçà, elle est redressée ; entre les deux, elle garde son côté
  repos: 240,      // temps minimal entre deux frappes, en ms
  leve: 0.3,       // hauteur de la pointe à partir de laquelle on est en garde
};
const RAD = Math.PI / 180;

export class Sabre {
  constructor() {
    this.lacet = null;     // la direction de la télé
    this.trace = [];       // les 300 dernières millisecondes : [t, droite, devant, haut]
    this.garde = null;     // 'haut', 'gauche', 'droite', ou null quand la lame est baissée
    this.gardeA = -1e9;
    this.frappeA = -1e9;
    this.arme = true;      // il faut ramener la pointe avant de frapper encore
    this.pose = [0, 0.3, 0.95];
  }

  // « Pointe la télé » : on retient où elle est.
  vise(q) { this.lacet = lacetDe(q); this.trace = []; }

  cote(droite, haut) { return Math.atan2(droite, Math.max(0.05, haut)) / RAD; }

  ajoute(q, t) {
    if (this.lacet === null) this.vise(q);
    const p = lame(q, this.lacet), faits = [], T = this.trace;
    if (T.length && t <= T[T.length - 1][0]) return faits;
    if (T.length && t - T[T.length - 1][0] > 200) T.length = 0;
    T.push([t, p[0], p[1], p[2]]);
    while (T[0][0] < t - 300) T.shift();
    this.pose = p;

    // La garde, avec un peu d'inertie pour ne pas hésiter entre deux côtés.
    const angle = this.cote(p[0], p[2]);
    let g = null;
    if (p[2] > (this.garde ? SEUILS.leve - 0.12 : SEUILS.leve)) {
      const seuil = c => (this.garde === c ? SEUILS.retour : SEUILS.penche);
      g = angle < -seuil('gauche') ? 'gauche' : angle > seuil('droite') ? 'droite' : 'haut';
    }
    if (g !== this.garde) { this.garde = g; this.gardeA = t; faits.push({ type: 'garde', cote: g, quand: t }); }

    // La frappe : vitesse de la pointe vers l'avant, mesurée sur 35 ms.
    let k = T.length - 1;
    while (k > 0 && t - T[k][0] < 34) k--;
    const dt = (t - T[k][0]) / 1000, v = dt > 0.012 ? (p[1] - T[k][2]) / dt : 0;
    if (!this.arme && (v < -1 || (t - this.frappeA > SEUILS.repos && v < 1))) this.arme = true;
    if (!this.arme || v < SEUILS.vitesse || t - this.frappeA < SEUILS.repos) return faits;
    // On remonte le temps tant que la pointe avançait : c'est là que le coup est parti.
    let d = T.length - 1;
    while (d > 1 && t - T[d][0] < 260 && (T[d][2] - T[d - 2][2]) / (T[d][0] - T[d - 2][0]) * 1000 > 1.1) d--;
    if (p[1] - T[d][2] < SEUILS.chemin) return faits;
    // Le côté est celui où la lame penchait à ce moment, ou juste après si le bras était encore en route.
    let de = 0;
    for (let i = Math.max(0, d - 1); i < T.length && T[i][2] < T[d][2] + 0.2; i++) { const c = this.cote(T[i][1], T[i][3]); if (T[i][3] > 0.2 && Math.abs(c) > Math.abs(de)) de = c; }
    this.arme = false;
    this.frappeA = t;
    faits.push({ type: 'frappe', cote: de < -SEUILS.penche ? 'gauche' : de > SEUILS.penche ? 'droite' : 'haut', quand: t, debut: T[d][0] });
    return faits;
  }

  // Après une frappe, la pointe est à peu près vers la télé : on en profite pour rattraper la dérive du gyroscope.
  recale(q) {
    const p = axeHaut(q);
    if (Math.abs(p[2]) > 0.8 || this.lacet === null) return;
    const ecart = ((lacetDe(q) - this.lacet + 540) % 360) - 180;
    if (Math.abs(ecart) < 50) this.lacet += ecart * 0.06;
  }
}
