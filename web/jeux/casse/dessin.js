// Ce qu'on voit sur la télé : le musée la nuit, vu du dessus. Jamais un garde ni un laser, sauf quand ils viennent de vous surprendre.
import { calque, avec, coins, lueur, neon, visage, borne, mele, TAU, POLICE } from '../../js/toile.js';
import { PERSONNAGES } from '../../js/personnages.js';
import { faisceau, fermees } from './murs.js';
import { LAMPE } from './gardes.js';

export const NUIT = '#0A1D20', IVOIRE = '#F4EBD6', OR = '#F2B544', ROUGE = '#FF5442', VERT = '#5FD39A';
const trait = (c, ...pts) => { c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); };
// Les lettres sont tracées dix fois plus grandes puis réduites : à toute petite taille, la police les écarte trop.
const police = (c, taille, gras) => { c.font = `${gras} ${taille * 10}px ${POLICE}`; };
export const largeur = (c, texte, taille, gras = 700) => { police(c, taille, gras); return c.measureText(texte).width / 10; };
export function ecrit(c, texte, x, y, taille, couleur = '#fff', { gras = 700, aligne = 'center', contour = '', large = 0 } = {}) {
  if (large) taille *= Math.min(1, large / largeur(c, texte, taille, gras));
  c.save(); c.translate(x, y); c.scale(0.1, 0.1);
  police(c, taille, gras);
  c.textAlign = aligne; c.textBaseline = 'middle';
  if (contour) { c.strokeStyle = contour; c.lineWidth = taille * 2.4; c.lineJoin = 'round'; c.strokeText(texte, 0, 0); }
  c.fillStyle = couleur; c.fillText(texte, 0, 0);
  c.restore();
}
const etiquette = (c, texte, place, x, y, taille) => {
  const l = largeur(c, texte, taille) + taille * 1.1, h = taille * 1.5;
  c.fillStyle = PERSONNAGES[place].couleur; c.beginPath(); coins(c, x - l / 2, y - h / 2, l, h, h / 2); c.fill();
  ecrit(c, texte, x, y + taille * 0.04, taille, '#101018');
};
const rond = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };

