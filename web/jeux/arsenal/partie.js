// Les règles d'Arsenal, sans rien afficher. Les dégâts ont été réglés en faisant se battre des robots (voir tests/arsenal.test.mjs).
//   Téléphone baissé : on est derrière son abri, et on recharge. Téléphone levé : on vise, et on peut être touché.
//   Un tir est jugé sur l'image que le tireur avait sous les yeux quand son doigt a appuyé.

export const ARMES = {
  blaster: { nom: 'Blaster', court: 'Rapide et précis', texte: 'Huit tirs rapides et précis.', coups: 8, cadence: 190, recharge: 800, degats: 16 },
  pompe: { nom: 'Pompe', court: 'Large et fort, deux coups', texte: 'Tire large et fort, mais deux coups seulement.', coups: 2, cadence: 620, recharge: 950, plombs: 9, degats: 5.4, large: 6 },
  grenade: { nom: 'Grenade', court: 'Passe par-dessus les abris', texte: 'Passe par-dessus les abris. Lève-toi pour l’éviter.', coups: 1, cadence: 300, recharge: 2300, vol: 950, rayon: 15, degats: 83 },
  arc: { nom: 'Arc', court: 'Se tend, puis se lâche', texte: 'Garde le doigt pour tendre, lâche pour tirer.', coups: 1, cadence: 250, recharge: 450, tend: 650, vol: 90, degats: 52 },
  sabre: { nom: 'Sabre', court: 'Bondit et renvoie les tirs', texte: 'Bondit sur l’ennemi, même caché, et renvoie les tirs.', coups: 1, cadence: 300, recharge: 1250, bond: 260, retour: 380, renvoi: 340, portee: 15, degats: 40 },
};
export const NOMS = Object.keys(ARMES);
export const REGLAGES = {
  corps: 5.4,         // rayon d'un combattant, en unités (l'écran en fait 160 sur 90)
  hauteur: 9,         // le milieu du corps est à 9 unités au-dessus du plateau
  aide: 1.2,          // un tir qui frôle touche
  marge: 90,          // on attend les gestes encore en route avant de juger
  debout: 2.4,        // recharger sans se cacher est bien plus long
  abri: 4200,         // un abri tient 4 secondes, puis il s'éteint
  retourAbri: 0.9,    // il se rallume presque aussi vite, quand on est debout
  absent: 2600,       // après un KO
  protege: 1500,      // au retour, le temps de comprendre où l'on est
  duree: 60000,
};
const borne = (v, a, b) => Math.min(b, Math.max(a, v));

// Où se tient chacun. En équipe, la première moitié est à gauche et la seconde à droite.
const PLATEAUX = {
  2: [[34, 64], [126, 64]],
  3: [[26, 74], [134, 74], [80, 42]],
  4: [[26, 76], [134, 76], [54, 43], [106, 43]],
  5: [[22, 78], [138, 78], [44, 43], [116, 43], [80, 76]],
  6: [[22, 78], [138, 78], [28, 42], [132, 42], [60, 60], [100, 60]],
  7: [[20, 78], [140, 78], [24, 42], [136, 42], [54, 60], [106, 60], [80, 80]],
  8: [[20, 80], [140, 80], [20, 43], [140, 43], [47, 61], [113, 61], [62, 36], [98, 36]],
};

export class Partie {
  // camps : un numéro d'équipe par joueur, ou rien si c'est chacun pour soi. but : nombre de KO pour gagner (0 = un seul KO met fin au duel).
  constructor(ids, { camps = null, armes = null, but = 5, duree = REGLAGES.duree, retard = 0, hasard = Math.random } = {}) {
    Object.assign(this, { but, duree, retard, h: hasard, equipes: !!camps });
    this.phase = 'attente';
    this.t = 0;
    this.enCours = [];   // tirs et projectiles à juger
    this.gagnant = null;
    const P = PLATEAUX[Math.max(2, Math.min(8, ids.length))], cotes = [0, 0];
    this.f = new Map(ids.map((id, i) => {
      const camp = camps ? camps[i] : i, place = camps ? P[cotes[camp]++ * 2 + camp] || P[P.length - 1] : P[i];
      return [id, {
        id, camp, x0: place[0], y: place[1], ample: ids.length < 3 ? 11 : ids.length > 5 ? 3 : 5, monte: ids.length < 3 ? 8 : 1.2, vite: 0.9 + hasard() * 0.5, phi: hasard() * 6.28,
        vie: 100, etats: [[-1e9, false]], abri: 1, eteint: false, cacheDepuis: null,
        armes: (armes && armes[i] || ['blaster', 'pompe']).slice(), en: 0, coups: {}, chargeA: {}, pretA: 0, tendA: null,
        vx: 80, vy: 45, absentJusqua: 0, protegeJusqua: 0, bond: null, renvoiJusqua: 0,
        ko: 0, morts: 0, degats: 0, tirs: 0, justes: 0, par: {},
      }];
    }));
    for (const f of this.f.values()) this.plein(f);
  }

