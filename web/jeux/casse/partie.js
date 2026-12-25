// Le Casse : les règles, sans écran ni téléphone. C'est ici, et seulement ici, qu'on décide ce que chaque téléphone a le droit de savoir.
import { genere } from './plan.js';
import { Garde } from './gardes.js';
import { degage, fermees, salleDe, RAYON } from './murs.js';

export const REGLES = {
  duree: { casse: 240, salle: 90 }, marche: 11.5, course: 18, bruitCourse: 21,
  gardes: { casse: [2, 3, 3, 3, 3, 3, 3, 3], salle: [2, 3, 3, 3, 4, 4, 4, 4] }, lasers: [4, 5, 5, 6, 6, 7, 7, 7],
  vu: 8, laser: 8, attrape: 12, faux: 8, piege: 12, calme: 0.45,
  porte: 2.6, coffre: 14, chauffe: 0.2, froid: 0.4, bruyant: 0.72,
  coupe: 6, recharge: 3, memeLaser: 1.5, question: 42, vote: 30, voteDes: 40, partage: 25, absence: 4000,
  sabotage: 40, pouce: 60,
};
export const ROLES = { infiltre: 'Infiltré', perceur: 'Perceur', guetteur: 'Guetteur', hackeur: 'Hackeur' };
const RONDE = ['infiltre', 'perceur', 'guetteur', 'hackeur'];

// Qui fait quoi, selon le nombre de joueurs.
export function equipe(n, salle = false) {
  if (salle) return n === 1 ? [['infiltre', 'guetteur']] : Array.from({ length: n }, (_, i) => [i === 0 || (n > 4 && i === 1) ? 'infiltre' : 'guetteur']);
  if (n === 1) return [RONDE.slice()];
  if (n === 2) return [['infiltre', 'perceur'], ['guetteur', 'hackeur']];
  if (n === 3) return [['infiltre', 'perceur'], ['guetteur'], ['hackeur']];
  return RONDE.concat('guetteur', 'hackeur', 'infiltre', 'perceur').slice(0, n).map(r => [r]);
}

const MOTS = ['Éclair', 'Corbeau', 'Minuit', 'Velours', 'Boussole', 'Tonnerre', 'Ivoire', 'Mirage', 'Cobalt', 'Lanterne', 'Orage', 'Satin', 'Faucon', 'Granit', 'Comète', 'Sirocco'];
const RANGS = ['premier', 'deuxième', 'troisième', 'quatrième'];
const borne = (v, a, b) => Math.max(a, Math.min(b, v)), loin = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const voleur = r => r === 'infiltre' || r === 'perceur';

export class Partie {
  constructor(ids, { mode = 'casse', hasard = Math.random, plan = null } = {}) {
    this.hasard = hasard; this.mode = mode; this.salle = mode === 'salle';
    this.ids = ids.slice();
    const n = ids.length;
    this.plan = plan || genere(hasard, { gardes: REGLES.gardes[this.salle ? 'salle' : 'casse'][n - 1], lasers: REGLES.lasers[n - 1], salle: this.salle });
    this.gardes = this.plan.rondes.map((r, i) => new Garde(this.plan, i, r));
    this.lasers = this.plan.portes.filter(p => p.genre === 'laser').map((p, k) => ({ k, porte: p, coupe: 0, touche: -99, dedans: new Set() }));
    const xs = this.lasers.map(l => l.porte.x).sort((a, b) => a - b), m = xs.length >> 1;
    this.milieu = xs.length > 1 ? (xs[m - 1] + xs[m]) / 2 : 80; // à deux hackeurs, chacun sa moitié des lasers
    this.t = 0; this.duree = REGLES.duree[this.salle ? 'salle' : 'casse']; this.reste = this.duree; this.alarme = 0;
    this.phase = 'briefing'; this.prets = new Set(); this.evenements = [];
    this.coffre = { etat: this.salle ? 'ouvert' : 'ferme', perce: 0, bloque: 0 }; // ferme, perce, ouvert, vide
    this.oeuvres = 0; this.porteOuverte = false; this.issue = null;
    this.vote = null; this.aVote = false; this.arrete = null; this.innocent = null; this.partages = new Map(); this.fin = null;
    this.absents = new Set(); this.brouille = 0;
    this.douceur = 1; // plus il y a de voleurs dans le musée, moins chaque erreur coûte cher

    const melange = this.melange(ids), roles = equipe(n, this.salle), rangs = {};
    this.postes = []; this.voleurs = [];
    melange.forEach((id, i) => {
      let v = null;
      if (roles[i].some(voleur)) { v = { i: this.voleurs.length, base: id, j: id, x: this.plan.depart.x, y: this.plan.depart.y + this.voleurs.length * 1.5, dx: 0, dy: 0, court: false, agit: false, cache: false, gele: 0, butin: false, vu: 0, chaleur: 0, surchauffe: 0, progres: 0, cible: null, pas: 0, angle: 0 }; this.voleurs.push(v); }
      for (const r of roles[i]) { rangs[r] = (rangs[r] || 0) + 1; this.postes.push({ role: r, rang: rangs[r] - 1, base: id, a: id, v: voleur(r) ? v : null, coupe: null, libre: 0, question: null, prochaine: 20 + this.hasard() * 8, faux: 0 }); }
    });
    this.combien = rangs;
    this.douceur = this.salle ? (this.voleurs.length > 1 ? 0.55 : 1) : [1, 1, 0.9, 0.48, 0.45, 0.45, 0.4, 0.36][n - 1];
    this.taupe = mode === 'casse' && n >= 4 ? ids[Math.floor(hasard() * n)] : null;
    this.pouvoirs = new Map(ids.map(id => [id, { libre: this.taupe === id ? 25 : 15, n: 0 }]));
    this.differes = []; // coups de pouce et sabotages partent quelques secondes après le doigt
    this.cartes = this.salle ? [] : this.distribue(melange, roles);
    // Au départ, côte à côte le long du mur, pour que chacun se voie.
    const d = this.plan.depart, debout = Math.abs(d.x - d.mx) > Math.abs(d.y - d.my);
    this.voleurs.forEach((v, i) => {
      for (let e = (i - (this.voleurs.length - 1) / 2) * 5; ; e = Math.abs(e) < 1 ? 0 : e * 0.6) { // jamais de l'autre côté d'un mur
        const f = 1.5 + (e && i % 2 ? 7 : 0); // en quinconce, pour lire les prénoms
        v.x = d.x + (debout ? Math.sign(d.x - d.mx) * f : e); v.y = d.y + (debout ? e : Math.sign(d.y - d.my) * f);
        degage(this.plan, v, RAYON, fermees(this.plan));
        if (!e || salleDe(this.plan, v.x, v.y) === salleDe(this.plan, d.x, d.y)) break;
      }
    });
    this.repartis();
  }

