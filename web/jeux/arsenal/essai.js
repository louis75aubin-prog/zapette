// L'essai de visée : douze cibles chacun. On mesure l'écart entre le tir et le milieu de la cible, et le retard du téléphone.
import { Toile, Eclats, coins, ecrit, visage, neon, lueur, borne } from '../../js/toile.js';
import { panneau, depart, partis } from '../../js/panneau.js';
import { PERSONNAGES } from '../../js/personnages.js';
import { Viseur } from '../../js/orientation.js';
import { Decor, viseur } from './dessin.js';

const CIBLES = 12, RAYON = 6.5, LIMITE = 45000;
const mediane = v => (v.length ? v.slice().sort((a, b) => a - b)[v.length >> 1] : 0);

const pourcent = e => `${(mediane(e.ecarts) / 1.6).toFixed(1).replace('.', ',')} %`; // de la largeur de l'écran

export function creerEssai() {
  let scene, outils, toile, top, eclats, decor, compte, joueurs, fini = false, parti = false, debut = 0, image = 16.7, finA = 0;
  const fiche = id => joueurs.find(e => e.j.id === id);
  const partie = { essai: true, cible: id => { const e = fiche(id); return parti && e ? e.cible : null; } }; // pour les essais
  const place = e => { let x, y; do { x = 16 + Math.random() * 128; y = 24 + Math.random() * 46; } while (e.cible && Math.hypot(x - e.cible.x, y - e.cible.y) < 30); e.cible = { x, y, a: performance.now() }; };
  const X = v => borne(80 + v.x * 80, -toile.margeX, 160 + toile.margeX), Y = v => borne(45 + v.y * 45, -toile.margeY, 90 + toile.margeY);

  return {
    demarrer(s, places, o) {
      scene = s; outils = o;
      scene.className = 'arsenal';
      toile = new Toile(scene, 160, 90);
      top = panneau(scene);
      eclats = new Eclats(300);
      decor = new Decor();
      joueurs = places.filter(j => j && j.present).map(j => ({ j, v: new Viseur(), q: null, cible: null, ecarts: [], temps: [], delais: [], dernier: null }));
      compte = depart(top, o, 'Vise ta cible, à ta couleur, et touche Feu.', performance.now());
      for (const e of joueurs) o.montre(e.j, { fond: 'joueur', titre: 'Pointe la télé', texte: e.j.vise === false ? 'Ton téléphone ne sait pas viser : cet essai n’est pas pour lui.' : 'Vise le milieu de l’écran, comme avec une télécommande.', bouge: false, touches: [{ id: 'feu', nom: 'Feu', texte: '', sens: 'tir' }, { id: 'recentre', nom: 'Recentrer', texte: 'en visant le milieu', petite: true }] });
    },

    recevoir(j, geste) { const e = fiche(j.id); if (e && geste.q) { e.q = geste.q; e.v.ajoute(geste.q, geste.quand); } },

    touche(j, { id, bas, quand }) {
      const e = fiche(j.id);
      if (!e || !bas) return;
      if (id === 'recentre' && e.q) e.v.recentre(e.q);
      if (id !== 'feu' || !parti || !e.cible) return;
      const p = e.v.visait(quand - 40 - outils.retard), x = X(p), y = Y(p), d = Math.hypot(x - e.cible.x, y - e.cible.y), maintenant = performance.now(), q = PERSONNAGES[j.place].couleur;
      e.delais.push(maintenant - quand + image);
      e.dernier = { x, y, d, a: maintenant };
      outils.son.effet('tir');
      if (d > RAYON * 1.8) { eclats.gerbe(x, y, 5, 20, ['#FFFFFF'], { duree: 300, genre: 'trait' }); return; }
      e.ecarts.push(d); e.temps.push(maintenant - e.cible.a);
      eclats.gerbe(e.cible.x, e.cible.y, 26, 44, [q, '#FFFFFF'], { duree: 700, taille: 1.5, genre: 'carre', chute: 50 });
      outils.son.effet('etoile');
      outils.sens(j, 'parade');
      if (e.ecarts.length >= CIBLES) e.cible = null; else place(e);
    },

    afficher(t, ecart) {
      if (fini) return;
      if (ecart > 4 && ecart < 40) image += (ecart - image) * 0.05;
      if (partis(joueurs.map(e => e.j), t)) { fini = true; outils.fini(); return; }
      compte.suit(t);
      if (!parti && t >= compte.a) { parti = true; debut = t; for (const e of joueurs) { if (e.q) e.v.recentre(e.q); place(e); } }
      if (parti && !finA && (t - debut > LIMITE || joueurs.every(e => !e.cible || !e.j.present))) finA = t + 1200;
      if (finA && t > finA) { fini = true; outils.fini(); return; }

      toile.debut(ecart);
      const c = toile.c;
      decor.dessine(c, toile, t);
      if (parti) for (const e of joueurs) if (e.cible) {
        const q = PERSONNAGES[e.j.place].couleur, { x, y, a } = e.cible, k = Math.min(1, (t - a) / 160);
        lueur(c, q, x, y, 13 * k, 0.5);
        for (const r of [1, 0.62]) neon(c, q, 0.6, n => n.arc(x, y, RAYON * r * k, 0, 7));
        visage(c, e.j.place, x, y, 4.4 * k, { yeux: null });
      }
      eclats.avance(ecart); eclats.dessine(c);
      for (const e of joueurs) if (e.q) viseur(c, e.j.place, X(e.v), Y(e.v), { nom: 'blaster', coups: 1, max: 1, pale: e.v.baisse, t });
      const l = Math.min(38, 152 / joueurs.length);
      joueurs.forEach((e, i) => {
        const x = 80 + (i - (joueurs.length - 1) / 2) * l, g = Math.min(3.4, l / 9);
        c.fillStyle = 'rgba(8,5,22,.76)'; c.beginPath(); coins(c, x - l / 2 + 0.8, 77.4, l - 1.6, 11.4, 3); c.fill();
        visage(c, e.j.place, x - l / 2 + 5.4, 83, 6, { humeur: e.j.present ? '' : 'dort' });
        ecrit(c, `${e.ecarts.length} sur ${CIBLES}`, x + 3, 80.8, g);
        ecrit(c, e.ecarts.length ? `${pourcent(e)} d’écart` : '…', x + 3, 84, g * 0.76, 'rgba(255,255,255,.8)', { gras: 600 });
        ecrit(c, e.delais.length ? `${Math.round(mediane(e.delais))} ms` : '', x + 3, 87, g * 0.76, 'rgba(255,255,255,.8)', { gras: 600 });
      });
    },

    get partie() { return partie; },
    scores() {
      return joueurs.map(e => ({ id: e.j.id, points: e.ecarts.length ? Math.round(borne(e.ecarts.length / CIBLES * 60 + 40 * Math.exp(-mediane(e.temps) / 2500) - mediane(e.ecarts) * 2, 1, 100)) : 0, texte: e.ecarts.length ? `${pourcent(e)} d’écart, ${Math.round(mediane(e.delais))} ms` : 'Aucune cible' }));
    },
    verdict() { return 'Essai de visée'; },
    arreter() { fini = true; outils.voix.chut(); scene.className = ''; scene.textContent = ''; },
  };
}
