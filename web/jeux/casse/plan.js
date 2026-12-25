// Le plan du musée, tiré au hasard puis vérifié : on ne garde que ceux où un voleur prudent peut réussir sans être vu.
import { MUSEE, MUR, PORTE, grille, champ, caseEn, centre, passe, pied, VOISINS, voit, fermees } from './murs.js';
import { Garde, LAMPE } from './gardes.js';

export const THEMES = ['Égypte', 'Rome', 'Japon', 'Vikings', 'Dinosaures', 'Espace', 'Océan', 'Rois', 'Masques', 'Pirates', 'Robots', 'Jardin', 'Miroirs', 'Cristaux', 'Chevaliers'];
export const OEUVRES = [['le scarabée', 'du scarabée'], ['le collier', 'du collier'], ['la couronne', 'de la couronne'], ['le masque', 'du masque'], ['le violon', 'du violon'], ['le vase', 'du vase'], ['la statuette', 'de la statuette'], ['le diamant', 'du diamant']];
export const ISSUES = ['le toit', 'le quai', 'l’égout'];
const melange = (l, hasard) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Les lignes d'une rangée, un peu irrégulières.
const lignes = (debut, total, n, jeu, hasard) => { const p = total / n, l = [debut]; for (let i = 1; i < n; i++) l.push(debut + p * i + (hasard() - 0.5) * jeu); l.push(debut + total); return l; };

function dessinePieces(hasard) {
  const C = 5, L = 3, xs = lignes(MUSEE.x, MUSEE.l, C, 7, hasard), ys = lignes(MUSEE.y, MUSEE.h, L, 4, hasard), a = new Array(C * L).fill(-1), salles = [];
  const rect = k => { const i = k % C, j = Math.floor(k / C); return { x: xs[i], y: ys[j], l: xs[i + 1] - xs[i], h: ys[j + 1] - ys[j] }; };
  let fusions = 4;
  for (const k of melange(a.map((v, i) => i), hasard)) { // quelques salles prennent deux cases
    if (a[k] >= 0) continue;
    const i = k % C, j = Math.floor(k / C), n = melange([i < C - 1 ? k + 1 : -1, j < L - 1 ? k + C : -1, i ? k - 1 : -1, j ? k - C : -1], hasard).find(v => v >= 0 && a[v] < 0);
    const cases = fusions > 0 && n !== undefined ? [k, n].sort((u, v) => u - v) : [k];
    if (cases.length > 1) fusions--;
    for (const c of cases) a[c] = salles.length;
    const r = cases.map(rect), x = Math.min(...r.map(q => q.x)), y = Math.min(...r.map(q => q.y));
    salles.push({ i: salles.length, cases, rects: [{ x, y, l: Math.max(...r.map(q => q.x + q.l)) - x, h: Math.max(...r.map(q => q.y + q.h)) - y }] });
  }
  // Les cloisons : un trait entre deux cases de salles différentes, ou avec le dehors.
  const cloisons = [];
  for (let i = 0; i <= C; i++) for (let j = 0; j < L; j++) { const g = i ? a[j * C + i - 1] : -1, d = i < C ? a[j * C + i] : -1; if (g !== d) cloisons.push({ debout: true, fixe: xs[i], de: ys[j], a: ys[j + 1], u: g, v: d }); }
  for (let j = 0; j <= L; j++) for (let i = 0; i < C; i++) { const h = j ? a[(j - 1) * C + i] : -1, b = j < L ? a[j * C + i] : -1; if (h !== b) cloisons.push({ debout: false, fixe: ys[j], de: xs[i], a: xs[i + 1], u: h, v: b }); }
  return { salles, cloisons };
}

