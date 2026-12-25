import test from 'node:test';
import assert from 'node:assert/strict';
import { de, mediane } from './hasard.mjs';
import { File } from '../web/js/file.js';
import { Combat, Robot, REGLAGES as R } from '../web/jeux/duel/partie.js';

const combat = opt => { const c = new Combat(['a', 'b'], opt); c.demarre(0); c.garde('a', 'haut', 0); c.garde('b', 'haut', 0); return c; };
const jusqua = (c, t) => { const faits = []; for (let x = c.t; x <= t; x += 10) faits.push(...c.avance(x)); return faits.map(f => f.type); };

test('duel : même côté, c’est paré ; autre côté, c’est touché', () => {
  let c = combat();
  c.frappe('a', 'haut', 1000);
  assert.deepEqual(jusqua(c, 2000), ['parade']);
  c = combat();
  c.frappe('a', 'gauche', 1000);
  assert.deepEqual(jusqua(c, 2000), ['touche']);
  assert.equal(c.f.get('a').touches, 1);
});

test('duel : c’est l’heure du geste qui compte, pas celle où il arrive', () => {
  const c = combat(), impact = 1000 + R.elan;
  c.frappe('a', 'gauche', 1000);
  jusqua(c, impact + 60);
  c.garde('b', 'gauche', impact - 200); // la garde était bonne, mais la liaison était lente
  assert.deepEqual(jusqua(c, impact + 200), ['parade']);
  const d = combat();
  d.frappe('a', 'gauche', 1000);
  jusqua(d, impact + 60);
  d.garde('b', 'gauche', impact + 20); // trop tard : déjà touché
  assert.deepEqual(jusqua(d, impact + 200), ['touche']);
});

test('duel : parer au dernier moment est parfait, et la riposte part plus vite', () => {
  const c = combat(), impact = 1000 + R.elan;
  c.frappe('a', 'droite', 1000);
  c.garde('b', 'droite', impact - 60);
  assert.deepEqual(jusqua(c, impact + 100), ['parfaite']);
  assert.equal(c.frappe('a', 'haut', impact + 200), null); // déséquilibré
  c.frappe('b', 'gauche', impact + 200);
  assert.equal(c.f.get('b').attaque.impact, impact + 200 + R.riposte);
});

test('duel : une feinte change le côté du coup, une seule fois', () => {
  const c = combat();
  assert.equal(c.frappe('a', 'gauche', 1000), 'frappe');
  c.garde('b', 'gauche', 1300);
  assert.equal(c.frappe('a', 'haut', 1400), 'feinte');
  assert.equal(c.frappe('a', 'droite', 1600), null);
  assert.deepEqual(jusqua(c, 2300), ['touche']);
});

test('duel : on s’essouffle, puis on récupère', () => {
  const c = combat();
  c.f.get('a').souffle = 0.1;
  assert.equal(c.frappe('a', 'haut', 1000), 'essouffle');
  jusqua(c, 3000);
  assert.equal(c.frappe('a', 'haut', 3000), 'frappe');
});

test('duel : deux coups ensemble, les lames se croisent', () => {
  const c = combat();
  c.frappe('a', 'gauche', 1000);
  c.frappe('b', 'droite', 1030);
  assert.deepEqual(jusqua(c, 2000), ['croise']);
  assert.equal(c.f.get('a').touches + c.f.get('b').touches, 0);
});

test('duel : la télé en retard ne vole pas de parade', () => {
  const c = combat({ retard: 300 }), impact = 1000 + R.elan + 300;
  c.frappe('a', 'gauche', 1000);
  c.garde('b', 'gauche', impact - 50);
  assert.deepEqual(jusqua(c, impact + 100), ['parfaite']);
});

export function robots(A, B, g, opt = {}) {
  const h = de(g), c = combat(opt), r = [new Robot(c, 'a', { ...A, hasard: h }), new Robot(c, 'b', { ...B, hasard: h })];
  let t = 0;
  while (c.phase !== 'fini' && t < 200000) {
    t += 16.7;
    for (const x of r) { const o = x.joue(t); if (o && o.garde) c.garde(x.id, o.garde, t); if (o && o.frappe) { c.garde(x.id, null, t); c.frappe(x.id, o.frappe, t); c.garde(x.id, 'haut', t + 260); } }
    c.avance(t);
  }
  return { t, gagnant: c.gagnant };
}

test('duel : moins de 2 minutes, le bon gagne, mais frapper sans arrêt ne suffit pas', () => {
  const serie = (A, B) => Array.from({ length: 80 }, (_, i) => robots(A, B, i + 1)), part = s => s.filter(x => x.gagnant === 'a').length / s.length;
  const egaux = serie({ adresse: 0.6 }, { adresse: 0.6 }), adroit = serie({ adresse: 0.95 }, { adresse: 0.1, reaction: 520 }), furieux = serie({ adresse: 0.4, audace: 1 }, { adresse: 0.6, audace: 0.4 });
  assert.ok(Math.max(...egaux.map(x => x.t)) < 110000);
  assert.ok(mediane(egaux.map(x => x.t)) < 60000);
  assert.ok(part(adroit) > 0.7, `adroit ${part(adroit)}`);
  assert.ok(part(furieux) < 0.55, `furieux ${part(furieux)}`);
});

test('duel : le gagnant reste, tout le monde passe', () => {
  for (let n = 2; n <= 8; n++) {
    const ids = Array.from({ length: n }, (_, i) => 'j' + i), f = new File(ids), vus = new Set(f.duo);
    let tours = 1;
    while (f.suivant(f.duo[0], [[f.duo[0], 3], [f.duo[1], 1]])) { tours++; f.duo.forEach(x => vus.add(x)); assert.ok(f.duo.includes('j0')); }
    assert.equal(vus.size, n);
    assert.equal(tours, f.total);
    assert.equal(f.scores().sort((a, b) => b.points - a.points)[0].id, 'j0');
  }
});
