import test from 'node:test';
import assert from 'node:assert/strict';
import { de, mediane } from './hasard.mjs';
import * as F from '../web/jeux/fusee/partie.js';
import * as V from '../web/jeux/voiture/partie.js';

// Fait courir des robots plus ou moins adroits. « main » : le retard entre ce qu'ils voient et ce que fait leur main.
function course(jeu, adresses, graine, options = {}, main = 130) {
  const ids = adresses.map((_, i) => 'r' + i), p = new jeu.Partie(ids, { hasard: de(graine), ...options });
  let dehors = 0, images = 0;
  const file = [], vrai = p.incline.bind(p), robots = ids.map((id, i) => new jeu.Robot(p, id, adresses[i]));
  let t = 0, tete = null, changements = 0;
  p.incline = (id, a) => file.push([t + main, id, a]);
  p.demarre(0);
  while (p.phase === 'course') {
    t += 16.7;
    for (const r of robots) r.joue(t);
    while (file.length && file[0][0] <= t) { const f = file.shift(); vrai(f[1], f[2]); }
    p.avance(t);
    if (p.fusees) for (const f of p.fusees.values()) { images++; dehors += Math.min(p.tete, F.REGLAGES.hauteur) - f.y > 50; }
    const id = p.classement()[0].id;
    if (id !== tete) { tete = id; changements++; }
  }
  return { p, t, changements, dehors: dehors / images, gagnant: p.classement()[0].id };
}

test('fusées : il y a toujours un passage, sur mille ciels tirés au hasard', () => {
  for (let g = 1; g <= 1000; g++) {
    const { obstacles } = F.terrain(de(g));
    for (const o of obstacles) {
      if (o.genre === 'nuage' || o.va) continue;
      const rangee = obstacles.filter(q => q.genre !== 'nuage' && !q.va && Math.abs(q.y - o.y) < 22).sort((a, b) => a.x - b.x);
      let trou = Math.max(rangee[0].x - rangee[0].r, 160 - rangee[rangee.length - 1].x - rangee[rangee.length - 1].r);
      for (let i = 1; i < rangee.length; i++) trou = Math.max(trou, rangee[i].x - rangee[i].r - rangee[i - 1].x - rangee[i - 1].r);
      assert.ok(trou > 2 * F.REGLAGES.rayon + 8, `ciel ${g}, altitude ${Math.round(o.y)} : ${trou}`);
    }
  }
});

test('fusées : moins d’une minute, tout le monde arrive, et la tête change souvent', () => {
  const courses = Array.from({ length: 10 }, (_, i) => course(F, [0.6, 0.6, 0.6, 0.6], i + 1));
  assert.ok(Math.max(...courses.map(c => c.t)) < 65000);
  assert.ok(courses.every(c => c.p.ordre.length === 4));
  assert.ok(mediane(courses.map(c => c.changements)) >= 6);
});

test('fusées : personne ne sort de l’image, et l’adroit gagne plus souvent', () => {
  let adroit = 0, dehors = 0;
  for (let g = 1; g <= 16; g++) {
    const c = course(F, [0.95, 0.1], g);
    adroit += c.gagnant === 'r0';
    dehors = Math.max(dehors, c.dehors);
  }
  assert.ok(dehors < 0.03, `hors de l’image ${(dehors * 100).toFixed(1)} % du temps`);
  assert.ok(adroit >= 9, `${adroit} sur 16`);
  const p = new F.Partie(['a', 'b'], { hasard: de(3) });
  p.demarre(0);
  p.fusees.get('a').y = 300; // très loin devant : l'autre est remorqué
  p.avance(9000);
  assert.ok(p.fusees.get('a').y - p.fusees.get('b').y < F.REGLAGES.remorque + 2);
});

test('fusées : la même course à 30, 60 ou 120 images par seconde', () => {
  const fin = pas => { const p = new F.Partie(['a'], { hasard: de(5) }); p.demarre(0); p.incline('a', 12); for (let t = 0; t < 12000; t += pas) p.avance(t); p.avance(12000); return p.fusees.get('a').y; };
  assert.ok(Math.abs(fin(33) - fin(8)) < 0.5 && Math.abs(fin(16.7) - fin(8)) < 0.5);
});