// Les murs, troués aux portes. Les morceaux alignés sont recollés.
function monteMurs(cloisons, trous) {
  const murs = [], groupes = new Map();
  for (const c of cloisons) { const k = c.debout + ':' + c.fixe; if (!groupes.has(k)) groupes.set(k, []); groupes.get(k).push(c); }
  for (const g of groupes.values()) {
    g.sort((p, q) => p.de - q.de);
    const { debout, fixe } = g[0], bouts = [];
    for (const c of g) { const d = bouts[bouts.length - 1]; if (d && Math.abs(d[1] - c.de) < 0.01) d[1] = c.a; else bouts.push([c.de, c.a]); }
    for (const [de, a] of bouts) {
      const t = trous.filter(p => p.debout === debout && p.fixe === fixe && p.ou > de && p.ou < a).map(p => [p.ou - PORTE / 2, p.ou + PORTE / 2]).sort((p, q) => p[0] - q[0]);
      let d = de - MUR / 2;
      for (const [x, y] of t.concat([[a + MUR / 2, 0]])) { murs.push(debout ? { x: fixe - MUR / 2, y: d, l: MUR, h: x - d } : { x: d, y: fixe - MUR / 2, l: x - d, h: MUR }); d = y; }
    }
  }
  return murs;
}

const milieu = s => ({ x: s.rects[0].x + s.rects[0].l / 2, y: s.rects[0].y + s.rects[0].h / 2 });

