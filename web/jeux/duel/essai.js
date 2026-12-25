// L'essai des gestes : la télé demande trente frappes, et montre ce qu'elle a compris et en combien de temps.
import { Toile, Eclats, coins, ecrit, visage, borne, avec } from '../../js/toile.js';
import { panneau, partis } from '../../js/panneau.js';
import { PERSONNAGES } from '../../js/personnages.js';
import { COTES } from './partie.js';
import { Sabre } from './gestes.js';
import { eventail } from './dessin.js';

const COMBIEN = 30, PAS = 1400, MOTS = { haut: 'En haut', gauche: 'À gauche', droite: 'À droite' };
const mediane = v => (v.length ? v.slice().sort((a, b) => a - b)[v.length >> 1] : 0);

export function creerEssai() {
  let scene, outils, toile, top, eclats, joueurs, t0, liste, fini = false, numero = -1, image = 16.7;
  const fiche = id => joueurs.find(e => e.j.id === id);
  const demande = n => liste[n];
  const partie = { essai: true, demande: () => { const n = Math.floor((performance.now() - t0) / PAS); return n >= 0 && n < COMBIEN ? [n, demande(n)] : null; } }; // pour les essais

  return {
    demarrer(s, places, o) {
      scene = s; outils = o;
      scene.className = 'duel';
      toile = new Toile(scene, 160, 90);
      top = panneau(scene);
      eclats = new Eclats(200);
      joueurs = places.filter(j => j && j.present).map(j => ({ j, sabre: new Sabre(), q: null, garde: null, justes: 0, ratees: 0, delais: [], fait: -1, vu: null, vuA: 0, eclat: 0 }));
      // Dix de chaque côté, dans le désordre.
      liste = [];
      for (let i = 0; i < COMBIEN; i++) liste.push(COTES[i % 3]);
      for (let i = liste.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [liste[i], liste[k]] = [liste[k], liste[i]]; }
      t0 = performance.now() + 7000;
      top.phrase('Pointez la télé.');
      o.voix.dis('Tiens bien ton téléphone, et reste à 2 mètres. Pointe la télé.');
      for (const e of joueurs) o.montre(e.j, { fond: 'joueur', titre: 'Pointe la télé', texte: 'Puis abats ton sabre du côté demandé, d’un petit coup sec.', bouge: false, touches: [{ id: 'recentre', nom: 'Recentrer', texte: 'en pointant la télé', petite: true }] });
    },

    recevoir(j, geste) {
      const e = fiche(j.id);
      if (!e || !geste.q) return;
      e.q = geste.q;
      for (const f of e.sabre.ajoute(geste.q, geste.quand)) {
        if (f.type === 'garde') { e.garde = f.cote; continue; }
        e.sabre.recale(geste.q);
        const n = Math.floor((f.debut - t0) / PAS), delai = performance.now() - f.quand + image;
        e.vu = { cote: f.cote, delai, juste: null };
        e.vuA = performance.now();
        e.delais.push(delai);
        if (n < 0 || n >= COMBIEN || e.fait >= n) continue;
        e.fait = n;
        e.vu.juste = f.cote === demande(n);
        if (e.vu.juste) { e.justes++; e.eclat = 1; outils.son.effet('acier'); outils.sens(j, 'parade'); } else { outils.son.effet('vide'); outils.sens(j, 'choc'); }
      }
    },

    touche(j, { id, bas }) { const e = fiche(j.id); if (e && id === 'recentre' && bas && e.q) e.sabre.vise(e.q); },

    afficher(t, ecart) {
      if (fini) return;
      if (ecart > 4 && ecart < 40) image += (ecart - image) * 0.05;
      if (partis(joueurs.map(e => e.j), t)) { fini = true; outils.fini(); return; }
      if (t < t0 && t > t0 - 1200 && numero === -1) { numero = -2; for (const e of joueurs) if (e.q) { e.sabre.vise(e.q); outils.sens(e.j, 'touche'); } top.phrase(''); }
      const n = Math.floor((t - t0) / PAS), k = ((t - t0) % PAS) / PAS;
      if (n >= 0 && n !== numero && n < COMBIEN) { numero = n; outils.son.effet('bip'); outils.voix.dis({ haut: 'Haut', gauche: 'Gauche', droite: 'Droite' }[demande(n)], { debit: 1.5 }); }
      if (n > COMBIEN) { fini = true; outils.fini(); return; }

      toile.debut(ecart);
      const c = toile.c, l = Math.min(38, 152 / joueurs.length);
      c.fillStyle = '#23264A'; c.fillRect(-60, -60, 280, 220);
      if (n >= 0 && n < COMBIEN) {
        eventail(c, 80, 30, 17, joueurs[0].j.place, null, demande(n), Math.min(1, k * 1.6));
        ecrit(c, MOTS[demande(n)], 80, 37, 9, '#fff');
        ecrit(c, `${n + 1} sur ${COMBIEN}`, 80, 6, 3.6, 'rgba(255,255,255,.7)', { gras: 600 });
      }
      joueurs.forEach((e, i) => {
        const x = 80 + (i - (joueurs.length - 1) / 2) * l, frais = borne(1 - (t - e.vuA) / 1100, 0, 1), petit = l < 26;
        e.eclat = Math.max(0, e.eclat - ecart / 400);
        c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); coins(c, x - l / 2 + 1, 45, l - 2, 42, 4); c.fill();
        if (e.vu && frais > 0 && e.vu.juste !== null) { c.fillStyle = avec(e.vu.juste ? '#34C759' : '#FF453A', frais * 0.55); c.beginPath(); coins(c, x - l / 2 + 1, 45, l - 2, 42, 4); c.fill(); }
        eventail(c, x, 61, petit ? 6.4 : 8.5, e.j.place, e.garde, null, 0, e.eclat);
        visage(c, e.j.place, x, 66, petit ? 7 : 9, { humeur: e.j.present ? '' : 'dort' });
        ecrit(c, e.j.prenom, x, 74, petit ? 2.5 : 3.2, PERSONNAGES[e.j.place].couleur);
        ecrit(c, `${e.justes} juste${e.justes > 1 ? 's' : ''}`, x, 78.6, petit ? 2.8 : 3.8);
        ecrit(c, e.vu ? `${{ haut: '↑', gauche: '←', droite: '→' }[e.vu.cote]} ${Math.round(e.vu.delai)} ms` : '…', x, 83.4, petit ? 2.6 : 3.2, 'rgba(255,255,255,.75)', { gras: 600 });
      });
    },

    get partie() { return partie; },
    scores() { return joueurs.map(e => ({ id: e.j.id, points: Math.round(e.justes / COMBIEN * 100), texte: `${e.justes} sur ${COMBIEN}, compris en ${Math.round(mediane(e.delais))} ms` })); },
    verdict() { return 'Essai des gestes'; },
    arreter() { fini = true; outils.voix.chut(); scene.className = ''; scene.textContent = ''; },
  };
}
