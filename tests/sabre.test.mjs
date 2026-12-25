import test from 'node:test';
import assert from 'node:assert/strict';
import { de, mediane } from './hasard.mjs';
import { Main } from '../essais/main-sabre.js';
import { Sabre, COTES } from '../web/jeux/duel/gestes.js';

// Une main joue une liste de gestes ; on note ce qui est reconnu.
export function joue(graine, adresse, gestes, hz = 60) {
  const h = de(graine), main = new Main(h, adresse), sabre = new Sabre(), vus = [];
  sabre.vise(main.versLaTele());
  let t = 0;
  for (const g of gestes) {
    if (g.type === 'frappe') main.frappe(g.cote); else main.garde(g.cote);
    const debut = t, faits = [];
    while (!main.libre || t - debut < 420) {
      t += 1000 / hz * (0.9 + h() * 0.2);
      const q = main.a(t);
      for (const f of sabre.ajoute(q, t)) { faits.push(f); if (f.type === 'frappe') sabre.recale(q); }
    }
    vus.push({ ...g, faits, garde: sabre.garde });
  }
  return vus;
}

test('sabre : 30 frappes par joueur, dix joueurs, du soigneux au brouillon', () => {
  let bonnes = 0, ratees = 0, fausses = 0, total = 0;
  const delais = [];
  for (let j = 1; j <= 10; j++) {
    const h = de(j + 50), liste = Array.from({ length: 30 }, () => ({ type: 'frappe', cote: COTES[Math.floor(h() * 3)] }));
    for (const v of joue(j, j / 10, liste, [50, 60, 60, 100][j % 4])) {
      const f = v.faits.filter(x => x.type === 'frappe');
      total++;
      if (!f.length) ratees++; else if (f[0].cote === v.cote) bonnes++;
      fausses += Math.max(0, f.length - 1);
      if (f.length) delais.push(f[0].quand - f[0].debut);
    }
  }
  console.log(`    ${bonnes}/${total} justes, ${ratees} ratées, ${fausses} en trop, reconnue ${Math.round(mediane(delais))} ms après le début du geste`);
  assert.ok(bonnes / total > 0.95, `${bonnes} justes sur ${total}`);
  assert.ok(ratees / total < 0.02 && fausses / total < 0.02, `${ratees} ratées, ${fausses} en trop`);
  assert.ok(mediane(delais) < 110);
});

test('sabre : changer de garde n’est jamais pris pour une frappe', () => {
  let bonnes = 0, total = 0, fausses = 0;
  for (let j = 1; j <= 10; j++) {
    const h = de(j + 90), liste = Array.from({ length: 30 }, () => ({ type: 'garde', cote: COTES[Math.floor(h() * 3)] }));
    for (const v of joue(j, j / 10, liste)) { total++; bonnes += v.garde === v.cote; fausses += v.faits.filter(x => x.type === 'frappe').length; }
  }
  console.log(`    ${bonnes}/${total} gardes justes, ${fausses} fausses frappes`);
  assert.ok(bonnes / total > 0.95);
  assert.ok(fausses / total < 0.01);
});

test('sabre : une garde, puis tout de suite une frappe d’un autre côté', () => {
  let bonnes = 0, total = 0;
  for (let j = 1; j <= 10; j++) {
    const h = de(j + 130), liste = [];
    for (let i = 0; i < 15; i++) liste.push({ type: 'garde', cote: COTES[Math.floor(h() * 3)] }, { type: 'frappe', cote: COTES[Math.floor(h() * 3)] });
    for (const v of joue(j, j / 10, liste)) if (v.type === 'frappe') { total++; const f = v.faits.find(x => x.type === 'frappe'); bonnes += !!f && f.cote === v.cote; }
  }
  console.log(`    ${bonnes}/${total} justes en enchaînant`);
  assert.ok(bonnes / total > 0.95);
});

test('sabre : frapper plus fort ne change rien', () => {
  const coup = vif => { const m = new Main(de(4), 1), s = new Sabre(), f = []; m.vif = vif; s.vise(m.versLaTele()); m.frappe('gauche'); for (let t = 0; t < 1500; t += 16) f.push(...s.ajoute(m.a(t), t).filter(x => x.type === 'frappe')); return f.map(x => x.cote); };
  assert.deepEqual(coup(1.3), ['gauche']);
  assert.deepEqual(coup(0.45), ['gauche']);
});