function essaie(hasard, { gardes, lasers }) {
  const { salles, cloisons } = dessinePieces(hasard), n = salles.length;
  const entre = new Map(); // les endroits où une porte est possible
  for (const c of cloisons) if (c.u >= 0 && c.v >= 0 && c.a - c.de >= PORTE + 5) { const k = Math.min(c.u, c.v) + '-' + Math.max(c.u, c.v); if (!entre.has(k) || entre.get(k).a - entre.get(k).de < c.a - c.de) entre.set(k, c); }
  const paires = melange([...entre.entries()].map(([k, c]) => ({ a: Number(k.split('-')[0]), b: Number(k.split('-')[1]), c })), hasard);
  const bord = salles.filter(s => cloisons.some(c => (c.u === s.i && c.v < 0) || (c.v === s.i && c.u < 0)));
  const entree = bord[Math.floor(hasard() * bord.length)], e = milieu(entree);
  const coffre = salles.filter(s => s.cases.length === 1 && s !== entree).sort((p, q) => Math.hypot(milieu(q).x - e.x, milieu(q).y - e.y) - Math.hypot(milieu(p).x - e.x, milieu(p).y - e.y))[Math.floor(hasard() * 2)];
  if (!coffre) return null;

  // Toutes les salles sauf le coffre sont reliées sans porte blindée ; le coffre a deux portes, blindées.
  const chef = salles.map(s => s.i), racine = i => (chef[i] === i ? i : racine(chef[i])), prises = [];
  for (const p of paires) if (p.a !== coffre.i && p.b !== coffre.i && racine(p.a) !== racine(p.b)) { chef[racine(p.a)] = racine(p.b); prises.push({ ...p, genre: 'libre' }); }
  if (new Set(salles.filter(s => s !== coffre).map(s => racine(s.i))).size > 1) return null;
  const versCoffre = paires.filter(p => p.a === coffre.i || p.b === coffre.i).slice(0, 2);
  if (versCoffre.length < 2) return null;
  const restes = paires.filter(p => !versCoffre.includes(p) && !prises.some(q => q.a === p.a && q.b === p.b) && p.a !== coffre.i && p.b !== coffre.i);
  restes.slice(0, 4).forEach((p, i) => prises.push({ ...p, genre: i < 3 ? 'libre' : 'blindee' })); // des boucles, et un raccourci blindé
  for (const p of versCoffre) prises.push({ ...p, genre: 'blindee' });
  const portes = prises.map((p, i) => {
    const { debout, fixe, de, a } = p.c, ou = de + 5.2 + hasard() * Math.max(0, a - de - 10.4);
    const x = debout ? fixe : ou, y = debout ? ou : fixe;
    return { i, a: p.a, b: p.b, genre: p.genre, debout, fixe, ou, x, y, ouverte: false, bloc: debout ? { x: x - 0.9, y: y - PORTE / 2, l: 1.8, h: PORTE } : { x: x - PORTE / 2, y: y - 0.9, l: PORTE, h: 1.8 } };
  });
  melange(portes.filter(p => p.genre === 'libre'), hasard).slice(0, lasers).forEach(p => { p.genre = 'laser'; });

  // Les thèmes et les socles : de quoi se cacher derrière.
  const noms = melange(THEMES, hasard), blocs = [], ronds = [];
  salles.forEach((s, k) => {
    s.nom = s === entree ? 'Accueil' : s === coffre ? 'Coffre' : noms[k];
    s.socles = [];
    if (s === coffre) return;
    const r = s.rects[0], large = r.l >= r.h, nb = s.cases.length;
    for (let i = 0; i < nb; i++) {
      const x = large ? r.x + r.l * (i + 0.5) / nb : r.x + r.l / 2, y = large ? r.y + r.h / 2 : r.y + r.h * (i + 0.5) / nb, rond = hasard() < 0.45;
      const b = rond ? { x, y, r: 3.6 + hasard() * 0.8 } : { x: x - 4.6, y: y - 3, l: 9.2, h: 6 };
      s.socles.push(b); (rond ? ronds : blocs).push(b);
    }
  });
  const plan = { salles, portes, murs: monteMurs(cloisons, portes), blocs, ronds, entree: entree.i, salleCoffre: coffre.i };

  // Un point contre le mur du dehors.
  const dehors = s => { const c = melange(cloisons.filter(q => (q.u === s.i && q.v < 0) || (q.v === s.i && q.u < 0)), hasard)[0], ou = (c.de + c.a) / 2 + (hasard() - 0.5) * (c.a - c.de - 12), sens = c.v < 0 ? -1 : 1; return c.debout ? { x: c.fixe + sens * 3.6, y: ou, mx: c.fixe, my: ou, debout: true } : { x: ou, y: c.fixe + sens * 3.6, mx: ou, my: c.fixe, debout: false }; };
  plan.depart = dehors(entree);
  const cm = milieu(coffre);
  plan.coffre = { x: cm.x, y: cm.y, r: 3 };
  ronds.push({ x: cm.x, y: cm.y, r: 3 });
  const candidats = melange(bord.filter(s => s !== entree && s !== coffre), hasard);
  if (candidats.length < 3) return null;
  const choisies = [candidats[0]]; // trois issues bien éloignées les unes des autres
  while (choisies.length < 3) choisies.push(candidats.filter(s => !choisies.includes(s)).sort((p, q) => Math.min(...choisies.map(c => Math.hypot(milieu(c).x - milieu(q).x, milieu(c).y - milieu(q).y))) - Math.min(...choisies.map(c => Math.hypot(milieu(c).x - milieu(p).x, milieu(c).y - milieu(p).y))))[0]);
  const bonne = Math.floor(hasard() * 3), lettres = melange([0, 1, 2], hasard);
  plan.issues = choisies.map((s, i) => ({ ...dehors(s), salle: s.i, nom: ISSUES[lettres[i]], bonne: i === bonne, barree: false }));
  plan.grille = grille(plan);

  // Les œuvres en plus, dans les coins. Une sur trois est piégée.
  const objets = melange(OEUVRES, hasard), ou = melange(salles.filter(s => s !== entree && s !== coffre), hasard).slice(0, 3);
  plan.oeuvres = ou.map((s, i) => {
    const r = s.rects[0], coin = melange([[0, 1], [1, 1]], hasard).concat(melange([[0, 0], [1, 0]], hasard)).map(([u, v]) => ({ x: r.x + (u ? r.l - 4.4 : 4.4), y: r.y + (v ? r.h - 4.4 : 4.4), gauche: !u, haut: !v })).find(p => !portes.some(q => Math.hypot(q.x - p.x, q.y - p.y) < 7) && !plan.issues.concat(plan.depart).some(q => Math.hypot(q.x - p.x, q.y - p.y) < 7));
    return coin ? { ...coin, salle: s.i, nom: objets[i][0], du: objets[i][1], piege: i === 0, prise: false } : null;
  }).filter(Boolean);
  if (plan.oeuvres.length < 3) return null;

  // Les rondes : trois ou quatre salles qui se suivent, aller et retour, loin de l'accueil.
  const voisines = i => portes.filter(p => p.genre !== 'blindee' && (p.a === i || p.b === i)).map(p => (p.a === i ? p.b : p.a)).filter(k => k !== entree.i);
  const loin = salles.filter(s => s !== entree && s !== coffre && voisines(s.i).length).map(s => ({ s, d: Math.hypot(milieu(s).x - e.x, milieu(s).y - e.y) })).sort((p, q) => q.d - p.d).map(p => p.s), chefs = [];
  while (chefs.length < gardes && loin.length > chefs.length) chefs.push(loin.filter(s => !chefs.includes(s)).sort((p, q) => { const m = z => Math.min(99, ...chefs.map(c => Math.hypot(milieu(c).x - milieu(z).x, milieu(c).y - milieu(z).y))); return m(q) - m(p); })[0]);
  if (chefs.length < gardes) return null;
  plan.rondes = chefs.map(s => {
    const suite = [s.i];
    while (suite.length < 4) { const v = melange(voisines(suite[suite.length - 1]).filter(k => !suite.includes(k)), hasard)[0]; if (v === undefined) break; suite.push(v); }
    const tour = suite.length > 1 ? suite.concat(suite.slice(1, -1).reverse()) : suite;
    return tour.map(k => {
      const r = salles[k].rects[0], x = r.x + (hasard() < 0.5 ? 5.5 : r.l - 5.5), y = r.y + (hasard() < 0.5 ? 5.5 : r.h - 5.5), c = centre(plan.grille, pied(plan, x, y)), m = milieu(salles[k]);
      return { x: c.x, y: c.y, pause: hasard() < 0.55 ? 1.6 + hasard() * 1.6 : 0, angle: Math.atan2(m.y - c.y, m.x - c.x) };
    });
  });
  if (plan.rondes.some(r => r.length < 2)) return null;
  return plan;
}