// Chaque salle a sa couleur de sol, et l'objet posé sur ses socles (dessiné dans un carré de -1 à 1).
const SALLES = {
  'Accueil': ['#27494A', (c) => { c.fillStyle = IVOIRE; c.fillRect(-0.9, -0.3, 1.8, 0.6); c.fillStyle = OR; c.fillRect(-0.2, -0.12, 0.4, 0.24); }],
  'Coffre': ['#33383C', () => {}],
  'La grande salle': ['#27494A', null], // un peu de tout
  'Égypte': ['#6B5326', (c) => { c.fillStyle = '#F0C566'; trait(c, [0, -0.95], [0.95, 0.75], [-0.95, 0.75]); c.fill(); c.fillStyle = '#B98A2E'; trait(c, [0, -0.95], [0.95, 0.75], [0.2, 0.75]); c.fill(); }],
  'Rome': ['#6A3F35', (c) => { c.fillStyle = '#F1E4D3'; c.fillRect(-0.8, -0.95, 1.6, 0.35); c.fillRect(-0.8, 0.6, 1.6, 0.35); for (const x of [-0.5, -0.12, 0.26]) c.fillRect(x, -0.6, 0.24, 1.2); }],
  'Japon': ['#6B2E38', (c) => { c.fillStyle = '#FF7A6B'; c.fillRect(-0.95, -0.8, 1.9, 0.28); c.fillRect(-0.75, -0.35, 1.5, 0.2); c.fillRect(-0.6, -0.6, 0.24, 1.5); c.fillRect(0.36, -0.6, 0.24, 1.5); }],
  'Vikings': ['#33496B', (c) => { c.fillStyle = '#D9E2EE'; rond(c, 0, 0, 0.95); c.fill(); c.fillStyle = '#4B78B8'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 0.78, 0, TAU / 4); c.closePath(); c.moveTo(0, 0); c.arc(0, 0, 0.78, TAU / 2, TAU * 0.75); c.closePath(); c.fill(); c.fillStyle = OR; rond(c, 0, 0, 0.24); c.fill(); }],
  'Dinosaures': ['#4C5A2C', (c) => { c.fillStyle = '#EFE8CC'; trait(c, [-0.95, -0.35], [0.1, -0.7], [0.95, -0.25], [0.95, 0.1], [0.1, 0.15], [0.8, 0.45], [0.7, 0.65], [-0.5, 0.6], [-0.95, 0.2]); c.fill(); c.fillStyle = '#4C5A2C'; rond(c, -0.25, -0.2, 0.17); c.fill(); }],
  'Espace': ['#3A3263', (c) => { c.fillStyle = '#C6B7FF'; rond(c, 0, 0, 0.58); c.fill(); c.strokeStyle = '#FFD98A'; c.lineWidth = 0.17; c.beginPath(); c.ellipse(0, 0, 1.02, 0.34, -0.4, 0, TAU); c.stroke(); }],
  'Océan': ['#1D5670', (c) => { c.fillStyle = '#8FE0F2'; c.beginPath(); c.ellipse(-0.15, 0, 0.7, 0.45, 0, 0, TAU); c.fill(); trait(c, [0.4, 0], [0.98, -0.45], [0.98, 0.45]); c.fill(); c.fillStyle = '#1D5670'; rond(c, -0.5, -0.1, 0.1); c.fill(); }],
  'Rois': ['#5A2F5C', (c) => { c.fillStyle = OR; trait(c, [-0.9, 0.7], [-0.9, -0.55], [-0.42, 0], [0, -0.8], [0.42, 0], [0.9, -0.55], [0.9, 0.7]); c.fill(); }],
  'Masques': ['#6E4422', (c) => { c.fillStyle = '#F0A861'; c.beginPath(); c.ellipse(0, 0, 0.68, 0.95, 0, 0, TAU); c.fill(); c.fillStyle = '#4A2A10'; c.fillRect(-0.42, -0.3, 0.3, 0.16); c.fillRect(0.12, -0.3, 0.3, 0.16); rond(c, 0, 0.4, 0.2); c.fill(); }],
  'Pirates': ['#4A3B31', (c) => { c.strokeStyle = '#D9B283'; c.lineWidth = 0.2; rond(c, 0, 0, 0.6); c.stroke(); for (let i = 0; i < 4; i++) { const a = i * TAU / 8; trait(c, [Math.cos(a), Math.sin(a)], [-Math.cos(a), -Math.sin(a)]); c.lineWidth = 0.15; c.stroke(); } }],
  'Robots': ['#3D4D57', (c) => { c.fillStyle = '#BFD3DD'; c.fillRect(-0.7, -0.55, 1.4, 1.2); c.fillRect(-0.06, -0.95, 0.12, 0.4); c.fillStyle = '#24323A'; rond(c, -0.3, 0, 0.18); c.fill(); rond(c, 0.3, 0, 0.18); c.fill(); }],
  'Jardin': ['#2C5C3B', (c) => { c.fillStyle = '#93D98A'; for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * TAU / 6); c.beginPath(); c.ellipse(0.55, 0, 0.45, 0.2, 0, 0, TAU); c.fill(); c.restore(); } c.fillStyle = '#F6D66B'; rond(c, 0, 0, 0.24); c.fill(); }],
  'Miroirs': ['#45566A', (c) => { c.fillStyle = '#DDEAF5'; c.beginPath(); c.ellipse(0, 0, 0.62, 0.92, 0, 0, TAU); c.fill(); c.strokeStyle = OR; c.lineWidth = 0.14; c.stroke(); c.strokeStyle = '#9FB9CF'; c.lineWidth = 0.1; trait(c, [-0.25, 0.35], [0.25, -0.35]); c.stroke(); }],
  'Cristaux': ['#2F5563', (c) => { c.fillStyle = '#A6F0E6'; trait(c, [-0.2, 0.85], [-0.55, 0], [-0.1, -0.95], [0.3, 0], [0.15, 0.85]); c.fill(); c.fillStyle = '#5CC9BE'; trait(c, [0.25, 0.85], [0.3, 0.1], [0.65, -0.35], [0.9, 0.2], [0.7, 0.85]); c.fill(); }],
  'Chevaliers': ['#4B3B3B', (c) => { c.fillStyle = '#D5CBC1'; trait(c, [-0.75, -0.85], [0.75, -0.85], [0.75, 0.1], [0, 0.95], [-0.75, 0.1]); c.fill(); c.fillStyle = '#C44733'; c.fillRect(-0.12, -0.85, 0.24, 1.5); c.fillRect(-0.75, -0.4, 1.5, 0.24); }],
};

