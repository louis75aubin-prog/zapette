// Les règles du duel, sans rien afficher. Tout est jugé à l'heure du geste, pas à l'heure où il arrive.
//   Frapper coûte du souffle, et laisse à l'autre le temps de voir venir le coup.
//   Il est paré si, au moment de l'impact, l'autre garde le même côté.

export const COTES = ['haut', 'gauche', 'droite'];
export const REGLAGES = {
  elan: 720,          // du geste à l'impact, en ms : le temps de voir et de parer
  feinte: 560,        // frapper une seconde fois pendant l'élan : le premier coup était une feinte
  riposte: 380,       // après une parade parfaite, la réponse part bien plus vite
  parfaite: 120,      // parer dans ces dernières millisecondes, c'est parfait
  ensemble: 70,       // deux coups qui tombent à moins de tant de ms : les lames se croisent
  marge: 90,          // on attend un peu : le geste de l'autre est peut-être encore en route
  souffleFrappe: 0.21, souffleFeinte: 0.1, souffleParade: 0.08, reprise: 0.14, // reprise : par seconde
  repousse: 480,      // attaquant paré
  desequilibre: 950,  // attaquant paré à la perfection : il ne peut plus rien faire
  pause: 1500,        // après une touche
  duree: 75000,       // au-delà, celui qui mène gagne ; à égalité, la prochaine touche décide
};
const borne = (v, a, b) => Math.min(b, Math.max(a, v));

export class Combat {
  constructor(ids, { touches = 5, retard = 0 } = {}) {
    this.but = touches;
    this.retard = retard; // télé en AirPlay : on voit tout plus tard, donc on pare plus tard
    this.phase = 'attente';
    this.gagnant = null;
    this.t = null;
    this.f = new Map(ids.map(id => [id, { id, touches: 0, souffle: 1, attaque: null, gardes: [[-1e9, null]], sonneJusqua: 0, riposteJusqua: 0, parades: 0, parfaites: 0, frappes: 0 }]));
    const [a, b] = this.f.values();
    a.autre = b; b.autre = a;
  }

  demarre(t) { this.t = this.depart = this.reprend = t; this.phase = 'combat'; }

  garde(id, cote, quand) {
    const G = this.f.get(id).gardes;
    while (G.length > 1 && G[G.length - 1][0] >= quand) G.pop();
    if (G[G.length - 1][1] !== cote) G.push([quand, cote]);
    if (G.length > 40) G.shift();
  }

  // La garde qu'il avait à un instant donné, et depuis quand.
  gardeA(f, quand) {
    for (let i = f.gardes.length - 1; i >= 0; i--) if (f.gardes[i][0] <= quand) return { cote: f.gardes[i][1], depuis: quand - f.gardes[i][0] };
    return { cote: null, depuis: 0 };
  }

  // Rend ce que devient le geste : 'frappe', 'feinte', 'essouffle' ou null.
  frappe(id, cote, quand) {
    const f = this.f.get(id), R = REGLAGES;
    if (this.phase !== 'combat' || quand < this.reprend || quand < f.sonneJusqua) return null;
    if (f.attaque) {
      const a = f.attaque;
      if (a.feinte || a.riposte || quand > a.quand + R.elan * 0.75 || f.souffle < R.souffleFeinte) return null;
      f.souffle -= R.souffleFeinte;
      f.attaque = { cote, quand, impact: quand + R.feinte, feinte: true, avant: a.cote };
      return 'feinte';
    }
    if (f.souffle < R.souffleFrappe) { f.sonneJusqua = quand + 350; return 'essouffle'; }
    const riposte = quand < f.riposteJusqua;
    f.souffle -= riposte ? R.souffleFrappe / 2 : R.souffleFrappe;
    f.riposteJusqua = 0;
    f.frappes++;
    f.attaque = { cote, quand, impact: quand + (riposte ? R.riposte : R.elan), riposte };
    return 'frappe';
  }

  avance(t) {
    const faits = [], R = REGLAGES;
    if (this.phase === 'attente' || this.phase === 'fini') return faits;
    const dt = Math.max(0, t - this.t) / 1000;
    this.t = t;
    if (this.phase === 'pause' && t >= this.reprend) { this.phase = 'combat'; faits.push({ type: 'engarde' }); }
    for (const f of this.f.values()) if (!f.attaque) f.souffle = Math.min(1, f.souffle + R.reprise * dt);
    const attaques = [...this.f.values()].filter(f => f.attaque && t >= f.attaque.impact + this.retard + R.marge).sort((a, b) => a.attaque.impact - b.attaque.impact);
    const [x, y] = this.f.values();
    if (attaques.length && x.attaque && y.attaque && Math.abs(x.attaque.impact - y.attaque.impact) <= R.ensemble) {
      x.attaque = y.attaque = null;
      x.sonneJusqua = y.sonneJusqua = t + R.repousse;
      attaques.length = 0;
      faits.push({ type: 'croise' });
    }
    for (const f of attaques) if (f.attaque && this.phase === 'combat') this.juge(f, t, faits);
    if (this.phase === 'combat' && t - this.depart >= R.duree && ![...this.f.values()].some(f => f.attaque)) {
      const [a, b] = this.f.values();
      if (a.touches !== b.touches) this.finit(a.touches > b.touches ? a : b, faits); else if (!this.decisive) { this.decisive = true; faits.push({ type: 'decisive' }); }
    }
    return faits;
  }

