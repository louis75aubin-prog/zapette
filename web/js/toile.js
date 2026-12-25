// La toile : ce qui sert à dessiner un jeu animé. L'image fait toujours au moins 160 sur 90 unités, quel que soit l'écran.
import { PERSONNAGES } from './personnages.js';

const PIXELS_MAX = 2.4e6; // au-delà, une télé ou un vieux portable ne suit plus
export const TAU = Math.PI * 2;
export const borne = (v, a, b) => Math.min(b, Math.max(a, v));
export const mele = (a, b, k) => a + (b - a) * k;
export const doux = (ecart, tau) => 1 - Math.exp(-ecart / tau);

export class Toile {
  constructor(scene, largeur = 160, hauteur = 90) {
    this.el = document.createElement('canvas');
    this.el.className = 'toile';
    scene.append(this.el);
    this.c = this.el.getContext('2d', { alpha: false });
    this.L = largeur; this.H = hauteur;
    this.finesse = 1; this.lenteur = 0;
    this.secousse = 0;
    this.mesure();
  }

  // Suit la taille de la fenêtre. Rend vrai si elle a changé.
  mesure() {
    const l = window.innerWidth, h = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, Math.sqrt(PIXELS_MAX / Math.max(1, l * h))) * this.finesse;
    if (this.l === l && this.h === h && this.dpr === dpr) return false;
    this.l = l; this.h = h; this.dpr = dpr;
    this.el.width = Math.max(1, Math.round(l * dpr));
    this.el.height = Math.max(1, Math.round(h * dpr));
    this.zoom = Math.min(l / this.L, h / this.H) * dpr; // pixels par unité
    this.margeX = (this.el.width / this.zoom - this.L) / 2;
    this.margeY = (this.el.height / this.zoom - this.H) / 2;
    return true;
  }

  // Début d'une image. Si l'appareil peine, on dessine un peu moins fin plutôt que de saccader.
  debut(ecart, cam = null) {
    if (ecart > 24 && ecart < 95) this.lenteur++; else if (this.lenteur > 0) this.lenteur -= 0.25;
    if (this.lenteur > 45 && this.finesse > 0.55) { this.finesse -= 0.2; this.lenteur = 0; }
    const change = this.mesure();
    this.secousse *= Math.exp(-ecart / 120);
    const s = this.secousse, z = this.zoom * (cam ? cam.z : 1);
    const dx = s > 0.05 ? (Math.random() - 0.5) * s : 0, dy = s > 0.05 ? (Math.random() - 0.5) * s : 0;
    const x = cam ? cam.x : this.L / 2, y = cam ? cam.y : this.H / 2;
    this.c.setTransform(z, 0, 0, z, this.el.width / 2 - (x + dx) * z, this.el.height / 2 - (y + dy) * z);
    this.c.globalAlpha = 1;
    this.c.globalCompositeOperation = 'source-over';
    return change;
  }

  tremble(force) { this.secousse = Math.max(this.secousse, force); }
}

// Une image préparée d'avance, à la finesse de la toile : on la recopie au lieu de tout redessiner.
export function calque(largeur, hauteur, zoom, peint) {
  const el = document.createElement('canvas');
  el.width = Math.max(1, Math.ceil(largeur * zoom));
  el.height = Math.max(1, Math.ceil(hauteur * zoom));
  const c = el.getContext('2d');
  c.scale(zoom, zoom);
  peint(c);
  return el;
}

const teintes = new Map();
export function avec(couleur, alpha) {
  let t = teintes.get(couleur);
  if (!t) { const n = parseInt(couleur.slice(1), 16); teintes.set(couleur, t = [n >> 16, (n >> 8) & 255, n & 255]); }
  return `rgba(${t[0]},${t[1]},${t[2]},${alpha})`;
}
export function entre(a, b, k) {
  avec(a, 1); avec(b, 1);
  const x = teintes.get(a), y = teintes.get(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
}

// Une tache de lumière douce, préparée une fois par couleur : bien plus rapide qu'un vrai flou.
const taches = new Map();
export function lueur(c, couleur, x, y, rayon, force = 1) {
  let t = taches.get(couleur);
  if (!t) {
    t = document.createElement('canvas');
    t.width = t.height = 96;
    const k = t.getContext('2d'), g = k.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, avec(couleur, 1)); g.addColorStop(0.35, avec(couleur, 0.42)); g.addColorStop(1, avec(couleur, 0));
    k.fillStyle = g;
    k.fillRect(0, 0, 96, 96);
    taches.set(couleur, t);
  }
  const avant = c.globalAlpha, mode = c.globalCompositeOperation;
  c.globalAlpha = avant * force;
  c.globalCompositeOperation = 'lighter';
  c.drawImage(t, x - rayon, y - rayon, rayon * 2, rayon * 2);
  c.globalAlpha = avant;
  c.globalCompositeOperation = mode;
}