// Le musée vide, peint une fois pour toutes.
export function musee(toile, plan) {
  return calque(160, 90, toile.zoom, c => {
    for (const s of plan.salles) {
      const [sol] = SALLES[s.nom];
      for (const r of s.rects) {
        c.fillStyle = sol; c.fillRect(r.x, r.y, r.l, r.h);
        c.fillStyle = 'rgba(255,255,255,.035)'; // le carrelage
        for (let i = 0; i * 4 < r.l; i++) for (let j = i % 2; j * 4 < r.h; j += 2) c.fillRect(r.x + i * 4, r.y + j * 4, Math.min(4, r.l - i * 4), Math.min(4, r.h - j * 4));
        const g = c.createRadialGradient(r.x + r.l / 2, r.y + r.h / 2, 2, r.x + r.l / 2, r.y + r.h / 2, Math.max(r.l, r.h) * 0.62);
        g.addColorStop(0, 'rgba(4,14,16,0)'); g.addColorStop(1, 'rgba(4,14,16,.55)');
        c.fillStyle = g; c.fillRect(r.x, r.y, r.l, r.h);
      }
      const partout = Object.keys(SALLES).slice(3);
      for (const [i, b] of (s.socles || []).entries()) {
        const objet = SALLES[s.nom][1] || SALLES[partout[i % partout.length]][1];
        const x = b.r ? b.x : b.x + b.l / 2, y = b.r ? b.y : b.y + b.h / 2, forme = (dx, dy) => { c.beginPath(); if (b.r) c.arc(b.x + dx, b.y + dy, b.r, 0, TAU); else coins(c, b.x + dx, b.y + dy, b.l, b.h, 0.8); c.fill(); };
        c.fillStyle = 'rgba(0,0,0,.35)'; forme(0.6, 0.8);
        c.fillStyle = '#E8DCC2'; forme(0, 0);
        c.fillStyle = '#17393C'; c.beginPath(); if (b.r) c.arc(b.x, b.y, b.r - 0.55, 0, TAU); else coins(c, b.x + 0.55, b.y + 0.55, b.l - 1.1, b.h - 1.1, 0.5); c.fill();
        c.save(); c.translate(x, y); const t = b.r ? b.r * 0.62 : 2; c.scale(t, t); objet(c); c.restore();
      }
    }
    // Les murs : une ombre, puis la pierre claire.
    c.fillStyle = 'rgba(0,0,0,.4)'; for (const m of plan.murs) c.fillRect(m.x + 0.5, m.y + 0.8, m.l, m.h);
    c.fillStyle = IVOIRE; for (const m of plan.murs) c.fillRect(m.x, m.y, m.l, m.h);
    for (const s of plan.salles) {
      const r = s.rects[0], t = 2.7;
      c.globalAlpha = 0.92;
      ecrit(c, s.nom, r.x + r.l / 2, r.y + 3.4, t, IVOIRE, { contour: 'rgba(8,24,27,.75)' });
      c.globalAlpha = 1;
    }
  });
}

