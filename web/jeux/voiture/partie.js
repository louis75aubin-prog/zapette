// Les règles de la course de voitures, sans rien afficher. Le circuit entier tient à l'écran : 160 sur 90 unités.
// La voiture avance toute seule ; on ne fait que tourner, et se servir de l'objet qu'on a ramassé.

export const REGLAGES = {
  tours: 3,
  vitesse: 30,         // unités par seconde, tout droit
  demi: 7.2,           // demi-largeur de la route
  braque: 140,         // degrés par seconde, volant à fond
  plein: 38,           // inclinaison du téléphone pour braquer à fond
  herbe: 0.52,         // vitesse gardée dans l'herbe
  aide: 0.25,          // la voiture se remet un peu toute seule dans le sens de la route
  rayon: 1.9,
  turbo: 1150,
  toupie: 950,
  onde: 17,            // portée de l'onde de choc
  boite: 4200,         // une boîte prise revient après ce temps
  fin: 12000,
  dureeMax: 110000,
};
const PAS = 1000 / 120, RAD = Math.PI / 180, TAU = Math.PI * 2;
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const tourne = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };

// Les circuits : des points de passage, reliés par une courbe douce. Le départ est entre le premier et le deuxième.
export const CIRCUITS = [
  { nom: 'La plage', points: [[52, 78], [84, 79], [116, 78], [140, 70], [146, 50], [134, 34], [112, 34], [98, 46], [82, 50], [68, 40], [70, 22], [54, 12], [30, 14], [16, 30], [16, 56], [28, 73]] },
  { nom: 'La forêt', points: [[62, 12], [94, 12], [133, 15], [144, 21], [146, 36], [133, 45], [115, 38], [85, 32], [65, 40], [69, 56], [103, 56], [115, 63], [110, 76], [74, 79], [46, 77], [25, 71], [22, 56], [34, 45], [39, 37], [44, 30], [49, 19]] },
  { nom: 'La ville', points: [[70, 77], [100, 77], [137, 78], [146, 67], [140, 56], [123, 52], [117, 41], [124, 23], [117, 13], [97, 15], [81, 28], [83, 46], [73, 55], [57, 46], [57, 21], [41, 12], [17, 14], [12, 32], [17, 67], [48, 77]] },
];

// Une courbe fermée qui passe par tous les points, découpée toutes les 1 unité.
export function trace(points) {
  const n = points.length, fin = [];
  const p = i => points[(i + n) % n];
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    for (let k = 0; k < 40; k++) {
      const t = k / 40, t2 = t * t, t3 = t2 * t;
      fin.push([0, 1].map(e => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3)));
    }
  }
  const route = [], long = i => Math.hypot(fin[(i + 1) % fin.length][0] - fin[i][0], fin[(i + 1) % fin.length][1] - fin[i][1]);
  let reste = 0, total = 0;
  for (let i = 0; i < fin.length; i++) total += long(i);
  const pas = total / Math.round(total); // pour tomber juste en bouclant
  for (let i = 0; i < fin.length; i++) {
    const a = fin[i], b = fin[(i + 1) % fin.length], l = long(i);
    for (; reste < l - 1e-9; reste += pas) route.push({ x: a[0] + (b[0] - a[0]) * reste / l, y: a[1] + (b[1] - a[1]) * reste / l });
    reste -= l;
  }
  route.forEach((r, i) => { const s = route[(i + 1) % route.length]; r.a = Math.atan2(s.y - r.y, s.x - r.x); });
  route.forEach((r, i) => { r.virage = tourne(route[(i + 4) % route.length].a - route[(i - 4 + route.length) % route.length].a) / 8; });
  return { route, longueur: route.length };
}

