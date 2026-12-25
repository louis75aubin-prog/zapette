// Les règles de « 1, 2, 3, soleil », sans rien afficher : tout se teste sans écran ni téléphone.
// Les heures sont celles de l'écran. Un geste est jugé à l'heure où la main l'a fait, pas à l'heure où il arrive :
// un Wi-Fi lent ne fait donc perdre personne.

export const REGLAGES = {
  duree: 100000,      // au-delà, on s'arrête et le plus avancé gagne
  traversee: 21000,   // temps pour traverser la cour en secouant bien, sans jamais s'arrêter
  tolerance: 700,     // temps pour s'arrêter après « Soleil ! » : entendre, comprendre, freiner le bras
  regard: [1600, 3400],
  ralenti: 2600,
  ensemble: 350,      // ceux qui bougent presque en même temps que le premier sont pris avec lui
  voixMax: 500,       // si la voix ne démarre pas, on n'attend pas plus longtemps
};

// Avancer : la force est « écrasée » vers le haut. Secouer deux fois plus fort ne fait pas aller deux fois plus vite,
// donc ni les gros bras ni les capteurs qui montent plus haut ne sont avantagés.
export const vitesse = force => (force <= 1 ? 0 : 1 - Math.exp(-(force - 1) / 6));

const SEUIL_MIN = 2.2, SEUIL_MAX = 3.5; // m/s² : ce qu'une main « immobile » a le droit de faire
const RIMES = ['Abeille !', 'Bouteille !', 'Oreille !', 'Réveil !', 'Sommeil !', 'Corbeille !'];

export class Partie {
  constructor(ids, { hasard = Math.random, retard = 0, intro = 4500 } = {}) {
    this.hasard = hasard;
    this.tolerance = REGLAGES.tolerance + retard; // « retard » : une télé en AirPlay montre tout un peu après
    this.intro = intro;
    this.coureurs = new Map(ids.map(id => [id, { id, x: 0, vif: 0, allure: 0, seuil: SEUIL_MIN, repos: [], elan: null, quand: null, agite: 0 }]));
    this.phase = 'attente';
    this.manche = 0;
    this.pris = [];
    this.gagnant = null;
    this.soleilA = Infinity;
    this.nouveaux = [];
  }

  entre(a, b) { return a + (b - a) * this.hasard(); }

  demarre(t) {
    this.debut = t + this.intro;
    this.phase = 'intro';
    this.compteA = Infinity;
  }

  reste(t) { return Math.max(0, REGLAGES.duree - Math.max(0, t - this.debut)); }

  // Le programme d'une manche : quels mots, et quand. Tout l'imprévu du jeu est ici.
  programme() {
    const e = (a, b) => this.entre(a, b);
    const rythmes = [
      () => [e(700, 1000), e(700, 1000), e(700, 1000)],   // posé
      () => [e(330, 450), e(330, 450), e(330, 450)],      // pressé
      () => [e(500, 700), e(500, 700), e(1700, 3300)],    // « trois… » qui traîne
      () => [e(1000, 1300), e(650, 800), e(330, 420)],    // accélère
      () => [e(1200, 1900), e(330, 420), e(330, 420)],    // « un… » qui traîne
    ];
    // La première manche est posée, pour apprendre. Ensuite, jamais deux fois le même rythme de suite.
    let n = this.manche === 1 ? 0 : Math.floor(this.hasard() * rythmes.length);
    if (this.manche > 1 && n === this.rythme) n = (n + 1) % rythmes.length;
    this.rythme = n;
    const [g1, g2, g3] = rythmes[n]();
    const mots = [{ a: 350, mot: 'Un', ecart: g1 }, { a: 350 + g1, mot: 'Deux', ecart: g2 }, { a: 350 + g1 + g2, mot: 'Trois', ecart: g3 }];
    let fin = 350 + g1 + g2 + g3;
    // De temps en temps, une fausse alerte : le mot rime, mais la musique continue.
    if (this.manche > 2 && !this.piegee && this.hasard() < 0.3) {
      this.piegee = true;
      mots.push({ a: fin, mot: RIMES[Math.floor(this.hasard() * RIMES.length)], ecart: 900, piege: true });
      fin += e(1100, 2000);
    } else this.piegee = false;
    return { mots, fin };
  }

