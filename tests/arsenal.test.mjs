import test from 'node:test';
import assert from 'node:assert/strict';
import { de, mediane } from './hasard.mjs';
import { Partie, Robot, ARMES, NOMS, REGLAGES as R } from '../web/jeux/arsenal/partie.js';

const deux = (a, b, opt = {}) => { const p = new Partie(['a', 'b'], { armes: [a, b], hasard: de(3), but: 3, ...opt }); p.demarre(0); return p; };
const jusqua = (p, t) => { const faits = []; for (let x = p.t; x <= t; x += 10) faits.push(...p.avance(x)); return faits; };
const types = faits => faits.map(f => f.type);
const sur = (p, id, t) => p.lieu(p.f.get(id), t);

test('arsenal : un tir est jugé à l’heure du doigt', () => {
  const p = deux(['blaster', 'arc'], ['blaster', 'arc']);
  jusqua(p, 1000);
  p.gachette('a', true, 1000, sur(p, 'b', 1000));
  p.cache('b', true, 1030); // trop tard d'un cheveu
  assert.ok(types(jusqua(p, 1200)).includes('blesse'));
  const q = deux(['blaster', 'arc'], ['blaster', 'arc']);
  jusqua(q, 1000);
  q.gachette('a', true, 1000, sur(q, 'b', 1000));
  jusqua(q, 1050);
  q.cache('b', true, 980); // il était déjà baissé : son message a juste mis du temps
  assert.ok(!types(jusqua(q, 1200)).includes('blesse'));
  assert.equal(q.f.get('b').vie, 100);
});

test('arsenal : avec une télé en retard, on touche ce qu’on voit', () => {
  const p = deux(['blaster', 'arc'], ['blaster', 'arc'], { retard: 350 });
  jusqua(p, 2000);
  p.gachette('a', true, 2000, sur(p, 'b', 1650));
  assert.ok(types(jusqua(p, 2100)).includes('blesse'));
});

test('arsenal : baissé on ne tire pas, on recharge vite ; un abri ne dure pas toujours', () => {
  const p = deux(['blaster', 'arc'], ['blaster', 'arc']), a = p.f.get('a');
  for (let i = 0, t = 500; i < 8; i++, t += 200) { jusqua(p, t); assert.equal(p.gachette('a', true, t, { x: 80, y: 5 }), 'blaster'); }
  assert.equal(p.gachette('a', true, 2100, { x: 80, y: 5 }), 'vide');
  p.cache('a', true, 2100);
  jusqua(p, 2100 + ARMES.blaster.recharge + 40);
  assert.equal(a.coups.blaster, 8);
  assert.equal(p.gachette('a', true, 3000, { x: 80, y: 5 }), null);
  assert.ok(types(jusqua(p, 2100 + R.abri + 300)).includes('eteint'));
  assert.equal(p.abrite(a, p.t), false);
});

test('arsenal : la grenade punit celui qui reste accroupi, et s’évite en se levant', () => {
  const degats = cache => { const p = deux(['grenade', 'arc'], ['blaster', 'arc']); jusqua(p, 1000); p.cache('b', cache, 1000); p.gachette('a', true, 1010, sur(p, 'b', 1010)); jusqua(p, 2300); return 100 - p.f.get('b').vie; };
  assert.ok(degats(true) > 60);
  assert.ok(degats(false) < 45);
});

test('arsenal : une grenade se fait exploser en l’air', () => {
  const p = deux(['grenade', 'arc'], ['blaster', 'arc']);
  jusqua(p, 1000);
  p.gachette('a', true, 1000, sur(p, 'b', 1000));
  jusqua(p, 1400);
  p.gachette('b', true, 1400, p.grenadeA(p.enCours[0], 1400));
  assert.ok(types(jusqua(p, 2300)).includes('air'));
  assert.equal(p.f.get('b').vie, 100);
});

