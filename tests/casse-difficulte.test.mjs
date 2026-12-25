import test from 'node:test';
import assert from 'node:assert/strict';
import { REGLES } from '../web/jeux/casse/partie.js';
import { joue } from './casse-outils.mjs';

test('casse : ni trop facile ni impossible, et jamais plus de cinq minutes', () => {
  const bilan = {};
  for (const n of [2, 4, 7]) {
    let ok = 0;
    for (let g = 1; g <= 14; g++) { const p = joue(n, g * 13); if (p.fin.reussi) ok++; assert.ok(p.duree - p.reste <= REGLES.duree.casse + 0.1); }
    bilan[n] = ok;
  }
  for (const n in bilan) assert.ok(bilan[n] >= 3 && bilan[n] <= 13, JSON.stringify(bilan));
});
test('casse : une salle, à deux', () => {
  let ok = 0;
  for (let g = 1; g <= 16; g++) if (joue(2, g * 3, { mode: 'salle' }).fin.reussi) ok++;
  assert.ok(ok >= 6 && ok <= 15, String(ok));
});
