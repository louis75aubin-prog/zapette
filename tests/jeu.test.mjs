import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Table, nettoiePrenom } from '../web/js/table.js';
import { Secousses } from '../web/js/gestes.js';
import { PERSONNAGES } from '../web/js/personnages.js';
import { RELAIS } from '../web/js/relais.js';
import { JEUX } from '../web/jeux/liste.js';

const web = fileURLToPath(new URL('../web/', import.meta.url));

test('table : on garde sa place après une coupure', () => {
  const t = new Table();
  const zoe = t.accueille('z', 'Zoé', 0), max = t.accueille('m', 'Max', 0);
  assert.deepEqual([zoe.place, max.place], [0, 1]);
  t.absent('z', 1000);
  assert.equal(t.accueille('n', 'Noé', 2000).place, 2);
  assert.equal(t.accueille('z', 'Zoé', 3000).place, 0);
  assert.equal(t.presents, 3);
});

test('table : neuvième joueur refusé, sauf si quelqu’un est parti', () => {
  const t = new Table();
  for (let i = 0; i < 8; i++) t.accueille('j' + i, 'J' + i, 0);
  assert.equal(t.accueille('neuf', 'Neuf', 1), null);
  t.absent('j5', 10); t.absent('j2', 5);
  assert.equal(t.accueille('neuf', 'Neuf', 5000), null); // simple coupure : la place attend
  assert.equal(t.accueille('neuf', 'Neuf', 16000).place, 2);
  assert.equal(t.joueur('j2'), null);
});

test('table : la place d’un parti se libère après deux minutes', () => {
  const t = new Table();
  t.accueille('a', 'A', 0); t.absent('a', 0);
  t.range(119000); assert.ok(t.places[0]);
  t.range(121000); assert.equal(t.places[0], null);
});

test('table : le premier arrivé commande, un autre prend le relais s’il part', () => {
  const t = new Table();
  assert.equal(t.pilote(0), null);
  t.accueille('a', 'Ana', 0); t.accueille('b', 'Bob', 0); t.accueille('c', 'Cléo', 0);
  assert.equal(t.pilote(0).id, 'a');
  t.absent('a', 1000);
  assert.equal(t.pilote(5000).id, 'a'); // petite coupure : il garde la main
  assert.equal(t.pilote(6500).id, 'b');
  t.accueille('a', 'Ana', 7000);
  assert.equal(t.pilote(7000).id, 'b'); // il revient, mais la main ne saute pas d'un téléphone à l'autre
  t.absent('b', 8000); t.absent('c', 8000);
  assert.equal(t.pilote(20000).id, 'a');
});

test('prénom : coupé à 14 caractères, sans caractère invisible, jamais vide', () => {
  assert.equal(nettoiePrenom('  Jean-Baptiste-Marie '), 'Jean-Baptiste-');
  assert.equal(nettoiePrenom('Zo\u202e\u0007é'), 'Zoé');
  assert.equal(nettoiePrenom('👩‍🚀'.repeat(20)).length > 0, true);
  assert.equal(new Table().accueille('a', '   ', 0).prenom, 'Joueur 1');
});

function secoue(hz, options = {}) {
  const s = new Secousses();
  let r;
  for (let i = 0; i <= hz * 4; i++) {
    const t = i / hz, x = 15 * Math.sin(2 * Math.PI * 3 * t);
    const m = options.sansGyro ? { acceleration: null, accelerationIncludingGravity: { x, y: 0, z: 9.81 } } : { acceleration: { x, y: 0, z: 0 } };
    r = s.ajoute(m, t * 1000);
  }
  return r.elan;
}

test('gestes : même élan à 50, 60 ou 100 mesures par seconde', () => {
  const [a, b, c] = [secoue(50), secoue(60), secoue(100)];
  assert.ok(Math.abs(a / b - 1) < 0.03 && Math.abs(c / b - 1) < 0.03, `${a} ${b} ${c}`);
});

test('gestes : un téléphone sans gyroscope donne presque le même élan', () => {
  assert.ok(Math.abs(secoue(60, { sansGyro: true }) / secoue(60) - 1) < 0.1);
});

