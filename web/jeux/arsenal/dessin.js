// Le dessin d'Arsenal : une fête foraine la nuit, tout en néon.
import { PERSONNAGES } from '../../js/personnages.js';
import { calque, lueur, neon, visage, avec, coins, ecrit, etiquette, forme, borne, branche, TAU } from '../../js/toile.js';

export const CAMPS = [{ nom: 'L’équipe bleue', couleur: '#35C8FF' }, { nom: 'L’équipe rose', couleur: '#FF4FB0' }];
const AMPOULES = ['#FFD86B', '#FF6FA8', '#6FE3FF', '#B48CFF'];

function tente(c, x, y, l, h, sombre, clair, n) {
  c.save();
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * 0.12, y - h * 0.5); c.quadraticCurveTo(x + l * 0.42, y - h * 0.62, x + l / 2, y - h); c.quadraticCurveTo(x + l * 0.58, y - h * 0.62, x + l * 0.88, y - h * 0.5); c.lineTo(x + l, y); c.closePath();
  c.fillStyle = sombre; c.fill(); c.clip();
  c.fillStyle = clair;
  for (let i = 0; i < n; i += 2) { const a = x + l * i / n, b = x + l * (i + 1) / n; c.beginPath(); c.moveTo(x + l / 2, y - h); c.lineTo(b, y - h * 0.45); c.lineTo(b, y + 2); c.lineTo(a, y + 2); c.lineTo(a, y - h * 0.45); c.closePath(); c.fill(); }
  c.restore();
  c.fillStyle = clair; c.beginPath(); c.moveTo(x + l / 2, y - h - 6); c.lineTo(x + l / 2 + 5, y - h - 4.4); c.lineTo(x + l / 2, y - h - 2.8); c.fill();
  c.strokeStyle = clair; c.lineWidth = 0.4; c.beginPath(); c.moveTo(x + l / 2, y - h); c.lineTo(x + l / 2, y - h - 6); c.stroke();
}

export class Decor {
  dessine(c, toile, t) {
    const mx = toile.margeX + 6, my = toile.margeY + 6;
    if (!this.image || this.zoom !== toile.zoom || this.mx !== mx) {
      this.zoom = toile.zoom; this.mx = mx; this.my = my;
      this.image = calque(160 + 2 * mx, 90 + 2 * my, toile.zoom, k => { k.translate(mx, my); this.fond(k, mx, my); });
    }
    c.drawImage(this.image, -mx, -my, 160 + 2 * mx, 90 + 2 * my);
    // La grande roue tourne.
    const a0 = t / 9000;
    c.strokeStyle = 'rgba(142,128,255,.30)'; c.lineWidth = 0.5;
    c.beginPath(); c.arc(80, 47, 33, 0, TAU); c.moveTo(110, 47); c.arc(80, 47, 30, 0, TAU);
    for (let i = 0; i < 14; i++) { const a = a0 + i * TAU / 14; c.moveTo(80, 47); c.lineTo(80 + Math.cos(a) * 33, 47 + Math.sin(a) * 33); }
    c.stroke();
    for (let i = 0; i < 14; i++) {
      const a = a0 + i * TAU / 14, x = 80 + Math.cos(a) * 33, y = 47 + Math.sin(a) * 33, q = AMPOULES[i % 4];
      lueur(c, q, x, y + 1, 4.6, 0.42);
      c.fillStyle = avec(q, 0.5); c.beginPath(); c.arc(x, y + 1.6, 1.8, 0, Math.PI); c.fill();
      c.fillStyle = avec(q, 0.28); c.beginPath(); c.arc(x, y + 1.4, 1.8, Math.PI, TAU); c.fill();
    }
    // Les guirlandes : les ampoules s'allument l'une après l'autre.
    for (const [x0, x1, y0, creux] of [[-mx, 50, 4, 9], [50, 110, 4, 7], [110, 160 + mx, 4, 9]]) {
      c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 0.25; c.beginPath(); c.moveTo(x0, y0 - my + 6); c.quadraticCurveTo((x0 + x1) / 2, y0 - my + 6 + creux * 2, x1, y0 - my + 6); c.stroke();
      for (let i = 1; i < 12; i++) { const u = i / 12, x = x0 + (x1 - x0) * u, y = y0 - my + 6 + creux * 4 * u * (1 - u), q = AMPOULES[i % 4], k = 0.35 + 0.65 * Math.max(0, Math.sin(t / 260 - i * 0.9)); lueur(c, q, x, y + 0.6, 2.6, k * 0.7); c.fillStyle = avec(q, 0.4 + 0.6 * k); c.beginPath(); c.arc(x, y + 0.6, 0.5, 0, TAU); c.fill(); }
    }
  }

