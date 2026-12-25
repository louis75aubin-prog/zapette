import test from 'node:test';
import assert from 'node:assert/strict';
import { depuisAngles, depuisPesanteur, axeHaut, axeDos, plafond, Volant, Viseur, UnEuro, lame, lacetDe } from '../web/js/orientation.js';

const proche = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} au lieu de ${b}`);
const trois = (v, w) => v.forEach((x, i) => proche(x, w[i]));

test('orientation : les axes suivent la norme (à plat, debout, tourné)', () => {
  trois(axeHaut(depuisAngles(0, 0, 0)), [0, 1, 0]);        // posé à plat, le haut vers le nord
  trois(plafond(depuisAngles(0, 0, 0)), [0, 0, 1]);        // l'écran regarde le plafond
  trois(axeHaut(depuisAngles(0, 90, 0)), [0, 0, 1]);       // debout
  trois(axeDos(depuisAngles(0, 90, 0)), [0, 1, 0]);        // debout : le dos regarde devant
  trois(axeHaut(depuisAngles(90, 0, 0)), [-1, 0, 0]);      // tourné d'un quart de tour vers la gauche
});

test('orientation : sans gyroscope, la pesanteur suffit pour savoir s’il penche', () => {
  trois(plafond(depuisPesanteur(0, 0, 9.8)), [0, 0, 1]);
  trois(plafond(depuisPesanteur(0, 9.8, 0)), [0, 1, 0]);
  const n = Math.sqrt(9 + 16 + 25);
  trois(plafond(depuisPesanteur(3, 4, 5)), [3 / n, 4 / n, 5 / n]);
  assert.equal(depuisPesanteur(0, 0, 0), null);
});

// Fait tourner le téléphone comme un volant : « tient » = inclinaison vers soi, « sens » = 0 debout, 90 ou -90 couché.
function volant(degres, tient, sens) {
  const r = Math.PI / 180, a = (sens + degres) * r, s = Math.sin(tient * r);
  return depuisPesanteur(-Math.sin(a) * s, Math.cos(a) * s, Math.cos(tient * r));
}

test('volant : même direction debout, couché d’un côté ou de l’autre, et presque à plat', () => {
  for (const sens of [0, 90, -90]) for (const tient of [35, 60, 85]) {
    const v = new Volant();
    v.repere(volant(0, tient, sens));
    let a;
    for (let i = 0; i < 40; i++) a = v.lit(volant(25, tient, sens), i * 16);
    assert.ok(a > 13 && a < 26, `à droite, sens ${sens}, tenu à ${tient} : ${a}`);
    for (let i = 40; i < 90; i++) a = v.lit(volant(-25, tient, sens), i * 16);
    assert.ok(a < -13 && a > -26, `à gauche, sens ${sens}, tenu à ${tient} : ${a}`);
    for (let i = 90; i < 140; i++) a = v.lit(volant(0, tient, sens), i * 16);
    proche(a, 0, 0.3);
  }
});

test('volant : un virage violent ne change pas le sens, une nouvelle prise en main si', () => {
  const v = new Volant();
  v.repere(volant(0, 80, 0));
  for (let t = 0; t < 1500; t += 16) v.lit(volant(85, 80, 0), t);
  assert.deepEqual(v.sens, [0, 1]);
  for (let t = 1500; t < 4500; t += 16) v.lit(volant(90, 80, 0), t);
  proche(v.angle, 0, 2);
});

test('viseur : droite, gauche, haut, baissé, et le poignet qui tourne ne compte pas', () => {
  const v = new Viseur();
  v.recentre(depuisAngles(30, 10, 0));
  const vise = (cote, haut, roulis = 0, n = 60) => { for (let i = 0; i < n; i++) v.ajoute(depuisAngles(30 - cote, 10 + haut, roulis), (v.t || 0) + 16); return v; };
  vise(11, 0); proche(v.x, 0.5, 0.02); proche(v.y, 0, 0.02);
  vise(-11, 6.2); proche(v.x, -0.5, 0.02); proche(v.y, -0.5, 0.02);
  vise(-11, 6.2, 40); proche(v.x, -0.5, 0.06); proche(v.y, -0.5, 0.06);
  vise(0, -40, 0, 5); assert.equal(v.baisse, true);
  vise(0, -10, 0, 5); assert.equal(v.baisse, false);
});

test('viseur : tenu comme un appareil photo, il marche aussi', () => {
  const v = new Viseur();
  v.recentre(depuisAngles(0, 88, 0));
  assert.equal(v.centre.dos, true);
  for (let i = 0; i < 60; i++) v.ajoute(depuisAngles(-11, 88, 0), i * 16);
  proche(v.x, 0.5, 0.03);
});

test('viseur : pousser contre le bord recentre, et la dérive lente est rattrapée', () => {
  const v = new Viseur();
  v.recentre(depuisAngles(0, 0, 0));
  let t = 0;
  for (; t < 1000; t += 16) v.ajoute(depuisAngles(-40, 0, 0), t);
  proche(v.x, 1.06, 0.01);
  for (; t < 2000; t += 16) v.ajoute(depuisAngles(-18, 0, 0), t); // 22 degrés vers la gauche depuis le bord
  proche(v.x, 0.06, 0.02);
  // Un gyroscope qui dérive de 3 degrés par minute, pendant deux minutes, et un joueur qui balaie l'écran.
  const derive = corrige => {
    const w = new Viseur();
    w.recentre(depuisAngles(0, 0, 0));
    if (!corrige) Object.defineProperty(w, 'moyenne', { get: () => 0, set() {} });
    for (let i = 0; i < 7500; i++) w.ajoute(depuisAngles(-3 * i / 3750 - 12 * Math.sin(i / 90), 0, 0), i * 16);
    let somme = 0;
    for (let i = 7500; i < 8066; i++) { w.ajoute(depuisAngles(-6 - 12 * Math.sin(i / 90), 0, 0), i * 16); somme += w.x * 22; }
    return Math.abs(somme / 566);
  };
  assert.ok(derive(false) > 5, 'sans correction : ' + derive(false));
  assert.ok(derive(true) < derive(false) / 2, 'avec correction : ' + derive(true));
});

test('lissage : le tremblement est divisé par trois au moins, un geste vif ne prend pas de retard', () => {
  const f = new UnEuro(1.3, 0.22);
  let graine = 1;
  const bruit = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647 - 0.5; };
  let brut = 0, lisse = 0;
  for (let i = 0; i < 1200; i++) { const b = bruit() * 0.6, l = f.ajoute(b, i * 16.7); if (i > 60) { brut += b * b; lisse += l * l; } }
  assert.ok(Math.sqrt(brut / lisse) > 3, 'réduction ' + Math.sqrt(brut / lisse));
  const g = new UnEuro(1.3, 0.22);
  let retard = 0;
  for (let i = 0; i < 60; i++) { const v = i < 20 ? 0 : Math.min(30, (i - 20) * 1.67), l = g.ajoute(v, i * 16.7); if (v > 14 && v < 16) retard = (v - l) / 100 * 1000; }
  assert.ok(retard < 30, `${retard} ms de retard à 100 degrés par seconde`);
});

test('lame : devant, à gauche et en l’air, vus par le joueur', () => {
  const l = lacetDe(depuisAngles(50, 0, 0));
  trois(lame(depuisAngles(50, 0, 0), l), [0, 1, 0]);
  trois(lame(depuisAngles(140, 0, 0), l), [-1, 0, 0]);
  trois(lame(depuisAngles(50, 90, 0), l), [0, 0, 1]);
});