export function coins(c, x, y, l, h, r) {
  c.moveTo(x + r, y);
  c.arcTo(x + l, y, x + l, y + h, r); c.arcTo(x + l, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + l, y, r);
  c.closePath();
}

// Les formes des personnages, centrées sur zéro et hautes d'environ une unité.
const formes = [];
export function forme(place) {
  if (formes[place]) return formes[place];
  const nombres = s => { const o = {}; s.replace(/(\w+)="([\d.]+)"/g, (tout, cle, v) => { o[cle] = Number(v); return ''; }); return o; };
  const p = new Path2D(), corps = PERSONNAGES[place].corps, n = nombres(corps), trait = corps.match(/ d="([^"]+)"/);
  if (trait) p.addPath(new Path2D(trait[1]));
  else if (n.r) p.arc(n.cx, n.cy, n.r, 0, TAU);
  else coins(p, n.x, n.y, n.width, n.height, n.rx);
  return (formes[place] = p);
}

const YEUX = { triangle: 14, étoile: 2, croix: 0 };
// Un personnage vu de face, sans bras ni jambes. « regard » : [x, y] de -1 à 1. humeur : 'oh', 'dort' ou rien.
export function visage(c, place, x, y, taille, { regard = [0, 0], humeur = '', corps = null, yeux = '#fff', pupille = '#1D1D1F', angle = 0, clin = false } = {}) {
  const p = PERSONNAGES[place], oy = YEUX[p.nom] === undefined ? -5 : YEUX[p.nom];
  c.save();
  c.translate(x, y);
  if (angle) c.rotate(angle);
  c.scale(taille / 88, taille / 88);
  c.save();
  c.translate(-70, -69);
  c.fillStyle = c.strokeStyle = corps || p.couleur;
  c.lineWidth = 9; c.lineJoin = 'round';
  c.fill(forme(place)); c.stroke(forme(place));
  c.restore();
  if (yeux) {
    c.lineCap = 'round';
    for (const cote of [-13, 13]) {
      if (humeur === 'dort' || clin) {
        c.strokeStyle = pupille; c.lineWidth = 5; c.beginPath(); c.arc(cote, oy - 4, 8, 0.4, Math.PI - 0.4); c.stroke();
        continue;
      }
      c.fillStyle = yeux; c.beginPath(); c.arc(cote, oy, humeur === 'oh' ? 13 : 11, 0, TAU); c.fill();
      c.fillStyle = pupille; c.beginPath(); c.arc(cote + regard[0] * 5, oy + regard[1] * 5, 5.5, 0, TAU); c.fill();
    }
    c.strokeStyle = c.fillStyle = pupille; c.lineWidth = 5;
    c.beginPath();
    if (humeur === 'oh') { c.arc(0, oy + 21, 6, 0, TAU); c.fill(); } else { c.arc(0, oy + 14, 9, 0.5, Math.PI - 0.5); c.stroke(); }
  }
  c.restore();
}

// Un trait de néon : large et pâle, puis fin et presque blanc.
export function neon(c, couleur, largeur, trace, force = 1) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  c.globalCompositeOperation = 'lighter';
  for (const [l, a] of [[largeur * 5, 0.1], [largeur * 2.6, 0.22], [largeur * 1.2, 0.9]]) {
    c.lineWidth = l; c.strokeStyle = avec(couleur, a * force);
    c.beginPath(); trace(c); c.stroke();
  }
  c.lineWidth = largeur * 0.45; c.strokeStyle = `rgba(255,255,255,${0.85 * force})`;
  c.beginPath(); trace(c); c.stroke();
  c.restore();
}

