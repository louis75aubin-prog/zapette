// Le dessin du duel : des silhouettes noires sur un grand soleil, et l'éventail des trois côtés.
import { PERSONNAGES } from '../../js/personnages.js';
import { lueur, visage, avec, borne, doux, TAU } from '../../js/toile.js';

export const SOL = 74, NOIR = '#0D0D12';
export const FONDS = [['#FF7A45', '#FFC15E', '#FFE3A3'], ['#E8486F', '#FF9A8B', '#FFD6C9'], ['#1F9E95', '#8BE0C4', '#E2FBEA'], ['#5A55D8', '#A99BFF', '#E4DEFF'], ['#D99400', '#FFD25A', '#FFF2C4']];
const RAD = Math.PI / 180;

export function fond(c, toile, n, t) {
  const [loin, pres, astre] = FONDS[n % FONDS.length], g = -toile.margeX - 4, h = -toile.margeY - 4, l = 168 + 2 * toile.margeX, ht = 98 + 2 * toile.margeY;
  const d = c.createLinearGradient(0, h, 0, SOL);
  d.addColorStop(0, loin); d.addColorStop(1, pres);
  c.fillStyle = d; c.fillRect(g, h, l, ht);
  c.fillStyle = astre; c.beginPath(); c.arc(80, 47, 30, 0, TAU); c.fill();
  // Des bandes de brume passent devant le soleil.
  c.fillStyle = avec(pres, 0.55);
  for (const [y, e, v] of [[52, 2.2, 90], [59, 3.4, 60], [66, 4.6, 40]]) { const x = 80 + Math.sin(t / 9000 + y) * v * 0.3; c.beginPath(); c.ellipse(x, y, 60, e, 0, 0, TAU); c.fill(); }
  // Au loin, des toits ; devant, l'herbe.
  c.fillStyle = avec(loin, 0.75); c.beginPath(); c.moveTo(g, SOL);
  for (const [x, y] of [[-20, 60], [2, 56], [10, 48], [18, 56], [30, 60], [38, 64], [58, 66], [104, 66], [120, 62], [130, 54], [136, 44], [142, 54], [152, 60], [182, 58]]) c.lineTo(x, y);
  c.lineTo(g + l, SOL); c.fill();
  c.fillStyle = NOIR; c.fillRect(g, SOL, l, 40 + toile.margeY);
  c.strokeStyle = NOIR; c.lineWidth = 0.5; c.lineCap = 'round'; c.beginPath();
  for (let x = g; x < g + l; x += 1.7) { const k = Math.abs(Math.sin(x * 12.9) * 43758.5 % 1), p = Math.sin(t / 900 + x / 9) * 0.8; c.moveTo(x, SOL + 0.5); c.quadraticCurveTo(x, SOL - k * 2, x + p * (0.5 + k), SOL - 1 - k * 3.4); }
  c.stroke();
}

// L'éventail : le côté gardé est allumé, le coup qui arrive clignote, et un arc se referme jusqu'à l'impact.
export function eventail(c, x, y, r, place, garde, coup = null, u = 0, eclat = 0) {
  const centre = { gauche: 210, haut: 270, droite: 330 };
  for (const cote of ['gauche', 'haut', 'droite']) {
    const a = (centre[cote] - 27) * RAD, b = (centre[cote] + 27) * RAD, arrive = coup === cote;
    c.beginPath(); c.arc(x, y, r, a, b); c.arc(x, y, r * 0.48, b, a, true); c.closePath();
    c.fillStyle = arrive ? '#FFFFFF' : garde === cote ? PERSONNAGES[place].couleur : 'rgba(13,13,18,.34)';
    c.fill();
    if (garde === cote) { c.strokeStyle = arrive ? PERSONNAGES[place].couleur : '#fff'; c.lineWidth = r * 0.11; c.stroke(); }
    if (!arrive) continue;
    const loin = r * (1.1 + 1.5 * (1 - u));
    c.strokeStyle = '#FFFFFF'; c.lineWidth = r * 0.16; c.beginPath(); c.arc(x, y, loin, a, b); c.stroke();
    // Une flèche, pour ceux qui lisent mieux les flèches que les couleurs.
    c.save(); c.translate(x, y); c.rotate(centre[cote] * RAD); c.fillStyle = '#D3202F'; c.beginPath(); c.moveTo(r * 0.54, 0); c.lineTo(r * 0.92, -r * 0.24); c.lineTo(r * 0.92, r * 0.24); c.fill(); c.restore();
  }
  if (eclat > 0) { c.strokeStyle = `rgba(255,255,255,${eclat})`; c.lineWidth = r * 0.14; c.beginPath(); c.arc(x, y, r * (1.1 + (1 - eclat) * 1.4), Math.PI, TAU); c.stroke(); }
}

