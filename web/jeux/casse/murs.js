// La géométrie du musée : se cogner, voir à travers une porte, trouver son chemin. Sert à la télé et aux téléphones.
export const MUSEE = { x: 4, y: 13, l: 152, h: 74 }, MUR = 1.3, PORTE = 6.8, RAYON = 1.9;
const CASE = 2;

// Tout ce qui bloque : les murs, les socles (ronds ou carrés) et les portes blindées encore fermées.
export const fermees = plan => plan.portes.filter(p => p.genre === 'blindee' && !p.ouverte).map(p => p.bloc);

// Repousse un rond hors des obstacles.
export function degage(plan, p, r, portes = fermees(plan)) {
  for (let tour = 0; tour < 3; tour++) {
    for (const liste of [plan.murs, plan.blocs, portes]) for (const b of liste) {
      const cx = Math.max(b.x, Math.min(b.x + b.l, p.x)), cy = Math.max(b.y, Math.min(b.y + b.h, p.y)), dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
      if (d >= r) continue;
      if (d > 0.001) { p.x = cx + dx / d * r; p.y = cy + dy / d * r; continue; }
      const g = p.x - b.x, dr = b.x + b.l - p.x, h = p.y - b.y, ba = b.y + b.h - p.y, m = Math.min(g, dr, h, ba);
      if (m === g) p.x = b.x - r; else if (m === dr) p.x = b.x + b.l + r; else if (m === h) p.y = b.y - r; else p.y = b.y + b.h + r;
    }
    for (const b of plan.ronds) {
      const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy) || 0.001;
      if (d < r + b.r) { p.x = b.x + dx / d * (r + b.r); p.y = b.y + dy / d * (r + b.r); }
    }
  }
  return p;
}

// Le trajet (0 à 1) avant de toucher un obstacle, en allant tout droit de a vers b.
export function touche(plan, ax, ay, bx, by, portes = fermees(plan)) {
  const dx = bx - ax, dy = by - ay;
  let mieux = 1;
  for (const liste of [plan.murs, plan.blocs, portes]) for (const r of liste) {
    let entre = 0, sort = mieux;
    if (Math.abs(dx) < 1e-6) { if (ax < r.x || ax > r.x + r.l) continue; } else {
      const u = (r.x - ax) / dx, v = (r.x + r.l - ax) / dx;
      entre = Math.max(entre, Math.min(u, v)); sort = Math.min(sort, Math.max(u, v));
      if (entre > sort) continue;
    }
    if (Math.abs(dy) < 1e-6) { if (ay < r.y || ay > r.y + r.h) continue; } else {
      const u = (r.y - ay) / dy, v = (r.y + r.h - ay) / dy;
      entre = Math.max(entre, Math.min(u, v)); sort = Math.min(sort, Math.max(u, v));
      if (entre > sort) continue;
    }
    if (entre < mieux) mieux = entre;
  }
  const n = dx * dx + dy * dy;
  if (n > 0) for (const r of plan.ronds) {
    const fx = ax - r.x, fy = ay - r.y, b = fx * dx + fy * dy, c = fx * fx + fy * fy - r.r * r.r, k = b * b - n * c;
    if (k < 0) continue;
    const u = (-b - Math.sqrt(k)) / n;
    if (u >= 0 && u < mieux) mieux = u;
  }
  return mieux;
}
export const voit = (plan, ax, ay, bx, by, portes) => touche(plan, ax, ay, bx, by, portes) >= 1;

// Le contour du faisceau d'une lampe, arrêté par les murs.
export function faisceau(plan, x, y, angle, portee, demi, portes, pas = 14) {
  const pts = [[x, y]];
  for (let i = 0; i <= pas; i++) {
    const a = angle - demi + 2 * demi * i / pas, bx = x + Math.cos(a) * portee, by = y + Math.sin(a) * portee, k = touche(plan, x, y, bx, by, portes);
    pts.push([x + (bx - x) * k, y + (by - y) * k]);
  }
  return pts;
}

export const salleDe = (plan, x, y) => plan.salles.findIndex(s => s.rects.some(r => x >= r.x && x <= r.x + r.l && y >= r.y && y <= r.y + r.h));

// --- Les chemins : une grille de cases de deux unités ---