// --- La vérification : une vague part du voleur et n'avance que là où aucun garde ne regarde ---

const PAS = 0.17; // secondes ; une case par pas, l'allure d'un voleur qui marche
function rondier(plan) {
  const gardes = plan.rondes.map((r, i) => new Garde(plan, i, r)), film = [];
  return t => { const k = Math.round(t / PAS); while (film.length <= k) { film.push(gardes.map(g => ({ x: g.x, y: g.y, a: g.a }))); for (const g of gardes) g.avance(PAS); } return film[k]; };
}
// L'heure la plus tôt où l'on peut atteindre un but sans être vu, ou Infinity.
export function vague(plan, film, de, vers, debut, limite) {
  const g = plan.grille, portes = fermees(plan), fin = pied(plan, vers.x, vers.y);
  let ici = new Set([pied(plan, de.x, de.y)]);
  for (let t = debut; t < debut + limite; t += PAS) {
    if (ici.has(fin)) return t;
    const gardes = film(t + PAS), suite = new Set();
    for (const k of ici) {
      const i = k % g.nx, j = Math.floor(k / g.nx);
      suite.add(k);
      for (const [di, dj] of VOISINS) { const a = i + di, b = j + dj; if ((di && dj && Math.round(t / PAS) % 2) || a < 0 || b < 0 || a >= g.nx || b >= g.ny) continue; const n = b * g.nx + a; if (passe(plan, n)) suite.add(n); }
    }
    for (const w of gardes) {
      const cos = Math.cos(LAMPE.demi + 0.06), dx = Math.cos(w.a), dy = Math.sin(w.a), p = LAMPE.portee + 1;
      for (const k of suite) {
        const c = centre(g, k), x = c.x - w.x, y = c.y - w.y, d = x * x + y * y;
        if (d > p * p || (d > 12 && x * dx + y * dy < cos * Math.sqrt(d))) continue;
        if (voit(plan, w.x, w.y, c.x, c.y, portes)) suite.delete(k);
      }
    }
    if (!suite.size) return Infinity;
    ici = suite;
  }
  return Infinity;
}