const POSE = { haut: [0, 0.95], gauche: [-0.75, 0.6], droite: [0.75, 0.6] };
// Les coups, vus de profil : d'où part la lame et où elle finit, en degrés (0 = devant, -90 = en l'air).
const COUP = { haut: [-135, 14, [-2, -34], [13, -22]], gauche: [-172, -6, [-4, -24], [14, -22]], droite: [52, -22, [1, -12], [14, -23]] };

export function corps(j, cote) {
  return { j, s: cote ? -1 : 1, base: cote ? 106 : 54, h: [7, -21], angle: -90, long: 1, fente: 0, penche: 0, recul: 0, vole: 0, ko: 0, salut: 0, pose: [0, 0.3, 0.95], traine: [], geste: null };
}

// Fait bouger un combattant vers la pose voulue. « u » : où en est son coup, de 0 à 1 (null s'il ne frappe pas).
export function anime(b, ecart, { garde, coup = null, u = null, sonne = false, essouffle = false }) {
  const s = b.s, p = b.j.robot || !b.j.present ? [...(POSE[garde] || [0, 0.5])] : [b.pose[0], b.pose[2]];
  let h = [7 + p[0] * s * 3, -19 - p[1] * 3], angle = Math.atan2(-Math.max(0.12, p[1]), p[0] * s) / RAD, fente = 0, penche = 0, long = b.j.robot || !b.j.present ? 1 : borne(0.55 + Math.hypot(p[0], p[1]) * 0.5, 0.6, 1), tau = 45;
  if (coup) {
    const [a0, a1, h0, h1] = COUP[coup], k = borne((u - 0.62) / 0.38, 0, 1), e = k * k;
    angle = a0 + (a1 - a0) * e; h = [h0[0] + (h1[0] - h0[0]) * e, h0[1] + (h1[1] - h0[1]) * e];
    fente = e * 1.15 - (1 - k) * 0.12; penche = e * 1.1 - (1 - k) * 0.35; long = 1; tau = u < 0.62 ? 70 : 14;
  }
  if (b.ko) { angle = 60; h = [4, -14]; penche = -0.9; tau = 90; }
  if (b.salut) { angle = -90; h = [5, -26]; penche = 0; long = 1; tau = 140; }
  if (sonne) { angle += 45 + Math.sin(performance.now() / 60) * 6; penche = -0.7; h[1] += 3; }
  if (essouffle && !coup) { penche = 0.55; h[1] += 5; }
  const k = doux(ecart, tau);
  b.h[0] += (h[0] - b.h[0]) * k; b.h[1] += (h[1] - b.h[1]) * k; b.angle += (angle - b.angle) * k; b.long += (long - b.long) * k;
  b.fente += (fente - b.fente) * k; b.penche += (penche - b.penche) * doux(ecart, tau * 1.3);
  b.recul *= Math.exp(-ecart / 260);
  if (b.ko) b.vole = Math.min(1, b.vole + ecart / 420); else b.vole = Math.max(0, b.vole - ecart / 260);
  b.x = b.base + s * (b.fente * 15 - b.recul * 9 - Math.sin(b.vole * Math.PI / 2) * 13);
  b.y = SOL - Math.sin(b.vole * Math.PI) * 7;
  const a = b.angle * RAD, m = [b.x + s * b.h[0], b.y + b.h[1]];
  b.main = m; b.pointe = [m[0] + s * Math.cos(a) * 21 * b.long, m[1] + Math.sin(a) * 21 * b.long];
  b.traine.push([m[0], m[1], b.pointe[0], b.pointe[1], ecart]);
  while (b.traine.length > 9) b.traine.shift();
}

