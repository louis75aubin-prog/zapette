// Les règles de la course de fusées, sans rien afficher. L'écran fait 160 unités de large ; « y » est l'altitude.
// Le téléphone donne directement l'inclinaison de la fusée : pencher fait aller de côté, mais monter moins vite.

export const REGLAGES = {
  largeur: 160,
  hauteur: 1760,       // de la Terre à la Lune
  vitesse: 35,         // unités par seconde, tout droit
  rayon: 3,
  incline: 1.45,       // pencher le téléphone de 40 degrés suffit pour pencher la fusée au maximum
  capMax: 60,
  turbo: 1300,         // durée d'un coup de turbo
  turbos: 3,           // réserve maximale
  sonne: 950,          // temps perdu après un choc
  abri: 900,           // puis on ne peut plus être touché pendant ce temps
  fin: 9000,           // après l'arrivée du premier
  dureeMax: 105000,
  remorque: 38,        // plus loin que ça derrière le premier, on sortirait de l'image
};
const PAS = 1000 / 120, RAD = Math.PI / 180;
const borne = (v, a, b) => Math.min(b, Math.max(a, v));

// Le ciel : des rangées d'obstacles qui laissent toujours un passage, plus serrées en approchant de la Lune.
export function terrain(hasard) {
  const e = (a, b) => a + (b - a) * hasard(), obstacles = [], bonus = [];
  const { largeur: L, hauteur: H } = REGLAGES;
  let y = 170, avant = -1;
  while (y < H - 90) {
    const p = y / H, zone = p < 0.24 ? 'ciel' : p < 0.44 ? 'haut' : 'espace';
    const rayon = () => (zone === 'espace' ? e(3.6, 7.2) : zone === 'haut' ? e(3.4, 5) : e(4.4, 6.2));
    const genre = r => (zone === 'ciel' ? 'ballon' : zone === 'haut' ? 'sonde' : r < 5 && hasard() < 0.35 ? 'satellite' : 'asteroide');
    let motif = Math.floor(hasard() * 4);
    if (motif === avant) motif = (motif + 1) % 4;
    avant = motif;
    if (motif === 0 || motif === 1) {
      // Un semis : au moins 20 unités libres entre deux obstacles.
      const combien = 2 + Math.floor(p * 2.2 + hasard());
      const places = [];
      for (let essai = 0; essai < 60 && places.length < combien; essai++) {
        const r = rayon(), x = e(6, L - 6);
        if (places.every(o => Math.abs(o.x - x) > o.r + r + 20)) places.push({ x, r });
      }
      for (const o of places) obstacles.push({ x: o.x, y: y + e(-7, 7), r: o.r, genre: genre(o.r), va: 0, tour: e(0, 6) });
      if (hasard() < 0.75) bonus.push({ x: e(18, L - 18), y: y + 18, genre: 'etoile' });
    } else if (motif === 2) {
      // Une porte : le passage est étroit, mais l'anneau donne un coup de turbo.
      const x = e(34, L - 34), r = Math.max(4.6, rayon()), ouverture = 13;
      obstacles.push({ x: x - ouverture - r, y, r, genre: genre(r), va: 0, tour: e(0, 6) }, { x: x + ouverture + r, y, r, genre: genre(r), va: 0, tour: e(0, 6) });
      bonus.push({ x, y, genre: 'anneau' });
    } else {
      // Un obstacle qui se promène.
      const r = rayon(), g = zone === 'haut' ? 'avion' : genre(r);
      obstacles.push({ x: L / 2 + e(-20, 20), y, r, genre: g, va: e(0.5, 0.95) * (hasard() < 0.5 ? -1 : 1), ampleur: e(28, 48), tour: e(0, 6) });
      bonus.push({ x: e(20, L - 20), y: y + 16, genre: 'etoile' });
    }
    if (zone === 'ciel' && hasard() < 0.6) obstacles.push({ x: e(14, L - 14), y: y + e(14, 24), r: e(8, 11), genre: 'nuage', va: 0, tour: 0 });
    y += e(44, 52) - p * 14;
  }
  return { obstacles, bonus };
}

export class Partie {
  constructor(ids, { hasard = Math.random } = {}) {
    this.hasard = hasard;
    const t = terrain(hasard);
    this.obstacles = t.obstacles;
    this.bonus = t.bonus.map(b => ({ ...b, pris: false }));
    const n = ids.length, large = Math.min(28, 130 / n);
    this.fusees = new Map(ids.map((id, i) => [id, {
      id, x: 80 + (i - (n - 1) / 2) * large, y: 12, v: 0, cap: 0, angle: 0, turbos: 1, turboJusqua: 0, sonneJusqua: 0, abriJusqua: 0,
      arrivee: null, anneau: null, chocs: 0, lateral: 0, aspire: false, remorque: false,
    }]));
    this.phase = 'attente';
    this.t = null;
    this.ordre = [];
  }