  plein(f) { for (const a of f.armes) { f.coups[a] = ARMES[a].coups; f.chargeA[a] = 0; } }
  equipe(id, armes) { const f = this.f.get(id); f.armes = armes.slice(); f.en = 0; this.plein(f); }
  demarre(t) { this.t = this.debut = t; this.phase = 'combat'; }
  arme(f) { return f.armes[f.en]; }
  enVie(f, t = this.t) { return f.vie > 0 && t >= f.absentJusqua; }

  // Le plateau volant à l'instant t : il se balance, et bien plus quand on n'est que deux.
  base(f, t) { return { x: f.x0 + Math.sin(t / 1000 * f.vite + f.phi) * f.ample, y: f.y + Math.sin(t / 1000 * f.vite * 1.37 + f.phi * 2) * f.monte }; }
  // Le milieu du corps. Un bond au sabre emmène ailleurs.
  lieu(f, t) {
    const p = this.base(f, t), x = p.x, y = p.y - REGLAGES.hauteur, b = f.bond;
    if (!b || t < b.a || t > b.a + ARMES.sabre.bond + ARMES.sabre.retour) return { x, y };
    const S = ARMES.sabre, u = t - b.a, k = u < S.bond ? u / S.bond : 1 - (u - S.bond) / S.retour, c = b.cible ? this.lieu({ ...b.cible, bond: null }, t) : { x, y };
    const s = k * k * (3 - 2 * k), d = Math.hypot(c.x - x, c.y - y) || 1, l = Math.max(0, d - 9) / d;
    return { x: x + (c.x - x) * s * l, y: y + (c.y - y) * s * l - Math.sin(k * Math.PI) * 5 };
  }

  cache(id, oui, quand) {
    const f = this.f.get(id), E = f.etats;
    while (E.length > 1 && E[E.length - 1][0] >= quand) E.pop();
    if (E[E.length - 1][1] === oui) return;
    E.push([quand, oui]);
    if (E.length > 40) E.shift();
    if (oui) f.tendA = null;
  }
  cacheA(f, quand) { for (let i = f.etats.length - 1; i >= 0; i--) if (f.etats[i][0] <= quand) return f.etats[i][1]; return false; }
  // À l'abri pour de bon : baissé, avec un abri allumé, et pas en plein bond.
  abrite(f, quand) { return !f.eteint && this.cacheA(f, quand) && !(f.bond && quand >= f.bond.a && quand < f.bond.a + ARMES.sabre.bond + ARMES.sabre.retour); }

  vise(id, x, y) { const f = this.f.get(id); f.vx = x; f.vy = y; }

  change(id) {
    const f = this.f.get(id);
    if (f.armes.length < 2 || !this.enVie(f)) return null;
    f.en = 1 - f.en;
    f.tendA = null;
    f.pretA = Math.max(f.pretA, this.t + 180);
    return this.arme(f);
  }