test('arsenal : le sabre atteint un ennemi caché, et renvoie les tirs', () => {
  const p = deux(['sabre', 'arc'], ['blaster', 'arc']);
  jusqua(p, 1000);
  p.cache('b', true, 1000);
  p.gachette('a', true, 1020, sur(p, 'b', 1020));
  assert.ok(types(jusqua(p, 1500)).includes('tranche'));
  const q = deux(['sabre', 'arc'], ['blaster', 'arc']);
  jusqua(q, 1000);
  q.gachette('a', true, 1000, { x: 80, y: 5 }); // dans le vide : il se protège
  q.gachette('b', true, 1100, sur(q, 'a', 1100));
  assert.ok(types(jusqua(q, 1400)).includes('renvoi'));
  assert.equal(q.f.get('a').vie, 100);
  assert.ok(q.f.get('b').vie < 100);
});

test('arsenal : l’arc se tend, puis se lâche', () => {
  const degats = ms => { const p = deux(['arc', 'pompe'], ['blaster', 'arc']); jusqua(p, 1000); assert.equal(p.gachette('a', true, 1000, sur(p, 'b', 1000)), 'tend'); jusqua(p, 1000 + ms); p.gachette('a', false, 1000 + ms, sur(p, 'b', 1000 + ms)); jusqua(p, 1500 + ms); return 100 - p.f.get('b').vie; };
  assert.ok(degats(700) > 50);
  assert.ok(degats(100) < 20);
});

test('arsenal : en équipe, on ne touche pas les siens', () => {
  const p = new Partie(['a', 'b', 'c', 'd'], { camps: [0, 1, 0, 1], armes: Array(4).fill(['blaster', 'arc']), hasard: de(1), but: 8 });
  p.demarre(0); jusqua(p, 1000);
  p.gachette('a', true, 1000, sur(p, 'c', 1000));
  assert.ok(!types(jusqua(p, 1300)).includes('blesse'));
});

function joue(armes, g, opt = {}, adresses = []) {
  const ids = armes.map((_, i) => 'r' + i), p = new Partie(ids, { armes, hasard: de(g), ...opt }), r = ids.map((id, i) => new Robot(p, id, adresses[i] === undefined ? 0.55 : adresses[i]));
  let t = 0;
  p.demarre(0);
  while (p.phase !== 'fini' && t < 150000) { t += 16.7; for (const x of r) x.joue(t); p.avance(t); }
  return { p, t };
}

test('arsenal : aucune arme ne gagne trop souvent, du débutant au bon joueur', () => {
  const paires = NOMS.flatMap((a, i) => NOMS.slice(i + 1).map(b => [a, b])), gagne = {}, joues = {}, durees = [];
  let g = 0;
  for (const adresse of [0.25, 0.55, 0.85]) for (const a of paires) for (const b of paires) {
    if (a.join() >= b.join()) continue;
    for (let i = 0; i < 4; i++) {
      const inverse = ++g % 2, { p, t } = joue(inverse ? [b, a] : [a, b], g, { but: 3 }, [adresse, adresse]), v = (p.gagnant === 'r0') !== !!inverse ? a : b;
      durees.push(t);
      for (const x of [a, b]) for (const n of x) joues[n] = (joues[n] || 0) + 1;
      for (const n of v) gagne[n] = (gagne[n] || 0) + 1;
    }
  }
  const taux = NOMS.map(n => [n, Math.round(gagne[n] / joues[n] * 100)]);
  console.log('    victoires : ' + taux.map(x => x.join(' ')).join(' %, ') + ` % ; duel de ${Math.round(mediane(durees) / 1000)} s`);
  for (const [n, x] of taux) assert.ok(x >= 40 && x <= 60, `${n} : ${x} %`);
  assert.ok(Math.max(...durees) < 90000);
});

test('arsenal : à huit, une partie dure moins d’une minute et tout le monde marque', () => {
  const zeros = [];
  for (let g = 1; g <= 10; g++) {
    const h = de(g + 40), { p, t } = joue(Array.from({ length: 8 }, () => { const a = Math.floor(h() * 5); return [NOMS[a], NOMS[(a + 1 + Math.floor(h() * 4)) % 5]]; }), g, { but: 5 });
    assert.ok(t <= 61000 || p.mortSubite);
    zeros.push([...p.f.values()].filter(f => f.ko === 0).length);
  }
  assert.ok(mediane(zeros) <= 1);
});