  demarre(t) { this.depart = this.t = t; this.phase = 'course'; this.finA = Infinity; }

  incline(id, angle) { const f = this.fusees.get(id); if (f) f.angle = angle; }

  turbo(id) {
    const f = this.fusees.get(id);
    if (!f || this.phase !== 'course' || f.turbos <= 0 || f.arrivee !== null || this.t < f.turboJusqua - 200) return false;
    f.turbos--;
    f.turboJusqua = this.t + REGLAGES.turbo;
    return true;
  }

  xDe(o, t) { return o.va ? o.x + Math.sin((t - this.depart) / 1000 * o.va + o.tour) * o.ampleur : o.x; }
  get tete() { let y = 0; for (const f of this.fusees.values()) if (f.y > y) y = f.y; return y; }
  classement() { return [...this.fusees.values()].sort((a, b) => (a.arrivee === null) - (b.arrivee === null) || a.arrivee - b.arrivee || b.y - a.y); }

  // Avance jusqu'à l'heure t par petits pas égaux : la course est la même à 30 ou à 120 images par seconde.
  avance(t) {
    const faits = [];
    while (this.phase === 'course' && this.t + PAS <= t) { this.t += PAS; this.pas(faits); }
    return faits;
  }

  pas(faits) {
    const R = REGLAGES, dt = PAS / 1000, tete = Math.min(R.hauteur, this.tete), fusees = [...this.fusees.values()];
    for (const f of fusees) {
      if (f.arrivee !== null) { f.v += (R.vitesse * 1.4 - f.v) * dt; f.y += f.v * dt; f.cap *= 1 - 2 * dt; continue; }
      const sonne = this.t < f.sonneJusqua, retard = tete - f.y;
      const cible = sonne ? 0 : borne(f.angle * R.incline, -R.capMax, R.capMax);
      f.cap += (cible - f.cap) * (1 - Math.exp(-dt / 0.08));
      let k = 1;
      if (this.t < f.turboJusqua) k *= 1.65;
      if (sonne) k *= 0.2;
      // Personne ne reste loin derrière : plus on est en retard, plus on va vite. Sorti de l'image, on est remorqué.
      k *= 1 + 0.14 * borne(retard / R.remorque, 0, 1);
      f.remorque = retard > R.remorque || (f.remorque && retard > R.remorque * 0.6);
      if (f.remorque) { k = 2.1; f.abriJusqua = this.t + 700; }
      for (const o of this.obstacles) if (o.genre === 'nuage' && Math.abs(o.y - f.y) < o.r * 0.7 && Math.abs(o.x - f.x) < o.r * 1.3 && this.t >= f.turboJusqua) k *= 0.62;
      f.aspire = false;
      for (const g of fusees) if (g !== f && g.y - f.y > 4 && g.y - f.y < 26 && Math.abs(g.x - f.x) < 3.4 && g.arrivee === null) f.aspire = true;
      if (f.aspire) k *= 1.1;
      const voulue = R.vitesse * k;
      f.v += (voulue - f.v) * (1 - Math.exp(-dt / (voulue > f.v ? 0.3 : 0.12)));
      f.x += (f.v * Math.sin(f.cap * RAD) * 1.12 + f.lateral) * dt;
      f.lateral *= Math.exp(-dt * 4);
      f.y += f.v * Math.cos(f.cap * RAD) * dt;
      if (f.x < 4) { f.x = 4; f.lateral = Math.max(f.lateral, 6); } else if (f.x > R.largeur - 4) { f.x = R.largeur - 4; f.lateral = Math.min(f.lateral, -6); }
      if (this.t >= f.abriJusqua) this.chocs(f, faits);
      for (const b of this.bonus) {
        if (Math.abs(b.y - f.y) > 6) continue;
        const d = Math.abs(b.x - f.x);
        if (b.genre === 'etoile' && !b.pris && d < 6.5) { b.pris = true; f.turbos = Math.min(R.turbos, f.turbos + 1); faits.push({ type: 'etoile', id: f.id, x: b.x, y: b.y }); }
        if (b.genre === 'anneau' && f.anneau !== b && d < 11 && Math.abs(b.y - f.y) < 1.5) { f.anneau = b; f.turboJusqua = Math.max(f.turboJusqua, this.t + R.turbo * 0.8); faits.push({ type: 'anneau', id: f.id, x: b.x, y: b.y }); }
      }
      if (f.y >= R.hauteur) {
        f.arrivee = this.t - this.depart;
        this.ordre.push(f.id);
        faits.push({ type: 'arrivee', id: f.id, rang: this.ordre.length });
        if (this.ordre.length === 1) this.finA = this.t + R.fin;
      }
    }
    // Les fusées se poussent un peu.
    for (let i = 0; i < fusees.length; i++) for (let j = i + 1; j < fusees.length; j++) {
      const a = fusees[i], b = fusees[j], dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 7 || a.arrivee !== null || b.arrivee !== null || a.remorque || b.remorque) continue;
      const pousse = (5 - Math.abs(dx)) * 9 * (dx >= 0 ? 1 : -1);
      a.lateral = borne(a.lateral - pousse * dt * 14, -26, 26);
      b.lateral = borne(b.lateral + pousse * dt * 14, -26, 26);
    }
    if (fusees.every(f => f.arrivee !== null) || this.t >= this.finA || this.t - this.depart >= R.dureeMax) { this.phase = 'fini'; faits.push({ type: 'fini' }); }
  }

  chocs(f, faits) {
    const R = REGLAGES;
    for (const o of this.obstacles) {
      if (o.genre === 'nuage' || Math.abs(o.y - f.y) > o.r + 6) continue;
      const x = this.xDe(o, this.t), dx = f.x - x, dy = f.y - o.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > o.r + R.rayon) continue;
      f.sonneJusqua = this.t + R.sonne;
      f.abriJusqua = f.sonneJusqua + R.abri;
      f.turboJusqua = 0;
      f.chocs++;
      f.v *= 0.2;
      f.lateral = (Math.abs(dx) < 0.5 ? (this.hasard() < 0.5 ? -1 : 1) : Math.sign(dx)) * 24;
      faits.push({ type: 'choc', id: f.id, x: f.x, y: f.y });
      return;
    }
  }

  // Les points ne servent qu'au classement ; le podium montre le temps ou l'altitude atteinte.
  scores() {
    return this.classement().map((f, i) => ({
      id: f.id,
      points: f.arrivee !== null ? 100 - i : Math.min(90, Math.floor(f.y / REGLAGES.hauteur * 90)),
      texte: f.arrivee !== null ? (f.arrivee / 1000).toFixed(1).replace('.', ',') + ' s' : Math.floor(f.y / REGLAGES.hauteur * 100) + ' % du chemin',
    }));
  }
}