  // Le doigt appuie ou se lève. « vers » : ce qu'on visait à ce moment-là. Rend le nom de ce qui part, 'vide', ou null.
  gachette(id, bas, quand, vers) {
    const f = this.f.get(id), nom = this.arme(f), A = ARMES[nom];
    if (this.phase !== 'combat' || !this.enVie(f)) return null;
    if (nom === 'arc' && bas) {
      if (f.coups.arc < 1 || this.cacheA(f, quand)) return f.coups.arc < 1 ? 'vide' : null;
      f.tendA = quand;
      return 'tend';
    }
    if (nom === 'arc' ? f.tendA === null : !bas) return null;
    if (nom !== 'sabre' && this.cacheA(f, quand)) { f.tendA = null; return null; } // caché, on ne tire pas
    if (quand < f.pretA - 20) return null;
    if (f.coups[nom] < 1) return 'vide';
    let force = 1;
    if (nom === 'arc') { force = borne((quand - f.tendA) / A.tend, 0.25, 1); f.tendA = null; }
    f.coups[nom]--;
    f.pretA = quand + A.cadence;
    f.chargeA[nom] = 0;
    f.tirs++;
    f.protegeJusqua = Math.min(f.protegeJusqua, quand); // qui tire n'est plus protégé
    const vu = quand - this.retard, tir = { de: f, nom, quand, vu, x: vers.x, y: vers.y, force, juge: Math.max(this.t, vu + REGLAGES.marge) };
    if (nom === 'grenade') { tir.impact = quand + A.vol; tir.juge = tir.impact + this.retard + REGLAGES.marge; tir.depart = this.lieu(f, vu);
      // Lancée près de quelqu'un, elle s'accroche à son plateau et le suit.
      let d = 11;
      for (const e of this.f.values()) if (this.ennemi(f, e) && this.enVie(e, quand)) { const l = this.lieu({ ...e, bond: null }, vu), k = Math.hypot(l.x - vers.x, l.y - vers.y); if (k < d) { d = k; tir.suit = e; tir.dx = vers.x - l.x; tir.dy = vers.y - l.y; } }
    }
    if (nom === 'arc') { tir.impact = quand + A.vol; tir.juge = tir.impact + REGLAGES.marge; }
    if (nom === 'sabre') {
      let cible = null, d = A.portee;
      for (const e of this.f.values()) if (this.ennemi(f, e) && this.enVie(e, quand)) { const l = this.lieu(e, vu), k = Math.hypot(l.x - vers.x, l.y - vers.y); if (k < d) { d = k; cible = e; } }
      f.renvoiJusqua = quand + A.renvoi;
      f.renvoiA = quand;
      if (cible) { f.bond = { a: quand, cible }; tir.cible = cible; tir.juge = quand + A.bond; } else { f.coups.sabre = 1; f.pretA = quand + 520; tir.vide = true; }
    }
    this.enCours.push(tir);
    return nom;
  }

  ennemi(f, e) { return e !== f && e.camp !== f.camp; }
  // Là où une grenade va tomber.
  chute(g, t) { if (!g.suit) return g; const l = this.lieu({ ...g.suit, bond: null }, t); return { x: l.x + g.dx, y: l.y + g.dy }; }
  // Où en est une grenade en l'air.
  grenadeA(g, t) { const u = borne((t - g.quand) / ARMES.grenade.vol, 0, 1), d = g.depart, c = this.chute(g, t); return { x: d.x + (c.x - d.x) * u, y: d.y + (c.y - d.y) * u - Math.sin(u * Math.PI) * 24, u }; }

  avance(t) {
    const faits = [], R = REGLAGES;
    if (this.phase !== 'combat') return faits;
    const dt = Math.max(0, t - this.t);
    this.t = t;
    for (const f of this.f.values()) {
      if (f.absentJusqua && t >= f.absentJusqua && f.vie <= 0) {
        f.vie = 100; f.abri = 1; f.eteint = false; f.protegeJusqua = t + R.protege; f.bond = null; this.plein(f);
        faits.push({ type: 'revient', id: f.id });
      }
      if (!this.enVie(f)) continue;
      const cache = this.cacheA(f, t);
      f.abri = borne(f.abri + (cache ? -dt / R.abri : dt / R.abri * R.retourAbri), 0, 1);
      if (f.abri <= 0 && !f.eteint) { f.eteint = true; faits.push({ type: 'eteint', id: f.id }); } else if (f.eteint && f.abri > 0.35) f.eteint = false;
      for (const a of f.armes) {
        const A = ARMES[a];
        if (f.coups[a] >= A.coups || (a === 'sabre' && t < f.pretA)) continue;
        // L'arc et le sabre se rechargent tout seuls. Les autres vont bien plus vite à l'abri.
        f.chargeA[a] += a === 'arc' || a === 'sabre' || cache ? dt : f.coups[a] > 0 ? 0 : dt / R.debout;
        if (f.chargeA[a] >= A.recharge) { f.coups[a] = A.coups; f.chargeA[a] = 0; if (a === this.arme(f) && a !== 'arc') faits.push({ type: 'recharge', id: f.id }); }
      }
    }
    const murs = this.enCours.filter(x => t >= x.juge).sort((a, b) => a.juge - b.juge);
    if (murs.length) this.enCours = this.enCours.filter(x => t < x.juge);
    for (const x of murs) if (this.phase === 'combat' && !x.fini) this[x.nom === 'grenade' ? 'explose' : x.nom === 'sabre' ? 'tranche' : 'touche'](x, t, faits);
    if (this.phase === 'combat' && t - this.debut >= this.duree) this.temps(t, faits);
    return faits;
  }