export class Partie {
  constructor(ids, { hasard = Math.random, circuit = 0 } = {}) {
    this.hasard = hasard;
    this.circuit = CIRCUITS[circuit % CIRCUITS.length];
    Object.assign(this, trace(this.circuit.points));
    this.phase = 'attente';
    this.t = null;
    this.ordre = [];
    const L = this.longueur;
    // Des rangées de boîtes et des accélérateurs, loin du départ.
    this.boites = [];
    for (const part of [0.2, 0.52, 0.8]) {
      const i = this.droit(Math.floor(L * part)), r = this.route[i];
      for (const cote of [-4.2, 0, 4.2]) this.boites.push({ x: r.x - Math.sin(r.a) * cote, y: r.y + Math.cos(r.a) * cote, priseA: -1e9 });
    }
    this.fleches = [0.36, 0.66, 0.93].map(part => { const i = this.droit(Math.floor(L * part)), r = this.route[i], cote = hasard() < 0.5 ? -3 : 3; return { i, a: r.a, x: r.x - Math.sin(r.a) * cote, y: r.y + Math.cos(r.a) * cote }; });
    this.flaques = [];
    this.voitures = new Map(ids.map((id, rang) => {
      // La grille : deux par deux, derrière la ligne.
      const i = L - 5 - Math.floor(rang / 2) * 6 - (rang % 2) * 2, r = this.route[i], cote = rang % 2 ? 3.1 : -3.1;
      return [id, { id, x: r.x - Math.sin(r.a) * cote, y: r.y + Math.cos(r.a) * cote, a: r.a, v: 0, angle: 0, roue: 0, i, avance: i - L, tour: 0, objet: null, turboJusqua: 0, toupieJusqua: 0, abriJusqua: 0, arrivee: null, px: 0, py: 0, flecheA: -1e9, herbe: false, chocs: 0, calee: 0, aspire: false, seule: false }];
    }));
  }

  // Le bout de ligne droite le plus proche : une boîte ou une flèche en plein virage serait injuste.
  droit(i) {
    const L = this.longueur;
    let mieux = i, note = Infinity;
    for (let d = -16; d <= 16; d++) {
      const k = (i + d + L) % L, n = Math.abs(this.route[k].virage) * 100 + Math.abs(d) * 0.06;
      if (n < note) { note = n; mieux = k; }
    }
    return mieux;
  }

  demarre(t) { this.depart = this.t = t; this.phase = 'course'; this.finA = Infinity; }
  incline(id, angle) { const v = this.voitures.get(id); if (v) v.angle = angle; }
  classement() { return [...this.voitures.values()].sort((a, b) => (a.arrivee === null) - (b.arrivee === null) || a.arrivee - b.arrivee || b.avance - a.avance); }
  rang(id) { return this.classement().findIndex(v => v.id === id) + 1; }

  // Se servir de son objet. Rend ce qui s'est passé, ou null.
  objet(id) {
    const v = this.voitures.get(id);
    if (!v || !v.objet || this.phase !== 'course' || v.arrivee !== null || this.t < v.toupieJusqua) return null;
    const type = v.objet;
    v.objet = null;
    if (type === 'turbo') v.turboJusqua = this.t + REGLAGES.turbo;
    if (type === 'huile') this.flaques.push({ x: v.x - Math.cos(v.a) * 5, y: v.y - Math.sin(v.a) * 5, de: id, poseeA: this.t });
    const touches = [];
    if (type === 'onde') for (const w of this.voitures.values()) if (w !== v && Math.hypot(w.x - v.x, w.y - v.y) < REGLAGES.onde && this.toupie(w)) touches.push(w.id);
    return { type, id, x: v.x, y: v.y, touches };
  }

  toupie(v) {
    if (this.t < v.abriJusqua || v.arrivee !== null) return false;
    v.toupieJusqua = this.t + REGLAGES.toupie;
    v.abriJusqua = v.toupieJusqua + 1300;
    v.turboJusqua = 0;
    v.chocs++;
    return true;
  }

  avance(t) {
    const faits = [];
    while (this.phase === 'course' && this.t + PAS <= t) { this.t += PAS; this.pas(faits); }
    return faits;
  }