// Éclats, fumée, étincelles : tout ce qui vole et disparaît.
export class Eclats {
  constructor(max = 500) { this.max = max; this.liste = []; }

  // genre : 'plein' (rond), 'lueur' (lumière), 'trait' (étincelle étirée), 'carre' (confetti)
  ajoute(x, y, vx, vy, duree, taille, couleur, genre = 'plein', chute = 0, frein = 1) {
    if (this.liste.length >= this.max) this.liste.shift();
    this.liste.push({ x, y, vx, vy, duree, age: 0, taille, couleur, genre, chute, frein, tour: Math.random() * TAU });
  }

  gerbe(x, y, n, vitesse, couleurs, { duree = 700, taille = 1, genre = 'plein', chute = 0, frein = 2, angle = 0, ouverture = TAU } = {}) {
    for (let i = 0; i < n; i++) {
      const a = angle + (Math.random() - 0.5) * ouverture, v = vitesse * (0.25 + Math.random() * 0.75);
      this.ajoute(x, y, Math.cos(a) * v, Math.sin(a) * v, duree * (0.5 + Math.random() * 0.5), taille * (0.5 + Math.random()), couleurs[i % couleurs.length], genre, chute, frein);
    }
  }

  avance(ecart) {
    const s = ecart / 1000;
    let k = 0;
    for (const p of this.liste) {
      p.age += ecart;
      if (p.age >= p.duree) continue;
      const f = Math.exp(-p.frein * s);
      p.vx *= f; p.vy = p.vy * f + p.chute * s;
      p.x += p.vx * s; p.y += p.vy * s;
      this.liste[k++] = p;
    }
    this.liste.length = k;
  }

  dessine(c) {
    for (const p of this.liste) {
      const r = 1 - p.age / p.duree;
      if (p.genre === 'lueur') { lueur(c, p.couleur, p.x, p.y, p.taille * (0.5 + r * 0.5) * 2.2, r); continue; }
      c.globalAlpha = Math.min(1, r * 1.6);
      if (p.genre === 'trait') {
        c.strokeStyle = p.couleur; c.lineWidth = p.taille * 0.4 * r; c.lineCap = 'round';
        c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045); c.stroke();
      } else if (p.genre === 'carre') {
        const t = p.taille, a = p.tour + p.age / 160;
        c.fillStyle = p.couleur;
        c.save(); c.translate(p.x, p.y); c.rotate(a); c.scale(1, Math.cos(p.age / 110 + p.tour)); c.fillRect(-t / 2, -t / 2, t, t); c.restore();
      } else {
        c.fillStyle = p.couleur;
        c.beginPath(); c.arc(p.x, p.y, p.taille * (p.genre === 'fumee' ? 1.6 - r : 0.4 + r * 0.6), 0, TAU); c.fill();
      }
    }
    c.globalAlpha = 1;
  }
}

export const POLICE = '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, "Segoe UI", Roboto, sans-serif';
export function ecrit(c, texte, x, y, taille, couleur = '#fff', { gras = 700, aligne = 'center', contour = '' } = {}) {
  c.font = `${gras} ${taille}px ${POLICE}`;
  c.textAlign = aligne;
  c.textBaseline = 'middle';
  if (contour) { c.strokeStyle = contour; c.lineWidth = taille * 0.22; c.lineJoin = 'round'; c.strokeText(texte, x, y); }
  c.fillStyle = couleur;
  c.fillText(texte, x, y);
}

// Le prénom d'un joueur, sur une pastille à sa couleur.
const largeurs = new Map();
export function etiquette(c, texte, place, x, y, taille) {
  c.font = `700 ${taille}px ${POLICE}`;
  const clef = texte + taille;
  if (!largeurs.has(clef)) largeurs.set(clef, c.measureText(texte).width);
  const l = largeurs.get(clef) + taille * 1.1, h = taille * 1.45;
  c.fillStyle = PERSONNAGES[place].couleur;
  c.beginPath(); coins(c, x - l / 2, y - h / 2, l, h, h / 2); c.fill();
  c.fillStyle = '#101018'; // du noir : il se lit sur les huit couleurs
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(texte, x, y + taille * 0.04);
}

// Une étoile à cinq branches, centrée.
export function branche(c, x, y, r, angle = 0) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = angle - Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.46 : r;
    c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.closePath();
}
