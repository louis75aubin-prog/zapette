// Une fausse main qui tient un sabre : de vrais mouvements de poignet, avec leurs défauts.
// Sert aux tests (reconnaissance mesurée sur 30 frappes par joueur) et aux faux téléphones.
const RAD = Math.PI / 180;
const norme = v => { const n = Math.hypot(...v); return v.map(x => x / n); };
const fois = ([a, b, c, d], [e, f, g, h]) => [d * e + a * h + b * g - c * f, d * f - a * g + b * h + c * e, d * g + a * f - b * e + c * h, d * h - a * e - b * f - c * g];
const autour = (axe, rad) => { const q = [0, 0, 0, Math.cos(rad / 2)]; q[axe] = Math.sin(rad / 2); return q; };
// Une rotation dont le haut du téléphone pointe vers « p » (droite, devant, haut), la télé étant à « cap » degrés.
export function versQ(p, cap, roulis) {
  const [x, y, z] = norme(p);
  return fois(fois(autour(2, Math.atan2(-x, y) - cap * RAD), autour(0, Math.asin(Math.max(-1, Math.min(1, z))))), autour(1, roulis));
}
export const POSES = { haut: [0, 0.32, 0.95], gauche: [-0.72, 0.28, 0.63], droite: [0.72, 0.28, 0.63], repos: [0, 0.85, 0.3] };

export class Main {
  // adresse : 1 = gestes nets, 0 = gestes brouillons. Chaque main a ses habitudes.
  constructor(hasard, adresse = 0.7) {
    this.h = hasard; this.k = 1 - adresse;
    this.cap = hasard() * 360;
    this.biais = (hasard() - 0.5) * 30 * this.k;         // elle ne vise pas tout à fait la télé
    this.roulis = (hasard() - 0.5) * 3;                  // écran vers soi, vers la paume…
    this.vif = 0.8 + hasard() * 0.5;
    this.p = POSES.haut; this.file = []; this.suit = null;
  }

  ecart(p, large) { return norme(p.map(x => x + (this.h() - 0.5) * large * (0.35 + this.k))); }
  va(p, duree) { this.file.push({ p: norme(p), duree }); return this; }
  garde(cote, duree = 230) { this.file = []; this.suit = null; return this.va(this.ecart(POSES[cote], 0.3), duree * this.vif * (0.8 + this.h() * 0.5)); }
  // Lever si besoin, abattre, relever.
  frappe(cote, { depuis = true } = {}) {
    this.file = []; this.suit = null;
    if (depuis) this.va(this.ecart(POSES[cote], 0.34), (190 + this.h() * 120) * this.vif);
    const bout = [POSES[cote][0] * -0.25 + (this.h() - 0.5) * 0.5, 1, -0.1 + (this.h() - 0.5) * 0.5];
    this.va(this.ecart(bout, 0.25), (130 + this.h() * 110) * this.vif);
    this.va(this.ecart(POSES.haut, 0.3), (260 + this.h() * 160) * this.vif);
    return this;
  }

  get libre() { return !this.file.length && !this.suit; }

  // La position à l'instant t (ms).
  a(t) {
    if (!this.suit && this.file.length) this.suit = { de: this.p, ...this.file.shift(), t0: t };
    if (this.suit) {
      const s = this.suit, k = Math.min(1, (t - s.t0) / s.duree), d = k * k * k * (10 - 15 * k + 6 * k * k); // un geste humain accélère puis freine
      const c = Math.max(-1, Math.min(1, s.de[0] * s.p[0] + s.de[1] * s.p[1] + s.de[2] * s.p[2])), o = Math.acos(c), n = Math.sin(o);
      this.p = n < 1e-3 ? s.p : s.de.map((x, i) => (Math.sin((1 - d) * o) * x + Math.sin(d * o) * s.p[i]) / n);
      if (k >= 1) this.suit = null;
    }
    const tremble = this.p.map(x => x + (this.h() - 0.5) * 0.012);
    return versQ(tremble, this.cap + this.biais, this.roulis + Math.sin(t / 700) * 0.15);
  }
  versLaTele() { return versQ([0, 1, 0.1], this.cap + this.biais * 0.5, this.roulis); }
}