// Un robot : il regarde une seconde et demie devant lui et choisit le meilleur couloir. « adresse » va de 0 à 1.
export class Robot {
  constructor(partie, id, adresse = 0.6) { this.p = partie; this.id = id; this.adresse = adresse; this.but = null; this.prochain = 0; this.angle = 0; }

  joue(t) {
    const f = this.p.fusees.get(this.id), h = this.p.hasard;
    if (this.but === null) this.but = f.x;
    if (t >= this.prochain) {
      this.prochain = t + 420 - 260 * this.adresse + h() * 120;
      let mieux = -Infinity;
      for (let i = 0; i <= 16; i++) {
        const x = 8 + i * 9;
        let note = -Math.abs(x - f.x) * 0.5 - Math.abs(x - 80) * 0.04 + (h() - 0.5) * 26 * (1 - this.adresse);
        for (const o of this.p.obstacles) {
          const dy = o.y - f.y;
          if (dy < -3 || dy > 46) continue;
          const ox = this.p.xDe(o, t + dy / 35 * 1000), libre = Math.abs(ox - x) - o.r - 4.5;
          if (libre < 0) note -= (o.genre === 'nuage' ? 12 : 60) * (1.3 - dy / 46);
        }
        for (const b of this.p.bonus) { const dy = b.y - f.y; if (!b.pris && dy > 4 && dy < 46 && Math.abs(b.x - x) < 6) note += b.genre === 'anneau' ? 22 : 14; }
        if (note > mieux) { mieux = note; this.but = x; }
      }
    }
    const voulu = borne((this.but - f.x) * 3.2, -42, 42);
    this.angle += (voulu - this.angle) * 0.14;
    this.p.incline(this.id, this.angle);
    if (f.turbos > 0 && h() < 0.004 + 0.004 * this.adresse) {
      const libre = !this.p.obstacles.some(o => o.y > f.y && o.y - f.y < 50 && Math.abs(this.p.xDe(o, t + 600) - f.x) < o.r + 6);
      if (libre) return this.p.turbo(this.id);
    }
    return false;
  }
}