  melange(l) { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.hasard() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // --- Les secrets : chacun en reçoit sa part, et eux seuls ---
  distribue(ids, roles) {
    const h = this.hasard, n = ids.length, c = this.code = Array.from({ length: 4 }, () => Math.floor(h() * 10)), bonne = this.plan.issues.find(i => i.bonne), piege = this.plan.oeuvres.find(o => o.piege);
    const mots = this.melange(MOTS);
    this.mots = Array.from({ length: 6 }, (_, i) => [mots[i], mots[i + 6]]);
    const chiffres = c.map((v, i) => ({ id: 'chiffre' + i, titre: `Code, ${RANGS[i]} chiffre`, valeur: String(v) }));
    const autres = [{ id: 'mots', titre: 'Mots de passe du système', liste: this.mots }, { id: 'sortie', titre: 'La bonne sortie', valeur: bonne.nom }, { id: 'piege', titre: 'Œuvre piégée, n’y touchez pas', valeur: piege.nom }];
    if (n >= 4) autres.push({ id: 'somme', titre: 'Les quatre chiffres du code additionnés', valeur: String(c.reduce((a, b) => a + b)) });
    if (n >= 5) autres.push({ id: 'pairs', titre: 'Chiffres pairs dans le code', valeur: String(c.filter(v => v % 2 === 0).length) });
    if (n >= 6) autres.push({ id: 'compare', titre: 'Dans le code', valeur: c[0] === c[2] ? 'le premier et le troisième sont égaux' : `le premier est plus ${c[0] > c[2] ? 'grand' : 'petit'} que le troisième` });
    if (n >= 7) autres.push({ id: 'fausse', titre: 'Une fausse sortie', valeur: this.plan.issues.find(i => !i.bonne).nom });
    if (n >= 8) autres.push({ id: 'egalite', titre: 'Dans le code', valeur: c[1] === c[3] ? 'le deuxième et le dernier sont égaux' : `le deuxième est plus ${c[1] > c[3] ? 'grand' : 'petit'} que le dernier` });
    const compte = new Map(ids.map(id => [id, 0])), donne = (carte, possibles) => {
      const id = possibles.slice().sort((a, b) => compte.get(a) - compte.get(b) || h() - 0.5)[0];
      compte.set(id, compte.get(id) + 1);
      return { ...carte, base: id, a: id };
    };
    const sansHackeur = ids.filter((id, i) => n === 1 || !roles[i].includes('hackeur'));
    // Le plus contraint d'abord : les mots de passe ne sont jamais chez celui à qui le système les demande.
    return [donne(autres[0], sansHackeur)].concat(this.melange(chiffres).map(x => donne(x, ids)), autres.slice(1).map(x => donne(x, ids)));
  }

  // Quelqu'un part : ses rôles et ses cartes passent à ceux qui restent. Il revient : il les reprend.
  actifs() { return this.ids.filter(id => !this.absents.has(id) && this.arrete !== id); }
  repartis() {
    const ici = this.actifs();
    if (!ici.length) return;
    const charge = new Map(ici.map(id => [id, 0])), prends = (x, gout) => {
      if (ici.includes(x.base)) x.a = x.base;
      else if (x.a === x.base || !ici.includes(x.a)) x.a = ici.slice().sort((a, b) => charge.get(a) + gout(a) - charge.get(b) - gout(b))[0];
      charge.set(x.a, charge.get(x.a) + 1);
    };
    const famille = (id, r) => this.postes.some(p => p.a === id && voleur(p.role) === voleur(r));
    const rang = x => (ici.includes(x.base) ? 0 : 1), ordre = l => l.slice().sort((a, b) => rang(a) - rang(b)); // d'abord ceux qui sont là
    const repris = new Map(); // deux métiers, un seul personnage : ils vont ensemble chez la même personne
    for (const p of ordre(this.postes)) {
      if (p.v && repris.has(p.v)) { p.a = repris.get(p.v); charge.set(p.a, charge.get(p.a) + 1); } else prends(p, id => (famille(id, p.role) ? 0 : 0.5));
      if (p.v) repris.set(p.v, p.a);
    }
    for (const id of ici) charge.set(id, 0);
    for (const c of ordre(this.cartes)) prends(c, id => (c.id === 'mots' && this.postes.some(p => p.a === id && p.role === 'hackeur') ? 9 : 0));
    // Un seul personnage par joueur : celui qui en hérite d'un deuxième garde le sien, avec les deux métiers.
    const tenus = new Set();
    for (const id of ici) {
      const siens = this.voleurs.filter(v => this.postes.some(p => p.v === v && p.a === id)), v = siens.find(x => x.base === id) || siens.find(x => x.j === id) || siens[0];
      if (!v) continue;
      tenus.add(v);
      if (v.j !== id) { v.dx = v.dy = 0; v.agit = false; }
      v.j = id;
      if (v.cache) { v.cache = false; v.x = this.plan.depart.x; v.y = this.plan.depart.y; }
      for (const autre of siens) if (autre !== v && autre.butin) { autre.butin = false; v.butin = true; }
    }
    for (const v of this.voleurs) if (!tenus.has(v)) { v.cache = true; v.dx = v.dy = 0; v.agit = false; }
  }
  absent(id, oui) { if (this.absents.has(id) === oui) return; if (oui) this.absents.add(id); else this.absents.delete(id); this.repartis(); if (this.phase === 'vote') this.depouille(); }

  roles(id) { return this.postes.filter(p => p.a === id); }
  a(id, role) { return this.postes.some(p => p.a === id && p.role === role); }
  perso(id) { return this.voleurs.find(v => v.j === id && !v.cache) || null; }
  dit(genre, plus = {}) { this.evenements.push({ genre, ...plus }); }
  alerte(n) { this.alarme = borne(this.alarme + n, 0, 100); if (this.alarme >= 100) this.pleine = true; }
  bruit(x, y, r, etat) { for (const g of this.gardes) if (Math.hypot(g.x - x, g.y - y) < r) g.attire(x, y, etat); }

  // --- Ce que font les joueurs ---
  pret(id) { this.prets.add(id); }
  commence() { if (this.phase === 'briefing') this.phase = 'casse'; }
  bouge(id, x, y, court) { const v = this.perso(id); if (!v) return; const l = Math.hypot(x, y); v.dx = l > 1 ? x / l : x; v.dy = l > 1 ? y / l : y; v.court = !!court; }
  agit(id, oui) { const v = this.perso(id); if (v) v.agit = !!oui; }

  coupe(id, k) {
    const l = this.lasers[k], p = l && this.roles(id).find(q => q.role === 'hackeur' && this.sonLaser(q, l));
    if (this.phase !== 'casse' || !p || p.question || p.coupe || p.libre > this.t || this.brouille > this.t) return false;
    p.coupe = { k, fin: this.t + REGLES.coupe };
    l.coupe = p.coupe.fin;
    this.dit('coupe', { a: id });
    return true;
  }
  repond(id, mot) {
    const p = this.roles(id).find(q => q.role === 'hackeur' && q.question);
    if (!p || p.faux > this.t || this.phase !== 'casse') return false;
    const juste = p.question.reponse === mot;
    if (juste) { p.question = null; p.prochaine = this.t + REGLES.question * (0.85 + this.hasard() * 0.3); } else { p.faux = this.t + 2; this.alerte(5); this.interroge(p); }
    this.dit(juste ? 'juste' : 'rate', { a: id });
    return juste;
  }
  interroge(p) {
    const i = Math.floor(this.hasard() * 6), autres = this.melange(this.mots.filter((m, k) => k !== i)).slice(0, 3).map(m => m[1]);
    p.question = { mot: this.mots[i][0], choix: this.melange([this.mots[i][1], ...autres]), reponse: this.mots[i][1] };
  }
  compose(id, chiffres) {
    const v = this.perso(id);
    if (this.phase !== 'casse' || !v || !this.a(id, 'infiltre') || this.coffre.etat !== 'perce' || this.coffre.bloque > this.t || loin(v, this.plan.coffre) > 8) return false;
    if (chiffres.join('') !== this.code.join('')) { this.coffre.bloque = this.t + 4; this.alerte(REGLES.faux); this.dit('faux', { x: this.plan.coffre.x, y: this.plan.coffre.y }); return false; }
    this.coffre.etat = 'vide'; v.butin = true;
    this.dit('butin', { x: v.x, y: v.y });
    return true;
  }
  // Le même bouton pour tous : un coup de pouce pour les uns, un sabotage pour la taupe. Il agit un peu plus tard, pour ne trahir personne.
  pouvoir(id) {
    const p = this.pouvoirs.get(id);
    if (this.phase !== 'casse' || this.salle || !p || p.libre > this.t || this.arrete === id) return false;
    const taupe = id === this.taupe;
    p.libre = this.t + (taupe ? REGLES.sabotage : REGLES.pouce);
    this.differes.push({ quand: this.t + 2 + this.hasard() * 3, quoi: taupe ? this.sabotage(p.n) : 'pouce' });
    p.n++;
    return true;
  }
  sabotage(n) { return ['garde', 'lasers', 'porte'][n % 3]; }
  applique(quoi) {
    if (quoi === 'pouce') { this.alerte(this.ids.length > 5 ? -4 : -6); return; }
    this.alerte(5);
    if (quoi === 'garde') { const v = this.voleurs.filter(x => !x.cache && !x.gele).sort((a, b) => b.butin - a.butin || this.hasard() - 0.5)[0], g = v && this.gardes.slice().sort((a, b) => loin(a, v) - loin(b, v))[0]; if (g) g.attire(v.x, v.y); }
    if (quoi === 'lasers') { this.brouille = this.t + 10; for (const p of this.postes) p.coupe = null; for (const l of this.lasers) l.coupe = 0; }
    if (quoi === 'porte') { const p = this.plan.portes.filter(q => q.ouverte && !this.voleurs.some(v => loin(v, q) < 5) && !this.gardes.some(g => loin(g, q) < 5))[0]; if (p) { p.ouverte = false; p.perce = 0; } else this.alerte(7); }
    this.dit('sabotage', { quoi });
  }
  sifflet(id) {
    if (this.arrete !== id || this.phase !== 'casse') return false;
    const p = this.pouvoirs.get(id), v = this.voleurs.find(x => !x.cache);
    if (p.libre > this.t || !v) return false;
    p.libre = this.t + 30;
    const g = this.gardes[Math.floor(this.hasard() * this.gardes.length)];
    g.attire(borne(v.x + (this.hasard() - 0.5) * 40, 8, 152), borne(v.y + (this.hasard() - 0.5) * 30, 17, 83));
    this.dit('sifflet');
    return true;
  }

  // --- Le vote : un seul par partie ---
  peutVoter() { return this.phase === 'casse' && !!this.taupe && !this.aVote && this.duree - this.reste >= REGLES.voteDes && this.actifs().length > 2; }
  demandeVote(id) {
    if (!this.peutVoter() || !this.actifs().includes(id)) return false;
    this.aVote = true; this.phase = 'vote';
    this.vote = { par: id, reste: REGLES.vote, voix: new Map(), candidats: this.actifs(), resultat: null, suite: 0 };
    for (const v of this.voleurs) { v.dx = v.dy = 0; v.agit = false; }
    this.dit('vote', { qui: id });
    return true;
  }
  accuse(id, qui) {
    if (this.phase !== 'vote' || this.vote.resultat || !this.actifs().includes(id) || qui === id || (qui !== 'personne' && !this.vote.candidats.includes(qui))) return false;
    this.vote.voix.set(id, qui);
    this.depouille();
    return true;
  }
  depouille(force = false) {
    const w = this.vote;
    if (!w || w.resultat || (!force && !this.actifs().every(id => w.voix.has(id)))) return;
    const compte = new Map();
    for (const q of w.voix.values()) compte.set(q, (compte.get(q) || 0) + 1);
    const tri = [...compte].sort((a, b) => b[1] - a[1]), un = tri[0], elu = un && un[0] !== 'personne' && !(tri[1] && tri[1][1] === un[1]) ? un[0] : null;
    w.compte = tri;
    w.resultat = !elu ? 'personne' : elu === this.taupe ? 'taupe' : 'innocent';
    w.elu = elu; w.suite = 6;
    if (w.resultat === 'taupe') { this.arrete = elu; this.alerte(-20); this.pouvoirs.get(elu).libre = this.t + 10; this.repartis(); }
    if (w.resultat === 'innocent') { this.innocent = elu; this.alerte(20); }
    this.dit('verdict', { resultat: w.resultat, qui: elu });
  }

  // --- Le final : partager ou trahir ---
  partage(id, quoi) {
    if (this.phase !== 'partage' || !this.actifs().includes(id) || (quoi !== 'partager' && quoi !== 'trahir')) return false;
    this.partages.set(id, quoi);
    if (this.actifs().every(x => this.partages.has(x))) this.termine();
    return true;
  }
  termine() {
    const parts = this.ids.filter(id => id !== this.arrete), choix = parts.map(id => [id, this.partages.get(id) || 'partager']), traitres = choix.filter(c => c[1] === 'trahir').map(c => c[0]);
    const issue = traitres.length === 0 ? 'partage' : traitres.length === 1 ? 'trahison' : 'police', valeur = this.butin();
    const gains = new Map(this.ids.map(id => [id, 0]));
    if (issue === 'partage') for (const id of parts) gains.set(id, Math.floor(valeur / parts.length)); else if (issue === 'trahison') gains.set(traitres[0], valeur);
    this.fin = { reussi: true, issue, choix, traitres, gains };
    this.phase = 'fini';
    this.dit('fin', { reussi: true, issue });
  }
  butin() { return 1000000 + this.oeuvres * 150000; }
  progres() { return this.fin && this.fin.reussi ? 1 : (this.porteOuverte ? 0.2 : 0) + Math.min(1, this.coffre.perce / REGLES.coffre) * 0.35 + (this.coffre.etat === 'ouvert' || this.coffre.etat === 'vide' ? 0.3 : 0); }
  echoue(raison) { this.phase = 'fini'; this.fin = { reussi: false, raison }; this.dit('fin', { reussi: false, raison }); }
  sorti() {
    if (this.salle || this.ids.length < 2) { this.phase = 'fini'; this.fin = { reussi: true, issue: 'net' }; this.dit('fin', { reussi: true, issue: 'net' }); return; }
    this.phase = 'partage'; this.resteFinal = REGLES.partage;
    this.dit('dehors');
  }

  // --- Le temps qui passe ---
  avance(ms) {
    const s = Math.min(0.05, ms / 1000);
    for (let r = ms / 1000; r > 0.0001; r -= s) this.pas(Math.min(s, r));
  }
  pas(s) {
    if (this.phase === 'vote') {
      const w = this.vote;
      if (w.resultat) { w.suite -= s; if (w.suite <= 0) this.phase = 'casse'; } else { w.reste -= s; if (w.reste <= 0) this.depouille(true); }
      return;
    }
    if (this.phase === 'partage') { this.resteFinal -= s; if (this.resteFinal <= 0) this.termine(); return; }
    if (this.phase !== 'casse') return;
    this.t += s; this.reste -= s;
    this.alerte(-REGLES.calme * s);
    for (const d of this.differes) if (d.quand <= this.t && !d.fait) { d.fait = true; this.applique(d.quoi); }
    this.differes = this.differes.filter(d => !d.fait);
    for (const p of this.postes) {
      if (p.role !== 'hackeur') continue;
      if (p.coupe && p.coupe.fin <= this.t) { p.coupe = null; p.libre = this.t + REGLES.recharge; }
      if (!p.question && this.t >= p.prochaine) { this.interroge(p); this.dit('question', { a: p.a }); }
    }
    for (const g of this.gardes) { g.vite = 1 + this.alarme / 250; g.avance(s); }
    const portes = fermees(this.plan);
    for (const v of this.voleurs) if (!v.cache) this.vit(v, s, portes);
    if (this.phase !== 'casse') return;
    if (this.pleine) this.echoue('alarme'); else if (this.reste <= 0) this.echoue('temps');
  }

  vit(v, s, portes) {
    if (v.gele > 0) { v.gele -= s; if (v.gele <= 0) { v.gele = 0; v.x = this.plan.depart.x; v.y = this.plan.depart.y; this.dit('retour', { x: v.x, y: v.y }); } return; }
    const l = Math.hypot(v.dx, v.dy);
    if (l > 0.12 && !(v.agit && v.cible)) {
      const allure = v.court ? REGLES.course : REGLES.marche * Math.min(1, l * 1.4);
      v.x += v.dx / l * allure * s; v.y += v.dy / l * allure * s; v.angle = Math.atan2(v.dy, v.dx);
      degage(this.plan, v, RAYON, portes);
      v.pas += allure * s;
      if (v.court) { v.bruit = (v.bruit || 0) - s; if (v.bruit <= 0) { v.bruit = 0.45; this.bruit(v.x, v.y, REGLES.bruitCourse); this.dit('pas', { x: v.x, y: v.y }); } }
    }
    this.travaille(v, s);
    if (this.phase !== 'casse') return;
    for (const l2 of this.lasers) {
      if (l2.coupe > this.t) continue;
      const b = l2.porte.bloc;
      if (v.x < b.x - 0.6 || v.x > b.x + b.l + 0.6 || v.y < b.y - 0.6 || v.y > b.y + b.h + 0.6) { l2.dedans.delete(v); continue; }
      if (l2.dedans.has(v)) continue;
      l2.dedans.add(v);
      if (this.t - l2.touche < REGLES.memeLaser) continue; // deux voleurs collés, ou un pas en arrière : une seule alerte
      this.alerte((this.t - l2.touche < 15 ? REGLES.laser / 2 : REGLES.laser) * this.douceur);
      l2.touche = this.t;
      this.bruit(v.x, v.y, 55);
      this.dit('laser', { x: l2.porte.x, y: l2.porte.y, debout: l2.porte.debout, a: v.j });
    }
    let vu = false;
    for (const g of this.gardes) {
      if (!g.voit(v.x, v.y, portes)) continue;
      vu = true;
      g.montre = this.t + 0.8;
      if (v.vu > 0.18) g.attire(v.x, v.y, 'chasse');
      if (Math.hypot(g.x - v.x, g.y - v.y) < 3.1 && v.vu > 0.18) {
        v.gele = 3; v.vu = 0; v.agit = false; v.cible = null; v.progres = 0;
        if (v.butin) { v.butin = false; this.coffre.etat = 'ouvert'; }
        this.alerte(REGLES.attrape * this.douceur);
        this.dit('attrape', { x: v.x, y: v.y, a: v.j });
        for (const o of this.gardes) if (o.etat === 'chasse') { o.etat = 'ronde'; o.but = null; }
        return;
      }
    }
    if (vu) { if (this.t - (v.crie === undefined ? -9 : v.crie) > 2.5) { v.crie = this.t; this.dit('vu', { x: v.x, y: v.y, a: v.j }); } v.vu += s; if (v.vu > 0.18) this.alerte(REGLES.vu * s * this.douceur); } else v.vu = Math.max(0, v.vu - s * 1.5);
  }

  // Ce que le personnage peut faire là où il est.
  contexte(v) {
    const p = this.plan, inf = this.a(v.j, 'infiltre'), per = this.a(v.j, 'perceur');
    if (v.butin) for (const i of p.issues) if (!i.barree && loin(v, i) < 4.6) return { genre: 'sortie', o: i, nom: 'Sortir', duree: 0.8 };
    if (inf) for (const o of p.oeuvres) if (!o.prise && loin(v, o) < 4.6) return { genre: 'oeuvre', o, nom: 'Voler', texte: o.nom, duree: 1.2 };
    if (loin(v, p.coffre) < 7.5) {
      if (this.coffre.etat === 'ferme' && per) return { genre: 'coffre', o: this.coffre, nom: 'Percer', texte: 'le coffre', duree: REGLES.coffre };
      if (this.coffre.etat === 'ouvert' && inf) return { genre: 'butin', o: this.coffre, nom: 'Prendre', texte: this.salle ? 'le diamant' : 'le butin', duree: 1 };
    }
    if (per) for (const d of p.portes) if (d.genre === 'blindee' && !d.ouverte && loin(v, d) < 6) return { genre: 'porte', o: d, nom: 'Percer', texte: 'la porte', duree: REGLES.porte };
    return null;
  }
  travaille(v, s) {
    const c = this.contexte(v), memeCible = c && v.cible && c.o === v.cible.o;
    if (!memeCible) { v.progres = 0; v.cible = c; }
    if (v.surchauffe > 0) { v.surchauffe -= s; v.chaleur = Math.max(0, v.surchauffe / 2.5); return; }
    const perce = c && (c.genre === 'porte' || c.genre === 'coffre');
    if (!c || !v.agit) { v.chaleur = Math.max(0, v.chaleur - REGLES.froid * s); if (!perce) v.progres = 0; return; }
    if (!perce) { v.progres += s; if (v.progres >= c.duree) this.reussit(v, c); return; }
    v.chaleur += REGLES.chauffe * s * (c.genre === 'porte' ? 0.8 : 1);
    v.bruit = (v.bruit || 0) - s;
    if (v.bruit <= 0) { const fort = v.chaleur > REGLES.bruyant; v.bruit = 0.6; this.bruit(v.x, v.y, fort ? 42 : 15); this.dit('perce', { x: v.x, y: v.y, fort }); }
    if (v.chaleur >= 1) { v.surchauffe = 2.5; v.agit = false; this.alerte(4); this.dit('surchauffe', { x: v.x, y: v.y, a: v.j }); return; }
    c.o.perce = (c.o.perce || 0) + s;
    if (c.o.perce >= c.duree) this.reussit(v, c);
  }
  reussit(v, c) {
    v.progres = 0; v.cible = null; v.agit = false;
    if (c.genre === 'porte') { c.o.ouverte = true; if (c.o.a === this.plan.salleCoffre || c.o.b === this.plan.salleCoffre) this.porteOuverte = true; this.dit('porte', { x: c.o.x, y: c.o.y }); }
    if (c.genre === 'coffre') { this.coffre.etat = 'perce'; this.dit('coffre', { x: v.x, y: v.y }); }
    if (c.genre === 'butin') { this.coffre.etat = 'vide'; v.butin = true; this.dit('butin', { x: v.x, y: v.y }); }
    if (c.genre === 'oeuvre') {
      c.o.prise = true;
      if (c.o.piege) { this.alerte(REGLES.piege); this.bruit(v.x, v.y, 60); this.dit('piege', { x: v.x, y: v.y, nom: c.o.nom, a: v.j }); } else { this.oeuvres++; this.dit('oeuvre', { x: v.x, y: v.y, nom: c.o.nom }); }
    }
    if (c.genre === 'sortie') {
      if (c.o.bonne) { this.dit('sortie', { x: c.o.x, y: c.o.y }); this.sorti(); } else { c.o.barree = true; this.alerte(REGLES.piege); this.bruit(v.x, v.y, 60); this.dit('barree', { x: c.o.x, y: c.o.y, nom: c.o.nom, a: v.j }); }
    }
  }

  // La consigne du moment, la même pour tout le monde.
  objectif() {
    if (this.salle) return this.voleurs.some(v => v.butin) ? 'Revenez à la porte avec le diamant' : 'Volez le diamant au fond de la salle';
    if (this.voleurs.some(v => v.butin)) return 'Fuyez par la bonne sortie';
    if (this.coffre.etat === 'ouvert') return 'Reprenez le butin dans le coffre';
    if (this.coffre.etat === 'perce') return 'Composez le code du coffre';
    return this.porteOuverte ? 'Percez le coffre' : 'Percez une porte du coffre';
  }

  // --- Ce que reçoit un téléphone ---
  sonGarde(p, g) {
    const n = this.combien.guetteur;
    if (n < 2) return true;
    if (this.salle) return n > this.gardes.length ? g.i === p.rang % this.gardes.length : g.i % n === p.rang;
    return (g.x < 80) === (p.rang === 0);
  }
  sonLaser(p, l) { return this.combien.hackeur < 2 || (l.porte.x < this.milieu || (l.porte.x === this.milieu && l.k % 2 === 0)) === (p.rang === 0); }

  // Le plan, sans rien de secret : ce qu'on voit déjà sur la télé.
  planPublic() {
    const p = this.plan, r = v => Math.round(v * 10) / 10, boite = b => ({ x: r(b.x), y: r(b.y), l: r(b.l), h: r(b.h) }), rond = b => ({ x: r(b.x), y: r(b.y), r: r(b.r) });
    return {
      salles: p.salles.map(s => ({ nom: s.nom, rects: s.rects.map(boite) })), murs: p.murs.map(boite), blocs: p.blocs.map(boite), ronds: p.ronds.map(rond), coffre: rond(p.coffre),
      portes: p.portes.map(d => ({ genre: d.genre === 'blindee' ? 'blindee' : 'libre', x: r(d.x), y: r(d.y), debout: d.debout, bloc: boite(d.bloc) })),
      issues: p.issues.map(i => ({ x: r(i.x), y: r(i.y), nom: i.nom })), depart: { x: r(p.depart.x), y: r(p.depart.y) },
    };
  }
  // Tout ce que le téléphone d'un joueur peut recevoir, par morceaux. Rien d'autre ne part vers lui.
  pour(id) {
    const r = v => Math.round(v * 10) / 10, siens = this.roles(id), v = this.perso(id), arrete = this.arrete === id, ici = this.actifs().includes(id), taupe = this.taupe === id;
    const pouvoir = this.pouvoirs.get(id), o = { phase: { nom: this.phase, reste: Math.max(0, Math.ceil(this.reste)), objectif: this.phase === 'casse' ? this.objectif() : '', vote: this.peutVoter() && ici, salle: this.salle } };
    o.role = { roles: arrete ? [] : siens.map(p => p.role), herite: siens.filter(p => p.base !== id).map(p => p.role), zone: siens.some(p => p.role === 'guetteur' || p.role === 'hackeur') ? this.zone(siens) : null, limite: siens.some(p => p.role === 'hackeur') && !siens.some(p => p.role === 'guetteur') ? r(this.milieu) : 80, arrete, pret: this.prets.has(id) };
    if (!this.salle) o.dossier = {
      cartes: arrete ? [] : this.cartes.filter(c => c.a === id).map(c => ({ titre: c.titre, valeur: c.valeur || '', liste: c.liste || null })),
      camp: !this.taupe ? '' : taupe ? 'taupe' : 'loyal',
      pouvoir: arrete ? null : { nom: taupe ? 'Sabotage' : 'Coup de pouce', texte: taupe ? { garde: 'Envoie un garde sur eux', lasers: 'Rallume les lasers dix secondes', porte: 'Referme une porte percée' }[this.sabotage(pouvoir.n)] : 'Fait baisser l’alarme', attend: Math.max(0, Math.ceil(pouvoir.libre - this.t)) },
    };
    if (arrete) { o.sifflet = { attend: Math.max(0, Math.ceil(pouvoir.libre - this.t)) }; return o; }
    if (v) {
      const c = v.cible, perce = c && (c.genre === 'porte' || c.genre === 'coffre');
      o.voleur = {
        gele: v.gele > 0, butin: v.butin, vu: v.vu > 0.05, chaleur: Math.round(v.chaleur * 50) / 50, surchauffe: v.surchauffe > 0,
        action: c && !v.gele ? { nom: c.nom, texte: c.texte || '', fait: Math.round((perce ? (c.o.perce || 0) : v.progres) / c.duree * 50) / 50 } : null,
        code: this.coffre.etat === 'perce' && this.a(id, 'infiltre') && !v.gele && loin(v, this.plan.coffre) < 8 ? { bloque: Math.max(0, Math.ceil(this.coffre.bloque - this.t)) } : null,
      };
    }
    const guet = siens.filter(p => p.role === 'guetteur'), hack = siens.filter(p => p.role === 'hackeur');
    if (guet.length || hack.length) o.ouvertes = this.plan.portes.map((d, i) => (d.ouverte ? i : -1)).filter(i => i >= 0);
    if (guet.length) o.gardes = this.phase === 'briefing' ? [] : this.gardes.filter(g => guet.some(p => this.sonGarde(p, g))).map(g => [g.i, r(g.x), r(g.y), Math.round(g.a * 100) / 100, g.etat === 'ronde' ? 0 : g.etat === 'cherche' ? 1 : 2]);
    if (hack.length) {
      const q = hack.find(p => p.question);
      o.systeme = {
        lasers: this.lasers.filter(l => hack.some(p => this.sonLaser(p, l))).map(l => [l.k, this.plan.portes.indexOf(l.porte), l.coupe > this.t ? 1 : 0]),
        attend: this.brouille > this.t ? 'brouille' : hack.every(p => p.coupe || p.libre > this.t || p.question) ? (hack.some(p => p.coupe) ? 'coupe' : 'recharge') : '',
        reste: Math.ceil(Math.max(0, this.brouille - this.t, ...hack.map(p => (p.coupe ? p.coupe.fin : p.libre) - this.t))),
        question: q ? { mot: q.question.mot, choix: q.question.choix, faux: q.faux > this.t } : null,
      };
    }
    if (this.phase === 'vote' && ici) o.vote = { candidats: this.vote.candidats.filter(x => x !== id), choisi: this.vote.voix.get(id) || '', fini: !!this.vote.resultat };
    if (this.phase === 'partage' && ici) o.partage = { choisi: this.partages.get(id) || '', valeur: this.butin(), n: this.ids.filter(x => x !== this.arrete).length };
    return o;
  }
  zone(postes) { // la moitié du musée confiée à ce joueur, ou tout
    const z = new Set(postes.filter(p => p.role === 'guetteur' || p.role === 'hackeur').map(p => (this.combien[p.role] < 2 || this.salle ? 2 : p.rang)));
    const deux = postes.some(p => p.role === 'guetteur') && postes.some(p => p.role === 'hackeur'); // deux moitiés différentes : on montre tout le plan
    return z.size === 1 && !deux ? [...z][0] : 2;
  }

  scores() {
    const f = this.fin, euros = v => (v ? v.toLocaleString('fr-FR').replace(/\s/g, ' ') + ' €' : 'Rien');
    return this.ids.map(id => {
      const taupe = id === this.taupe, pris = id === this.arrete;
      if (!f) return { id, points: Math.round(this.progres() * 40), texte: 'Partie arrêtée' };
      if (!f.reussi) return taupe ? { id, points: pris ? 50 : 100, titre: 'Gagné !', texte: pris ? 'Taupe démasquée, mais vengée' : 'C’était la taupe' } : { id, points: Math.round(this.progres() * 40), titre: 'Perdu !', perdu: true, texte: 'Arrêté' };
      if (f.issue === 'net') return { id, points: Math.round(60 + 40 * Math.max(0, this.reste) / this.duree), texte: this.salle ? 'Diamant volé' : euros(this.butin()) };
      if (pris) return { id, points: 0, titre: 'Perdu !', perdu: true, texte: 'Taupe démasquée' };
      const gain = f.gains.get(id), traitre = f.traitres.includes(id);
      const titre = f.issue === 'police' ? 'Perdu !' : f.issue === 'partage' ? 'Gagné !' : traitre ? 'Tu as tout pris !' : 'Trahi !';
      return { id, titre, perdu: f.issue === 'police', points: f.issue === 'partage' ? 70 : f.issue === 'trahison' ? (traitre ? 100 : 10) : traitre ? 0 : 20, texte: ((t) => (taupe ? 'Taupe, ' + t[0].toLowerCase() + t.slice(1) : t))(f.issue === 'police' ? (traitre ? 'Traître arrêté' : 'Plus rien') : euros(gain)) };
    });
  }
}
