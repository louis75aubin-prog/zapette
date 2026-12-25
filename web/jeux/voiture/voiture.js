// La course de voitures : trois tours d'un petit circuit vu du ciel. Les règles sont dans partie.js.
import { PERSONNAGES } from '../../js/personnages.js';
import { Volant } from '../../js/orientation.js';
import { Toile, Eclats, calque, coins, lueur, visage, etiquette, ecrit, avec, borne, doux, TAU } from '../../js/toile.js';
import { panneau, depart, partis } from '../../js/panneau.js';
import { Partie, Robot, CIRCUITS, REGLAGES } from './partie.js';

const REGLE = 'Penche ton téléphone pour tourner, et boucle trois tours avant les autres.';
const svgVoiture = (place, x, y, angle, s) => {
  const p = PERSONNAGES[place];
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})"><g fill="#22252E"><rect x="-34" y="-36" width="20" height="10" rx="4"/><rect x="14" y="-36" width="20" height="10" rx="4"/><rect x="-34" y="26" width="20" height="10" rx="4"/><rect x="14" y="26" width="20" height="10" rx="4"/></g>
    <rect x="-46" y="-30" width="92" height="60" rx="20" fill="${p.couleur}"/><rect x="28" y="-22" width="12" height="44" rx="6" fill="#fff" opacity=".85"/><g transform="rotate(${-angle}) translate(-30 -31) scale(.44)" fill="#fff" stroke="#fff" stroke-width="9" stroke-linejoin="round">${p.corps}</g>
    <g transform="rotate(${-angle})"><circle cx="-6" cy="-2" r="3.6" fill="#1D1D1F"/><circle cx="6" cy="-2" r="3.6" fill="#1D1D1F"/></g></g>`;
};

export const fiche = {
  id: 'voiture',
  nom: 'Course de voitures',
  regle: REGLE,
  modes: CIRCUITS.map((c, i) => ({ id: String(i), nom: c.nom, texte: REGLE })),
  vignette: `<svg viewBox="0 0 720 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#F3DDA8" d="M0 0H720V300H0Z"/><path fill="#41BBEA" d="M560 0H720V300H640Q560 220 610 130 640 60 560 0Z"/><path fill="none" stroke="#fff" stroke-width="8" d="M560 0q80 60 50 130-50 90 30 170" opacity=".8"/>
    <path d="M-40 210C120 280 210 250 290 170S470 40 760 120" fill="none" stroke="#fff" stroke-width="152"/><path d="M-40 210C120 280 210 250 290 170S470 40 760 120" fill="none" stroke="#E5484D" stroke-width="152" stroke-dasharray="26 26"/>
    <path d="M-40 210C120 280 210 250 290 170S470 40 760 120" fill="none" stroke="#59616E" stroke-width="130"/><path d="M-40 210C120 280 210 250 290 170S470 40 760 120" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="28 26" opacity=".7"/>
    <g fill="#2E9E5B"><circle cx="90" cy="62" r="34"/><circle cx="126" cy="84" r="24"/><circle cx="520" cy="246" r="30"/></g>
    ${svgVoiture(1, 182, 236, -16, 1)}${svgVoiture(2, 316, 118, -40, 1)}${svgVoiture(0, 474, 104, -8, 1.06)}</svg>`,
};

const HAUT = 10; // la bande du classement, au-dessus du circuit
const DECORS = [
  { sol: '#F3DDA8', bord: '#E8CB87', route: '#59616E', mer: '#41BBEA', semis: ['palmier', 'palmier', 'parasol'], nuit: false },
  { sol: '#79C567', bord: '#5FB04F', route: '#5B6069', semis: ['sapin', 'sapin', 'arbre', 'rocher'], nuit: false },
  { sol: '#1D2242', bord: '#2A3060', route: '#3A4058', semis: ['immeuble', 'immeuble', 'lampadaire'], nuit: true },
];
const OBJETS = { turbo: { nom: 'Turbo', texte: 'Fonce !', couleur: '#FFB020' }, huile: { nom: 'Huile', texte: 'Pour ceux de derrière', couleur: '#7A6BFF' }, onde: { nom: 'Onde de choc', texte: 'Quand ils sont tout près', couleur: '#7CF7FF' } };

export function creer() {
  let scene, outils, toile, top, p, partie, decor, pilotes = [], robots = [], fond = null, traces = null, eclats, ondes = [], fini = false, horloge = 0, dernierTour = false, chocA = 0;
  const pilote = id => pilotes.find(e => e.j.id === id);

  function vue(e) {
    const o = OBJETS[e.v.objet];
    outils.montre(e.j, { fond: 'joueur', titre: 'Penche', texte: 'Tiens-le comme un volant.', bouge: false, touches: [{ id: 'objet', nom: o ? o.nom : 'Rien', texte: o ? o.texte : 'Roule sur une boîte', eteinte: !o }] });
  }

  function toupie(id) {
    const e = pilote(id);
    outils.son.effet('glisse');
    outils.sens(e.j, 'choc');
    eclats.gerbe(e.v.x, e.v.y, 10, 12, ['rgba(255,255,255,.75)'], { duree: 700, taille: 1.3, genre: 'fumee' });
  }

  function utilise(e, r) {
    if (!r) return;
    vue(e);
    if (r.type === 'turbo') { outils.son.effet('turbo'); outils.sens(e.j, 'turbo'); }
    if (r.type === 'huile') { outils.son.effet('lance'); outils.sens(e.j, 'touche'); }
    if (r.type === 'onde') {
      ondes.push({ e, t: horloge });
      outils.son.effet('onde');
      outils.sens(e.j, 'turbo');
      toile.tremble(1.4);
      r.touches.forEach(toupie);
    }
  }

  const suites = {
    boite(f) { eclats.gerbe(f.x, f.y, 12, 18, ['#FF453A', '#FFCC00', '#34C759', '#0A84FF'], { duree: 520, taille: 1, genre: 'carre' }); outils.son.effet('etoile'); },
    objet(f) { const e = pilote(f.id); vue(e); outils.sens(e.j, 'touche'); },
    fleche(f) { outils.son.effet('turbo'); outils.sens(pilote(f.id).j, 'turbo'); },
    glisse(f) { toupie(f.id); },
    pousse(f) {
      eclats.gerbe(f.x, f.y, 8, 24, ['#FFF3C4', '#FFB020'], { duree: 320, taille: 0.9, genre: 'trait' });
      if (horloge - chocA < 260) return;
      chocA = horloge;
      outils.son.effet('choc');
      f.ids.forEach(id => outils.sens(pilote(id).j, 'choc'));
    },
    tour(f) {
      const e = pilote(f.id), dernier = f.tour === REGLAGES.tours - 1;
      e.saut = horloge;
      outils.sens(e.j, 'tour');
      if (!dernier || dernierTour) return;
      dernierTour = true;
      outils.son.effet('tour');
      outils.son.musique(168, 'course');
      top.phrase('Dernier tour !', 'haut');
      outils.voix.dis('Dernier tour !', { hauteur: 1.1, debit: 1.1 });
      setTimeout(() => { if (partie.phase === 'course' && !partie.ordre.length) top.phrase(''); }, 1500);
    },
    arrivee(f) {
      const e = pilote(f.id);
      e.saut = horloge;
      outils.sens(e.j, f.rang === 1 ? 'gagne' : 'tour');
      if (f.rang > 1) { outils.son.effet('tour'); return; }
      const d = partie.route[0];
      eclats.gerbe(d.x, d.y, 90, 46, PERSONNAGES.map(q => q.couleur), { duree: 2600, taille: 1.7, genre: 'carre' });
      outils.son.silence();
      outils.son.effet('gagne');
      top.phrase(e.j.prenom + ' gagne la course !', 'haut');
      setTimeout(() => { if (!fini) { outils.voix.dis(e.j.prenom + ' gagne la course !', { hauteur: 1.1 }); } }, 200);
      setTimeout(() => { if (!fini && partie.phase === 'course') { top.phrase(''); outils.son.musique(168, 'course'); } }, 2600);
    },
    fini() {
      outils.son.silence();
      if (!partie.ordre.length) { top.phrase('Temps écoulé !', 'haut'); outils.son.effet('gagne'); }
      setTimeout(() => { if (!fini) outils.fini(); }, 2200);
    },
  };

  // --- Le circuit, peint une seule fois ---

  function peintFond(c) {
    let g = 11; // toujours le même décor pour un circuit donné
    const h = () => (g = (g * 16807) % 2147483647) / 2147483647, mx = toile.margeX, my = toile.margeY, l = 160 + 2 * mx, ht = 100 + 2 * my;
    c.translate(mx, my + HAUT);
    c.fillStyle = decor.sol; c.fillRect(-mx, -my - HAUT, l, ht);
    c.fillStyle = decor.bord;
    for (let i = 0; i < 260; i++) { c.beginPath(); c.arc(h() * l - mx, h() * ht - my - HAUT, 0.3 + h() * 0.5, 0, TAU); c.fill(); }
    const chemin = () => { c.beginPath(); partie.route.forEach((r, i) => c[i ? 'lineTo' : 'moveTo'](r.x, r.y)); c.closePath(); };
    const juste = (plein, vide) => { const n = Math.round(partie.longueur / (plein + vide)), k = partie.longueur / n / (plein + vide); c.setLineDash([plein * k, vide * k]); }; // des tirets qui bouclent
    const libre = (x, y, d) => partie.route.every(r => Math.hypot(r.x - x, r.y - y) > d);
    if (decor.mer) {
      // Un lagon au milieu, là où il n'y a pas de route, et la mer dans le coin.
      for (const [x, y, rx, ry] of [[164, 92, 26, 20], [40, 44, 10, 14], [106, 62, 17, 5]]) {
        for (const [k, coul] of [[1.12, '#FFF3D0'], [1, '#8FDDF5'], [0.88, decor.mer]]) { c.fillStyle = coul; c.beginPath(); c.ellipse(x, y, rx * k, ry * k, 0, 0, TAU); c.fill(); }
      }
    }
    c.lineJoin = c.lineCap = 'round';
    // La paille, le bas-côté, les vibreurs, puis la route.
    const R = REGLAGES.demi;
    chemin(); c.strokeStyle = decor.nuit ? '#4B55A8' : '#C99B4A'; c.lineWidth = 2 * (R + 6.6); c.stroke();
    c.lineCap = 'butt'; chemin(); c.strokeStyle = decor.nuit ? '#6F7BE0' : '#E9C46F'; c.lineWidth = 2 * (R + 6.2); c.stroke();
    chemin(); c.strokeStyle = decor.bord; c.lineWidth = 2 * (R + 4.7); c.stroke();
    c.strokeStyle = decor.nuit ? '#4B55A8' : '#C99B4A'; c.lineWidth = 0.5;
    for (let i = 0; i < partie.longueur; i += 3) for (const s of [-1, 1]) { // les bottes, une par une
      const r = partie.route[i], x = -Math.sin(r.a) * s, y = Math.cos(r.a) * s, d = R + 4.8;
      if (libre(r.x + x * (d + 0.6), r.y + y * (d + 0.6), d)) { c.beginPath(); c.moveTo(r.x + x * d, r.y + y * d); c.lineTo(r.x + x * (d + 1.4), r.y + y * (d + 1.4)); c.stroke(); }
    }
    chemin(); c.strokeStyle = '#fff'; c.lineWidth = 2 * R + 2; c.stroke();
    juste(3, 3); chemin(); c.strokeStyle = decor.nuit ? '#FF4F9A' : '#E5484D'; c.stroke(); c.setLineDash([]);
    chemin(); c.strokeStyle = decor.route; c.lineWidth = 2 * R; c.stroke();
    juste(2.6, 3.4); chemin(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 0.4; c.stroke(); c.setLineDash([]);
    // La ligne de départ, en damier.
    const d = partie.route[0];
    c.save(); c.translate(d.x, d.y); c.rotate(d.a);
    for (let i = 0; i < 2; i++) for (let k = 0; k < 10; k++) { c.fillStyle = (i + k) % 2 ? '#fff' : '#17181C'; c.fillRect(-1.45 + i * 1.45, -R + k * R / 5, 1.45, R / 5); }
    c.restore();
    for (const f of partie.fleches) {
      c.save(); c.translate(f.x, f.y); c.rotate(f.a);
      c.fillStyle = 'rgba(255,176,32,.28)'; c.beginPath(); coins(c, -3, -2.6, 6, 5.2, 1); c.fill();
      c.strokeStyle = '#FFB020'; c.lineWidth = 0.8; c.lineCap = 'round'; for (const dx of [-1.6, 0, 1.6]) { c.beginPath(); c.moveTo(dx - 0.7, -1.7); c.lineTo(dx + 0.7, 0); c.lineTo(dx - 0.7, 1.7); c.stroke(); }
      c.restore();
    }
    // Le décor, là où il ne gêne pas.
    const poses = [];
    for (let i = 0; i < 900 && poses.length < 46; i++) {
      const x = h() * l - mx, y = h() * (90 + my) + 3, genre = decor.semis[Math.floor(h() * decor.semis.length)], r = genre === 'immeuble' ? 4.6 : 3.2;
      if (!libre(x, y, REGLAGES.demi + 6.4 + r) || poses.some(q => Math.hypot(q.x - x, q.y - y) < r + q.r)) continue;
      if (decor.mer && ((x - 164) ** 2 / 676 + (y - 92) ** 2 / 400 < 1.4 || (x - 40) ** 2 / 121 + (y - 44) ** 2 / 225 < 1.5 || (x - 106) ** 2 / 361 + (y - 62) ** 2 / 36 < 1.7)) continue;
      poses.push({ x, y, r, genre, h: h() });
    }
    poses.sort((a, b) => a.y - b.y).forEach(o => objetDecor(c, o));
  }

  function objetDecor(c, o) {
    const { x, y, r } = o, rond = (dx, dy, k, coul) => { c.fillStyle = coul; c.beginPath(); c.arc(x + dx, y + dy, k, 0, TAU); c.fill(); };
    c.fillStyle = 'rgba(0,0,0,.16)';
    if (o.genre !== 'immeuble') { c.beginPath(); c.ellipse(x + 0.9, y + 1.1, r * 0.9, r * 0.7, 0, 0, TAU); c.fill(); }
    if (o.genre === 'palmier') {
      c.strokeStyle = '#A8733E'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(x + 0.8, y + 2); c.lineTo(x, y); c.stroke();
      for (let i = 0; i < 7; i++) { const a = o.h * 6 + i * TAU / 7; c.fillStyle = i % 2 ? '#2E9E5B' : '#3DB56C'; c.beginPath(); c.ellipse(x + Math.cos(a) * 1.7, y + Math.sin(a) * 1.7, 1.9, 0.62, a, 0, TAU); c.fill(); }
      rond(0, 0, 0.5, '#8A5A2E');
    } else if (o.genre === 'parasol') {
      const coul = ['#FF6B5E', '#0A84FF', '#FF7AB8'][Math.floor(o.h * 3)];
      for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff' : coul; c.beginPath(); c.moveTo(x, y); c.arc(x, y, 2.4, i * TAU / 8, (i + 1) * TAU / 8); c.fill(); }
    } else if (o.genre === 'sapin') {
      for (const [k, coul] of [[3, '#23703F'], [2.1, '#2E8A50'], [1.1, '#43A565']]) { c.fillStyle = coul; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + o.h, d = i % 2 ? k * 0.72 : k; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); } c.fill(); }
    } else if (o.genre === 'arbre') { rond(0, 0, 2.7, '#3C9A4C'); rond(-0.7, -0.7, 1.7, '#58B665'); rond(1.1, 0.5, 1, '#4BA85A'); } else if (o.genre === 'rocher') { rond(0, 0, 1.7, '#8D949E'); rond(-0.4, -0.4, 1.1, '#A9B0B9'); } else if (o.genre === 'lampadaire') { lueur(c, '#FFD98A', x, y, 7, 0.5); rond(0, 0, 0.7, '#FFF3D0'); } else {
      const l = 5 + o.h * 2.4, k = 4.6 + (o.h * 7 % 1) * 2.4, coul = ['#38407A', '#46366F', '#2C4A78'][Math.floor(o.h * 3)];
      c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x - l / 2 + 1, y - k / 2 + 1.2, l, k);
      c.fillStyle = coul; c.fillRect(x - l / 2, y - k / 2, l, k);
      for (let i = 0; i < 4; i++) for (let n = 0; n < 3; n++) { c.fillStyle = (Math.sin(i * 12.9 + n * 78.2 + o.h * 40) * 43758.5 % 1 + 1) % 1 > 0.45 ? '#FFD98A' : 'rgba(255,255,255,.1)'; c.fillRect(x - l / 2 + 0.7 + i * (l - 1.1) / 4, y - k / 2 + 0.7 + n * (k - 1) / 3, 0.8, 0.8); }
    }
  }

  // --- Ce qui bouge ---

  function voiture(c, e, t) {
    const v = e.v, q = PERSONNAGES[e.j.place], court = partie.phase === 'course', reste = court ? (t - partie.t) / 1000 : 0, sonne = court && partie.t < v.toupieJusqua, turbo = court && partie.t < v.turboJusqua;
    const x = e.x = v.x + Math.cos(v.a) * v.v * reste, y = e.y = v.y + Math.sin(v.a) * v.v * reste;
    const a = v.a + (sonne ? (1 - (v.toupieJusqua - partie.t) / REGLAGES.toupie) * TAU * 2 : 0), saut = Math.max(0, 1 - (t - e.saut) / 420);
    if (decor.nuit && !sonne) lueur(c, '#FFE9B0', x + Math.cos(a) * 7, y + Math.sin(a) * 7, 8, 0.55);
    if (turbo) lueur(c, '#FFB020', x - Math.cos(a) * 4, y - Math.sin(a) * 4, 5, 0.9);
    c.save();
    c.translate(x, y);
    const taille = 1.18 + Math.sin(saut * Math.PI) * 0.35;
    c.scale(taille, taille);
    if (court && partie.t < v.abriJusqua && !sonne && Math.floor(t / 90) % 2) c.globalAlpha = 0.5;
    c.rotate(a);
    c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); coins(c, -3.1, -1.7, 6.6, 4.2, 1.4); c.fill();
    if (turbo) { c.fillStyle = '#FFF3C4'; c.beginPath(); c.moveTo(-3, -1); c.lineTo(-5.5 - Math.random() * 2, 0); c.lineTo(-3, 1); c.fill(); }
    c.fillStyle = '#17181C';
    for (const [rx, ry, av] of [[-1.9, -2, 0], [-1.9, 2, 0], [1.8, -2, 1], [1.8, 2, 1]]) { c.save(); c.translate(rx, ry); if (av) c.rotate(v.roue * 0.45); c.fillRect(-0.85, -0.4, 1.7, 0.8); c.restore(); }
    c.fillStyle = q.couleur; c.strokeStyle = '#fff'; c.lineWidth = 0.35; c.beginPath(); coins(c, -3.3, -1.85, 6.6, 3.7, 1.35); c.fill(); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); coins(c, 1.7, -1.3, 0.8, 2.6, 0.4); c.fill();
    c.fillStyle = q.ombre; c.fillRect(-3.5, -1.5, 0.7, 3);
    c.rotate(-a);
    visage(c, e.j.place, 0, -0.2, 3.5, { corps: '#fff', humeur: sonne ? 'oh' : e.j.present ? '' : 'dort', regard: [Math.cos(a), Math.sin(a)] });
    c.restore();
    // Les traces de pneus restent sur la route jusqu'à la fin.
    if (court && traces && (sonne || Math.abs(v.roue) > 0.82) && v.v > 16 && !v.herbe) {
      const k = traces.c;
      k.strokeStyle = 'rgba(15,16,22,.17)'; k.lineWidth = 0.55;
      for (const c0 of [-1.6, 1.6]) { const px = v.x - Math.cos(a) * 1.9 - Math.sin(a) * c0, py = v.y - Math.sin(a) * 1.9 + Math.cos(a) * c0, avant = e['pneu' + c0]; if (avant && Math.hypot(avant[0] - px, avant[1] - py) < 4) { k.beginPath(); k.moveTo(avant[0], avant[1]); k.lineTo(px, py); k.stroke(); } e['pneu' + c0] = [px, py]; }
    } else e['pneu-1.6'] = e['pneu1.6'] = null;
    if (court && v.herbe && Math.random() < 0.35) eclats.ajoute(x - Math.cos(a) * 3, y - Math.sin(a) * 3, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, 500, 1.1, decor.nuit ? 'rgba(130,140,220,.5)' : 'rgba(190,150,90,.6)', 'fumee', 0, 2);
  }

  function boite(c, b, t) {
    if (partie.t !== null && partie.t - b.priseA < REGLAGES.boite) return;
    const k = Math.min(1, partie.t === null ? 1 : (partie.t - b.priseA - REGLAGES.boite) / 250), s = 1.9 * k * (1 + Math.sin(t / 260 + b.x) * 0.07);
    c.save();
    c.translate(b.x, b.y);
    lueur(c, '#FFFFFF', 0, 0, 4.4, 0.35);
    c.rotate(Math.sin(t / 700 + b.y) * 0.25);
    c.fillStyle = ['#FF453A', '#0A84FF', '#34C759', '#FF9230'][Math.floor(t / 420 + b.x) % 4]; c.strokeStyle = '#fff'; c.lineWidth = 0.4;
    c.beginPath(); coins(c, -s, -s, s * 2, s * 2, 0.7); c.fill(); c.stroke();
    ecrit(c, '?', 0, 0.12, s * 1.6, '#fff');
    c.restore();
  }

  function flaque(c, f) {
    const age = partie.t - f.poseeA, k = Math.min(1, age / 180) * Math.min(1, (14000 - age) / 700);
    c.save(); c.translate(f.x, f.y); c.scale(k, k);
    c.fillStyle = '#17142A'; c.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, d = 2.5 + 0.55 * Math.sin(a * 3 + f.x); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d * 0.85); } c.fill();
    c.strokeStyle = '#8E7BFF'; c.lineWidth = 0.35; c.beginPath(); c.arc(-0.4, -0.3, 1.4, 3.4, 5.2); c.stroke();
    c.strokeStyle = '#7CF7FF'; c.beginPath(); c.arc(-0.4, -0.3, 0.9, 3.4, 5.2); c.stroke();
    c.restore();
  }

  // Le classement, sur une ligne en haut : chacun glisse à sa nouvelle place quand il est doublé.
  function tableau(c, ecart) {
    const ordre = partie.classement(), pas = Math.min(17, 128 / ordre.length), t0 = partie.phase === 'attente';
    c.fillStyle = 'rgba(12,14,30,.62)'; c.beginPath(); coins(c, 4, -HAUT + 1.2 - toile.margeY * 0.5, 152, 8, 4); c.fill();
    const y = -HAUT + 5.2 - toile.margeY * 0.5, tour = Math.min(REGLAGES.tours, Math.max(1, ordre[0].tour + 1));
    ecrit(c, `Tour ${tour}/${REGLAGES.tours}`, 9, y + 0.1, 4, '#fff', { aligne: 'left' });
    ordre.forEach((v, i) => {
      const e = pilote(v.id), but = 34 + i * pas;
      e.colonne = e.colonne === null ? but : e.colonne + (but - e.colonne) * doux(ecart, 110);
      ecrit(c, String(i + 1), e.colonne, y + 0.1, 3.2, t0 ? 'rgba(255,255,255,.4)' : i === 0 ? '#FFD84D' : 'rgba(255,255,255,.75)', { aligne: 'right' });
      visage(c, e.j.place, e.colonne + 3.6, y, 5.2, { humeur: e.j.present ? '' : 'dort' });
      const o = OBJETS[v.objet];
      if (o && pas > 13) { c.fillStyle = o.couleur; c.beginPath(); c.arc(e.colonne + 8.6, y, 1.3, 0, TAU); c.fill(); }
    });
  }

  return {
    demarrer(s, places, o) {
      scene = s; outils = o;
      scene.className = 'voiture';
      const n = Number(o.mode) || 0;
      decor = DECORS[n];
      toile = new Toile(scene, 160, 90 + HAUT);
      top = panneau(scene);
      eclats = new Eclats(360);
      const joueurs = places.filter(j => j && j.present);
      if (joueurs.length === 1) joueurs.push(...o.robots(3)); // seul, on court contre des robots
      partie = new Partie(joueurs.map(j => j.id), { circuit: n });
      pilotes = joueurs.map(j => ({ j, v: partie.voitures.get(j.id), volant: new Volant(), saut: -1e9, colonne: null, x: 0, y: 0 }));
      robots = pilotes.filter(e => e.j.robot).map((e, i) => new Robot(partie, e.j.id, 0.25 + i * 0.22));
      const t = horloge = performance.now();
      p = depart(top, o, fiche.regle, t, o.rejoue ? 1200 : 0);
      if (o.rejoue) top.phrase('Penche pour essayer.', '');
      for (const e of pilotes) { vue(e); outils.sens(e.j, 'depart'); }
    },

    recevoir(j, geste) {
      const e = pilote(j.id);
      if (!e || !geste.q) return;
      if (partie.phase === 'attente') e.volant.repere(geste.q);
      partie.incline(j.id, e.volant.lit(geste.q, geste.quand));
    },

    touche(j, { id, bas }) {
      const e = pilote(j.id);
      if (e && id === 'objet' && bas) utilise(e, partie.objet(j.id));
    },

    afficher(t, ecart) {
      if (fini) return;
      horloge = t;
      p.suit(t);
      if (partie.phase === 'attente') {
        for (const e of pilotes) e.v.roue += (borne(e.v.angle / REGLAGES.plein, -1, 1) - e.v.roue) * doux(ecart, 60);
        if (t >= p.a) { partie.demarre(t); outils.son.musique(146, 'course'); }
      } else if (partie.phase === 'course') {
        for (const e of pilotes) e.v.seule = !e.j.robot && !e.j.present; // parti : sa voiture se conduit toute seule
        for (const r of robots) utilise(pilote(r.id), r.joue(t));
        for (const f of partie.avance(t)) suites[f.type](f);
        if (partis(pilotes.map(e => e.j), t)) { fini = true; outils.fini(); return; }
      }
      const change = toile.debut(ecart), c = toile.c;
      if (!fond || change) {
        const l = 160 + 2 * toile.margeX, h = 100 + 2 * toile.margeY;
        fond = calque(l, h, toile.zoom, peintFond);
        const el = calque(l, h, toile.zoom, () => {});
        traces = { el, c: el.getContext('2d') };
        traces.c.setTransform(toile.zoom, 0, 0, toile.zoom, toile.margeX * toile.zoom, (toile.margeY + HAUT) * toile.zoom);
      }
      c.drawImage(fond, -toile.margeX, -toile.margeY, 160 + 2 * toile.margeX, 100 + 2 * toile.margeY);
      c.drawImage(traces.el, -toile.margeX, -toile.margeY, 160 + 2 * toile.margeX, 100 + 2 * toile.margeY);
      c.translate(0, HAUT);
      for (const f of partie.flaques) flaque(c, f);
      for (const b of partie.boites) boite(c, b, t);
      const ordre = partie.classement().map(v => pilote(v.id)).reverse();
      for (const e of ordre) voiture(c, e, t);
      ondes = ondes.filter(o => t - o.t < 420);
      for (const o of ondes) {
        const k = (t - o.t) / 420, r = REGLAGES.onde * Math.sqrt(k);
        c.strokeStyle = avec(PERSONNAGES[o.e.j.place].couleur, 1 - k); c.lineWidth = 2.4 * (1 - k) + 0.4; c.beginPath(); c.arc(o.e.x, o.e.y, r, 0, TAU); c.stroke();
        c.strokeStyle = `rgba(255,255,255,${1 - k})`; c.lineWidth = 0.6; c.beginPath(); c.arc(o.e.x, o.e.y, r * 0.93, 0, TAU); c.stroke();
      }
      eclats.avance(ecart);
      eclats.dessine(c);
      const auDepart = partie.phase === 'attente' || t - partie.depart < 3500;
      if (auDepart || pilotes.length <= 4) pilotes.forEach((e, i) => etiquette(c, e.j.prenom, e.j.place, borne(e.x, 7, 153), e.y + (auDepart && i % 2 ? 5.2 : -5.2), 2.4));
      tableau(c, ecart);
    },

    get partie() { return partie; }, // pour les essais
    scores() { return partie.scores(); },
    verdict() { return partie.ordre.length ? pilote(partie.ordre[0]).j.prenom + ' gagne la course !' : null; },

    arreter() {
      fini = true;
      outils.son.silence();
      outils.voix.chut();
      scene.className = '';
      scene.textContent = '';
    },
  };
}