  // Un tir direct : blaster, pompe ou flèche.
  touche(x, t, faits) {
    const A = ARMES[x.nom], quand = x.impact ? x.impact - this.retard : x.vu, f = x.de, R = REGLAGES;
    for (const g of this.enCours) if (g.nom === 'grenade' && !g.fini && this.ennemi(f, g.de) && t < g.impact) {
      const l = this.grenadeA(g, quand), d = Math.hypot(l.x - x.x, l.y - x.y);
      if (l.u > 0.05 && d < 4.6 + (A.large || 0) * 0.4) { g.fini = true; this.enCours = this.enCours.filter(y => y !== g); f.justes++; faits.push({ type: 'air', id: f.id, x: l.x, y: l.y, nom: x.nom, vx: x.x, vy: x.y }); return; }
    }
    const plombs = [];
    for (let i = 0; i < (A.plombs || 1); i++) { const a = this.h() * 6.283, r = A.large ? A.large * Math.sqrt((i + this.h()) / A.plombs) : 0; plombs.push([x.x + Math.cos(a) * r, x.y + Math.sin(a) * r]); }
    const coups = new Map();
    let abri = null;
    for (const [px, py] of plombs) {
      let cible = null, pres = R.corps + (A.large ? 0 : R.aide);
      for (const e of this.f.values()) {
        if (!this.ennemi(f, e) || !this.enVie(e, quand)) continue;
        const l = this.lieu(e, quand), d = Math.hypot(l.x - px, l.y - py);
        if (d < pres) { if (this.abrite(e, quand)) { abri = e; continue; } pres = d; cible = e; }
      }
      if (cible) coups.set(cible, (coups.get(cible) || 0) + A.degats * x.force);
    }
    faits.push({ type: 'tir', id: f.id, nom: x.nom, x: x.x, y: x.y, plombs: A.large ? plombs : null, force: x.force, touche: coups.size > 0, abri: !coups.size && abri ? abri.id : null });
    if (!coups.size && abri) abri.abri = Math.max(0, abri.abri - 0.05 * (A.large ? 4 : x.nom === 'arc' ? 5 : 1.5));
    if (coups.size) f.justes++;
    for (const [e, n] of coups) {
      if (quand >= (e.renvoiA || -1e9) - 60 && quand < e.renvoiJusqua && this.arme(e) === 'sabre') { faits.push({ type: 'renvoi', id: e.id, contre: f.id }); if (!this.abrite(f, quand)) this.blesse(e, f, n * 0.7, 'sabre', t, faits); continue; }
      this.blesse(f, e, n, x.nom, t, faits);
    }
  }

  explose(x, t, faits) {
    const A = ARMES.grenade, quand = x.impact + this.retard, ou = this.chute(x, quand);
    faits.push({ type: 'explosion', id: x.de.id, x: ou.x, y: ou.y, rayon: A.rayon });
    let juste = false;
    for (const e of this.f.values()) {
      if (!this.ennemi(x.de, e) || !this.enVie(e, quand)) continue;
      const l = this.lieu(e, quand), d = Math.hypot(l.x - ou.x, l.y - ou.y);
      if (d > A.rayon) continue;
      juste = true;
      // Debout, on saute : l'explosion passe dessous. Accroupi derrière son abri, on prend tout.
      this.blesse(x.de, e, A.degats * (1 - 0.55 * Math.max(0, d - 3) / A.rayon) * (this.cacheA(e, quand) ? 1 : 0.42), 'grenade', t, faits);
    }
    if (juste) x.de.justes++;
  }