// Une ouverture vers le dehors : une plaque posée sur le mur, avec son nom.
const plaque = (c, i, fond, encre) => {
  c.save(); c.translate(i.mx, i.my); if (i.debout) c.rotate(i.mx < 80 ? -Math.PI / 2 : Math.PI / 2);
  const l = largeur(c, i.nom, 2.9) + 3;
  c.fillStyle = NUIT; c.beginPath(); coins(c, -l / 2 - 0.5, -2.4, l + 1, 4.8, 1.2); c.fill();
  c.fillStyle = fond; c.beginPath(); coins(c, -l / 2, -1.9, l, 3.8, 0.9); c.fill();
  ecrit(c, i.nom, 0, 0.1, 2.9, encre);
  if (i.barree) { c.strokeStyle = ROUGE; c.lineWidth = 0.7; trait(c, [-l / 2, 0], [l / 2, 0]); c.stroke(); }
  c.restore();
};

export function portes(c, plan) {
  for (const p of plan.portes) {
    const b = p.bloc;
    if (p.genre !== 'blindee') continue;
    if (p.ouverte) { c.fillStyle = '#7A5B22'; if (p.debout) { c.fillRect(b.x, b.y - 0.2, b.l, 1.1); c.fillRect(b.x, b.y + b.h - 0.9, b.l, 1.1); } else { c.fillRect(b.x - 0.2, b.y, 1.1, b.h); c.fillRect(b.x + b.l - 0.9, b.y, 1.1, b.h); } continue; }
    c.fillStyle = '#C98A22'; c.fillRect(b.x, b.y, b.l, b.h);
    c.fillStyle = '#6D4710';
    if (p.debout) for (let i = 1; i < 4; i++) c.fillRect(b.x, b.y + i * b.h / 4 - 0.2, b.l, 0.4); else for (let i = 1; i < 4; i++) c.fillRect(b.x + i * b.l / 4 - 0.2, b.y, 0.4, b.h);
    if (p.perce) { c.fillStyle = ROUGE; const k = Math.min(1, p.perce / 2.6); if (p.debout) c.fillRect(b.x + b.l + 0.5, b.y, 0.6, b.h * k); else c.fillRect(b.x, b.y - 1.1, b.l * k, 0.6); }
  }
}

export function coffre(c, plan, etat, part, t) {
  const p = plan.coffre, r = p.r;
  if (plan.salleCoffre < 0) { // l'étape 1 : un diamant sous verre
    c.fillStyle = '#E8DCC2'; rond(c, p.x, p.y, r); c.fill(); c.fillStyle = '#17393C'; rond(c, p.x, p.y, r - 0.5); c.fill();
    if (etat !== 'vide') diamant(c, p.x, p.y, 1.7, t);
    return;
  }
  c.fillStyle = 'rgba(0,0,0,.4)'; rond(c, p.x + 0.5, p.y + 0.8, r + 0.6); c.fill();
  c.fillStyle = '#9AA4A6'; rond(c, p.x, p.y, r + 0.6); c.fill();
  c.fillStyle = etat === 'ouvert' || etat === 'vide' ? '#101A1C' : '#5B6669'; rond(c, p.x, p.y, r - 0.3); c.fill();
  if (etat === 'ouvert') diamant(c, p.x, p.y, 1.8, t);
  if (etat === 'ferme' || etat === 'perce') {
    c.strokeStyle = '#D7DEDF'; c.lineWidth = 0.55;
    for (let i = 0; i < 3; i++) { const a = i * TAU / 6 + (etat === 'perce' ? t / 700 : 0); trait(c, [p.x + Math.cos(a) * 1.9, p.y + Math.sin(a) * 1.9], [p.x - Math.cos(a) * 1.9, p.y - Math.sin(a) * 1.9]); c.stroke(); }
    c.fillStyle = etat === 'perce' ? VERT : OR; rond(c, p.x, p.y, 0.8); c.fill();
  }
  if (etat === 'ferme' && part > 0) { c.strokeStyle = OR; c.lineWidth = 0.9; c.lineCap = 'butt'; c.beginPath(); c.arc(p.x, p.y, r + 1.6, -TAU / 4, -TAU / 4 + TAU * part); c.stroke(); }
}
export function diamant(c, x, y, r, t = 0) {
  lueur(c, '#8FE9FF', x, y, r * 3, 0.5 + 0.2 * Math.sin(t / 300));
  c.fillStyle = '#C9F6FF'; trait(c, [x - r, y - r * 0.25], [x - r * 0.5, y - r * 0.8], [x + r * 0.5, y - r * 0.8], [x + r, y - r * 0.25], [x, y + r]); c.fill();
  c.fillStyle = '#7FD8EE'; trait(c, [x - r * 0.4, y - r * 0.25], [x + r * 0.4, y - r * 0.25], [x, y + r]); c.fill();
}