export function grille(plan) {
  const nx = Math.floor(MUSEE.l / CASE), ny = Math.floor(MUSEE.h / CASE), libre = new Uint8Array(nx * ny), porte = new Int8Array(nx * ny).fill(-1), r = RAYON + 0.1;
  const pres = (b, x, y) => Math.hypot(x - Math.max(b.x, Math.min(b.x + b.l, x)), y - Math.max(b.y, Math.min(b.y + b.h, y))) < r;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = MUSEE.x + (i + 0.5) * CASE, y = MUSEE.y + (j + 0.5) * CASE, k = j * nx + i;
    libre[k] = plan.murs.some(b => pres(b, x, y)) || plan.blocs.some(b => pres(b, x, y)) || plan.ronds.some(b => Math.hypot(x - b.x, y - b.y) < r + b.r) ? 0 : 1;
    porte[k] = plan.portes.findIndex(p => p.genre === 'blindee' && pres(p.bloc, x, y));
  }
  return { nx, ny, libre, porte };
}
export const caseEn = (g, x, y) => Math.max(0, Math.min(g.ny - 1, Math.floor((y - MUSEE.y) / CASE))) * g.nx + Math.max(0, Math.min(g.nx - 1, Math.floor((x - MUSEE.x) / CASE)));
export const centre = (g, k) => ({ x: MUSEE.x + (k % g.nx + 0.5) * CASE, y: MUSEE.y + (Math.floor(k / g.nx) + 0.5) * CASE });
export const passe = (plan, k) => plan.grille.libre[k] && (plan.grille.porte[k] < 0 || plan.portes[plan.grille.porte[k]].ouverte);

// La case libre la plus proche : un voleur collé au mur est entre deux cases.
export function pied(plan, x, y) {
  const g = plan.grille, k = caseEn(g, x, y);
  if (passe(plan, k)) return k;
  let mieux = -1, d = 1e9;
  const ci = k % g.nx, cj = Math.floor(k / g.nx);
  for (let r = 1; r < 6 && mieux < 0; r++) for (let j = Math.max(0, cj - r); j <= Math.min(g.ny - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(g.nx - 1, ci + r); i++) {
    const n = j * g.nx + i, c = centre(g, n), e = Math.hypot(c.x - x, c.y - y);
    if (passe(plan, n) && e < d) { d = e; mieux = n; }
  }
  return mieux < 0 ? k : mieux;
}

export const VOISINS = [[1, 0, 5], [-1, 0, 5], [0, 1, 5], [0, -1, 5], [1, 1, 7], [1, -1, 7], [-1, 1, 7], [-1, -1, 7]];
// La distance de chaque case jusqu'à un but (cinq par case). « cher » ajoute un prix à certaines cases.
export function champ(plan, x, y, cher = null, ouvre = () => false) {
  const g = plan.grille, d = new Int32Array(g.nx * g.ny).fill(1e9), seaux = [], but = pied(plan, x, y);
  const ok = k => g.libre[k] && (g.porte[k] < 0 || plan.portes[g.porte[k]].ouverte || ouvre(g.porte[k]));
  d[but] = 0; seaux[0] = [but];
  for (let c = 0; c < seaux.length; c++) for (const k of seaux[c] || []) {
    if (d[k] !== c) continue;
    const i = k % g.nx, j = Math.floor(k / g.nx);
    for (const [di, dj, prix] of VOISINS) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= g.nx || b >= g.ny) continue;
      const n = b * g.nx + a;
      if (!ok(n) || (di && dj && !(ok(j * g.nx + a) && ok(b * g.nx + i)))) continue; // on ne coupe pas les coins
      const v = c + prix + (cher ? cher[n] : 0);
      if (v < d[n]) { d[n] = v; (seaux[v] = seaux[v] || []).push(n); }
    }
  }
  return d;
}

function toutDroit(plan, ax, ay, bx, by) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay));
  for (let i = 1; i <= n; i++) if (!passe(plan, caseEn(plan.grille, ax + (bx - ax) * i / n, ay + (by - ay) * i / n))) return false;
  return true;
}
// La direction à prendre pour descendre vers le but, et la distance qui reste, en unités.
export function suit(plan, d, x, y, loin = 7) {
  const g = plan.grille;
  let k = pied(plan, x, y), vise = centre(g, k);
  const reste = d[k];
  for (let pas = 0; pas < loin; pas++) {
    const i = k % g.nx, j = Math.floor(k / g.nx);
    let mieux = -1, m = d[k];
    for (const [di, dj] of VOISINS) {
      const a = i + di, b = j + dj, n = b * g.nx + a;
      if (a < 0 || b < 0 || a >= g.nx || b >= g.ny || d[n] >= m) continue;
      if (di && dj && !(passe(plan, j * g.nx + a) && passe(plan, b * g.nx + i))) continue;
      m = d[n]; mieux = n;
    }
    if (mieux < 0) break;
    k = mieux;
    const c = centre(g, k);
    if (pas && !toutDroit(plan, x, y, c.x, c.y)) break;
    vise = c;
  }
  const dx = vise.x - x, dy = vise.y - y, l = Math.hypot(dx, dy) || 1;
  return { x: dx / l, y: dy / l, reste: reste >= 1e9 ? Infinity : reste / 5 * CASE, vise };
}