test('gestes : immobile, l’élan ne bouge pas ; une pause ne compte pas', () => {
  const s = new Secousses();
  for (let i = 0; i < 100; i++) assert.equal(s.ajoute({ acceleration: { x: 0.3, y: 0.3, z: 0.3 } }, i * 16).force, 0);
  s.ajoute({ acceleration: { x: 20, y: 0, z: 0 } }, 60000);
  assert.ok(s.elan <= 2.01);
  assert.equal(s.ajoute({ acceleration: null, accelerationIncludingGravity: null }, 60016), null);
});

test('jeux : chaque dossier respecte le contrat', async () => {
  const jeux = readdirSync(join(web, 'jeux')).filter(n => statSync(join(web, 'jeux', n)).isDirectory());
  assert.ok(jeux.length);
  for (const nom of jeux) {
    const m = await import(`../web/jeux/${nom}/${nom}.js`);
    assert.equal(m.fiche.id, nom);
    assert.ok(m.fiche.nom);
    assert.equal(m.fiche.regle.match(/[.!?]/g).length, 1, `${nom} : une seule phrase de règle`);
    const jeu = m.creer();
    for (const f of ['demarrer', 'recevoir', 'afficher', 'scores', 'arreter']) assert.equal(typeof jeu[f], 'function', `${nom}.${f}`);
  }
});

test('menu : chaque jeu de la liste a son dossier, son style et son image', () => {
  assert.ok(JEUX.length);
  assert.equal(new Set(JEUX.map(m => m.fiche.id)).size, JEUX.length);
  for (const { fiche } of JEUX) {
    assert.ok(existsSync(join(web, 'jeux', fiche.id, fiche.id + '.css')), fiche.id);
    assert.match(fiche.vignette, /^<svg/);
    assert.ok(!/ style=/.test(fiche.vignette), 'la règle de sécurité de la page interdit les styles écrits dans le dessin');
  }
});

test('voix : une voix qui ne parle jamais ne bloque pas le jeu, puis les sons la remplacent', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.SpeechSynthesisUtterance = class { constructor(texte) { this.text = texte; } };
  globalThis.window = { speechSynthesis: { speaking: false, pending: false, speak() {}, cancel() {}, getVoices: () => [{ name: 'Thomas', lang: 'fr-FR', localService: true }, { name: 'Google français', lang: 'fr-FR', localService: false }] } };
  const voix = await import('../web/js/voix.js');
  assert.equal(voix.nom(), 'Thomas'); // jamais une voix qui enverrait les prénoms sur Internet
  let debuts = 0;
  for (let i = 1; i <= 2; i++) { voix.dis('Soleil !', { auDebut: () => debuts++ }); t.mock.timers.tick(1000); assert.equal(debuts, i); }
  assert.equal(voix.existe(), false);
  voix.dis('Soleil !', { auDebut: () => debuts++ });
  assert.equal(debuts, 3);
  delete globalThis.window;
});

test('huit personnages, huit couleurs, huit formes', () => {
  assert.equal(PERSONNAGES.length, 8);
  for (const cle of ['nom', 'couleur', 'corps']) assert.equal(new Set(PERSONNAGES.map(p => p[cle])).size, 8);
});

test('pages : seuls les trois relais sont autorisés, et rien ne vient d’ailleurs', () => {
  const attendus = RELAIS.map(r => new URL(r.url).origin).sort();
  for (const page of ['index.html', 'manette/index.html']) {
    const html = readFileSync(join(web, page), 'utf8');
    assert.deepEqual(html.match(/connect-src ([^;]+);/)[1].split(' ').sort(), attendus);
    assert.ok(!/(src|href)="https?:/.test(html));
  }
});

test('code : lisible par les navigateurs de télé d’avant 2020 (pas de ?. ni de ??)', () => {
  const fichiers = readdirSync(web, { recursive: true }).filter(f => f.endsWith('.js'));
  for (const f of fichiers) assert.ok(!/\?\.[a-z[(]|\?\?|\.at\(|replaceAll/i.test(readFileSync(join(web, f), 'utf8')), f);
});