export function ouvertures(c, plan, t, fuite) {
  plaque(c, { ...plan.depart, nom: 'entrée' }, '#2B4E50', IVOIRE);
  if (plan.salleCoffre >= 0) for (const i of plan.issues) {
    if (fuite && !i.barree) lueur(c, VERT, i.mx, i.my, 9, 0.5 + 0.25 * Math.sin(t / 200));
    plaque(c, i, i.barree ? '#4A211B' : fuite ? VERT : '#2F7A59', i.barree ? '#FF9A8A' : fuite ? '#0A1D20' : '#E9FFF3');
  }
}
export function choses(c, plan, t) {
  for (const o of plan.oeuvres) {
    c.fillStyle = 'rgba(8,24,27,.6)'; rond(c, o.x, o.y, 2.2); c.fill();
    c.strokeStyle = o.prise ? '#58706E' : OR; c.lineWidth = 0.45; rond(c, o.x, o.y, 2.2); c.stroke();
    if (!o.prise) { lueur(c, OR, o.x, o.y, 4.4, 0.35 + 0.12 * Math.sin(t / 400 + o.x)); c.fillStyle = OR; trait(c, [o.x, o.y - 1.3], [o.x + 1.1, o.y], [o.x, o.y + 1.3], [o.x - 1.1, o.y]); c.fill(); }
    ecrit(c, o.nom, o.x + (o.gauche ? -2.2 : 2.2), o.y + (o.haut ? 3.8 : -3.8), 2.4, o.prise ? '#8FA5A2' : '#FFE2A6', { contour: 'rgba(8,24,27,.8)', aligne: o.gauche ? 'left' : 'right' });
  }
}

