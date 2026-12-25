// Le duel au sabre. Les règles sont dans partie.js, les gestes dans gestes.js, le dessin dans dessin.js.
import { PERSONNAGES } from '../../js/personnages.js';
import { Toile, Eclats, coins, ecrit, visage, borne, doux } from '../../js/toile.js';
import { panneau, partis } from '../../js/panneau.js';
import { File } from '../../js/file.js';
import { Combat, Robot, REGLAGES } from './partie.js';
import { Sabre } from './gestes.js';
import { fond, eventail, corps, anime, silhouette, SOL, FONDS } from './dessin.js';
import { creerEssai } from './essai.js';

const REGLE = 'Penche ton sabre pour parer, et abats-le d’un petit coup sec pour toucher.';
const lameSVG = (x, y, angle, couleur) => `<g transform="translate(${x} ${y}) rotate(${angle})"><path d="M0-7Q70-13 128-1 70 6 0 7Z" fill="${couleur}"/><path d="M0-4Q70-9 122-1 70 1 0 3Z" fill="#fff"/><path d="M-22 0H4" stroke="#0D0D12" stroke-width="10" stroke-linecap="round"/></g>`;
const duelliste = (place, x, sens) => `<g transform="translate(${x} 268) scale(${sens * 1.02} 1.02)"><path d="M-6-150C-40-152-62-134-92-142" fill="none" stroke="${PERSONNAGES[place].couleur}" stroke-width="15" stroke-linecap="round"/>
  <g fill="none" stroke="#0D0D12" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"><path d="M4-78 40-46 48-6H62"/><path d="M-4-78-32-44-54-6H-40"/><path d="M12-138 48-124"/></g>
  <path d="M-22-146Q8-166 38-146L20-90 54-34-50-32-16-90Z" fill="#0D0D12"/><g transform="translate(-40 -262) scale(.72)"><g fill="${PERSONNAGES[place].couleur}" stroke="${PERSONNAGES[place].couleur}" stroke-width="16" stroke-linejoin="round">${PERSONNAGES[place].corps}</g><g fill="#0D0D12" stroke="#0D0D12" stroke-width="5" stroke-linejoin="round">${PERSONNAGES[place].corps}</g><circle cx="68" cy="68" r="10" fill="#fff"/><circle cx="92" cy="68" r="10" fill="#fff"/><circle cx="71" cy="69" r="5" fill="#0D0D12"/><circle cx="95" cy="69" r="5" fill="#0D0D12"/></g></g>`;

export const fiche = {
  id: 'duel',
  nom: 'Duel au sabre',
  regle: REGLE,
  modes: [
    { id: 'duel', nom: 'Duel', texte: REGLE },
    { id: 'essai', nom: 'Essai des gestes', texte: 'Trente frappes demandées par la télé, pour voir si tes gestes sont bien compris.' },
  ],
  vignette: `<svg viewBox="0 0 720 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#FF7A45" d="M0 0H720V300H0Z"/><path fill="#FF9C55" d="M0 150H720V300H0Z"/><circle cx="360" cy="150" r="118" fill="#FFE3A3"/><path fill="#E8623A" d="M0 268V214l40-40 40 40 80 26H560l60-30 34-46 34 46 32 14v44Z"/>
    ${duelliste(0, 212, 1)}${duelliste(2, 508, -1)}${lameSVG(262, 142, -38, PERSONNAGES[0].couleur)}${lameSVG(458, 142, -142, PERSONNAGES[2].couleur)}
    <g fill="#fff"><path d="M360 40l7 24 24 7-24 7-7 24-7-24-24-7 24-7Z"/></g><path fill="#0D0D12" d="M0 264H720V300H0Z"/></svg>`,
};

export function creer() {
  let jeu = null;
  return {
    demarrer(scene, places, outils) { jeu = outils.mode === 'essai' ? creerEssai() : creerDuel(); jeu.demarrer(scene, places, outils); },
    recevoir(j, geste) { jeu.recevoir(j, geste); },
    touche(j, b) { jeu.touche(j, b); },
    afficher(t, ecart) { jeu.afficher(t, ecart); },
    get partie() { return jeu && jeu.partie; }, // pour les essais
    scores() { return jeu.scores(); },
    verdict() { return jeu.verdict(); },
    arreter() { jeu.arreter(); },
  };
}