  geste(id, elan, quand) {
    const c = this.coureurs.get(id);
    if (!c) return;
    // Première mesure, ou téléphone rechargé (son total repart de zéro) : on prend juste le point de départ.
    if (c.quand === null || elan < c.elan) { c.elan = elan; c.quand = quand; c.vif = c.allure = c.agite = 0; return; }
    const dt = quand - c.quand;
    if (dt <= 0) return;
    const force = (elan - c.elan) / dt * 1000; // force moyenne depuis la mesure d'avant
    const depuis = c.quand;
    c.elan = elan;
    c.quand = quand;
    c.allure += (force - c.allure) * (1 - Math.exp(-dt / 150)); // lissée : pour avancer
    c.vif += (force - c.vif) * (1 - Math.exp(-dt / 60));        // vive : pour repérer un mouvement
    if (this.phase === 'intro' && quand > this.debut - 1500) c.repos.push(c.vif);
    if (depuis >= this.compteA && quand <= this.soleilA && this.phase !== 'fini') {
      c.x = Math.min(1, c.x + vitesse(c.allure) * dt / REGLAGES.traversee);
    }
    // Un vrai mouvement dure : un petit choc isolé (un doigt qui tapote) ne fait pas perdre.
    c.agite = c.vif > c.seuil ? c.agite + dt : 0;
    if (this.phase === 'regard' && quand >= this.soleilA + this.tolerance && quand <= this.finRegard && c.agite >= 60 && !this.pris.includes(id)) {
      this.pris.push(id);
      this.finRegard = Math.min(this.finRegard, quand + REGLAGES.ensemble);
      this.nouveaux.push({ type: 'pris', id });
    }
  }

  // Chaque téléphone tremble un peu différemment, même immobile : on règle sa limite sur son propre repos, entre deux bornes.
  regle() {
    for (const c of this.coureurs.values()) {
      const tri = c.repos.sort((a, b) => a - b);
      const repos = tri.length ? tri[Math.floor(tri.length * 0.8)] : 0;
      c.seuil = repos > SEUIL_MAX ? SEUIL_MIN : Math.min(SEUIL_MAX, Math.max(SEUIL_MIN, repos * 1.5 + 1.2)); // il bougeait : réglage normal
      c.repos = [];
    }
  }

  compte(t, faits) {
    this.phase = 'compte';
    this.manche++;
    this.compteA = t;
    this.soleilA = Infinity;
    this.pris = [];
    const p = this.programme();
    this.mots = p.mots;
    this.finCompte = t + p.fin;
    faits.push({ type: 'compte', manche: this.manche });
  }

  // La voix vient de commencer à dire « Soleil ! » : c'est cet instant qui compte pour tout le monde.
  soleil(t) {
    if (this.phase !== 'appel') return;
    this.phase = 'regard';
    this.soleilA = t;
    this.finRegard = t + this.tolerance + this.entre(...REGLAGES.regard);
    this.nouveaux.push({ type: 'soleil' });
  }

  // À appeler à chaque image. Rend ce qui vient de se passer.
  avance(t) {
    const faits = this.nouveaux;
    this.nouveaux = [];
    if (this.phase === 'intro' && t >= this.debut) { this.regle(); this.compte(t, faits); }
    if (this.phase === 'compte') {
      while (this.mots.length && t >= this.compteA + this.mots[0].a) faits.push({ type: 'mot', ...this.mots.shift() });
      if (t >= this.finCompte) { this.phase = 'appel'; this.appelA = t; faits.push({ type: 'appel' }); }
    }
    if (this.phase === 'compte' || this.phase === 'appel' || this.phase === 'regard') {
      const premier = [...this.coureurs.values()].sort((a, b) => b.x - a.x)[0];
      if (premier && premier.x >= 1) return this.finit(faits, premier.id, 'arrivee');
      if (this.reste(t) <= 0 && this.phase !== 'regard') return this.finit(faits, premier && premier.x > 0 ? premier.id : null, 'temps');
    }
    if (this.phase === 'appel' && t - this.appelA >= REGLAGES.voixMax) this.soleil(t);
    if (this.phase === 'regard' && t >= this.finRegard) {
      if (this.pris.length) { this.phase = 'ralenti'; this.finRalenti = t + REGLAGES.ralenti; faits.push({ type: 'ralenti', ids: [...this.pris] }); }
      else this.compte(t, faits);
    }
    if (this.phase === 'ralenti' && t >= this.finRalenti) {
      faits.push({ type: 'retour', ids: [...this.pris] });
      for (const id of this.pris) this.coureurs.get(id).x = 0;
      this.compte(t, faits);
    }
    return faits;
  }

  finit(faits, id, type) {
    this.phase = 'fini';
    this.gagnant = id;
    faits.push({ type, id });
    return faits;
  }

  scores() {
    return [...this.coureurs.values()].map(c => ({ id: c.id, points: c.id === this.gagnant && c.x >= 1 ? 100 : Math.min(99, Math.floor(c.x * 100)) }));
  }
}
