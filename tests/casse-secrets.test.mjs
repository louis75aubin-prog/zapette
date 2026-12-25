import test from 'node:test';
import assert from 'node:assert/strict';
import { cree, joue, fouille } from './casse-outils.mjs';
import { de } from './hasard.mjs';

test('casse : un téléphone ne reçoit jamais les secrets des autres, du briefing à la fin', () => {
  for (const [n, g] of [[2, 1], [3, 2], [4, 3], [5, 4], [6, 5], [8, 6]]) {
    const depart = cree(n, g);
    fouille(depart);
    assert.ok(depart.ids.every(id => !(depart.pour(id).gardes || []).length), 'rien à voir avant le départ');
    let vues = 0;
    joue(n, g, { chaque(p, i) { if (i % 45 === 0 || (p.phase !== 'casse' && i % 10 === 0)) { fouille(p); vues++; } if (i === 450) p.absent(p.ids[1], true); if (i === 1050) p.absent(p.ids[1], false); } });
    assert.ok(vues > 10);
  }
});

test('casse : des départs et des retours à n’importe quel moment n’arrêtent jamais la partie', () => {
  let reussis = 0;
  for (let g = 1; g <= 12; g++) {
    const h = de(g * 7), p = joue(3 + g % 6, g, { chaque(q, i) { if (i % 120 === 0) { const id = q.ids[Math.floor(h() * q.ids.length)]; if (q.absents.has(id)) q.absent(id, false); else if (q.actifs().length > 1) q.absent(id, true); } } });
    assert.equal(p.phase, 'fini');
    assert.equal(p.scores().length, p.ids.length);
    if (p.fin.reussi) reussis++;
  }
  assert.ok(reussis > 0, 'on peut même gagner avec des coupures');
});