// Un voleur : la couleur du joueur, un bandeau noir, un sac s'il porte le butin.
export function voleur(c, v, joueur, t, absent) {
  const T = 6.2, saute = v.dx || v.dy ? Math.abs(Math.sin(v.pas * 0.7)) * 0.5 : 0, x = v.x, y = v.y - saute, rx = Math.cos(v.angle), ry = Math.sin(v.angle);
  c.globalAlpha = v.gele ? 0.35 : absent ? 0.45 : 1;
  lueur(c, '#FFF2CF', x, y, 11, 0.3);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(v.x, v.y + 2.6, 2.4, 0.9, 0, 0, TAU); c.fill();
  visage(c, joueur.place, x, y, T, { yeux: null });
  c.fillStyle = '#12181A'; c.beginPath(); coins(c, x - 2.35, y - 1.35, 4.7, 1.9, 0.9); c.fill();
  for (const s of [-0.95, 0.95]) { c.fillStyle = '#fff'; rond(c, x + s, y - 0.4, 0.66); c.fill(); c.fillStyle = '#12181A'; rond(c, x + s + rx * 0.26, y - 0.4 + ry * 0.26, 0.33); c.fill(); }
  if (v.butin) { // le sac, toujours à côté de lui, pour qu'on sache qui protéger
    const sx = x + (rx > 0 ? -3.9 : 3.9);
    lueur(c, OR, sx, y + 0.8, 7, 0.55 + 0.25 * Math.sin(t / 180));
    c.fillStyle = OR; rond(c, sx, y + 0.9, 2.3); c.fill(); c.strokeStyle = NUIT; c.lineWidth = 0.45; c.stroke();
    ecrit(c, '€', sx, y + 1, 2.9, '#3B2A0C', { gras: 800 });
  }
  etiquette(c, joueur.prenom, joueur.place, x, y - 5.2, 2.1);
  if (v.cible && v.agit && v.cible.genre !== 'porte' && v.cible.genre !== 'coffre') { c.strokeStyle = IVOIRE; c.lineWidth = 0.8; c.beginPath(); c.arc(x, y, 4.6, -TAU / 4, -TAU / 4 + TAU * Math.min(1, v.progres / v.cible.duree)); c.stroke(); }
  c.globalAlpha = 1;
}

// Un garde ne se montre que pendant qu'il voit quelqu'un.
export function garde(c, plan, g, force, t) {
  const pts = faisceau(plan, g.x, g.y, g.a, LAMPE.portee, LAMPE.demi, fermees(plan), 20), h = c.createRadialGradient(g.x, g.y, 1, g.x, g.y, LAMPE.portee);
  h.addColorStop(0, `rgba(255,110,80,${0.75 * force})`); h.addColorStop(1, `rgba(255,84,66,${0.12 * force})`);
  c.fillStyle = h; trait(c, ...pts); c.closePath(); c.fill();
  c.globalAlpha = force;
  c.fillStyle = '#1B2E57'; rond(c, g.x, g.y, 2.7); c.fill(); c.strokeStyle = '#FFE1D9'; c.lineWidth = 0.4; c.stroke();
  c.fillStyle = '#F0C9A8'; rond(c, g.x + Math.cos(g.a) * 0.9, g.y + Math.sin(g.a) * 0.9, 1.35); c.fill();
  c.fillStyle = '#101D3A'; c.beginPath(); c.ellipse(g.x - Math.cos(g.a) * 0.3, g.y - Math.sin(g.a) * 0.3, 1.7, 1.7, 0, 0, TAU); c.fill();
  c.fillStyle = OR; rond(c, g.x + Math.cos(g.a) * 0.7, g.y + Math.sin(g.a) * 0.7, 0.42); c.fill();
  ecrit(c, '!', g.x, g.y - 5, 5, ROUGE, { gras: 900, contour: '#fff' });
  c.globalAlpha = 1;
}
export function rayon(c, e, force) {
  for (const k of [-0.55, 0.55]) neon(c, ROUGE, 0.5, q => { if (e.debout) { q.moveTo(e.x + k, e.y - 3.4); q.lineTo(e.x + k, e.y + 3.4); } else { q.moveTo(e.x - 3.4, e.y + k); q.lineTo(e.x + 3.4, e.y + k); } }, force);
}
export function onde(c, e, k) { c.strokeStyle = avec(e.fort ? ROUGE : OR, (1 - k) * 0.8); c.lineWidth = e.fort ? 0.9 : 0.5; rond(c, e.x, e.y, 2 + k * (e.fort ? 16 : 7)); c.stroke(); }

