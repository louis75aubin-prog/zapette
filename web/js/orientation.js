// Comment le téléphone est tenu : penché, pointé vers la télé, baissé.
// Le navigateur donne trois angles qui s'emmêlent dès qu'on tourne le poignet. On les remplace par une rotation
// complète (quatre nombres), et on regarde simplement où vont le haut et le dos du téléphone dans la pièce.
// Dans la pièce : x et y sont à plat, z monte vers le plafond.

const RAD = Math.PI / 180;
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const tourne = d => ((d + 540) % 360) - 180; // un écart d'angle, entre -180 et 180

// Les angles d'un événement « deviceorientation », selon la norme du W3C.
export function depuisAngles(alpha, beta, gamma) {
  const cx = Math.cos(beta * RAD / 2), cy = Math.cos(gamma * RAD / 2), cz = Math.cos(alpha * RAD / 2);
  const sx = Math.sin(beta * RAD / 2), sy = Math.sin(gamma * RAD / 2), sz = Math.sin(alpha * RAD / 2);
  return [sx * cy * cz - cx * sy * sz, cx * sy * cz + sx * cy * sz, cx * cy * sz + sx * sy * cz, cx * cy * cz - sx * sy * sz];
}

// Un téléphone sans gyroscope ne connaît que la pesanteur : on sait s'il est penché, pas où il pointe.
export function depuisPesanteur(x, y, z) {
  const n = Math.sqrt(x * x + y * y + z * z);
  if (!n) return null;
  const q = [y / n, -x / n, 0, 1 + z / n], m = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[3] * q[3]);
  return m < 1e-6 ? [1, 0, 0, 0] : [q[0] / m, q[1] / m, 0, q[3] / m];
}

export const axeHaut = ([x, y, z, w]) => [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)];     // vers où pointe le haut du téléphone
export const axeDos = ([x, y, z, w]) => [-2 * (x * z + w * y), -2 * (y * z - w * x), 2 * (x * x + y * y) - 1];      // vers où regarde son appareil photo
export const plafond = ([x, y, z, w]) => [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)];       // où est le plafond, vu du téléphone

// Lissage « un euro » : beaucoup quand la main tremble sur place, presque pas quand elle bouge vite.
export class UnEuro {
  constructor(coupure, vif) { this.coupure = coupure; this.vif = vif; this.v = null; this.pente = 0; }

  filtre(v, t) {
    if (this.v === null || t - this.t > 300) { this.v = v; this.pente = 0; this.t = t; return v; }
    const dt = (t - this.t) / 1000;
    if (dt <= 0) return this.v;
    const part = hz => 1 - Math.exp(-2 * Math.PI * hz * dt);
    this.pente += ((v - this.brut) / dt - this.pente) * part(3);
    this.v += (v - this.v) * part(this.coupure + this.vif * Math.abs(this.pente));
    this.t = t;
    return this.v;
  }

  ajoute(v, t) { const r = this.filtre(v, t); this.brut = v; return r; }
}

// Le volant : de combien le téléphone penche, à droite (+) ou à gauche (-), en degrés.
// Il marche debout ou couché, et même presque à plat. Rien à régler : le zéro, c'est l'horizontale.
export class Volant {
  constructor() { this.sens = null; this.angle = 0; this.lisse = new UnEuro(4, 0.12); this.tordu = null; }

  // Repère comment on tient le téléphone. À appeler avant le départ ; pendant la course, on n'y touche plus.
  repere(q) {
    const u = plafond(q);
    if (Math.sqrt(u[0] * u[0] + u[1] * u[1]) < 0.25) { if (!this.sens) this.sens = [0, 1]; return; }
    this.sens = Math.abs(u[0]) > Math.abs(u[1]) ? [Math.sign(u[0]), 0] : [0, Math.sign(u[1])];
  }

  lit(q, t) {
    if (!this.sens) this.repere(q);
    const u = plafond(q), droite = u[0] * this.sens[1] - u[1] * this.sens[0];
    let angle = -Math.asin(borne(droite, -1, 1)) / RAD;
    if (u[0] * this.sens[0] + u[1] * this.sens[1] < -0.2) angle = angle < 0 ? -90 : 90; // tourné au-delà du quart de tour
    // Resté de travers longtemps : ce n'est pas un virage, il a changé sa façon de le tenir.
    if (Math.abs(angle) < 65) this.tordu = null;
    else if (this.tordu === null) this.tordu = t;
    else if (t - this.tordu > 2500) { this.repere(q); this.tordu = null; }
    return (this.angle = this.lisse.ajoute(angle, t));
  }
}