function creerDuel() {
  let scene, outils, toile, top, eclats, joueurs, sabres, file, combat, duo, robots, fini = false, etape = '', etapeA = 0, dit = '', horloge = 0, camera, lentA = 0, flash = 0, decor = 0, compte = 0, conclu = null;
  const nom = id => joueurs.find(j => j.id === id);
  const cote = id => duo.find(b => b.j.id === id);

  function vues() {
    joueurs.forEach(j => {
      if (j.robot) return;
      const b = duo && cote(j.id);
      if (b) outils.montre(j, { fond: 'joueur', titre: etape === 'combat' ? 'En garde !' : 'Pointe la télé', texte: etape === 'combat' ? 'Lame levée : tu pares. Coup sec : tu frappes.' : 'Le haut du téléphone est la pointe de ton sabre.', bouge: false, touches: [{ id: 'recentre', nom: 'Recentrer', texte: 'en pointant la télé', petite: true }] });
      else {
        const n = file.file.indexOf(j.id), encore = file.total - file.joues;
        outils.montre(j, { fond: 'nuit', titre: n + 1 < encore ? (n === 0 ? 'Tu es le prochain' : `Dans ${n + 1} duels`) : 'Spectateur', texte: 'Secoue pour encourager !', bouge: true });
      }
    });
  }

  function passe(nouvelle, t) { etape = nouvelle; etapeA = t; dit = ''; }

  // Un nouveau duel entre ceux qui sont en tête de la file.
  function installe(t) {
    combat = new Combat(file.duo, { touches: file.pourGagner, retard: outils.retard });
    duo = file.duo.map((id, i) => corps(nom(id), i));
    robots = duo.filter(b => b.j.robot).map(b => new Robot(combat, b.j.id, { adresse: 0.35, audace: 0.35, reaction: 480 }));
    camera = { x: 80, y: 45, z: 1 };
    compte = 4;
    conclu = null;
    decor = file.joues;
    passe(file.joues ? 'annonce' : 'accueil', t);
    vues();
  }

  // Le premier texte est un conseil de sécurité : on le dit à chaque partie.
  function prepare(t) {
    const p = t - etapeA, une = (clef, texte, voix = texte) => { if (dit === clef) return; dit = clef; top.phrase(texte); if (voix) outils.voix.dis(voix, { debit: 1.05 }); };
    const regle = outils.rejoue ? 0 : 5400, conseil = etape === 'accueil' ? 3600 : 2200;
    if (p < conseil) {
      if (etape === 'accueil') une('conseil', 'Tiens bien ton téléphone, et reste à 2 mètres.');
      else une('annonce', `${duo[0].j.prenom} contre ${duo[1].j.prenom}`);
      return;
    }
    if (etape === 'accueil' && p < conseil + regle) { une('regle', REGLE); return; }
    const reste = conseil + (etape === 'accueil' ? regle : 0) + 3600 - p;
    if (reste > 3000) { une('pointe', 'Pointez la télé.'); return; }
    const n = Math.ceil(reste / 1000);
    if (n < compte && n > 0) { compte = n; outils.son.effet('bip'); if (dit !== 'pointe') une('pointe', 'Pointez la télé.', ''); }
    if (reste > 700 || combat.phase !== 'attente') return;
    // Ils pointent la télé en ce moment : c'est de là qu'on mesurera leurs gestes.
    for (const b of duo) { const s = sabres.get(b.j.id); if (s.q) { s.sabre.vise(s.q); outils.sens(b.j, 'touche'); } }
    top.phrase('');
    top.grand('En garde !');
    outils.voix.dis('En garde !', { hauteur: 0.9 });
    outils.son.effet('lame');
    combat.demarre(t + 700);
    combat.reprend = t + 1100;
    setTimeout(() => { if (!fini) { top.grand(''); outils.son.musique(100, 'duel'); } }, 1100);
    passe('combat', t);
    vues();
  }

  function etincelles(x, y, n, couleurs, fort = 1) {
    eclats.gerbe(x, y, n, 52 * fort, couleurs, { duree: 520, taille: 1.1, genre: 'trait', chute: 60, frein: 2.4 });
    eclats.gerbe(x, y, 5, 8, [couleurs[0]], { duree: 260, taille: 4 * fort, genre: 'lueur' });
  }

  const suites = {
    parade(f) {
      const d = cote(f.id), a = cote(f.contre), x = (d.base + a.base) / 2 + d.s * -4;
      etincelles(x, SOL - 24, 26, ['#FFE9A8', '#FFFFFF', '#FFB020']);
      toile.tremble(1.6);
      a.recul = 0.9; d.recul = 0.35; d.eclat = 1;
      outils.son.effet('acier');
      outils.sens(d.j, 'parade'); outils.sens(a.j, 'choc');
    },
    parfaite(f) {
      const d = cote(f.id), a = cote(f.contre), x = (d.base + a.base) / 2 + d.s * -4;
      etincelles(x, SOL - 24, 60, ['#FFFFFF', PERSONNAGES[d.j.place].couleur, '#FFE9A8'], 1.5);
      toile.tremble(3);
      a.recul = 1.8; d.eclat = 1; lentA = horloge + 620; flash = 1;
      camera.but = { x, y: SOL - 26, z: 1.5 };
      top.grand('Parade parfaite !');
      setTimeout(() => { if (!fini && etape === 'combat' && combat.phase === 'combat') top.grand(''); }, 900);
      outils.son.effet('parfaite');
      outils.sens(d.j, 'gagne'); outils.sens(a.j, 'choc');
    },
    croise() {
      etincelles(80, SOL - 25, 40, ['#FFFFFF', '#FFE9A8', '#FFB020'], 1.2);
      toile.tremble(2.4);
      for (const b of duo) { b.recul = 1.1; outils.sens(b.j, 'choc'); }
      top.phrase('Les lames se croisent !');
      setTimeout(() => { if (!fini && etape === 'combat' && combat.phase === 'combat') top.phrase(''); }, 1100);
      outils.son.effet('acier');
    },
    touche(f) {
      top.grand('');
      const g = cote(f.id), d = cote(f.contre);
      d.ko = 1; g.eclat = 1;
      eclats.gerbe(d.base, SOL - 22, 46, 48, [PERSONNAGES[g.j.place].couleur, '#FFFFFF', FONDS[decor % FONDS.length][2]], { duree: 900, taille: 1.7, genre: 'carre', chute: 40, angle: g.s > 0 ? 0 : Math.PI, ouverture: 2.2 });
      etincelles(d.base, SOL - 22, 14, ['#FFFFFF'], 1.2);
      toile.tremble(f.dernier ? 4.5 : 2.6);
      flash = f.dernier ? 1 : 0.5;
      lentA = horloge + (f.dernier ? 2100 : 350);
      outils.son.effet('impact');
      outils.sens(d.j, 'touche-recue'); outils.sens(g.j, 'parade');
      if (f.dernier) return;
      top.phrase(f.brisee ? `${d.j.prenom} n’avait plus de souffle !` : `Touche de ${g.j.prenom} !`);
    },
    engarde() { duo.forEach(b => { b.ko = 0; }); top.phrase(''); outils.son.effet('lame'); },
    decisive() { top.phrase('Égalité : la prochaine touche décide !'); outils.voix.dis('La prochaine touche décide !'); outils.son.musique(132, 'duel'); setTimeout(() => { if (!fini) top.phrase(''); }, 2200); },
    fini(f) { finDuDuel(f.id); },
  };

  function finDuDuel(gagnant) {
    const g = cote(gagnant), d = duo.find(b => b !== g);
    conclu = gagnant;
    d.ko = 1;
    outils.son.silence();
    outils.son.effet('ralenti');
    camera.but = { x: (g.base + d.base) / 2, y: SOL - 28, z: 1.5 };
    passe('fin', horloge);
    setTimeout(() => {
      if (fini) return;
      g.salut = 1;
      camera.but = { x: g.base, y: SOL - 26, z: 1.35 };
      top.phrase(`${g.j.prenom} gagne le duel !`);
      outils.voix.dis(`${g.j.prenom} gagne le duel !`);
      outils.son.effet('gagne');
      outils.sens(g.j, 'gagne');
    }, 1700);
    setTimeout(() => {
      if (fini) return;
      top.phrase('');
      if (file.suivant(gagnant, [...combat.f.values()].map(f => [f.id, f.touches]))) installe(performance.now()); else outils.fini();
    }, 4700);
  }

  function action(b, a, t) {
    if (!a) return;
    if (a.garde) { combat.garde(b.j.id, a.garde, t); b.garde = a.garde; }
    if (a.frappe) { combat.garde(b.j.id, null, t); combat.garde(b.j.id, 'haut', t + 300); b.garde = 'haut'; frappe(b, a.frappe, t); }
  }

  function frappe(b, c, quand) {
    const r = combat.frappe(b.j.id, c, quand);
    if (r === 'frappe' || r === 'feinte') { outils.son.effet('lame'); outils.sens(b.j, 'touche'); }
    if (r === 'feinte') b.feinteA = horloge;
    if (r === 'essouffle') { b.videA = horloge; outils.son.effet('vide'); outils.sens(b.j, 'choc'); }
  }

  // --- Le dessin ---

  function barres(c) {
    duo.forEach((b, i) => {
      const f = combat.f.get(b.j.id), q = PERSONNAGES[b.j.place], x = i ? 154 + toile.margeX * 0.6 : 6 - toile.margeX * 0.6, s = i ? -1 : 1, y = 7 - toile.margeY * 0.6;
      visage(c, b.j.place, x + s * 4, y + 1.6, 8.4, { humeur: b.j.present ? '' : 'dort' });
      ecrit(c, b.j.prenom, x + s * 10, y - 0.6, 4.6, '#fff', { aligne: i ? 'right' : 'left' });
      for (let k = 0; k < combat.but; k++) { c.fillStyle = k < f.touches ? '#fff' : 'rgba(13,13,18,.28)'; c.beginPath(); c.arc(x + s * (11.4 + k * 4.4), y + 4.8, 1.6, 0, 7); c.fill(); }
      // Le souffle : quand la barre est vide, la frappe ne part pas.
      const l = 38, k = borne(f.souffle, 0, 1), bas = f.souffle < REGLAGES.souffleFrappe;
      c.fillStyle = 'rgba(13,13,18,.34)'; c.beginPath(); coins(c, i ? x - l : x, y + 9, l, 2.4, 1.2); c.fill();
      if (k > 0.03) { c.fillStyle = bas ? (Math.floor(horloge / 140) % 2 ? '#D3202F' : '#fff') : q.couleur; c.strokeStyle = '#fff'; c.lineWidth = 0.35; c.beginPath(); coins(c, i ? x - l * k : x, y + 9, l * k, 2.4, Math.min(1.2, l * k / 2)); c.fill(); c.stroke(); }
      if (horloge - (b.videA || -9999) < 900) ecrit(c, 'À bout de souffle', i ? x : x, y + 14.6, 3.2, '#fff', { aligne: i ? 'right' : 'left' });
    });
    const reste = REGLAGES.duree - Math.max(0, horloge - (combat.depart || horloge));
    if (etape === 'combat' && reste < 15000 && reste > 0) ecrit(c, String(Math.ceil(reste / 1000)), 80, 9 - toile.margeY * 0.6, 9, '#fff');
  }

  function spectateurs(c, t) {
    const n = file.file.length;
    file.file.forEach((id, i) => {
      const j = nom(id), x = 80 + (i - (n - 1) / 2) * Math.min(18, 120 / n), v = sabres.get(id).vif;
      visage(c, j.place, x, 86 + toile.margeY * 0.7 - Math.abs(Math.sin(t / 110 + i)) * v * 7, 9, { humeur: !j.present ? 'dort' : v > 0.4 ? 'oh' : '', regard: [Math.sin(t / 900 + i), -0.6] });
      if (i === 0) ecrit(c, 'Prochain', x, 79 + toile.margeY * 0.7 - v * 5, 2.6, 'rgba(255,255,255,.85)');
    });
  }

  return {
    demarrer(s, places, o) {
      scene = s; outils = o;
      scene.className = 'duel';
      toile = new Toile(scene, 160, 90);
      top = panneau(scene);
      eclats = new Eclats(420);
      joueurs = places.filter(j => j && j.present);
      if (joueurs.length === 1) joueurs = joueurs.concat(o.robots(1));
      sabres = new Map(joueurs.map(j => [j.id, { sabre: new Sabre(), q: null, vif: 0 }]));
      file = new File(joueurs.map(j => j.id));
      horloge = performance.now();
      installe(horloge);
      for (const j of joueurs) outils.sens(j, 'depart');
    },

    recevoir(j, geste) {
      const s = sabres.get(j.id);
      if (!s) return;
      s.vif = Math.max(s.vif, borne(geste.force / 18, 0, 1));
      if (!geste.q) return;
      s.q = geste.q;
      const b = cote(j.id);
      if (!b) return;
      for (const f of s.sabre.ajoute(geste.q, geste.quand)) {
        if (f.type === 'garde') { combat.garde(j.id, f.cote, f.quand); b.garde = f.cote; } else { s.sabre.recale(geste.q); frappe(b, f.cote, f.quand); }
      }
      b.pose = s.sabre.pose;
    },

    touche(j, { id, bas }) {
      const s = sabres.get(j.id);
      if (s && id === 'recentre' && bas && s.q) s.sabre.vise(s.q);
    },

    afficher(t, ecart) {
      if (fini) return;
      horloge = t;
      if (partis(joueurs, t)) { fini = true; outils.fini(); return; }
      if (etape === 'accueil' || etape === 'annonce') prepare(t);
      if (etape === 'combat') {
        for (const r of robots) action(cote(r.id), r.joue(t), t);
        for (const f of combat.avance(t)) if (!conclu) suites[f.type](f);
        // Un combattant qui a perdu sa liaison plus de 8 secondes laisse la place.
        const parti = duo.find(b => !b.j.robot && !b.j.present && t - b.j.partiA > 8000);
        if (parti && !conclu) { combat.phase = 'fini'; finDuDuel(duo.find(b => b !== parti).j.id); }
      }
      const lent = t < lentA ? 0.16 : 1, e = ecart * lent;
      const v = camera.but && (t < lentA || etape === 'fin') ? camera.but : { x: 80, y: 45, z: 1 }, k = doux(ecart, t < lentA ? 110 : 240);
      camera.x += (v.x - camera.x) * k; camera.y += (v.y - camera.y) * k; camera.z += (v.z - camera.z) * k;
      flash *= Math.exp(-ecart / 130);
      for (const s of sabres.values()) s.vif *= Math.exp(-ecart / 240);

      toile.debut(ecart, camera);
      const c = toile.c;
      fond(c, toile, decor, t);
      for (const b of duo) {
        const f = combat.f.get(b.j.id), a = f.attaque, u = a ? borne((t - a.quand) / (a.impact + combat.retard - a.quand), 0, 1) : null;
        anime(b, e, { garde: b.garde || 'haut', coup: a ? a.cote : null, u, sonne: etape === 'combat' && combat.t < f.sonneJusqua && !a, essouffle: f.souffle < REGLAGES.souffleFrappe });
      }
      // Celui qui frappe passe devant.
      const ordre = duo.slice().sort((a, b) => (combat.f.get(a.j.id).attaque ? 1 : 0) - (combat.f.get(b.j.id).attaque ? 1 : 0));
      for (const b of ordre) silhouette(c, b, t, { dort: !b.j.present });
      eclats.avance(e);
      eclats.dessine(c);
      if (etape === 'combat') for (const b of duo) {
        const autre = duo.find(x => x !== b), a = combat.f.get(autre.j.id).attaque, u = a ? borne((t - a.quand) / (a.impact - a.quand), 0, 1) : 0;
        b.eclat = Math.max(0, (b.eclat || 0) - ecart / 380);
        const garde = combat.gardeA(combat.f.get(b.j.id), t).cote;
        eventail(c, b.base - b.s * 5, SOL - 42, 8.2, b.j.place, garde, a ? a.cote : null, u, b.eclat);
      }
      if (flash > 0.02) { c.fillStyle = `rgba(255,255,255,${flash * 0.55})`; c.fillRect(-60, -60, 280, 220); }
      // Le tableau et le public ne bougent pas avec la caméra.
      toile.debut(0);
      if (file.file.length) spectateurs(c, t);
      barres(c);
    },

    get partie() { return combat; },
    scores() { return file.scores(); },
    verdict() { const [un, deux] = file.scores().sort((a, b) => b.points - a.points); return deux && un.points === deux.points ? null : `${nom(un.id).prenom} gagne !`; },

    arreter() {
      fini = true;
      outils.son.silence();
      outils.voix.chut();
      scene.className = '';
      scene.textContent = '';
    },
  };
}
