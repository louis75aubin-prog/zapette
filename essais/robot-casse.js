// De faux joueurs pour Le Casse : chacun ne se sert que de ce que son téléphone et la télé montrent,
// plus ce que les autres lui « disent », avec du retard et des oublis comme dans une vraie équipe.
import { champ, suit, voit, fermees, centre, VOISINS } from '../web/jeux/casse/murs.js';
import { LAMPE } from '../web/jeux/casse/gardes.js';

// Ce qui se dit à voix haute dans la pièce : une seule radio par partie.
export function radio(partie) { // posée sur la partie : les faux téléphones sont dans des pages différentes
  if (!partie.radio) partie.radio = { film: [], lasers: new Map(), dit: new Map() };
  return partie.radio;
}

export class Robot {
  constructor(partie, id, adresse = 0.6, hasard = Math.random, vraie = partie) {
    this.p = partie; this.id = id; this.adresse = adresse; this.hasard = hasard;
    this.r = radio(vraie); // les faux téléphones d'une même table s'entendent
    this.retard = 1.5 - adresse * 0.9; // le temps de dire « un garde arrive à gauche ! »
    this.plan = 0; this.d = null; this.route = null; this.code = 0; this.repond = 0; this.vote = 0; this.oublie = 0; this.attend = 0;
    this.menteur = partie.taupe === id;
    this.votera = 55 + hasard() * 110;
  }

  // Les positions des gardes telles qu'on les entend : en retard, et un peu à côté.
  entendus() {
    const f = this.r.film, quand = this.p.t - this.retard;
    let i = f.length - 1;
    while (i > 0 && f[i].t > quand) i--;
    return f[i] ? f[i].g : [];
  }

  joue() {
    const p = this.p;
    if (p.phase === 'briefing') { p.pret(this.id); return; }
    if (p.phase === 'vote') { this.voteMaintenant(); return; }
    if (p.phase === 'partage') { if (!p.partages.has(this.id) && this.hasard() < 0.03) p.partage(this.id, this.hasard() < 0.35 ? 'trahir' : 'partager'); return; }
    if (p.phase !== 'casse' || !p.actifs().includes(this.id)) return;
    const f = this.r.film;
    if (p.a(this.id, 'guetteur') && (!f.length || p.t - f[f.length - 1].t > 0.1)) { f.push({ t: p.t, g: p.gardes.map(g => ({ x: g.x, y: g.y, a: g.a, etat: g.etat })) }); if (f.length > 60) f.shift(); }
    if (p.a(this.id, 'hackeur')) this.hacke();
    const v = p.perso(this.id);
    if (v && !v.gele) this.vole(v);
    const pouvoir = p.pouvoirs.get(this.id);
    if (pouvoir.libre <= p.t && this.hasard() < (this.menteur ? 0.004 : 0.0015)) p.pouvoir(this.id);
    if (p.peutVoter() && p.duree - p.reste > this.votera) p.demandeVote(this.id);
  }

  voteMaintenant() {
    const p = this.p;
    if (p.vote.resultat) return;
    if (!this.vote) this.vote = p.vote.reste - 5 - this.hasard() * 14;
    if (p.vote.reste > this.vote || p.vote.voix.has(this.id)) return;
    const autres = p.vote.candidats.filter(x => x !== this.id && x !== p.taupe);
    const flaire = !this.menteur && this.hasard() < 0.42; // la taupe laisse des traces
    p.accuse(this.id, flaire ? p.taupe : this.hasard() < 0.25 ? 'personne' : autres[Math.floor(this.hasard() * autres.length)]);
  }

  hacke() {
    const p = this.p, poste = p.roles(this.id).find(q => q.role === 'hackeur' && q.question) || p.roles(this.id).find(q => q.role === 'hackeur');
    if (poste.question) {
      if (!this.repond) this.repond = p.t + 4 + this.hasard() * 5 * (1.4 - this.adresse); // il faut demander le mot à l'autre
      if (p.t > this.repond) { this.repond = 0; p.repond(this.id, this.hasard() < 0.95 ? poste.question.reponse : poste.question.choix[0]); }
      return;
    }
    for (const [k, quand] of this.r.lasers) if (p.t > quand && p.lasers[k].coupe <= p.t && p.coupe(this.id, k)) this.r.lasers.delete(k);
  }

  // Où ce personnage veut aller, et ce qu'il y fera.
  but(v) {
    const p = this.p, plan = p.plan, inf = p.a(this.id, 'infiltre'), per = p.a(this.id, 'perceur');
    if (v.butin) return this.sortie || (this.sortie = plan.issues.find(i => i.bonne));
    const c = { x: plan.coffre.x, y: plan.coffre.y + 5.2, coffre: true };
    if (p.salle) return c;
    const portes = plan.portes.filter(d => d.genre === 'blindee' && (d.a === plan.salleCoffre || d.b === plan.salleCoffre)), seuil = d => { const s = plan.salles[d.a === plan.salleCoffre ? d.b : d.a].rects[0], mx = s.x + s.l / 2, my = s.y + s.h / 2; return d.debout ? { x: d.x + Math.sign(mx - d.x) * 3.6, y: d.y, porte: d } : { x: d.x, y: d.y + Math.sign(my - d.y) * 3.6, porte: d }; };
    const ouverte = portes.find(d => d.ouverte);
    if (per && !p.voleurs.some(w => w.butin)) { if (ouverte) return p.coffre.etat === 'ferme' ? c : inf ? c : null; if (!this.cible) this.cible = portes.slice().sort((a, b) => champ(plan, seuil(a).x, seuil(a).y)[0] - champ(plan, seuil(b).x, seuil(b).y)[0])[0]; return seuil(this.cible); }
    if (inf && !p.voleurs.some(w => w.butin)) { if (p.coffre.etat !== 'ferme') return c; const o = this.oeuvre === undefined ? (this.oeuvre = this.hasard() < 0.6 ? plan.oeuvres.find(x => !x.piege) : null) : this.oeuvre; if (o && !o.prise) return { x: o.x, y: o.y }; return ouverte ? c : { ...seuil(portes[0]), porte: null }; }
    return null;
  }