const DEMI_LARGEUR = 22, DEMI_HAUTEUR = 12.4; // degrés : à 2,5 m d'une télé, c'est à peu près sa vraie taille
const BAISSE = -27, RELEVE = -19;             // sous le bas de l'écran : le téléphone est « baissé »
const RAPPEL = 0.08;                          // degrés par seconde : plus que la dérive d'un gyroscope, trop peu pour gêner

// Le viseur : où le téléphone pointe sur la télé. x et y vont de -1 à 1 d'un bord à l'autre.
export class Viseur {
  constructor() { this.centre = null; this.x = this.y = 0; this.baisse = false; this.moyenne = 0; this.fx = new UnEuro(1.3, 0.22); this.fy = new UnEuro(1.3, 0.22); this.trace = []; this.t = null; }

  // On le tient comme une télécommande (le haut vers la télé) ou comme un appareil photo (le dos vers la télé).
  recentre(q) {
    const haut = axeHaut(q), dos = Math.abs(haut[2]) > 0.77, p = dos ? axeDos(q) : haut;
    this.centre = { dos, lacet: Math.atan2(p[0], p[1]) / RAD, tangage: Math.asin(borne(p[2], -1, 1)) / RAD };
    this.moyenne = 0;
    this.fx.v = this.fy.v = null;
  }

  ajoute(q, t) {
    if (!this.centre) this.recentre(q);
    const c = this.centre, p = c.dos ? axeDos(q) : axeHaut(q), dt = this.t === null ? 0 : borne((t - this.t) / 1000, 0, 0.1);
    this.t = t;
    const haut = Math.asin(borne(p[2], -1, 1)) / RAD - c.tangage;
    if (haut < BAISSE) this.baisse = true; else if (haut > RELEVE) this.baisse = false;
    if (!this.baisse) {
      let cote = tourne(Math.atan2(p[0], p[1]) / RAD - c.lacet);
      // Pousser contre un bord ramène le centre : c'est le geste naturel quand le viseur s'est décalé.
      const trop = Math.abs(cote) - DEMI_LARGEUR * 1.06;
      if (trop > 0) { c.lacet += trop * Math.sign(cote); cote -= trop * Math.sign(cote); }
      const trophaut = haut - DEMI_HAUTEUR * 1.15;
      if (trophaut > 0) c.tangage += trophaut;
      // La dérive du gyroscope est lente et ne va que d'un côté. En moyenne, on vise le milieu : on y revient tout doucement.
      this.moyenne += (cote - this.moyenne) * dt / 20;
      const rappel = borne(this.moyenne / 2.5, -1, 1) * RAPPEL * dt;
      c.lacet += rappel;
      this.moyenne -= rappel;
      this.x = this.fx.ajoute(cote, t) / DEMI_LARGEUR;
      this.y = -this.fy.ajoute(Math.min(haut, DEMI_HAUTEUR * 1.15), t) / DEMI_HAUTEUR;
    }
    this.trace.push([t, this.x, this.y]);
    if (this.trace.length > 40) this.trace.shift();
    return this;
  }

  // Où l'on visait à un instant passé. Appuyer sur l'écran fait bouger le téléphone : on regarde juste avant.
  visait(t) {
    for (let i = this.trace.length - 1; i >= 0; i--) if (this.trace[i][0] <= t) return { x: this.trace[i][1], y: this.trace[i][2] };
    return { x: this.x, y: this.y };
  }
}

// La lame : le haut du téléphone est la pointe d'un sabre. Rend [droite, devant, haut] dans le repère du joueur face à la télé.
export function lame(q, lacet) {
  const p = axeHaut(q), c = Math.cos(lacet * RAD), s = Math.sin(lacet * RAD);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
}
export const lacetDe = q => { const p = axeHaut(q); return Math.atan2(p[0], p[1]) / RAD; };