  juge(f, t, faits) {
    const R = REGLAGES, d = f.autre, a = f.attaque, impact = a.impact + this.retard, g = this.gardeA(d, impact);
    f.attaque = null;
    const debout = impact >= d.sonneJusqua, pare = debout && g.cote === a.cote;
    if (pare && g.depuis <= R.parfaite) {
      d.parades++; d.parfaites++;
      d.souffle = Math.min(1, d.souffle + 0.2);
      f.sonneJusqua = t + R.desequilibre;
      d.riposteJusqua = t + R.desequilibre;
      d.attaque = null;
      faits.push({ type: 'parfaite', id: d.id, contre: f.id, cote: a.cote });
      return;
    }
    if (pare && d.souffle >= R.souffleParade) {
      d.parades++;
      d.souffle -= R.souffleParade;
      f.sonneJusqua = t + R.repousse;
      faits.push({ type: 'parade', id: d.id, contre: f.id, cote: a.cote });
      return;
    }
    f.touches++;
    d.attaque = null;
    f.riposteJusqua = d.riposteJusqua = 0;
    for (const x of [f, d]) x.souffle = Math.min(1, x.souffle + 0.35);
    const dernier = f.touches >= this.but || this.decisive;
    faits.push({ type: 'touche', id: f.id, contre: d.id, cote: a.cote, brisee: pare, dernier });
    if (dernier) this.finit(f, faits); else { this.phase = 'pause'; this.reprend = t + R.pause; }
  }

  finit(f, faits) { this.phase = 'fini'; this.gagnant = f.id; faits.push({ type: 'fini', id: f.id }); }
}

// La file d'attente : le gagnant reste, le perdant repart au bout.
export class File {
  constructor(ids) {
    this.file = ids.slice();
    this.total = ids.length < 3 ? 1 : ids.length <= 4 ? ids.length : ids.length - 1;
    this.joues = 0;
    this.victoires = new Map(ids.map(id => [id, 0]));
    this.touches = new Map(ids.map(id => [id, 0]));
    this.duo = [this.file.shift(), this.file.shift()];
  }
  get touchesPourGagner() { return this.victoires.size < 3 ? 5 : 3; }
  // Rend vrai s'il reste un duel.
  suivant(gagnant, touches) {
    this.joues++;
    this.victoires.set(gagnant, this.victoires.get(gagnant) + 1);
    for (const [id, n] of touches) this.touches.set(id, this.touches.get(id) + n);
    if (this.joues >= this.total) return false;
    const perdant = this.duo[0] === gagnant ? 1 : 0;
    this.file.push(this.duo[perdant]);
    this.duo[perdant] = this.file.shift();
    return true;
  }
  scores() {
    return [...this.victoires].map(([id, v]) => {
      const n = this.touches.get(id), s = x => (x > 1 ? 's' : '');
      return { id, points: borne(v * 12 + Math.min(11, n) + 1, 1, 100), texte: this.victoires.size < 3 ? `${n} touche${s(n)}` : `${v} victoire${s(v)}, ${n} touche${s(n)}` };
    });
  }
}

// Un robot. Il voit le coup partir, met le temps d'un humain à réagir, et se trompe parfois.
export class Robot {
  constructor(combat, id, { adresse = 0.6, audace = 0.5, reaction = 430, hasard = Math.random } = {}) {
    Object.assign(this, { c: combat, id, adresse, audace, reaction, h: hasard, prochaine: 0, vue: null, pareA: Infinity });
    this.pose = 'haut';
  }

  // Rend l'action décidée : { garde } ou { frappe }, ou null.
  joue(t) {
    const c = this.c, f = c.f.get(this.id), a = f.autre.attaque, h = this.h;
    if (c.phase !== 'combat') { this.prochaine = t + 500 + h() * 1400 * (1.4 - this.audace); this.vue = null; return null; }
    if (a && this.vue !== a) {
      this.vue = a;
      this.pareA = t + this.reaction * (0.78 + h() * 0.5) * (1.12 - 0.2 * this.adresse);
      // Un bon joueur attend le dernier moment, pour une parade parfaite. Un mauvais qui attend pare trop tard.
      if (h() < 0.75 * this.adresse) this.pareA = Math.max(this.pareA, a.impact - 60 + (h() - 0.5) * 260 * (1.15 - this.adresse));
      this.pareVers = h() < 0.42 + 0.55 * this.adresse ? a.cote : COTES[Math.floor(h() * 3)];
    }
    if (t >= this.pareA) { this.pareA = Infinity; if (this.pareVers !== this.pose) { this.pose = this.pareVers; return { garde: this.pose }; } return null; }
    if (f.attaque && !f.attaque.feinte && !f.attaque.riposte && this.feinteA && t >= this.feinteA) { this.feinteA = 0; return this.coup(COTES[Math.floor(h() * 3)]); }
    if (f.attaque || a && h() < 0.97) return null;
    if (t < f.riposteJusqua && t > f.riposteJusqua - 950 + 260 && h() < 0.2) return this.coup(this.ouverture(t));
    if (t < this.prochaine || f.souffle < REGLAGES.souffleFrappe + 0.25 * (1 - this.audace)) return null;
    this.prochaine = t + 500 + h() * 2600 * (1.25 - this.audace);
    this.feinteA = h() < 0.25 * (0.4 + this.adresse) ? t + 260 + h() * 160 : 0;
    return this.coup(this.ouverture(t));
  }

  coup(cote) { this.pose = 'haut'; return { frappe: cote }; } // après un coup, la lame revient droite
  ouverture(t) {
    const g = this.c.gardeA(this.c.f.get(this.id).autre, t - 250).cote, choix = COTES.filter(x => x !== g);
    return this.h() < 0.4 + 0.6 * this.adresse ? choix[Math.floor(this.h() * choix.length)] : COTES[Math.floor(this.h() * 3)];
  }
}
