// Arsenal, le tir de fête foraine. Les règles sont dans partie.js, le dessin dans dessin.js.
import { PERSONNAGES } from '../../js/personnages.js';
import { Toile, Eclats, coins, avec, borne, doux, TAU } from '../../js/toile.js';
import { Viseur } from '../../js/orientation.js';
import { File } from '../../js/file.js';
import { panneau, depart, partis, horloge as affiche } from '../../js/panneau.js';
import { Partie, Robot, ARMES, NOMS, REGLAGES } from './partie.js';
import { Decor, CAMPS, plateau, abri, vie, viseur, tenue, fleche, lignes, arme, ecrit, etiquette, visage, neon, lueur } from './dessin.js';
import { creerEssai } from './essai.js';

const REGLE = 'Lève ton téléphone pour viser et tirer, baisse-le pour te cacher et recharger.';
const DOIGT = 40; // appuyer fait bouger le téléphone : on prend la visée d'un peu avant
const GESTE = { blaster: ['Feu', ''], pompe: ['Feu', ''], grenade: ['Lancer', ''], arc: ['Tendre', 'Garde le doigt, puis lâche'], sabre: ['Bondir', ''] };

const stand = (x, y, place, angle, corps) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="62" rx="64" ry="13" fill="#150E2C" stroke="${PERSONNAGES[place].couleur}" stroke-width="5"/><g transform="translate(-70 -70)"><g fill="${PERSONNAGES[place].couleur}" stroke="${PERSONNAGES[place].couleur}" stroke-width="9" stroke-linejoin="round">${PERSONNAGES[place].corps}</g><circle cx="57" cy="64" r="11" fill="#fff"/><circle cx="83" cy="64" r="11" fill="#fff"/><circle cx="${angle ? 54 : 61}" cy="64" r="5.5"/><circle cx="${angle ? 80 : 87}" cy="64" r="5.5"/></g><g transform="scale(${angle ? -1 : 1} 1) translate(44 6)">${corps}</g></g>`;
const pistolet = q => `<path d="M-8 0h13v24H-8Z M-12-16h46a8 8 0 0 1 0 18h-46a8 8 0 0 1 0-18Z M34-12h13v10H34Z" fill="#15102B" stroke="${q}" stroke-width="5" stroke-linejoin="round"/>`;
export const fiche = {
  id: 'arsenal',
  nom: 'Arsenal',
  regle: REGLE,
  modes: [
    { id: 'melee', nom: 'Tous contre tous', texte: REGLE },
    { id: 'equipes', nom: 'En équipes', texte: 'Deux équipes : la première à huit KO gagne.' },
    { id: 'duel', nom: 'Duel', texte: 'Un contre un, et le gagnant reste.' },
    { id: 'essai', nom: 'Essai de visée', texte: 'Douze cibles chacun, pour mesurer ta précision et le retard du téléphone.' },
  ],
  vignette: `<svg viewBox="0 0 720 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="nuit-foraine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B0920"/><stop offset="1" stop-color="#43205F"/></linearGradient></defs><path fill="url(#nuit-foraine)" d="M0 0H720V300H0Z"/>
    <g fill="none" stroke="#8E80FF" stroke-opacity=".4" stroke-width="3"><circle cx="360" cy="160" r="122"/><circle cx="360" cy="160" r="108"/><path d="M360 38V282M238 160H482M274 74 446 246M446 74 274 246"/></g>
    <g fill="#FFD86B"><circle cx="360" cy="38" r="9"/><circle cx="446" cy="74" r="9" fill="#FF6FA8"/><circle cx="482" cy="160" r="9" fill="#6FE3FF"/><circle cx="238" cy="160" r="9" fill="#B48CFF"/><circle cx="274" cy="74" r="9" fill="#6FE3FF"/></g>
    <path fill="#2F1752" d="M-10 300 70 210l80 90ZM560 300l90-100 90 100Z"/><path d="M0 24Q180 74 360 24T720 24" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>
    <path d="M232 128 470 150" stroke="#FF4FB0" stroke-width="20" stroke-opacity=".25" stroke-linecap="round"/><path d="M232 128 470 150" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
    ${stand(150, 128, 4, 0, pistolet(PERSONNAGES[4].couleur))}${stand(566, 150, 7, 1, pistolet(PERSONNAGES[7].couleur))}
    <g fill="none" stroke="#fff" stroke-width="5"><circle cx="478" cy="150" r="24"/><path d="M478 112v18M478 170v18M440 150h18M498 150h18"/></g></svg>`,
};

export function creer() {
  let jeu = null;
  return {
    demarrer(scene, places, outils) { jeu = outils.mode === 'essai' ? creerEssai() : creerCombat(outils.mode); jeu.demarrer(scene, places, outils); },
    recevoir(j, geste) { jeu.recevoir(j, geste); },
    touche(j, b) { jeu.touche(j, b); },
    choix(j, ids) { if (jeu.choix) jeu.choix(j, ids); },
    afficher(t, ecart) { jeu.afficher(t, ecart); },
    get partie() { return jeu && jeu.partie; }, // pour les essais
    scores() { return jeu.scores(); },
    verdict() { return jeu.verdict(); },
    arreter() { jeu.arreter(); },
  };
}

function creerCombat(mode) {
  let scene, outils, toile, top, eclats, decor, joueurs, viseurs, file = null, partie, corps, robots = [], fini = false;
  let etape = '', choisis, choixFin = 0, choixDebut = 0, compte = null, horloge = 0, traits = [], pops = [], camera, lentA = 0, flash = 0, tv = 0, finA = 0, dernier = null;
  // tv : l'horloge de l'image, qui ralentit au dernier tir. traits et pops : ce qui se dessine un instant (rayons, « KO ! »).
  const nom = id => joueurs.find(j => j.id === id);
  const enJeu = () => (file ? file.duo.map(nom) : joueurs);
  const teinte = f => (partie.equipes ? CAMPS[f.camp].couleur : PERSONNAGES[nom(f.id).place].couleur);
  const attente = { choix: true, faut: id => !choisis.has(id) && enJeu().some(j => j.id === id) }; // pour les essais
  const auHasard = () => { const a = Math.floor(Math.random() * 5), b = (a + 1 + Math.floor(Math.random() * 4)) % 5; return [NOMS[a], NOMS[b]]; };

  // --- Le choix secret ---

  function choisir(t) {
    etape = 'choix'; choixDebut = t;
    choixFin = t + (choisis ? 9000 : 16000);
    const avant = choisis || new Map();
    choisis = new Map();
    for (const j of enJeu()) {
      if (j.robot) { choisis.set(j.id, auHasard()); continue; }
      outils.montre(j, { fond: 'joueur', titre: 'Choisis deux armes', texte: 'Les autres ne voient pas.', bouge: false, choix: { clef: 'armes' + t, nombre: 2, pris: avant.get(j.id) || [], options: NOMS.map(id => ({ id, nom: ARMES[id].nom, texte: ARMES[id].court })) } });
    }
    for (const j of joueurs) if (!enJeu().includes(j)) attend(j);
    top.phrase('');
    outils.voix.dis(outils.rejoue || file && file.joues ? 'Choisis deux armes.' : 'Tiens bien ton téléphone. Choisis deux armes, en secret.');
  }

  function attend(j) {
    if (j.robot) return;
    const n = file.file.indexOf(j.id), encore = file.total - file.joues;
    outils.montre(j, { fond: 'nuit', titre: n + 1 < encore ? (n === 0 ? 'Tu es le prochain' : `Dans ${n + 1} duels`) : 'Spectateur', texte: 'Secoue pour encourager !', bouge: true });
  }

  function installe(t) {
    const actifs = enJeu();
    partie = new Partie(actifs.map(j => j.id), {
      camps: mode === 'equipes' ? actifs.map(j => j.camp) : null,
      armes: actifs.map(j => choisis.get(j.id) || auHasard()),
      but: mode === 'equipes' ? 8 : mode === 'duel' ? 3 : 5,
      retard: outils.retard,
    });
    corps = new Map(actifs.map(j => [j.id, { j, bas: 1, mal: 0, recul: 0, angle: 0, x: 80, y: 45, mortA: 0 }]));
    robots = actifs.filter(j => j.robot).map(j => {
      const r = new Robot(partie, j.id, 0.3);
      r.gachette = (bas, q) => presse(j, bas, q, { x: r.x, y: r.y });
      return r;
    });
    camera = { x: 80, y: 45, z: 1 };
    etape = 'depart';
    compte = depart(top, { ...outils, rejoue: outils.rejoue || !!(file && file.joues) }, REGLE, t, file ? 1600 : 900);
    if (file) { top.phrase(`${actifs[0].prenom} contre ${actifs[1].prenom}`); outils.voix.dis(`${actifs[0].prenom} contre ${actifs[1].prenom}`); } else if (partie.equipes) top.phrase('Bleus à gauche, roses à droite.');
    for (const j of actifs) if (!j.robot) outils.montre(j, { fond: 'joueur', titre: 'Pointe la télé', texte: 'Vise le milieu de l’écran, comme avec une télécommande.', bouge: false, touches: boutons(partie.f.get(j.id)) });
  }

  // --- Le téléphone ---

  function boutons(f) {
    const a = partie.arme(f), b = f.armes[1 - f.en];
    return [
      { id: 'feu', nom: GESTE[a][0], texte: GESTE[a][1], sens: 'tir' },
      { id: 'change', nom: ARMES[b].nom, texte: 'Changer d’arme', petite: true },
      { id: 'recentre', nom: 'Recentrer', texte: 'en visant le milieu', petite: true },
    ];
  }
  function manette(j) {
    if (j.robot || !corps.has(j.id)) return;
    const f = partie.f.get(j.id);
    if (!partie.enVie(f)) { outils.montre(j, { fond: 'nuit', titre: 'KO !', texte: 'Tu reviens dans un instant.', bouge: false }); return; }
    outils.montre(j, { fond: 'joueur', titre: ARMES[partie.arme(f)].nom, texte: j.vise === false ? 'Ton téléphone ne sait pas viser : le viseur suit tout seul. Baisse-le pour te cacher.' : 'Baisse le téléphone pour te cacher et recharger.', bouge: false, touches: boutons(f) });
  }

  const versX = v => borne(80 + v.x * 80, -toile.margeX, 160 + toile.margeX), versY = v => borne(45 + v.y * 45, -toile.margeY, 90 + toile.margeY);

  // Un doigt appuie ou se lève, vrai ou inventé : la partie décide, et l'image répond tout de suite.
  function presse(j, bas, quand, vers) {
    const f = partie.f.get(j.id), r = partie.gachette(j.id, bas, quand, vers);
    if (!r) return;
    if (r === 'vide') { if (!j.robot) { outils.son.effet('vide'); pops.push({ x: vers.x, y: vers.y + 8, texte: 'Baisse-toi pour recharger', a: horloge, taille: 3.2, duree: 900 }); } return; }
    if (r === 'tend') return;
    const b = corps.get(j.id), l = partie.lieu(f, horloge), q = PERSONNAGES[j.place].couleur, a = Math.atan2(vers.y - l.y, vers.x - l.x), bouche = [l.x + Math.cos(a) * 14, l.y + 1 + Math.sin(a) * 13];
    b.recul = 1; b.angle = a;
    outils.son.effet({ blaster: 'tir', pompe: 'pompe', grenade: 'lance', arc: 'corde', sabre: 'lame' }[r]);
    if (r === 'blaster') traits.push({ genre: 'rayon', x0: bouche[0], y0: bouche[1], x: vers.x, y: vers.y, q, a: horloge, duree: 150 });
    if (r === 'arc') traits.push({ genre: 'fleche', x0: bouche[0], y0: bouche[1], x: vers.x, y: vers.y, q, a: horloge, duree: ARMES.arc.vol + 40 });
    if (r === 'pompe') { toile.tremble(0.9); traits.push({ genre: 'souffle', x0: bouche[0], y0: bouche[1], x: vers.x, y: vers.y, q, a: horloge, duree: 170 }); }
    if (r === 'blaster' || r === 'pompe') eclats.gerbe(bouche[0], bouche[1], r === 'pompe' ? 5 : 2, 14, [q], { duree: 170, taille: r === 'pompe' ? 4.4 : 2.6, genre: 'lueur', angle: a, ouverture: 0.8 });
    if (r === 'sabre') traits.push({ genre: 'taille', id: j.id, q, a: horloge, duree: ARMES.sabre.renvoi });
  }

  // --- Ce qui arrive dans la partie ---

  const suites = {
    tir(f) {
      const j = nom(f.id), q = PERSONNAGES[j.place].couleur;
      for (const [x, y] of f.plombs || [[f.x, f.y]]) eclats.gerbe(x, y, f.touche ? 3 : f.plombs ? 2 : 5, 22, [q, '#FFFFFF'], { duree: 300, taille: 0.9, genre: 'trait', frein: 3 });
      if (f.abri) { outils.son.effet('abri'); const e = nom(f.abri); eclats.gerbe(f.x, f.y, 8, 26, [PERSONNAGES[e.place].couleur, '#FFFFFF'], { duree: 360, taille: 1, genre: 'trait', chute: 60 }); }
    },
    blesse(f) {
      const e = nom(f.id), b = corps.get(f.id), q = PERSONNAGES[e.place].couleur;
      b.mal = 1;
      eclats.gerbe(f.x, f.y, 7 + Math.round(f.degats / 5), 34, [q, PERSONNAGES[nom(f.par).place].couleur, '#FFFFFF'], { duree: 620, taille: 1.5, genre: 'carre', chute: 60 });
      outils.son.effet('impact');
      outils.sens(e, 'touche-recue');
    },
    ko(f) {
      const e = nom(f.id), p = nom(f.par), q = PERSONNAGES[e.place].couleur;
      corps.get(f.id).mortA = horloge;
      eclats.gerbe(f.x, f.y, 60, 62, [q, '#FFFFFF', '#FFD86B', PERSONNAGES[p.place].couleur], { duree: 1200, taille: 2, genre: 'carre', chute: 46, frein: 2.2 });
      eclats.gerbe(f.x, f.y, 24, 80, [q, '#FFFFFF'], { duree: 520, taille: 1.6, genre: 'trait', frein: 2.6 });
      eclats.gerbe(f.x, f.y, 2, 8, [q], { duree: 420, taille: 8, genre: 'lueur' });
      traits.push({ genre: 'anneau', x: f.x, y: f.y, q, a: horloge, duree: 520, r: 22 });
      toile.tremble(3);
      const l = partie.lieu(partie.f.get(f.par), horloge);
      pops.push({ x: f.x, y: f.y - 2, texte: 'KO !', a: horloge, taille: 7, duree: 900 }, { x: l.x, y: l.y - 13, texte: '+1', a: horloge, taille: 6, duree: 900, q: PERSONNAGES[p.place].couleur });
      outils.son.effet('elimine');
      outils.sens(e, 'elimine'); outils.sens(p, 'gagne');
      dernier = f;
      manette(e);
    },
    explosion(f) {
      eclats.gerbe(f.x, f.y, 30, 70, ['#FFD86B', '#FF7A45', '#FFFFFF'], { duree: 620, taille: 1.8, genre: 'trait', frein: 2.6 });
      eclats.gerbe(f.x, f.y, 3, 10, ['#FF9A3C'], { duree: 380, taille: 8, genre: 'lueur' });
      traits.push({ genre: 'anneau', x: f.x, y: f.y, q: '#FFD86B', a: horloge, duree: 420, r: f.rayon });
      toile.tremble(2.2);
      outils.son.effet('explosion');
    },
    air(f) { suites.explosion({ ...f, rayon: 8 }); pops.push({ x: f.x, y: f.y - 5, texte: 'En plein vol !', a: horloge, taille: 4, duree: 900 }); },
    tranche(f) { const l = partie.lieu(partie.f.get(f.contre), horloge); traits.push({ genre: 'balafre', x: l.x, y: l.y, q: PERSONNAGES[nom(f.id).place].couleur, a: horloge, duree: 240 }); toile.tremble(1.4); },
    renvoi(f) {
      const l = partie.lieu(partie.f.get(f.id), horloge), m = partie.lieu(partie.f.get(f.contre), horloge), q = PERSONNAGES[nom(f.id).place].couleur;
      traits.push({ genre: 'rayon', x0: l.x, y0: l.y, x: m.x, y: m.y, q, a: horloge, duree: 200 });
      eclats.gerbe(l.x, l.y, 16, 40, ['#FFFFFF', '#FFE9A8'], { duree: 380, taille: 1.1, genre: 'trait', frein: 2.6 });
      outils.son.effet('acier'); outils.sens(nom(f.id), 'parade');
      pops.push({ x: l.x, y: l.y - 12, texte: 'Renvoyé !', a: horloge, taille: 4, duree: 800 });
    },
    moulinet() {},
    recharge(f) { const j = nom(f.id); if (!j.robot) { outils.son.effet('recharge'); outils.sens(j, 'touche'); } },
    eteint(f) { const l = partie.f.get(f.id); eclats.gerbe(partie.base(l, horloge).x, partie.base(l, horloge).y - 5, 14, 24, [teinte(l), '#FFFFFF'], { duree: 420, taille: 1, genre: 'trait', chute: 60 }); outils.son.effet('choc'); outils.sens(nom(f.id), 'choc'); },
    revient(f) { const l = partie.f.get(f.id); eclats.gerbe(partie.lieu(l, horloge).x, partie.lieu(l, horloge).y, 16, 30, [PERSONNAGES[nom(f.id).place].couleur, '#FFFFFF'], { duree: 500, taille: 1.2, genre: 'trait' }); manette(nom(f.id)); },
    decisif() { top.phrase('Égalité : le prochain tir décide !'); outils.voix.dis('Le prochain tir décide !'); setTimeout(() => { if (!fini) top.phrase(''); }, 1800); },
    temps() { top.grand('Terminé !'); },
    fini(f) {
      etape = 'fin'; finA = horloge; tv = horloge;
      const g = nom(f.id), auTemps = !dernier || horloge - corps.get(dernier.id).mortA > 60, camp = partie.equipes ? CAMPS[f.camp] : null;
      outils.son.silence();
      outils.son.effet(auTemps ? 'gong' : 'ralenti');
      if (!auTemps) { lentA = horloge + 1700; flash = 0.8; camera.but = { x: borne(dernier.x, 50, 110), y: borne(dernier.y, 28, 62), z: 1.65 }; }
      setTimeout(() => {
        if (fini) return;
        camera.but = null;
        top.grand('');
        top.phrase(camp ? `${camp.nom} gagne !` : `${g.prenom} gagne !`);
        outils.voix.dis(camp ? `${camp.nom} gagne !` : `${g.prenom} gagne !`);
        outils.son.effet('gagne');
        for (const x of partie.f.values()) if (x.camp === f.camp) outils.sens(nom(x.id), 'gagne');
      }, auTemps ? 1300 : 1800);
      setTimeout(() => {
        if (fini) return;
        top.phrase('');
        if (file && file.suivant(f.id, [...partie.f.values()].map(x => [x.id, x.ko]))) choisir(performance.now()); else outils.fini();
      }, 4400);
    },
  };

  // --- Le dessin ---

  function dessineTraits(c) {
    traits = traits.filter(x => horloge - x.a < x.duree);
    for (const x of traits) {
      const u = (horloge - x.a) / x.duree, r = 1 - u;
      if (x.genre === 'rayon') neon(c, x.q, 0.9 * r + 0.2, k => { k.moveTo(x.x0 + (x.x - x.x0) * u * 0.7, x.y0 + (x.y - x.y0) * u * 0.7); k.lineTo(x.x, x.y); }, r);
      if (x.genre === 'souffle') { const a = Math.atan2(x.y - x.y0, x.x - x.x0) + Math.PI / 2; c.fillStyle = avec(x.q, 0.42 * r); c.beginPath(); c.moveTo(x.x0, x.y0); c.lineTo(x.x + Math.cos(a) * 6, x.y + Math.sin(a) * 6); c.arc(x.x, x.y, 6, a, a + Math.PI, true); c.fill(); }
      if (x.genre === 'fleche') { const k = Math.min(1, u * 1.15), a = Math.atan2(x.y - x.y0, x.x - x.x0); neon(c, x.q, 0.4, n => { n.moveTo(x.x0 + (x.x - x.x0) * Math.max(0, k - 0.35), x.y0 + (x.y - x.y0) * Math.max(0, k - 0.35)); n.lineTo(x.x0 + (x.x - x.x0) * k, x.y0 + (x.y - x.y0) * k); }, 0.6); c.save(); c.translate(x.x0 + (x.x - x.x0) * k, x.y0 + (x.y - x.y0) * k); c.rotate(a); c.translate(-9, 0); fleche(c, x.q); c.restore(); }
      if (x.genre === 'anneau') neon(c, x.q, 1.1 * r + 0.1, k => k.arc(x.x, x.y, x.r * (1 - r * r), 0, 7), r);
      if (x.genre === 'balafre') neon(c, x.q, 1.5 * r + 0.2, k => { k.moveTo(x.x - 10, x.y - 7 + u * 3); k.quadraticCurveTo(x.x + 3, x.y - 3, x.x + 10, x.y + 7); }, r);
      if (x.genre === 'taille') { const f = partie.f.get(x.id), l = partie.lieu(f, horloge), a = corps.get(x.id).angle; neon(c, x.q, 0.9 * r + 0.2, k => k.arc(l.x, l.y, 10.5, a - 1.3 + u * 0.6, a - 1.3 + Math.min(2.6, u * 6)), r); }
    }
    for (const g of partie.enCours) if (g.nom === 'grenade' && !g.fini) {
      const l = partie.grenadeA(g, horloge), ou = partie.chute(g, horloge), q = PERSONNAGES[nom(g.de.id).place].couleur, u = l.u;
      // Là où elle va tomber : on voit venir le danger.
      c.strokeStyle = avec(q, 0.35 + 0.5 * u); c.lineWidth = 0.6; c.setLineDash([2, 1.6]); c.beginPath(); c.arc(ou.x, ou.y, ARMES.grenade.rayon, 0, 7); c.stroke(); c.setLineDash([]);
      c.fillStyle = avec(q, 0.14 * u + (u >= 1 && Math.floor(horloge / 60) % 2 ? 0.2 : 0)); c.beginPath(); c.arc(ou.x, ou.y, ARMES.grenade.rayon * u, 0, 7); c.fill();
      c.save(); c.translate(l.x, l.y); c.rotate(horloge / 90); c.scale(1.15, 1.15); c.translate(-1.6, 0.2); arme(c, 'grenade', q, { t: horloge }); c.restore();
      lueur(c, q, l.x, l.y, 6, 0.7);
    }
  }

  function dessineCombattant(c, f, t, ecart) {
    const b = corps.get(f.id), j = b.j, q = PERSONNAGES[j.place].couleur, coul = teinte(f), vif = partie.enVie(f), l = partie.lieu(f, t), sol = partie.base(f, t), base = sol.x;
    const cache = partie.cacheA(f, t) && etape !== 'depart', bond = f.bond && t < f.bond.a + ARMES.sabre.bond + ARMES.sabre.retour;
    b.bas += ((cache ? 1 : 0) - b.bas) * doux(ecart, 55);
    b.mal *= Math.exp(-ecart / 200); b.recul *= Math.exp(-ecart / 90);
    const cible = Math.atan2(b.y - l.y, b.x - l.x); let d = cible - b.angle; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; b.angle += d * doux(ecart, 45);
    plateau(c, base, sol.y, coul, t);
    etiquette(c, j.prenom, j.place, base, sol.y + 5.4, 2.9);
    if (!vif) {
      if (etape === 'combat' && f.absentJusqua) ecrit(c, String(Math.max(1, Math.ceil((f.absentJusqua - t) / 1000))), base, sol.y - 7, 7, avec(q, 0.75));
      return;
    }
    const x = bond ? l.x : base, y = l.y + b.bas * 4.6 * (bond ? 0 : 1), a = b.angle, px = x - Math.cos(a) * b.recul * 1.6, py = y - Math.sin(a) * b.recul * 1.2;
    if (bond) lueur(c, q, x, y, 12, 0.7);
    if (b.bas < 0.6 || bond) tenue(c, j.place, partie.arme(f), px, py, a, { tend: f.tendA === null ? 0 : borne((t - f.tendA) / ARMES.arc.tend, 0, 1), t });
    c.save(); c.translate(px, py); c.scale(1 + b.bas * 0.08, 1 - b.bas * 0.14); c.translate(-px, -py);
    visage(c, j.place, px, py, 11.4, { regard: [Math.cos(a), Math.sin(a)], humeur: !j.present ? 'dort' : b.mal > 0.3 ? 'oh' : '', corps: b.mal > 0.55 ? '#FFFFFF' : null });
    c.restore();
    if (t < f.protegeJusqua) neon(c, '#FFFFFF', 0.4, k => k.arc(x, y, 9 + Math.sin(t / 90) * 0.4, 0, 7), 0.6);
    if (!bond) abri(c, base, sol.y, b.bas, f.abri, f.eteint, coul, t);
    vie(c, x, y - 10.4 - (partie.arme(f) === 'arc' ? 1 : 0), f.vie / 100, q, b.mal);
  }

  function dessineViseur(c, f, t) {
    const b = corps.get(f.id), a = partie.arme(f), A = ARMES[a];
    if (!partie.enVie(f) || etape === 'fin') return;
    let cible = null;
    if (a === 'sabre' && f.coups.sabre) { let d = A.portee; for (const e of partie.f.values()) if (partie.ennemi(f, e) && partie.enVie(e)) { const l = partie.lieu(e, t), k = Math.hypot(l.x - b.x, l.y - b.y); if (k < d) { d = k; cible = l; } } }
    viseur(c, b.j.place, b.x, b.y, { nom: a, coups: f.coups[a], max: A.coups, charge: f.chargeA[a] / A.recharge, tend: f.tendA === null ? 0 : borne((t - f.tendA) / A.tend, 0, 1), cible, pale: partie.cacheA(f, t), t });
  }

  function tableau(c, t) {
    const y = 6.6 - toile.margeY * 0.8, reste = affiche(partie.duree - Math.max(0, t - (partie.debut || t))), urgent = partie.phase === 'combat' && partie.duree - (t - partie.debut) < 10000;
    if (partie.equipes) {
      c.fillStyle = 'rgba(8,5,22,.72)'; c.beginPath(); coins(c, 44, y - 4.8, 72, 9.6, 4.8); c.fill();
      CAMPS.forEach((k, i) => { ecrit(c, String(partie.totalCamp(i)), i ? 104 : 56, y + 0.3, 8, k.couleur); });
      ecrit(c, reste, 80, y + 0.2, 5, urgent ? '#FF8A80' : '#fff', { gras: 600 });
      return;
    }
    const n = partie.f.size, pas = Math.min(17, 126 / n), l = n * pas + 24, x0 = 80 - l / 2, max = Math.max(1, ...[...partie.f.values()].map(f => f.ko));
    c.fillStyle = 'rgba(8,5,22,.72)'; c.beginPath(); coins(c, x0, y - 4.8, l, 9.6, 4.8); c.fill();
    ecrit(c, reste, x0 + 11, y + 0.2, 5, urgent ? '#FF8A80' : '#fff', { gras: 600 });
    [...partie.f.values()].forEach((f, i) => { const x = x0 + 24 + i * pas; visage(c, nom(f.id).place, x + 1.6, y, 5.4, { humeur: nom(f.id).present ? '' : 'dort' }); ecrit(c, String(f.ko), x + 8, y + 0.3, 5.4, f.ko === max ? '#FFD86B' : '#fff'); });
  }

  function dessineChoix(c, t) {
    const actifs = enJeu();
    ecrit(c, file ? `${actifs[0].prenom} contre ${actifs[1].prenom}` : 'Choisis deux armes en secret', 14, 12, 7.4, '#fff', { aligne: 'left' });
    ecrit(c, String(Math.max(0, Math.ceil((choixFin - t) / 1000))), 146, 12, 7.4, '#FFD86B', { aligne: 'right' });
    lignes(c, NOMS.map(id => [id, ARMES[id]]), t);
    actifs.forEach((j, i) => {
      const x = 80 + (i - (actifs.length - 1) / 2) * 17, pret = choisis.has(j.id), saut = pret ? Math.abs(Math.sin(t / 240 + i)) * 0.8 : 0;
      if (!pret) c.globalAlpha = 0.4;
      visage(c, j.place, x, 81.4 - saut, 8, { humeur: j.present ? '' : 'dort' });
      c.globalAlpha = 1;
      ecrit(c, pret ? 'Prêt' : '…', x, 87.4, 2.8, pret ? '#fff' : 'rgba(255,255,255,.6)');
    });
  }

  function spectateurs(c, t) {
    const n = file.file.length;
    file.file.forEach((id, i) => { const j = nom(id), v = viseurs.get(id).vif, x = 80 + (i - (n - 1) / 2) * Math.min(12, 60 / n); visage(c, j.place, x, 87 + toile.margeY * 0.7 - Math.abs(Math.sin(t / 110 + i)) * v * 6, 7.4, { humeur: j.present ? (v > 0.4 ? 'oh' : '') : 'dort', regard: [Math.sin(t / 900 + i), -0.6] }); });
  }

  return {
    demarrer(s, places, o) {
      scene = s; outils = o;
      scene.className = 'arsenal';
      toile = new Toile(scene, 160, 90);
      top = panneau(scene);
      eclats = new Eclats(700);
      decor = new Decor();
      joueurs = places.filter(j => j && j.present);
      const n = joueurs.length;
      if (mode === 'equipes') joueurs = joueurs.concat(o.robots(n < 4 ? 4 - n : n % 2)); else if (n === 1) joueurs = joueurs.concat(o.robots(mode === 'duel' ? 1 : 3));
      if (mode === 'equipes') joueurs.forEach((j, i) => { j.camp = i % 2; });
      viseurs = new Map(joueurs.map(j => [j.id, { v: new Viseur(), q: null, bas: false, vif: 0 }]));
      if (mode === 'duel') file = new File(joueurs.map(j => j.id), { manche: [3, 3], mot: 'KO' });
      horloge = performance.now();
      o.son.musique(104, 'neon');
      for (const j of joueurs) o.sens(j, 'depart');
      choisir(horloge);
    },

    choix(j, ids) {
      if (etape !== 'choix' || !enJeu().includes(j)) return;
      const bons = [...new Set(ids)].filter(id => ARMES[id]).slice(0, 2);
      if (bons.length < 2) return;
      choisis.set(j.id, bons);
      outils.son.effet('recharge');
      outils.montre(j, { fond: 'joueur', titre: 'C’est noté', texte: `${ARMES[bons[0]].nom} et ${ARMES[bons[1]].nom}. Regarde la télé.`, bouge: false });
    },

    recevoir(j, geste) {
      const v = viseurs.get(j.id);
      if (!v) return;
      v.vif = Math.max(v.vif, borne(geste.force / 18, 0, 1));
      if (!geste.q) return;
      v.q = geste.q;
      v.v.ajoute(geste.q, geste.quand);
      if (!partie || !corps.has(j.id) || etape === 'choix') return;
      const b = corps.get(j.id);
      if (j.vise !== false && !v.v.baisse) { b.x = versX(v.v); b.y = versY(v.v); partie.vise(j.id, b.x, b.y); }
      if (v.v.baisse !== v.bas) { v.bas = v.v.baisse; if (etape === 'combat') partie.cache(j.id, v.bas, geste.quand); }
    },

    touche(j, { id, bas, quand }) {
      const v = viseurs.get(j.id);
      if (!v || !partie || !corps.has(j.id) || etape === 'choix') return;
      if (id === 'recentre' && bas && v.q) v.v.recentre(v.q);
      if (id === 'change' && bas && etape === 'combat' && partie.change(j.id)) { outils.son.effet('recharge'); manette(j); }
      if (id !== 'feu' || etape !== 'combat') return;
      // Ce que le joueur avait sous les yeux en appuyant : son viseur d'alors, et la télé d'alors.
      const p = j.vise === false ? corps.get(j.id) : v.v.visait(quand - DOIGT - outils.retard), vers = j.vise === false ? { x: p.x, y: p.y } : { x: versX(p), y: versY(p) };
      presse(j, bas, quand, vers);
    },

    afficher(t, ecart) {
      if (fini) return;
      horloge = t;
      if (partis(joueurs, t)) { fini = true; outils.fini(); return; }
      for (const v of viseurs.values()) v.vif *= Math.exp(-ecart / 240);
      if (etape === 'choix') {
        const actifs = enJeu(), tous = actifs.every(j => choisis.has(j.id) || !j.present);
        if (t > choixFin || (tous && t - choixDebut > (outils.rejoue || file && file.joues ? 800 : 3200))) installe(t);
        else { toile.debut(ecart); decor.dessine(toile.c, toile, t); dessineChoix(toile.c, t); return; }
      }
      if (etape === 'depart') {
        compte.suit(t);
        if (t >= compte.a) {
          // Ils visent le milieu de la télé en ce moment : c'est le centre.
          for (const [id] of corps) { const v = viseurs.get(id); if (v.q) v.v.recentre(v.q); v.bas = false; }
          partie.demarre(t);
          etape = 'combat';
          outils.son.musique(126, 'neon');
          for (const [, b] of corps) manette(b.j);
        }
      }
      if (etape === 'combat') {
        for (const r of robots) { r.joue(t); const b = corps.get(r.id); b.x = r.x; b.y = r.y; }
        for (const [id, b] of corps) if (b.j.vise === false && !b.j.robot) { // pas de gyroscope : le viseur suit l'ennemi le plus proche
          const f = partie.f.get(id); let but = null, d = 1e9;
          for (const e of partie.f.values()) if (partie.ennemi(f, e) && partie.enVie(e)) { const l = partie.lieu(e, t - 200), k = Math.hypot(l.x - b.x, l.y - b.y) + (partie.cacheA(e, t) ? 25 : 0); if (k < d) { d = k; but = l; } }
          if (but) { const k = doux(ecart, 420); b.x += (but.x - b.x) * k; b.y += (but.y - b.y) * k; partie.vise(id, b.x, b.y); }
        }
        for (const [id, b] of corps) if (!b.j.robot && !b.j.present) partie.cache(id, true, t); // parti : il reste à l'abri
        for (const f of partie.avance(t)) suites[f.type](f);
        // Un duelliste qui a perdu sa liaison plus de 8 secondes laisse la place.
        const parti = file && etape === 'combat' && [...corps.values()].find(b => !b.j.robot && !b.j.present && t - b.j.partiA > 8000);
        if (parti) { const g = [...partie.f.values()].find(f => f.id !== parti.j.id); partie.finit(g, t, []); suites.fini({ id: g.id, camp: g.camp }); }
      }
      const lent = t < lentA ? 0.14 : 1, e = ecart * lent, but = camera.but || { x: 80, y: 45, z: 1 }, k = doux(ecart, 170);
      camera.x += (but.x - camera.x) * k; camera.y += (but.y - camera.y) * k; camera.z += (but.z - camera.z) * k;
      flash *= Math.exp(-ecart / 110);
      if (etape === 'fin') tv += e; else tv = t;

      toile.debut(ecart, camera);
      const c = toile.c;
      decor.dessine(c, toile, tv);
      const vus = [...partie.f.values()].sort((a, b) => a.y - b.y);
      for (const f of vus) dessineCombattant(c, f, tv, e);
      dessineTraits(c);
      eclats.avance(e);
      eclats.dessine(c);
      if (etape === 'depart' && t < compte.a - 3000) { c.fillStyle = 'rgba(8,5,22,.66)'; c.fillRect(-60, -60, 280, 220); } // le temps de lire la règle
      else for (const f of vus) dessineViseur(c, f, t);
      pops = pops.filter(p => t - p.a < p.duree);
      for (const p of pops) { const u = (t - p.a) / p.duree; c.globalAlpha = Math.min(1, (1 - u) * 2); ecrit(c, p.texte, borne(p.x, 14, 146), p.y - 7 * (1 - (1 - u) * (1 - u)), p.taille * Math.min(1, 0.6 + u * 4), p.q || '#fff', { contour: 'rgba(8,5,22,.75)' }); c.globalAlpha = 1; }
      if (flash > 0.02) { c.fillStyle = `rgba(255,255,255,${flash * 0.6})`; c.fillRect(-60, -60, 280, 220); }
      toile.debut(0);
      if (file && file.file.length) spectateurs(c, t);
      if (etape !== 'depart') tableau(c, t);
    },

    get partie() { return etape === 'choix' ? attente : partie; },
    scores() {
      if (file) return file.scores();
      const s = [...partie.f.values()], max = Math.max(1, ...s.map(f => f.degats));
      return s.map(f => ({ id: f.id, points: Math.round(Math.min(100, (f.id === partie.gagnant && !partie.equipes ? 40 : 0) + (partie.equipes && f.camp === partie.camp ? 50 : 0) + f.ko * 5 + f.degats / max * 4 + 1)), texte: `${f.ko} KO` }));
    },
    verdict() {
      if (partie.equipes) return partie.gagnant ? `${CAMPS[partie.camp].nom} gagne !` : 'Terminé !';
      if (file) { const [un, deux] = file.scores().sort((a, b) => b.points - a.points); return deux && un.points === deux.points ? null : `${nom(un.id).prenom} gagne !`; }
      return partie.gagnant ? `${nom(partie.gagnant).prenom} gagne !` : null;
    },

    arreter() {
      fini = true;
      outils.son.silence();
      outils.voix.chut();
      scene.className = '';
      scene.textContent = '';
    },
  };
}