export function silhouette(c, b, t, { dort = false } = {}) {
  const s = b.s, q = PERSONNAGES[b.j.place], x = b.x, y = b.y, f = b.fente, incline = b.penche * 6;
  // La traînée de la lame : elle n'apparaît que quand la pointe va vite.
  for (let i = 1; i < b.traine.length; i++) {
    const m = b.traine[i - 1], n = b.traine[i], d = Math.hypot(n[2] - m[2], n[3] - m[3]);
    if (d < 1.3) continue;
    c.fillStyle = avec(q.couleur, 0.62 * i / b.traine.length * Math.min(1, d / 5));
    c.beginPath(); c.moveTo((m[0] + m[2]) / 2, (m[1] + m[3]) / 2); c.lineTo(m[2], m[3]); c.lineTo(n[2], n[3]); c.lineTo((n[0] + n[2]) / 2, (n[1] + n[3]) / 2); c.fill();
  }
  c.save();
  c.translate(x, y);
  if (b.vole) c.rotate(-s * b.vole * (b.ko ? 0.42 : 0));
  c.scale(s, 1);
  const souffle = Math.sin(t / 420 + b.base) * 0.35, ep = [1.5 + incline, -26 + souffle + Math.abs(b.penche) * 1.4];
  // L'écharpe, à la couleur du joueur, flotte derrière.
  for (const [k, larg] of [[0, 2.6], [1, 1.9]]) {
    const o = t / 210 + k * 1.3, v = 1 + f * 0.8 + b.recul;
    c.strokeStyle = k ? q.ombre : q.couleur; c.lineWidth = larg; c.lineCap = 'round'; c.beginPath(); c.moveTo(ep[0] - 1, ep[1] - 1);
    c.bezierCurveTo(ep[0] - 6 * v, ep[1] - 1 + Math.sin(o) * 1.6, ep[0] - 10 * v, ep[1] + 3 + k * 2 + Math.sin(o + 1) * 2, ep[0] - (14 + k * 2) * v, ep[1] + 1 + k * 3 + Math.sin(o + 2) * 2.6); c.stroke();
  }
  c.strokeStyle = c.fillStyle = NOIR; c.lineCap = c.lineJoin = 'round';
  c.lineWidth = 3.8; c.beginPath();
  c.moveTo(0.5, -13); c.lineTo(6 + f * 4, -7.5); c.lineTo(6 + f * 7, -0.8); c.lineTo(9 + f * 7, -0.8);
  c.moveTo(-0.5, -13); c.lineTo(-5 - f * 2, -7); c.lineTo(-8.5 - f * 4, -0.8); c.lineTo(-6 - f * 4, -0.8); c.stroke();
  // La tunique : large en bas, serrée à la taille.
  c.beginPath(); c.moveTo(ep[0] - 5, ep[1] + 1); c.quadraticCurveTo(ep[0], ep[1] - 2.4, ep[0] + 5, ep[1] + 1); c.lineTo(3.2 + incline * 0.3, -15); c.lineTo(8.5 + f * 3, -5.5 + Math.sin(t / 300) * 0.3); c.lineTo(-8.5 - f * 2, -5); c.lineTo(-3.2 + incline * 0.3, -15); c.closePath(); c.fill();
  c.strokeStyle = q.couleur; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-3.4 + incline * 0.3, -15); c.lineTo(3.4 + incline * 0.3, -15); c.stroke();
  c.save(); c.translate(ep[0] + 1.2, ep[1] - 7.4); c.scale(s, 1);
  c.strokeStyle = '#fff';
  visage(c, b.j.place, 0, 0, 12.4, { corps: q.couleur, yeux: null }); // un liseré de couleur
  visage(c, b.j.place, 0, 0, 11, { corps: NOIR, yeux: '#fff', pupille: '#0D0D12', humeur: dort ? 'dort' : '', regard: [s * 0.9, 0.1] });
  if (b.ko) { c.strokeStyle = '#fff'; c.lineWidth = 0.7; for (const dx of [-1.7, 1.7]) { c.fillStyle = NOIR; c.fillRect(dx - 1.6, -2.4, 3.2, 3.4); c.beginPath(); c.moveTo(dx - 1, -1.6); c.lineTo(dx + 1, 0.4); c.moveTo(dx + 1, -1.6); c.lineTo(dx - 1, 0.4); c.stroke(); } }
  c.restore();
  // Les bras et la lame.
  c.strokeStyle = NOIR; c.lineWidth = 3; c.beginPath(); c.moveTo(ep[0] + 2, ep[1] + 2.4); c.lineTo(b.h[0], b.h[1]); c.moveTo(ep[0] - 2.6, ep[1] + 3); c.lineTo(b.h[0] - 1, b.h[1] + 1.6); c.stroke();
  c.translate(b.h[0], b.h[1]);
  c.rotate(b.angle * RAD);
  const L = 21 * b.long;
  lueur(c, q.couleur, L * 0.55, 0, 11, 0.5);
  c.strokeStyle = NOIR; c.lineWidth = 1.7; c.beginPath(); c.moveTo(-3.4, 0); c.lineTo(1, 0); c.stroke();
  c.strokeStyle = q.couleur; c.lineWidth = 1.2; c.beginPath(); c.moveTo(1.4, -2); c.lineTo(1.4, 2); c.stroke();
  c.fillStyle = q.couleur; c.beginPath(); c.moveTo(1.6, -1.25); c.quadraticCurveTo(L * 0.6, -2.2, L + 0.8, -0.2); c.quadraticCurveTo(L * 0.6, 0.9, 1.6, 1.25); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.moveTo(1.6, -0.75); c.quadraticCurveTo(L * 0.6, -1.5, L, -0.2); c.quadraticCurveTo(L * 0.6, 0.2, 1.6, 0.6); c.fill();
  c.restore();
}
