// La course de fusées : de la Terre à la Lune, tous sur la même image. Les règles sont dans partie.js.
import { PERSONNAGES } from '../../js/personnages.js';
import { Volant } from '../../js/orientation.js';
import { Toile, Eclats, lueur, visage, etiquette, branche, entre, borne, doux, mele, TAU } from '../../js/toile.js';
import { panneau, depart, partis } from '../../js/panneau.js';
import { Partie, Robot, REGLAGES } from './partie.js';

const svgFusee = (place, x, y, angle, s) => {
  const p = PERSONNAGES[place];
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})"><path d="M-15 50Q0 118 15 50Z" fill="#FFB020"/><path d="M-8 50Q0 88 8 50Z" fill="#FFF3C4"/>
    <path d="M-24 8-46 54-20 44ZM24 8 46 54 20 44Z" fill="${p.ombre}"/><path d="M0-66C30-38 34-4 26 48H-26C-34-4-30-38 0-66Z" fill="${p.couleur}"/><path d="M0-66C13-54 21-42 25-30H-25C-21-42-13-54 0-66Z" fill="#fff"/>
    <g transform="translate(-32 -27) scale(.46)" fill="#fff" stroke="#fff" stroke-width="9" stroke-linejoin="round">${p.corps}</g><circle cx="-7" cy="3" r="4" fill="#1D1D1F"/><circle cx="7" cy="3" r="4" fill="#1D1D1F"/></g>`;
};

export const fiche = {
  id: 'fusee',
  nom: 'Course de fusées',
  regle: 'Penche ton téléphone pour piloter ta fusée, et sois le premier sur la Lune.',
  vignette: `<svg viewBox="0 0 720 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#0B0D2B" d="M0 0H720V300H0Z"/><path fill="#1B2160" d="M0 190Q360 110 720 190V300H0Z"/>
    <g fill="#fff">${[[40, 40], [120, 96], [210, 30], [300, 74], [372, 22], [66, 170], [250, 150], [430, 120], [150, 220], [690, 200], [480, 34], [600, 250]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1.6 + (i % 3)}"/>`).join('')}</g>
    <circle cx="610" cy="92" r="86" fill="#F2EBD8"/><g fill="#D9CFB4"><circle cx="560" cy="60" r="15"/><circle cx="660" cy="130" r="20"/><circle cx="640" cy="42" r="9"/><circle cx="586" cy="142" r="11"/></g>
    <circle cx="590" cy="92" r="8" fill="#3A3424"/><circle cx="628" cy="92" r="8" fill="#3A3424"/><path d="M596 114q13 12 26 0" fill="none" stroke="#3A3424" stroke-width="6" stroke-linecap="round"/>
    <path d="M330 262l26-20 30 8 14 26-20 24h-40Z" fill="#7C6A8E"/><path d="M160 34l22-12 26 12 4 24-24 14-26-12Z" fill="#7C6A8E"/>
    ${svgFusee(0, 126, 176, 62, 1)}${svgFusee(2, 288, 128, 66, 1.02)}${svgFusee(1, 432, 206, 48, 0.94)}</svg>`,
};

const { largeur: L, hauteur: H } = REGLAGES;
const CIELS = [[0, '#3E9BF0', '#BFE6FF'], [0.24, '#1F66C4', '#7EC0FA'], [0.42, '#101E58', '#3A5FB4'], [0.56, '#05061A', '#171A4A'], [1, '#05061A', '#2A1450']];
const LUNE = 220, surface = x => H + 2 + LUNE - Math.sqrt(LUNE * LUNE - (x - L / 2) * (x - L / 2)); // la Lune est si grande qu'on n'en voit que le bas

export function creer() {
  let scene, outils, toile, p, partie, top, engins = [], pilotes = [], eclats, camera, fini = false, horloge = 0, etoiles, planetes;

  const y = alt => 90 - (alt - camera.y); // de l'altitude à l'image

  function vue(e) {
    if (e.j.robot) return;
    const n = e.f.turbos;
    outils.montre(e.j, { fond: 'joueur', titre: 'Penche', texte: 'Tiens-le comme un volant.', bouge: false, touches: [{ id: 'turbo', nom: 'Turbo', texte: n ? '★'.repeat(n) : 'Attrape une étoile', sens: n ? 'turbo' : 'touche', eteinte: !n }] });
  }

  function choc(e, x, alt) {
    eclats.gerbe(x, -alt, 16, 34, ['#FFF3C4', '#FFB020', PERSONNAGES[e.j.place].couleur], { duree: 620, taille: 1.1, genre: 'trait' });
    eclats.gerbe(x, -alt, 8, 14, ['#ffffff'], { duree: 700, taille: 1.8, genre: 'fumee' });
    toile.tremble(1.6);
    outils.son.effet('choc');
    outils.sens(e.j, 'choc');
    e.humeur = horloge + 900;
  }

  const suites = {
    choc(f) { choc(engin(f.id), f.x, f.y); },
    etoile(f) { const e = engin(f.id); eclats.gerbe(f.x, -f.y, 12, 26, ['#FFD84D', '#ffffff'], { duree: 500, taille: 0.9, genre: 'lueur' }); outils.son.effet('etoile'); outils.sens(e.j, 'touche'); vue(e); },
    anneau(f) { const e = engin(f.id); outils.son.effet('turbo'); outils.sens(e.j, 'turbo'); eclats.gerbe(f.x, -f.y, 14, 30, ['#7CF7FF', '#ffffff'], { duree: 450, taille: 1, genre: 'lueur' }); },
    arrivee(f) {
      const e = engin(f.id);
      e.plante = horloge;
      toile.tremble(f.rang === 1 ? 3 : 1.6);
      eclats.gerbe(e.f.x, -surface(e.f.x), 26, 30, ['#F2EBD8', '#D9CFB4', '#ffffff'], { duree: 1100, taille: 1.6, genre: 'fumee', angle: Math.PI / 2, ouverture: 2.6 });
      outils.sens(e.j, f.rang === 1 ? 'gagne' : 'tour');
      if (f.rang > 1) { outils.son.effet('choc'); return; }
      eclats.gerbe(e.f.x, -surface(e.f.x), 60, 55, PERSONNAGES.map(q => q.couleur), { duree: 2600, taille: 1.5, genre: 'carre', chute: 22, angle: Math.PI / 2, ouverture: 3 });
      outils.son.effet('gagne');
      top.phrase(e.j.prenom + ' est sur la Lune !', 'bas');
      setTimeout(() => { if (!fini) outils.voix.dis(e.j.prenom + ' est sur la Lune !', { hauteur: 1.1 }); }, 200);
    },
    fini() {
      outils.son.silence();
      if (!partie.ordre.length) { const e = engin(partie.classement()[0].id); top.phrase(`Temps écoulé : ${e.j.prenom} est devant !`, 'bas'); outils.son.effet('gagne'); }
      setTimeout(() => { if (!fini) outils.fini(); }, 2600);
    },
  };
  const engin = id => engins.find(e => e.j.id === id);

  // --- Le dessin ---

  function ciel(c, part) {
    let i = 1;
    while (i < CIELS.length - 1 && part > CIELS[i][0]) i++;
    const [a, h1, b1] = CIELS[i - 1], [b, h2, b2] = CIELS[i], k = borne((part - a) / (b - a), 0, 1), g = c.createLinearGradient(0, -toile.margeY, 0, 90 + toile.margeY);
    g.addColorStop(0, entre(h1, h2, k)); g.addColorStop(1, entre(b1, b2, k));
    c.fillStyle = g;
    c.fillRect(-toile.margeX - 5, -toile.margeY - 5, L + 2 * toile.margeX + 10, 100 + 2 * toile.margeY);
    const nuit = borne((part - 0.3) / 0.22, 0, 1), large = L + 2 * toile.margeX, haut = 90 + 2 * toile.margeY;
    if (!nuit) return;
    c.fillStyle = '#fff';
    for (const e of etoiles) {
      c.globalAlpha = nuit * e.eclat * (0.75 + 0.25 * Math.sin(horloge / 400 + e.x));
      c.fillRect(e.x * large - toile.margeX, ((e.y + camera.y * e.fond / 90) % 1) * haut - toile.margeY, e.r, e.r);
    }
    c.globalAlpha = 1;
    for (const o of planetes) {
      const py = 45 - (o.y - camera.y) * 0.35;
      if (py < -40 || py > 130) continue;
      c.fillStyle = o.couleur; c.beginPath(); c.arc(o.x, py, o.r, 0, TAU); c.fill();
      c.fillStyle = 'rgba(0,0,20,.28)'; c.beginPath(); c.arc(o.x, py, o.r, 0.5, 0.5 + Math.PI); c.fill();
      if (o.anneau) { c.strokeStyle = o.anneau; c.lineWidth = o.r * 0.16; c.beginPath(); c.ellipse(o.x, py, o.r * 1.8, o.r * 0.42, -0.35, -0.35, Math.PI + 0.35); c.stroke(); }
    }
  }

  function terre(c) {
    const b = y(0);
    if (b > 130) return;
    const g = -toile.margeX - 5, l = L + 2 * toile.margeX + 10;
    c.fillStyle = '#7CC46E'; c.beginPath(); c.moveTo(g, b - 8); c.quadraticCurveTo(L * 0.2, b - 26, L * 0.45, b - 9); c.quadraticCurveTo(L * 0.75, b - 24, g + l, b - 10); c.lineTo(g + l, b + 60); c.lineTo(g, b + 60); c.fill();
    c.fillStyle = '#3E9B57'; c.fillRect(g, b - 5, l, 80);
    c.fillStyle = '#5B6470'; c.fillRect(8, b - 5.6, L - 16, 2.4);
    c.fillStyle = '#FFCC00'; for (let x = 10; x < L - 12; x += 8) c.fillRect(x, b - 5.6, 4, 0.8);
  }

  function lune(c) {
    if (y(H) < -30) return;
    const cx = L / 2, cy = y(H + 2 + LUNE);
    lueur(c, '#F2EBD8', cx, y(H) - 10, 130, 0.35);
    c.fillStyle = '#F2EBD8'; c.beginPath(); c.arc(cx, cy, LUNE, 0, TAU); c.fill();
    c.fillStyle = '#DDD3B8';
    for (const [x, h, r] of [[18, 26, 6], [44, 8, 3], [128, 12, 4.5], [146, 30, 7], [104, 34, 3.4], [62, 36, 4]]) { c.beginPath(); c.ellipse(x, y(H + h), r, r * 0.8, 0, 0, TAU); c.fill(); }
    // Elle suit la première fusée des yeux, et grimace quand on se plante dedans.
    const tete = engins.find(e => e.j.id === partie.classement()[0].id), aie = engins.some(e => e.plante && horloge - e.plante < 900);
    for (const x of [66, 94]) {
      const oy = y(H + 22);
      if (aie) { c.strokeStyle = '#3A3424'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); const s = x < 80 ? 1 : -1; c.moveTo(x - 3 * s, oy - 3); c.lineTo(x + 2.5 * s, oy); c.lineTo(x - 3 * s, oy + 3); c.stroke(); continue; }
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x, oy, 5, 0, TAU); c.fill();
      const a = Math.atan2(y(Math.min(tete.f.y, H)) - oy, tete.f.x - x);
      c.fillStyle = '#3A3424'; c.beginPath(); c.arc(x + Math.cos(a) * 2, oy + Math.sin(a) * 2, 2.5, 0, TAU); c.fill();
    }
    c.strokeStyle = c.fillStyle = '#3A3424'; c.lineWidth = 1.4; c.lineCap = 'round'; c.beginPath();
    if (aie) { c.ellipse(80, y(H + 12), 4, 3, 0, 0, TAU); c.fill(); } else { c.arc(80, y(H + 16), 6, 0.5, Math.PI - 0.5); c.stroke(); }
  }

  function obstacle(c, o, t) {
    const x = partie.xDe(o, t), py = y(o.y), r = o.r;
    if (py < -toile.margeY - 16 || py > 106 + toile.margeY) return;
    c.save();
    c.translate(x, py);
    if (o.genre === 'nuage') {
      c.fillStyle = 'rgba(255,255,255,.82)';
      c.beginPath(); c.ellipse(0, r * 0.28, r * 1.35, r * 0.42, 0, 0, TAU); c.fill();
      for (const [dx, dy, k] of [[-0.6, 0, 0.42], [0.05, -0.2, 0.6], [0.65, 0.02, 0.42]]) { c.beginPath(); c.arc(dx * r, dy * r, k * r, 0, TAU); c.fill(); }
    } else if (o.genre === 'ballon') {
      c.translate(0, Math.sin(t / 900 + o.tour) * 0.8);
      const [a, b] = [['#FF6B5E', '#FFE3C2'], ['#8B6CFF', '#E9E1FF'], ['#FF9F2E', '#FFF1D0']][Math.floor(o.tour) % 3];
      c.strokeStyle = '#8A5A34'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(-r * 0.5, r * 0.75); c.lineTo(-r * 0.2, r * 1.3); c.moveTo(r * 0.5, r * 0.75); c.lineTo(r * 0.2, r * 1.3); c.stroke();
      c.fillStyle = '#A8703F'; c.fillRect(-r * 0.24, r * 1.25, r * 0.48, r * 0.34);
      c.fillStyle = a; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      c.fillStyle = b; c.beginPath(); c.ellipse(0, 0, r * 0.62, r, 0, 0, TAU); c.fill();
      c.fillStyle = a; c.beginPath(); c.ellipse(0, 0, r * 0.26, r, 0, 0, TAU); c.fill();
    } else if (o.genre === 'sonde') {
      c.strokeStyle = '#C9D3E6'; c.lineWidth = 0.4; c.beginPath(); c.moveTo(0, r * 0.8); c.lineTo(0, r * 1.6); c.stroke();
      c.fillStyle = '#FF6B5E'; c.fillRect(-r * 0.22, r * 1.5, r * 0.44, r * 0.4);
      c.fillStyle = '#EAF0FA'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      c.fillStyle = 'rgba(90,110,160,.28)'; c.beginPath(); c.arc(0, 0, r, 0.2, Math.PI - 0.2); c.fill();
    } else if (o.genre === 'avion') {
      const va = Math.cos((t - partie.depart) / 1000 * o.va + o.tour) * o.va;
      c.scale((va < 0 ? -1 : 1) * r / 5, r / 5);
      c.fillStyle = '#F4F7FC'; c.beginPath(); c.moveTo(-7, -1.2); c.lineTo(5, -1.6); c.quadraticCurveTo(8, -0.4, 5.4, 1.4); c.lineTo(-5, 1.4); c.closePath(); c.fill();
      c.fillStyle = '#FF6B5E'; c.beginPath(); c.moveTo(-7, -1.2); c.lineTo(-8.4, -5); c.lineTo(-6, -5); c.lineTo(-3.6, -1.3); c.fill();
      c.fillStyle = '#B9C6DC'; c.beginPath(); c.moveTo(1.6, 0.4); c.lineTo(-3.4, 4.6); c.lineTo(-1, 4.6); c.lineTo(4, 0.4); c.fill();
      c.fillStyle = '#3E6FB8'; for (let i = -3; i < 4; i += 1.6) c.fillRect(i, -0.8, 0.8, 0.8);
    } else if (o.genre === 'satellite') {
      c.rotate(o.tour + t / 2600);
      c.fillStyle = '#4C8DFF'; c.fillRect(-r * 1.35, -r * 0.42, r * 0.85, r * 0.84); c.fillRect(r * 0.5, -r * 0.42, r * 0.85, r * 0.84);
      c.strokeStyle = '#BFD6FF'; c.lineWidth = 0.25; c.beginPath(); for (const x0 of [-0.93, 0.93]) { c.moveTo(x0 * r, -r * 0.42); c.lineTo(x0 * r, r * 0.42); } c.moveTo(-r * 1.35, 0); c.lineTo(r * 1.35, 0); c.stroke();
      c.fillStyle = '#E3E7EF'; c.fillRect(-r * 0.42, -r * 0.6, r * 0.84, r * 1.2);
      c.fillStyle = '#FFB020'; c.fillRect(-r * 0.42, -r * 0.1, r * 0.84, r * 0.25);
    } else {
      c.rotate(o.tour + t / 5200 * (o.tour > 3 ? 1 : -1));
      c.fillStyle = '#8A7899'; c.beginPath();
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, d = r * (0.94 + 0.13 * Math.sin(i * 2.4 + o.tour * 5)); c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); }
      c.closePath(); c.fill();
      c.fillStyle = '#6A5A7A'; for (const [dx, dy, k] of [[-0.35, -0.25, 0.24], [0.32, 0.12, 0.3], [-0.1, 0.5, 0.17]]) { c.beginPath(); c.arc(dx * r, dy * r, k * r, 0, TAU); c.fill(); }
    }
    c.restore();
  }

  function prime(c, b, t) {
    if (b.pris) return;
    const py = y(b.y);
    if (py < -toile.margeY - 14 || py > 104 + toile.margeY) return;
    if (b.genre === 'etoile') {
      lueur(c, '#FFD84D', b.x, py, 8, 0.7);
      c.fillStyle = '#FFD02E'; c.strokeStyle = '#fff'; c.lineWidth = 0.6; c.lineJoin = 'round';
      branche(c, b.x, py, 3.6 + Math.sin(t / 220 + b.x) * 0.3, Math.sin(t / 600 + b.x) * 0.3); c.fill(); c.stroke();
    } else {
      lueur(c, '#7CF7FF', b.x, py, 19, 0.35);
      c.strokeStyle = '#7CF7FF'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(b.x, py, 11, 3.4, 0, 0, TAU); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = 0.5; c.beginPath(); c.ellipse(b.x, py, 11, 3.4, 0, 0, TAU); c.stroke();
    }
  }

  function fusee(c, e, t, ecart) {
    const f = e.f, q = PERSONNAGES[e.j.place], vole = partie.phase !== 'attente' && !e.plante, turbo = vole && partie.t < f.turboJusqua, sonne = vole && partie.t < f.sonneJusqua;
    const reste = vole ? (t - partie.t) / 1000 : 0, x = f.x;
    let alt = f.y + (vole ? f.v * reste : 0);
    if (e.plante) alt = Math.min(f.y, surface(x) + 2.6);
    const py = y(alt), cap = e.plante ? e.capFin : f.cap;
    if (!e.plante) e.capFin = f.cap * 0.4;
    // La traînée : de la fumée dans l'air, de la lumière dans l'espace.
    if (vole && !sonne) {
      e.fume += ecart * (turbo ? 0.09 : 0.03);
      while (e.fume > 1) {
        e.fume--;
        const a = (f.cap + 180) * Math.PI / 180, bx = x + Math.sin(a) * 5.5, by = alt + Math.cos(a) * 5.5;
        if (alt < H * 0.42) eclats.ajoute(bx, -by, (Math.random() - 0.5) * 3, 5, 700, turbo ? 1.7 : 1.2, 'rgba(255,255,255,.7)', 'fumee', 0, 1);
        else eclats.ajoute(bx, -by, (Math.random() - 0.5) * 4, 6, turbo ? 650 : 420, turbo ? 1.8 : 1.1, turbo ? '#7CF7FF' : q.couleur, 'lueur', 0, 1);
      }
    }
    c.save();
    c.translate(x, py);
    if (vole && partie.t < f.abriJusqua && !sonne && Math.floor(t / 90) % 2) c.globalAlpha = 0.45;
    c.rotate(cap * Math.PI / 180 + (sonne ? (t - e.humeur) / 110 : 0));
    c.scale(1.12, 1.12);
    if (!e.plante) {
      const pousse = sonne ? 0.2 : partie.phase === 'attente' ? 0.35 : turbo ? 2.1 : 0.7 + 0.5 * f.v / REGLAGES.vitesse, vif = pousse * (0.85 + Math.random() * 0.3);
      if (turbo) lueur(c, '#7CF7FF', 0, 7, 9, 0.8);
      lueur(c, '#FFB020', 0, 5.5, 4 + vif * 2, 0.6);
      c.fillStyle = turbo ? '#7CF7FF' : '#FFB020'; c.beginPath(); c.moveTo(-1.6, 4); c.quadraticCurveTo(0, 5 + vif * 9, 1.6, 4); c.fill();
      c.fillStyle = '#FFF8DC'; c.beginPath(); c.moveTo(-0.9, 4); c.quadraticCurveTo(0, 4.6 + vif * 5, 0.9, 4); c.fill();
    }
    c.fillStyle = q.ombre; c.beginPath(); c.moveTo(-2.1, 0.4); c.lineTo(-4.4, 5); c.lineTo(-1.8, 4); c.moveTo(2.1, 0.4); c.lineTo(4.4, 5); c.lineTo(1.8, 4); c.fill();
    const coque = () => { c.beginPath(); c.moveTo(0, -6.6); c.bezierCurveTo(3, -3.8, 3.4, -0.4, 2.6, 4.4); c.lineTo(-2.6, 4.4); c.bezierCurveTo(-3.4, -0.4, -3, -3.8, 0, -6.6); };
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 0.7; coque(); c.stroke();
    c.fillStyle = q.couleur; coque(); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -6.6); c.bezierCurveTo(1.3, -5.4, 2, -4.3, 2.5, -3.1); c.lineTo(-2.5, -3.1); c.bezierCurveTo(-2, -4.3, -1.3, -5.4, 0, -6.6); c.fill();
    visage(c, e.j.place, 0, 0.5, 4.9, { corps: '#fff', yeux: '#fff', humeur: sonne ? 'oh' : e.j.present ? '' : 'dort', regard: [borne(f.cap / 40, -1, 1), -0.4] });
    c.restore();
    if (f.remorque && vole) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 0.4; c.setLineDash([1.5, 1.5]); c.beginPath(); c.arc(x, py, 8, 0, TAU); c.stroke(); c.setLineDash([]); }
    e.vu = [x, py];
  }

  // Le chemin déjà fait, à droite : la Terre en bas, la Lune en haut.
  function trajet(c) {
    const x = L + toile.margeX - 6, h = 13 - toile.margeY * 0.5, b = 76 + toile.margeY * 0.5;
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 0.9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, h + 4); c.lineTo(x, b - 3); c.stroke();
    c.fillStyle = '#F2EBD8'; c.beginPath(); c.arc(x, h, 3, 0, TAU); c.fill();
    c.fillStyle = '#57B368'; c.beginPath(); c.arc(x, b, 2.6, 0, TAU); c.fill();
    for (const f of partie.classement().reverse()) {
      const e = engin(f.id), k = borne(f.y / H, 0, 1);
      visage(c, e.j.place, x + (e.rang % 2 ? 1.4 : -1.4), mele(b - 3, h + 3, k), 3.8, { yeux: null });
    }
  }

  return {
    demarrer(s, places, o) {
      scene = s; outils = o;
      scene.className = 'fusee';
      toile = new Toile(scene, L, 90);
      top = panneau(scene);
      eclats = new Eclats(420);
      const joueurs = places.filter(j => j && j.present);
      if (joueurs.length === 1) joueurs.push(...o.robots(3)); // seul, on court contre des robots
      partie = new Partie(joueurs.map(j => j.id));
      engins = joueurs.map((j, rang) => ({ j, rang, f: partie.fusees.get(j.id), volant: new Volant(), fume: 0, humeur: 0, plante: 0, capFin: 0, vu: [0, 0] }));
      pilotes = engins.filter(e => e.j.robot).map((e, i) => new Robot(partie, e.j.id, 0.3 + i * 0.2));
      etoiles = Array.from({ length: 130 }, () => ({ x: Math.random(), y: Math.random(), r: 0.2 + Math.random() * 0.45, eclat: 0.35 + Math.random() * 0.65, fond: 0.05 + Math.random() * 0.12 }));
      planetes = [{ x: 28, y: H * 0.62, r: 9, couleur: '#E8A25C', anneau: '#F6D9A8' }, { x: 132, y: H * 0.78, r: 6, couleur: '#6FA8E8' }, { x: 40, y: H * 0.93, r: 4.5, couleur: '#D8705C' }];
      camera = { y: -4 };
      const t = performance.now();
      horloge = t;
      p = depart(top, o, fiche.regle, t, o.rejoue ? 1200 : 0);
      if (o.rejoue) top.phrase('Penche pour essayer.', '');
      for (const e of engins) { vue(e); outils.sens(e.j, 'depart'); }
    },

    recevoir(j, geste) {
      const e = engin(j.id);
      if (!e || !geste.q) return;
      if (partie.phase === 'attente') e.volant.repere(geste.q);
      partie.incline(j.id, e.volant.lit(geste.q, geste.quand));
    },

    touche(j, { id, bas }) {
      const e = engin(j.id);
      if (!e || id !== 'turbo' || !bas || !partie.turbo(j.id)) return;
      outils.son.effet('turbo');
      vue(e);
    },

    afficher(t, ecart) {
      if (fini) return;
      horloge = t;
      p.suit(t);
      if (partie.phase === 'attente') {
        // Avant le départ, chacun voit sa fusée pencher : on sait tout de suite laquelle est la sienne.
        for (const e of engins) e.f.cap += (borne(e.f.angle * REGLAGES.incline, -50, 50) - e.f.cap) * doux(ecart, 80);
        if (t >= p.a) { partie.demarre(t); outils.son.musique(124, 'espace'); toile.tremble(2); }
      } else if (partie.phase === 'course') {
        for (const e of engins) if (!e.j.robot && !e.j.present) partie.incline(e.j.id, 0);
        for (const r of pilotes) if (r.joue(t)) outils.son.effet('turbo');
        for (const f of partie.avance(t)) suites[f.type](f);
        if (partis(engins.map(e => e.j), t)) { fini = true; outils.fini(); return; }
      }
      const tete = Math.min(H, partie.tete), but = Math.min(tete - 46, H - 52);
      camera.y += (Math.max(-4, but) - camera.y) * doux(ecart, 140);

      toile.debut(ecart);
      const c = toile.c;
      ciel(c, borne(camera.y / (H - 52), 0, 1));
      terre(c);
      const ordre = partie.classement().map(f => engin(f.id)).reverse(); // le premier est dessiné par-dessus
      for (const e of ordre) if (e.plante) fusee(c, e, t, ecart); // le nez dans la Lune
      lune(c);
      for (const b of partie.bonus) prime(c, b, t);
      for (const o of partie.obstacles) if (o.genre !== 'nuage') obstacle(c, o, partie.depart ? Math.max(partie.depart, partie.t) : t);
      eclats.avance(ecart);
      c.save(); c.translate(0, 90 + camera.y); eclats.dessine(c); c.restore();
      for (const e of ordre) if (!e.plante) fusee(c, e, t, ecart);
      for (const o of partie.obstacles) if (o.genre === 'nuage') obstacle(c, o, partie.t || t);
      // À beaucoup, les prénoms se marchent dessus : on ne les garde qu'au départ et à l'arrivée.
      const noms = engins.length <= 4 || partie.phase === 'attente' || t - partie.depart < 3000;
      for (const e of ordre) if (noms || e.plante) etiquette(c, e.j.prenom, e.j.place, borne(e.vu[0], 8, L - 8), e.vu[1] + (e.plante ? 9 : partie.phase === 'attente' && engins.length > 5 && e.rang % 2 ? -10 : 11), 3);
      trajet(c);
    },

    get partie() { return partie; }, // pour les essais
    scores() { return partie.scores(); },
    verdict() { return partie.ordre.length ? engin(partie.ordre[0]).j.prenom + ' est sur la Lune !' : null; },

    arreter() {
      fini = true;
      outils.son.silence();
      outils.voix.chut();
      scene.className = '';
      scene.textContent = '';
    },
  };
}