  pas(faits) {
    const R = REGLAGES, dt = PAS / 1000, L = this.longueur, toutes = [...this.voitures.values()];
    const ordre = this.classement(), tete = ordre.find(v => v.arrivee === null);
    this.flaques = this.flaques.filter(f => this.t - f.poseeA < 14000);
    for (const v of toutes) {
      const r = this.route[v.i], sonne = this.t < v.toupieJusqua;
      const ex = v.x - r.x, ey = v.y - r.y, cote = -Math.sin(r.a) * ex + Math.cos(r.a) * ey; // à droite de la route si positif
      v.herbe = Math.abs(cote) > R.demi;
      let k = v.arrivee !== null ? 0.55 : 1;
      if (this.t < v.turboJusqua) k *= 1.55;
      if (v.herbe && this.t >= v.turboJusqua) k *= R.herbe;
      if (sonne) k *= 0.22;
      // Les derniers vont un peu plus vite : une course où l'on reste seul derrière n'amuse personne.
      if (tete && v !== tete && v.arrivee === null) k *= 1 + 0.1 * borne((tete.avance - v.avance) / 100, 0, 1);
      v.aspire = false;
      for (const w of toutes) if (w !== v && Math.hypot(w.x - v.x, w.y - v.y) < 11 && Math.abs(tourne(Math.atan2(w.y - v.y, w.x - v.x) - v.a)) < 0.3) v.aspire = true;
      if (v.aspire) k *= 1.07;
      v.roue += (borne(v.angle / R.plein, -1, 1) - v.roue) * (1 - Math.exp(-dt / 0.05));
      k *= 1 - 0.16 * Math.abs(v.roue); // on freine un peu en tournant : la bonne trajectoire est payante
      const voulue = R.vitesse * k;
      v.v += (voulue - v.v) * (1 - Math.exp(-dt / (voulue > v.v ? 0.45 : 0.16)));
      // Tourner, avec un petit coup de main dans le sens de la route.
      const loin = this.route[(v.i + 7) % L], vers = Math.atan2(loin.y - v.y, loin.x - v.x), ecart = tourne(vers - v.a);
      if (v.arrivee !== null || v.seule) v.a += borne(ecart * 5, -3, 3) * dt;
      else if (!sonne) v.a += (v.roue * R.braque * RAD * Math.min(1, v.v / 14) + borne(ecart, -1.2, 1.2) * R.aide * 4) * dt;
      v.x += (Math.cos(v.a) * v.v + v.px) * dt;
      v.y += (Math.sin(v.a) * v.v + v.py) * dt;
      v.px *= Math.exp(-dt * 5); v.py *= Math.exp(-dt * 5);
      // Des bottes de paille ferment la route : on ne peut pas couper à travers le circuit.
      const mur = R.demi + 4.5, r1 = this.route[v.i], c1 = -Math.sin(r1.a) * (v.x - r1.x) + Math.cos(r1.a) * (v.y - r1.y);
      if (Math.abs(c1) > mur) {
        const trop = (Math.abs(c1) - mur) * Math.sign(c1);
        v.x += Math.sin(r1.a) * trop; v.y -= Math.cos(r1.a) * trop;
        const face = tourne(r1.a - v.a); // la paille redresse la voiture le long de la route
        v.a += borne(face, -1, 1) * dt * 6;
        v.v *= 1 - dt * 1.4;
      }
      // Où en est-elle ? On cherche le point de route le plus proche, sans jamais sauter à une autre partie du circuit.
      let mieux = v.i, d2 = Infinity;
      for (let d = -6; d <= 10; d++) { const j = (v.i + d + L) % L, q = this.route[j], e = (q.x - v.x) * (q.x - v.x) + (q.y - v.y) * (q.y - v.y); if (e < d2) { d2 = e; mieux = j; } }
      let saut = mieux - v.i;
      if (saut > L / 2) saut -= L; else if (saut < -L / 2) saut += L;
      v.avance += saut;
      v.i = mieux;
      // À contresens ou bloquée trop longtemps : on la remet dans le bon sens.
      const contre = Math.abs(tourne(this.route[v.i].a - v.a)) > 1.9;
      v.calee = contre ? v.calee + dt : 0;
      if (v.calee > 0.9) { v.a = this.route[v.i].a; v.calee = 0; }
      const tour = Math.floor(v.avance / L);
      if (tour > v.tour && v.arrivee === null) {
        v.tour = tour;
        if (tour >= R.tours) {
          v.arrivee = this.t - this.depart;
          this.ordre.push(v.id);
          faits.push({ type: 'arrivee', id: v.id, rang: this.ordre.length });
          if (this.ordre.length === 1) this.finA = this.t + R.fin;
        } else faits.push({ type: 'tour', id: v.id, tour });
      }
      if (v.arrivee !== null) continue;
      for (const b of this.boites) {
        if (this.t - b.priseA < R.boite || Math.hypot(b.x - v.x, b.y - v.y) > 3.3) continue;
        b.priseA = this.t;
        faits.push({ type: 'boite', id: v.id, x: b.x, y: b.y });
        if (!v.objet) {
          // Devant, on reçoit de quoi se défendre ; derrière, de quoi remonter.
          const place = ordre.indexOf(v) / Math.max(1, toutes.length - 1), h = this.hasard();
          v.objet = h < 0.25 + 0.4 * place ? 'turbo' : h < 0.72 - 0.05 * place ? 'huile' : 'onde';
          faits.push({ type: 'objet', id: v.id, objet: v.objet });
        }
      }
      for (const f of this.fleches) if (this.t - v.flecheA > 1200 && Math.hypot(f.x - v.x, f.y - v.y) < 3.2) { v.flecheA = this.t; v.turboJusqua = Math.max(v.turboJusqua, this.t + 620); faits.push({ type: 'fleche', id: v.id }); }
      for (const f of this.flaques) {
        if (f.de === v.id && this.t - f.poseeA < 1500 || Math.hypot(f.x - v.x, f.y - v.y) > 3.1) continue;
        if (this.toupie(v)) { f.poseeA = -1e9; faits.push({ type: 'glisse', id: v.id, x: v.x, y: v.y }); }
      }
    }
    // Les voitures se poussent.
    for (let i = 0; i < toutes.length; i++) for (let j = i + 1; j < toutes.length; j++) {
      const a = toutes[i], b = toutes[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01, min = R.rayon * 2;
      if (d >= min) continue;
      const nx = dx / d, ny = dy / d, trop = (min - d) / 2;
      a.x -= nx * trop; a.y -= ny * trop; b.x += nx * trop; b.y += ny * trop;
      const choc = (Math.cos(a.a) * a.v - Math.cos(b.a) * b.v) * nx + (Math.sin(a.a) * a.v - Math.sin(b.a) * b.v) * ny;
      if (choc > 3) { a.px -= nx * choc * 0.45; a.py -= ny * choc * 0.45; b.px += nx * choc * 0.45; b.py += ny * choc * 0.45; }
      if (choc > 11) faits.push({ type: 'pousse', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, ids: [a.id, b.id] });
    }
    if (toutes.every(v => v.arrivee !== null) || this.t >= this.finA || this.t - this.depart >= R.dureeMax) { this.phase = 'fini'; faits.push({ type: 'fini' }); }
  }

  scores() {
    const L = this.longueur, R = REGLAGES;
    return this.classement().map((v, i) => ({
      id: v.id,
      points: v.arrivee !== null ? 100 - i : borne(Math.floor(v.avance / (L * R.tours) * 90), 1, 90),
      texte: v.arrivee !== null ? (v.arrivee / 1000).toFixed(1).replace('.', ',') + ' s' : `tour ${Math.min(R.tours, Math.max(1, v.tour + 1))} sur ${R.tours}`,
    }));
  }
}

// Un robot : il vise un point devant lui sur la route, évite les flaques, et tremble d'autant plus qu'il est maladroit.
export class Robot {
  constructor(partie, id, adresse = 0.6) { this.p = partie; this.id = id; this.adresse = adresse; this.angle = 0; this.ligne = 0; this.prochain = 0; this.faute = 0; this.patience = 0; }