  tranche(x, t, faits) {
    if (x.vide) { faits.push({ type: 'moulinet', id: x.de.id }); return; }
    const e = x.cible, f = x.de;
    if (!this.enVie(f) || !this.enVie(e)) return;
    f.justes++;
    // Deux sabres face à face : celui qui a sorti le sien au bon moment pare.
    if (this.arme(e) === 'sabre' && t >= e.renvoiA && t < e.renvoiJusqua) { faits.push({ type: 'renvoi', id: e.id, contre: f.id }); return; }
    faits.push({ type: 'tranche', id: f.id, contre: e.id });
    this.blesse(f, e, ARMES.sabre.degats, 'sabre', t, faits);
  }

  blesse(f, e, n, nom, t, faits) {
    if (t < e.protegeJusqua || e.vie <= 0) return;
    n = Math.min(e.vie, n);
    e.vie = e.vie - n < 1 ? 0 : e.vie - n;
    f.degats += n;
    f.par[nom] = (f.par[nom] || 0) + n;
    const l = this.lieu(e, t), dernier = e.vie <= 0;
    faits.push({ type: 'blesse', id: e.id, par: f.id, nom, degats: n, x: l.x, y: l.y });
    if (this.mortSubite) { this.finit(f, t, faits); return; }
    if (!dernier) return;
    f.ko++; e.morts++;
    e.absentJusqua = t + REGLAGES.absent;
    e.bond = null; e.tendA = null;
    faits.push({ type: 'ko', id: e.id, par: f.id, nom, x: l.x, y: l.y });
    if (this.but <= 1 || this.totalCamp(f.camp) >= this.but) this.finit(f, t, faits);
  }

  totalCamp(camp) { let n = 0; for (const f of this.f.values()) if (f.camp === camp) n += f.ko; return n; }

  // Le temps est écoulé : le plus de KO, puis le plus de vie en duel ou de dégâts sinon. À égalité, le prochain coup décide.
  temps(t, faits) {
    if (this.mortSubite) return;
    const camps = new Map();
    for (const f of this.f.values()) { const c = camps.get(f.camp) || { ko: 0, reste: 0, f }; c.ko += f.ko; c.reste += this.but <= 1 ? f.vie : f.degats; if (f.degats > c.f.degats) c.f = f; camps.set(f.camp, c); }
    const [a, b] = [...camps.values()].sort((x, y) => y.ko - x.ko || y.reste - x.reste);
    if (a.ko > b.ko || a.reste - b.reste > 0.5) { faits.push({ type: 'temps' }); this.finit(a.f, t, faits); } else { this.mortSubite = true; faits.push({ type: 'decisif' }); }
  }

  finit(f, t, faits) { this.phase = 'fini'; this.gagnant = f.id; this.camp = f.camp; faits.push({ type: 'fini', id: f.id, camp: f.camp }); }

  classement() { return [...this.f.values()].sort((a, b) => (b.camp === this.camp) - (a.camp === this.camp) || b.ko - a.ko || b.degats - a.degats); }
}

// Un robot, avec une vraie main : elle suit la cible en retard, elle tremble, et elle met du temps à se décider.
export class Robot {
  constructor(partie, id, adresse = 0.5) {
    Object.assign(this, { p: partie, id, a: adresse });
    this.h = partie.h;
    this.x = 80; this.y = 45; this.bx = this.by = 0;
    this.t = null; this.cache = true; this.decideA = 0; this.cible = null; this.changeA = 0; this.tire = 0;
    this.vie = 100; this.releveA = 0;
  }