// Le bandeau du haut : la consigne, le temps, l'alarme.
export function bandeau(c, toile, { objectif, reste, alarme, t, oeuvres }) {
  c.fillStyle = NUIT; c.fillRect(-toile.margeX, -toile.margeY, 160 + 2 * toile.margeX, 10.9 + toile.margeY);
  ecrit(c, objectif, 4, 6.4, 4.2, IVOIRE, { aligne: 'left', large: oeuvres ? 62 : 72 });
  const presse = reste <= 30, s = Math.max(0, Math.ceil(reste)), bat = presse ? 1 + 0.06 * Math.max(0, Math.sin(t / 160)) : 1;
  ecrit(c, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, 88, 6.6, 8.4 * bat, presse ? '#FF8B76' : IVOIRE, { gras: 800 });
  const x = 119, l = 37, chaud = alarme >= 70;
  ecrit(c, 'Alarme', x - 2, 6.6, 4, chaud ? '#FF8B76' : IVOIRE, { aligne: 'right' });
  for (let i = 0; i < 12; i++) {
    const plein = borne((alarme / 100) * 12 - i, 0, 1), w = l / 12;
    c.fillStyle = '#1B4246'; c.fillRect(x + i * w, 4, w - 0.6, 5);
    if (plein) { c.fillStyle = i < 5 ? OR : i < 8 ? '#FF9230' : ROUGE; if (chaud) c.globalAlpha = 0.75 + 0.25 * Math.sin(t / 110); c.fillRect(x + i * w, 4 + 5 * (1 - plein), w - 0.6, 5 * plein); c.globalAlpha = 1; }
  }
  if (oeuvres) for (let i = 0; i < oeuvres; i++) { c.fillStyle = OR; trait(c, [72 - i * 4, 4.6], [73.6 - i * 4, 6.6], [72 - i * 4, 8.6], [70.4 - i * 4, 6.6]); c.fill(); }
}
export function rougeoie(c, toile, force) {
  if (force <= 0) return;
  const x = -toile.margeX, y = -toile.margeY, L = 160 + 2 * toile.margeX, H = 90 + 2 * toile.margeY, g = c.createRadialGradient(80, 50, 40, 80, 50, 105);
  g.addColorStop(0, 'rgba(255,60,40,0)'); g.addColorStop(1, `rgba(255,50,30,${force})`);
  c.fillStyle = g; c.fillRect(x, y, L, H);
}
export function voile(c, toile, force, couleur = NUIT) { c.fillStyle = avec(couleur, force); c.fillRect(-toile.margeX, -toile.margeY, 160 + 2 * toile.margeX, 90 + 2 * toile.margeY); }

export function annonce(c, texte, k, alerte) {
  const l = largeur(c, texte, 4.4) + 9, y = mele(-6, 21, Math.min(1, k * 1.0));
  c.fillStyle = alerte ? '#A32A1A' : IVOIRE; c.beginPath(); coins(c, 80 - l / 2, y - 4, l, 8, 1.2); c.fill();
  ecrit(c, texte, 80, y + 0.2, 4.4, alerte ? '#fff' : '#12292B');
}

// Une rangée de joueurs, avec un mot sous chacun. Sert au briefing, au vote et au final.
export function rangee(c, joueurs, y, t, { sous = () => '', teinte = () => IVOIRE, gris = () => false, humeur = () => '', taille = 0 } = {}) {
  const n = joueurs.length, pas = Math.min(34, 150 / n), T = taille || Math.min(17, pas * 0.68);
  joueurs.forEach((j, i) => {
    const x = 80 + (i - (n - 1) / 2) * pas;
    c.globalAlpha = gris(j) ? 0.35 : 1;
    visage(c, j.place, x, y, T, { humeur: humeur(j), clin: Math.floor(t / 180 + i * 7) % 23 === 0 });
    ecrit(c, j.prenom, x, y + T * 0.78, Math.min(4.4, pas * 0.2), IVOIRE, { large: pas - 2 });
    const s = sous(j);
    if (s) ecrit(c, s, x, y + T * 0.78 + Math.min(5, pas * 0.21), Math.min(4.2, pas * 0.19), teinte(j), { gras: 800, large: pas - 1.5 });
    c.globalAlpha = 1;
  });
}