  joue(t) {
    const p = this.p, v = p.voitures.get(this.id), h = p.hasard, L = p.longueur;
    if (t >= this.prochain) {
      this.prochain = t + 500 + h() * 700;
      this.ligne = (h() - 0.5) * 7;
      this.faute = (h() - 0.5) * 80 * (1 - this.adresse);
      const boite = !v.objet && p.boites.find(b => p.t - b.priseA > REGLAGES.boite && Math.hypot(b.x - v.x, b.y - v.y) < 30 && Math.abs(tourne(Math.atan2(b.y - v.y, b.x - v.x) - v.a)) < 0.7);
      this.boite = boite || null;
    }
    let ligne = this.ligne;
    for (const f of p.flaques) { const r = p.route[v.i], dx = f.x - v.x, dy = f.y - v.y, d = Math.cos(r.a) * dx + Math.sin(r.a) * dy; if (d > 0 && d < 22) { const c = -Math.sin(r.a) * (f.x - r.x) + Math.cos(r.a) * (f.y - r.y); ligne = c > 0 ? c - 5 : c + 5; } }
    const loin = p.route[(v.i + Math.round(11 + v.v * 0.12)) % L];
    let bx = loin.x - Math.sin(loin.a) * ligne * 0.6, by = loin.y + Math.cos(loin.a) * ligne * 0.6;
    if (this.boite && p.t - this.boite.priseA > REGLAGES.boite && Math.abs(tourne(Math.atan2(this.boite.y - v.y, this.boite.x - v.x) - v.a)) < 0.7) { bx = this.boite.x; by = this.boite.y; }
    const ecart = tourne(Math.atan2(by - v.y, bx - v.x) - v.a) / RAD, voulu = borne(ecart * 1.7 + this.faute, -40, 40);
    this.angle += (voulu - this.angle) * 0.2;
    p.incline(this.id, this.angle);
    if (!v.objet) { this.patience = t + 500 + h() * 2500; return null; }
    if (t < this.patience) return null;
    const proches = [...p.voitures.values()].filter(w => w !== v && Math.hypot(w.x - v.x, w.y - v.y) < REGLAGES.onde * 0.85).length;
    const utile = v.objet === 'onde' ? proches > 0 : v.objet === 'turbo' ? Math.abs(p.route[(v.i + 8) % L].virage) < 0.03 && !v.herbe : true;
    if (utile) { this.patience = t + 900; return p.objet(this.id); }
    return null;
  }
}