  joue(t) {
    const p = this.p, f = p.f.get(this.id), h = this.h, lent = 1.25 - 0.5 * this.a;
    const dt = this.t === null ? 16 : Math.min(100, t - this.t);
    this.t = t;
    if (p.phase !== 'combat') return;
    if (!p.enVie(f)) { this.cible = null; this.vie = 100; this.cacheA = 0; this.decideA = t + 500; this.leve(false, t); return; }
    const nom = p.arme(f), A = ARMES[nom], autre = f.armes[1 - f.en];

    // Choisir une cible : plutôt la plus proche du viseur, plutôt visible.
    if (!this.cible || !p.enVie(this.cible) || t > this.changeA) {
      let mieux = 1e9; this.changeA = t + 1400 + h() * 2200;
      for (const e of p.f.values()) if (p.ennemi(f, e) && p.enVie(e)) { const l = p.lieu(e, t - 200), d = Math.hypot(l.x - this.x, l.y - this.y) * (0.5 + h()) + (p.cacheA(e, t - 250) ? 30 : 0); if (d < mieux) { mieux = d; this.cible = e; } }
    }
    const e = this.cible;
    if (!e) return;
    const cachee = p.cacheA(e, t - 260 * lent) && !e.eteint;

    // Se lever, se baisser.
    const ici = p.lieu(f, t), menace = p.enCours.some(g => g.nom === 'grenade' && p.ennemi(f, g.de) && t - g.quand > 330 * lent && Math.hypot(p.chute(g, t).x - ici.x, p.chute(g, t).y - ici.y) < 17);
    const blesse = f.vie < this.vie; this.vie = f.vie;
    if (menace && this.cache) { if (h() < 0.02 + 0.1 * this.a) this.leve(true, t); this.decideA = Math.max(this.decideA, t + 350); }
    if (blesse) this.decideA = Math.min(this.decideA, t + 260 * lent);
    const sec = f.coups[nom] < 1 && nom !== 'arc' && nom !== 'sabre';
    if (sec && !this.cache && autre && f.coups[autre] < 1) this.decideA = Math.min(this.decideA, t + 200 * lent);
    if (t >= this.decideA && !menace) {
      if (this.cache) { this.leve(true, t); this.decideA = t + 1100 + h() * 2400; } else { this.leve(false, t); this.decideA = t + 500 + h() * 700 + (sec ? Math.min(1000, A.recharge) : 0); }
    }

    // Changer d'arme : quand elle est vide, ou quand l'autre va mieux à la situation.
    if (autre && t > this.tire + 260 * lent && h() < dt / 260) {
      const bien = a => (f.coups[a] < 1 ? 0 : a === 'grenade' ? (cachee ? 3 : 0.7) : a === 'sabre' ? (cachee ? 2 : 1.2) : cachee ? 0.4 : a === 'arc' ? 1.4 : 1.6);
      if (bien(autre) > bien(nom) + 0.5) { this.changer(); this.tire = t; }
    }

    // La main suit ce que l'œil a vu il y a un instant, et tremble.
    const vu = p.lieu(e, t - 170 * lent), tau = 200 * lent, k = 1 - Math.exp(-dt / tau), s = (2.2 + 4.6 * (1 - this.a)) * Math.sqrt(dt / 260);
    this.bx += -this.bx * dt / 420 + (h() + h() - 1) * s; this.by += -this.by * dt / 420 + (h() + h() - 1) * s;
    this.x += (vu.x + this.bx - this.x) * k; this.y += (vu.y + this.by - this.y) * k;
    this.viser(this.x, this.y);

    if (this.cache && nom !== 'sabre') return;
    // Un sabre renvoie les tirs : on le sort quand l'autre arrose.
    const d = Math.hypot(vu.x - this.x, vu.y - this.y);
    if (nom === 'arc') {
      if (f.tendA === null) { if (f.coups.arc && t > this.tire + 160 * lent && d < 16) { this.gachette(true, t); this.tire = t; } } else if (t - f.tendA > 520 + 260 * h() && d < 4.5 + 3 * (1 - this.a) && !cachee) { this.gachette(false, t); this.tire = t; } else if (t - f.tendA > 2200) { this.gachette(false, t); this.tire = t; }
      return;
    }
    if (f.coups[nom] < 1 || t < f.pretA || t < this.tire + (A.cadence + 40) * (nom === 'blaster' ? 1 + 0.35 * h() : 1)) return;
    const bon = nom === 'grenade' ? d < 9 && (cachee || h() < 0.01) : nom === 'sabre' ? d < 11 && h() < dt / 420 : d < (nom === 'pompe' ? 7 : 5 + 3 * (1 - this.a)) && (!cachee || h() < 0.01);
    if (bon && h() < dt / (110 * lent)) { this.gachette(true, t); this.tire = t; }
  }

  // Ces quatre gestes passent par la partie ; un faux téléphone les remplace par de vrais capteurs.
  leve(oui, t) { if (this.cache === !oui) return; this.cache = !oui; this.p.cache(this.id, !oui, t); }
  viser(x, y) { this.p.vise(this.id, x, y); }
  gachette(bas, t) { this.p.gachette(this.id, bas, t, { x: this.x, y: this.y }); }
  changer() { this.p.change(this.id); }
}