  vole(v) {
    const p = this.p, plan = p.plan, b = this.but(v), gardes = this.entendus(), portes = fermees(plan);
    if (p.coffre.etat === 'perce' && p.a(this.id, 'infiltre') && Math.hypot(v.x - plan.coffre.x, v.y - plan.coffre.y) < 8) {
      p.bouge(this.id, 0, 0);
      if (!this.code) this.code = p.t + 5 + this.hasard() * 7 * (1.5 - this.adresse); // chacun dit son chiffre
      if (p.t > this.code) { this.code = p.t + 6; const c = p.code.slice(); if (this.hasard() < (p.taupe && !p.arrete ? 0.3 : 0.05)) c[0] = (c[0] + 1) % 10; p.compose(this.id, c); }
      return;
    }
    const voitIci = (x, y, marge) => gardes.some(g => { const dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy); if (d > LAMPE.portee + marge) return false; if (d > 5) { let e = Math.abs(Math.atan2(dy, dx) - g.a) % (2 * Math.PI); if (e > Math.PI) e = 2 * Math.PI - e; if (e > LAMPE.demi + 0.25) return false; } return voit(plan, g.x, g.y, x, y, portes); });
    const danger = voitIci(v.x, v.y, 3), poursuivi = v.vu > 0.1;
    // Au travail : il s'arrête si on lui crie qu'un garde arrive.
    const la = b ? Math.hypot(v.x - b.x, v.y - b.y) : 99;
    if (la < 2.8 && !danger && (la < 1.3 || p.contexte(v))) {
      p.bouge(this.id, 0, 0);
      const c = p.contexte(v), chaud = v.chaleur > (0.55 + this.adresse * 0.15) ? (this.refroidit = true) : v.chaleur < 0.15 ? (this.refroidit = false) : this.refroidit;
      p.agit(this.id, !!c && !chaud);
      return;
    }
    p.agit(this.id, false);
    if (p.t >= this.plan || danger !== this.avant) {
      this.plan = p.t + 0.7; this.avant = danger;
      const g = plan.grille, cher = new Uint16Array(g.nx * g.ny);
      for (const w of gardes) for (let k = 0; k < cher.length; k++) {
        if (!g.libre[k]) continue;
        const c = centre(g, k), d = Math.hypot(c.x - w.x, c.y - w.y);
        if (d < 30 && voit(plan, w.x, w.y, c.x, c.y, portes)) { let e = Math.abs(Math.atan2(c.y - w.y, c.x - w.x) - w.a) % (2 * Math.PI); if (e > Math.PI) e = 2 * Math.PI - e; cher[k] += e < 0.9 ? 40 : d < 16 ? 14 : 3; }
      }
      const vers = b || { x: v.x, y: v.y };
      this.d = champ(plan, vers.x, vers.y, cher);
      this.cher = cher;
    }
    if (danger || poursuivi) { this.fuit(v, gardes, portes, poursuivi); return; }
    if (!b) { p.bouge(this.id, 0, 0); return; }
    const s = suit(plan, this.d, v.x, v.y), dx = s.x, dy = s.y;
    // Un laser devant : on demande au hackeur, et on attend, sauf quand on oublie.
    for (const l of p.lasers) {
      const q = l.porte, d = Math.hypot(q.x - v.x, q.y - v.y);
      if (d > 9 || l.coupe > p.t + 0.7 || dx * (q.x - v.x) + dy * (q.y - v.y) < 0.5 * d) continue;
      if (!this.r.lasers.has(l.k)) { this.r.lasers.set(l.k, p.t + 0.6 + this.hasard() * (1.8 - this.adresse)); this.oublie = this.hasard() < 0.16 - this.adresse * 0.13; }
      if (d < 5.5 && !this.oublie) { p.bouge(this.id, 0, 0); return; }
    }
    for (const a of [5, 9]) if (voitIci(v.x + dx * a, v.y + dy * a, 1) && this.attend < 7) { this.attend += 1 / 60; p.bouge(this.id, 0, 0); return; }
    this.attend = Math.max(0, this.attend - 1 / 240);
    const loinDeTous = gardes.every(g => Math.hypot(g.x - v.x, g.y - v.y) > 30);
    p.bouge(this.id, dx, dy, v.butin ? loinDeTous || p.reste < 25 : loinDeTous && p.reste < 90);
  }

  // Vers la case voisine la moins exposée.
  fuit(v, gardes, portes, vite) {
    const plan = this.p.plan, d = { x: 0, y: 0 };
    let mieux = -1e9;
    for (const [i, j] of VOISINS) for (const loin of [5, 11]) {
      const l = Math.hypot(i, j), x = v.x + i / l * loin, y = v.y + j / l * loin;
      if (!voit(plan, v.x, v.y, x, y, portes)) continue;
      const note = gardes.reduce((s, g) => s + (voit(plan, g.x, g.y, x, y, portes) ? Math.min(0, Math.hypot(g.x - x, g.y - y) - 40) : 8), 0);
      if (note > mieux) { mieux = note; d.x = i / l; d.y = j / l; }
    }
    this.p.bouge(this.id, d.x, d.y, vite);
  }
}