  fond(c, mx, my) {
    const g = c.createLinearGradient(0, -my, 0, 90 + my);
    g.addColorStop(0, '#0B0920'); g.addColorStop(0.55, '#1D1340'); g.addColorStop(1, '#361A52');
    c.fillStyle = g; c.fillRect(-mx, -my, 160 + 2 * mx, 90 + 2 * my);
    let s = 7; const h = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${0.1 + h() * 0.4})`; const r = 0.1 + h() * 0.22; c.beginPath(); c.arc(-mx + h() * (160 + 2 * mx), -my + h() * 58, r, 0, TAU); c.fill(); }
    lueur(c, '#7A3CFF', 80, 60, 75, 0.35); lueur(c, '#FF4FB0', 10, 92, 50, 0.22); lueur(c, '#35C8FF', 150, 92, 50, 0.2);
    // Le grand huit, au loin.
    c.strokeStyle = 'rgba(122,96,220,.34)'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-mx, 70); c.bezierCurveTo(4, 30, 16, 30, 26, 62); c.bezierCurveTo(32, 80, 40, 60, 46, 66); c.stroke();
    c.lineWidth = 0.3; c.beginPath(); for (let x = -mx; x < 46; x += 3.2) { c.moveTo(x, 70 - 28 * Math.exp(-((x - 12) ** 2) / 110)); c.lineTo(x, 90); } c.stroke();
    tente(c, 112, 90, 44, 30, '#241344', '#34195A', 10);
    tente(c, 30, 92, 34, 21, '#201140', '#2F1752', 8);
    tente(c, 62, 94, 38, 17, '#2A1450', '#3B1C62', 8);
    tente(c, -mx - 6, 93, 34 + mx, 24, '#241344', '#37195C', 10);
    c.fillStyle = '#1A0D33'; c.fillRect(-mx, 88, 160 + 2 * mx, 10 + my);
  }
}

// Les armes, tenues par la main à l'origine et pointées vers la droite. Des jouets de fête foraine.
export function arme(c, nom, couleur, { tend = 0, t = 0 } = {}) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  c.fillStyle = '#15102B'; c.strokeStyle = couleur; c.lineWidth = 0.55;
  const bloc = (x, y, l, h, r) => { c.beginPath(); coins(c, x, y, l, h, r); c.fill(); c.stroke(); };
  if (nom === 'blaster') { bloc(-0.8, 0, 2, 3.2, 0.7); bloc(-1.6, -2, 6.6, 2.7, 1.1); bloc(5, -1.5, 1.9, 1.7, 0.6); lueur(c, couleur, 7.2, -0.7, 2.6, 0.9); c.fillStyle = '#fff'; c.beginPath(); c.arc(2.4, -0.7, 0.55, 0, TAU); c.fill(); }
  if (nom === 'pompe') { bloc(-4, -0.6, 3.6, 2.4, 0.9); bloc(-1.2, -1.7, 9.8, 1.5, 0.6); bloc(-1.2, -0.2, 9.8, 1.5, 0.6); c.fillStyle = couleur; c.beginPath(); coins(c, 2.6, -0.4, 3.6, 2.2, 0.8); c.fill(); }
  if (nom === 'grenade') { c.beginPath(); c.arc(1.6, -0.2, 2.5, 0, TAU); c.fill(); c.stroke(); bloc(0.8, -3.7, 1.6, 1.2, 0.3); c.strokeStyle = '#fff'; c.lineWidth = 0.4; c.beginPath(); c.arc(1.6, -0.2, 1.3, t / 200, t / 200 + 4); c.stroke(); lueur(c, couleur, 1.6, -0.2, 4, 0.5); }
  if (nom === 'arc') {
    const r = 1.6 * tend;
    neon(c, couleur, 0.7, k => { k.moveTo(-0.6 + r * 0.4, -6 + r * 0.5); k.quadraticCurveTo(5, 0, -0.6 + r * 0.4, 6 - r * 0.5); });
    c.strokeStyle = '#fff'; c.lineWidth = 0.25; c.beginPath(); c.moveTo(-0.6 + r * 0.4, -6 + r * 0.5); c.lineTo(-0.8 - r * 2.2, 0); c.lineTo(-0.6 + r * 0.4, 6 - r * 0.5); c.stroke();
    c.save(); c.translate(-0.8 - r * 2.2, 0); fleche(c, couleur); c.restore();
  }
  if (nom === 'sabre') { neon(c, couleur, 1.1, k => { k.moveTo(2, 0); k.quadraticCurveTo(7, -0.4, 11.5, -1.4); }); c.strokeStyle = '#15102B'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-1.6, 0); c.lineTo(1.4, 0); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(1.6, -1.2); c.lineTo(1.6, 1.2); c.stroke(); }
  c.restore();
}
export function fleche(c, couleur) {
  c.strokeStyle = '#fff'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(8, 0); c.stroke();
  c.fillStyle = couleur; c.beginPath(); c.moveTo(9.4, 0); c.lineTo(7.2, -1.1); c.lineTo(7.2, 1.1); c.fill();
  c.strokeStyle = couleur; c.beginPath(); c.moveTo(0, 0); c.lineTo(-1, -0.9); c.moveTo(0, 0); c.lineTo(-1, 0.9); c.moveTo(1, 0); c.lineTo(0, -0.9); c.moveTo(1, 0); c.lineTo(0, 0.9); c.stroke();
}

// Le plateau volant. Sa lumière dit l'équipe, ou le joueur.
export function plateau(c, x, y, couleur, t) {
  lueur(c, couleur, x, y + 2, 13, 0.4);
  c.fillStyle = '#150E2C'; c.beginPath(); c.ellipse(x, y + 0.9, 10, 2.3, 0, 0, TAU); c.fill();
  c.strokeStyle = couleur; c.lineWidth = 0.55; c.beginPath(); c.ellipse(x, y, 10, 2, 0, 0, TAU); c.stroke();
  for (let i = 0; i < 7; i++) { const a = Math.PI * (i + 0.5) / 7; c.fillStyle = (Math.floor(t / 160) + i) % 3 ? avec(couleur, 0.45) : '#fff'; c.beginPath(); c.arc(x + Math.cos(a) * 9.6, y + 1 + Math.sin(a) * 1.9, 0.38, 0, TAU); c.fill(); }
}

// L'abri : un panneau de lumière. Il pâlit à mesure qu'il s'use, et clignote avant de s'éteindre.
export function abri(c, x, y, leve, force, eteint, couleur, t) {
  if (leve < 0.04) { c.strokeStyle = avec(couleur, 0.5); c.lineWidth = 0.7; c.beginPath(); c.moveTo(x - 6.6, y - 0.6); c.lineTo(x + 6.6, y - 0.6); c.stroke(); return; }
  const h = 11 * leve, r = Math.min(1.8, h / 2), faible = force < 0.3 && Math.floor(t / 90) % 2, vif = eteint ? 0.12 : faible ? 0.35 : 0.55 + 0.45 * force;
  c.fillStyle = eteint ? 'rgba(20,14,42,.35)' : `rgba(24,16,54,${0.55 + 0.3 * force})`;
  c.beginPath(); coins(c, x - 7.4, y - h, 14.8, h, r); c.fill();
  c.save(); c.beginPath(); coins(c, x - 7.4, y - h, 14.8, h, r); c.clip();
  c.fillStyle = avec(couleur, 0.32 * vif); c.fillRect(x - 7.4, y - h * force, 14.8, h);
  c.strokeStyle = avec(couleur, 0.35 * vif); c.lineWidth = 0.9; c.beginPath(); for (let i = -2; i < 5; i++) { c.moveTo(x - 7.4 + i * 4, y); c.lineTo(x - 7.4 + i * 4 + h, y - h); } c.stroke();
  c.restore();
  if (eteint) { c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 0.4; c.setLineDash([1.2, 1.2]); c.beginPath(); coins(c, x - 7.4, y - h, 14.8, h, r); c.stroke(); c.setLineDash([]); } else neon(c, couleur, 0.6, k => coins(k, x - 7.4, y - h, 14.8, h, r), vif);
}

export function vie(c, x, y, k, couleur, mal) {
  c.fillStyle = 'rgba(8,5,22,.75)'; c.beginPath(); coins(c, x - 6.8, y - 1.1, 13.6, 2.2, 1.1); c.fill();
  if (mal > 0) { c.fillStyle = `rgba(255,255,255,${mal})`; c.beginPath(); coins(c, x - 6.4, y - 0.7, 12.8, 1.4, 0.7); c.fill(); }
  if (k > 0.02) { c.fillStyle = k < 0.3 ? '#FF453A' : couleur; c.beginPath(); coins(c, x - 6.4, y - 0.7, Math.max(1.4, 12.8 * k), 1.4, 0.7); c.fill(); }
}

// Le viseur : l'anneau est aussi le chargeur, chaque segment est un tir.
export function viseur(c, place, x, y, { nom, coups, max, charge = 0, tend = 0, cible = null, pale = false, t = 0 }) {
  const q = PERSONNAGES[place].couleur;
  c.save();
  if (pale) c.globalAlpha = 0.35;
  const r = nom === 'pompe' ? 6 : nom === 'arc' ? 7 - 3.6 * tend : nom === 'grenade' ? 5.2 : 4.1, n = nom === 'arc' || nom === 'sabre' ? 3 : max;
  if (cible) { c.strokeStyle = avec(q, 0.7); c.lineWidth = 0.4; c.setLineDash([1.4, 1.1]); c.lineDashOffset = -t / 40; c.beginPath(); c.moveTo(x, y); c.lineTo(cible.x, cible.y); c.moveTo(cible.x + 7.4, cible.y); c.arc(cible.x, cible.y, 7.4, 0, TAU); c.stroke(); c.setLineDash([]); }
  for (const [largeur, sombre] of [[2, true], [1.05, false]]) for (let i = 0; i < n; i++) {
    const trou = n > 1 ? 0.13 : 0, a = -Math.PI / 2 + i * TAU / n + trou + (nom === 'grenade' ? t / 900 : 0), b = a + TAU / n - 2 * trou, plein = nom === 'arc' || nom === 'sabre' ? coups > 0 : i < coups;
    c.strokeStyle = sombre ? 'rgba(8,5,22,.6)' : plein ? q : 'rgba(255,255,255,.28)'; c.lineWidth = largeur;
    c.beginPath(); c.arc(x, y, r, a, b); c.stroke();
  }
  if (charge > 0 && coups < max) { c.strokeStyle = '#fff'; c.lineWidth = 0.8; c.beginPath(); c.arc(x, y, r + 1.7, -Math.PI / 2, -Math.PI / 2 + TAU * borne(charge, 0, 1)); c.stroke(); }
  c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 0.62, 0, TAU); c.fill();
  // Sa forme, à côté : on se retrouve aussi sans les couleurs.
  c.translate(x + r + 1.6, y - r - 0.6); c.scale(0.035, 0.035); c.translate(-70, -69);
  c.fillStyle = q; c.strokeStyle = 'rgba(8,5,22,.7)'; c.lineWidth = 26; c.lineJoin = 'round'; c.stroke(forme(place)); c.fill(forme(place));
  c.restore();
}

// Une main ronde et l'arme au bout, tournées vers ce qu'on vise.
export function tenue(c, place, nom, x, y, angle, options) {
  const q = PERSONNAGES[place], gauche = Math.cos(angle) < 0;
  c.save();
  c.translate(x + Math.cos(angle) * 7.6, y + 1.4 + Math.sin(angle) * 6.6);
  c.rotate(angle); if (gauche) c.scale(1, -1);
  c.scale(1.12, 1.12);
  arme(c, nom, q.couleur, options);
  c.fillStyle = q.ombre; c.beginPath(); c.arc(0, 0.5, 1.5, 0, TAU); c.fill();
  c.restore();
}

export function lignes(c, armes, t) { // la liste des armes, sur l'écran du choix
  armes.forEach(([id, A], i) => {
    const y = 25 + i * 11.4, q = AMPOULES[i % 4];
    c.fillStyle = 'rgba(12,8,30,.66)'; c.beginPath(); coins(c, 14, y - 4.9, 132, 9.8, 3); c.fill();
    c.save(); c.translate(id === 'sabre' ? 19 : id === 'arc' ? 23 : 21, y + 0.4); if (id === 'arc') c.scale(0.72, 0.72); arme(c, id, q, { tend: 0.5, t }); c.restore();
    ecrit(c, A.nom, 36, y + 0.2, 4.6, '#fff', { aligne: 'left' });
    ecrit(c, A.texte, 59, y + 0.3, 2.95, 'rgba(255,255,255,.82)', { aligne: 'left', gras: 500 });
  });
}
export { ecrit, etiquette, visage, neon, lueur, branche };