// Rend la durée d'un casse parfait, en secondes, ou Infinity s'il est impossible.
export function faisable(plan) {
  const film = rondier(plan), bonne = plan.issues.find(i => i.bonne), devant = { x: plan.coffre.x, y: plan.coffre.y + 5.2 };
  let mieux = Infinity;
  for (const p of plan.portes.filter(q => q.genre === 'blindee' && (q.a === plan.salleCoffre || q.b === plan.salleCoffre))) {
    const m = milieu(plan.salles[p.a === plan.salleCoffre ? p.b : p.a]), l = Math.hypot(m.x - p.x, m.y - p.y), seuil = p.debout ? { x: p.x + Math.sign(m.x - p.x) * 3.4, y: p.y } : { x: p.x, y: p.y + Math.sign(m.y - p.y) * 3.4 };
    if (!l) continue;
    const a = vague(plan, film, plan.depart, seuil, 0, 50);
    if (a === Infinity) continue;
    p.ouverte = true;
    const b = vague(plan, film, seuil, devant, a + 3, 20), c = b === Infinity ? b : vague(plan, film, devant, bonne, b + 32, 50);
    p.ouverte = false;
    mieux = Math.min(mieux, c);
  }
  return mieux;
}

// Une seule grande salle : l'étape 1, à deux.
function uneSalle(hasard, { gardes }) {
  const r = { x: MUSEE.x, y: MUSEE.y, l: MUSEE.l, h: MUSEE.h }, ronds = [], blocs = [], socles = [];
  const bouts = [[true, r.x, r.y, r.y + r.h], [true, r.x + r.l, r.y, r.y + r.h], [false, r.y, r.x, r.x + r.l], [false, r.y + r.h, r.x, r.x + r.l]].map(([debout, fixe, de, a]) => ({ debout, fixe, de, a, u: 0, v: -1 }));
  for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
    const x = r.x + r.l * (i + 0.5 + (j % 2) * 0.4 - 0.2) / 6 + (hasard() - 0.5) * 5, y = r.y + r.h * (j + 0.5) / 3 + (hasard() - 0.5) * 5;
    if ((i === 0 && j === 1) || (i === 5 && j === 1)) continue;
    const rond = hasard() < 0.5, b = rond ? { x, y, r: 3.4 + hasard() * 1.4 } : { x: x - 4.6, y: y - 3, l: 9.2, h: 6 };
    socles.push(b); (rond ? ronds : blocs).push(b);
  }
  const plan = { salles: [{ i: 0, nom: 'La grande salle', rects: [r], cases: [0], socles }], portes: [], murs: monteMurs(bouts, []), blocs, ronds, entree: 0, salleCoffre: -1, oeuvres: [] };
  plan.depart = { x: r.x + 4, y: r.y + r.h / 2, mx: r.x, my: r.y + r.h / 2, debout: true };
  plan.issues = [{ ...plan.depart, salle: 0, nom: 'la porte', bonne: true, barree: false }];
  plan.coffre = { x: r.x + r.l - 11, y: r.y + r.h / 2, r: 2.6 };
  ronds.push(plan.coffre);
  plan.grille = grille(plan);
  plan.rondes = Array.from({ length: gardes }, (_, i) => Array.from({ length: 4 }, (q, k) => {
    const x = r.x + r.l * (0.3 + 0.62 * ((i + (k > 1 ? 1 : 0) + hasard() * 0.7) / gardes) % 1), y = r.y + r.h * (k % 3 ? 0.84 : 0.16), c = centre(plan.grille, pied(plan, Math.max(r.x + 48, x), y));
    return { x: c.x, y: c.y, pause: hasard() < 0.5 ? 1.2 + hasard() : 0, angle: k % 3 ? -1.57 : 1.57 };
  }));
  return plan;
}
function faisableSalle(plan) {
  const film = rondier(plan), devant = { x: plan.coffre.x, y: plan.coffre.y + 5 }, a = vague(plan, film, plan.depart, devant, 0, 40);
  return a === Infinity ? a : vague(plan, film, devant, plan.depart, a + 1, 40);
}

export function genere(hasard = Math.random, { gardes = 3, lasers = 6, salle = false } = {}) {
  for (let essai = 1; essai <= 400; essai++) {
    const plan = salle ? uneSalle(hasard, { gardes }) : essaie(hasard, { gardes, lasers });
    if (!plan) continue;
    plan.duree = salle ? faisableSalle(plan) : faisable(plan);
    plan.essais = essai;
    if (plan.duree < (salle ? 60 : 150)) return plan;
  }
  throw new Error('aucun plan faisable');
}