test('fusées : un turbo sans étoile ne part pas', () => {
  const p = new F.Partie(['a'], { hasard: de(2) });
  assert.equal(p.turbo('a'), false); // pas encore partis
  p.demarre(0); p.avance(500);
  assert.equal(p.turbo('a'), true);
  p.avance(3000);
  p.fusees.get('a').turbos = 0;
  assert.equal(p.turbo('a'), false);
});

test('voitures : la route ne se touche jamais, tourne assez large et reste à l’écran', () => {
  for (const c of V.CIRCUITS) {
    const { route, longueur: n } = V.trace(c.points), R = V.REGLAGES.demi;
    for (let i = 0; i < n; i++) {
      const a = route[i], b = route[(i + 1) % n];
      assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 1) < 0.08, `${c.nom} : points réguliers`);
      assert.ok(Math.min(a.x, 160 - a.x, a.y, 90 - a.y) > R + 3, `${c.nom} : trop près du bord en ${a.x | 0},${a.y | 0}`);
      assert.ok(Math.abs(a.virage) < 1 / (R + 1), `${c.nom} : virage trop serré en ${a.x | 0},${a.y | 0}`);
      for (let j = i + 34; j < n - 34 + i && j < n; j++) assert.ok(Math.hypot(a.x - route[j].x, a.y - route[j].y) > 2 * R + 4, `${c.nom} : la route se touche en ${a.x | 0},${a.y | 0}`);
    }
  }
});

for (const [n, c] of V.CIRCUITS.entries()) test(`voitures : ${c.nom}, moins de 80 secondes, tout le monde finit et reste sur la route`, () => {
  let herbe = 0, total = 0;
  for (let g = 1; g <= 5; g++) {
    const { p, t } = course(V, [0.7, 0.6, 0.5, 0.4], g, { circuit: n });
    assert.ok(t < 80000, `${t} ms`);
    assert.equal(p.ordre.length, 4);
  }
  for (let g = 1; g <= 4; g++) {
    const p = new V.Partie(['a'], { circuit: n, hasard: de(g) }), r = new V.Robot(p, 'a', 1);
    p.demarre(0);
    for (let t = 0; p.phase === 'course'; t += 16.7) { r.joue(t); p.avance(t); total++; herbe += p.voitures.get('a').herbe; }
  }
  assert.ok(herbe / total < 0.08, `herbe ${herbe / total}`);
});

test('voitures : sans rien faire on finit, mais bien après', () => {
  const temps = pilote => { const p = new V.Partie(['a'], { hasard: de(1) }), r = new V.Robot(p, 'a', 1); p.demarre(0); let t = 0; for (; p.phase === 'course'; t += 16.7) { if (pilote) r.joue(t); p.avance(t); } return t; };
  assert.ok(temps(false) > temps(true) * 1.25);
});

test('voitures : couper à travers le circuit ne fait pas gagner un tour', () => {
  const p = new V.Partie(['a'], { hasard: de(1) }), v = p.voitures.get('a');
  p.demarre(0); p.avance(300);
  const avant = v.avance, loin = p.route[(v.i + 180) % p.longueur];
  v.x = loin.x; v.y = loin.y;
  p.avance(400);
  assert.ok(v.avance - avant < 80);
});

test('voitures : l’huile et l’onde font tourner, puis on est tranquille un moment', () => {
  const p = new V.Partie(['a', 'b'], { hasard: de(1) }), a = p.voitures.get('a'), b = p.voitures.get('b');
  p.demarre(0); p.avance(200);
  assert.equal(p.objet('a'), null);
  a.objet = 'onde';
  assert.deepEqual(p.objet('a').touches, ['b']);
  assert.equal(a.objet, null);
  a.objet = 'onde';
  assert.deepEqual(p.objet('a').touches, []); // déjà en toupie : à l'abri
  assert.equal(b.chocs, 1);
  a.objet = 'huile';
  assert.equal(p.objet('a').type, 'huile');
  assert.equal(p.flaques.length, 1);
});
