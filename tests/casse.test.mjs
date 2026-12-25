import test from 'node:test';
import assert from 'node:assert/strict';
import { Partie, REGLES, equipe } from '../web/jeux/casse/partie.js';
import { genere, faisable } from '../web/jeux/casse/plan.js';
import { salleDe, voit } from '../web/jeux/casse/murs.js';
import { cree, passe, fouille } from './casse-outils.mjs';
import { de } from './hasard.mjs';

test('casse : cent vingt musées tirés au hasard, tous faisables sans être vu', () => {
  for (let g = 1; g <= 120; g++) {
    const plan = genere(de(g), { gardes: 2 + g % 4, lasers: 4 + g % 4 });
    assert.ok(plan.duree < 150, `graine ${g}`);
    if (g % 12 === 0) assert.equal(faisable(plan), plan.duree); // la vérification ne dépend pas du moment
    assert.equal(plan.issues.filter(i => i.bonne).length, 1);
    assert.equal(plan.oeuvres.filter(o => o.piege).length, 1);
    assert.equal(new Set(plan.salles.map(s => s.nom)).size, plan.salles.length, 'deux salles ne portent jamais le même nom');
    assert.equal(plan.portes.filter(d => d.a === plan.salleCoffre || d.b === plan.salleCoffre).every(d => d.genre === 'blindee'), true);
    for (const x of [plan.depart, ...plan.issues, ...plan.oeuvres]) assert.ok(salleDe(plan, x.x, x.y) >= 0);
    assert.ok(plan.rondes.every(r => Math.hypot(r[0].x - plan.depart.x, r[0].y - plan.depart.y) > 12), 'aucun garde sur le pas de la porte');
  }
});

test('casse : la grande salle de l’étape 1 est toujours faisable', () => {
  for (let g = 1; g <= 60; g++) assert.ok(genere(de(g), { gardes: 2 + g % 4, salle: true }).duree < 60);
});

test('casse : les quatre rôles sont toujours là, de un à huit joueurs', () => {
  for (let n = 1; n <= 8; n++) {
    const e = equipe(n), tous = e.reduce((a, b) => a.concat(b), []);
    assert.equal(e.length, n);
    assert.ok(e.every(r => r.length));
    assert.equal(new Set(tous).size, 4);
    const s = equipe(n, true).reduce((a, b) => a.concat(b), []);
    assert.deepEqual([...new Set(s)].sort(), ['guetteur', 'infiltre']);
  }
});

test('casse : les secrets sont répartis, chacun en a, et ils sont justes', () => {
  for (let n = 1; n <= 8; n++) for (let g = 1; g <= 25; g++) {
    const p = cree(n, g), c = id => p.cartes.find(x => x.id === id);
    assert.ok(p.ids.every(id => p.cartes.some(x => x.a === id)), `${n} joueurs : tout le monde a une information`);
    assert.deepEqual([0, 1, 2, 3].map(i => Number(c('chiffre' + i).valeur)), p.code);
    assert.equal(c('sortie').valeur, p.plan.issues.find(i => i.bonne).nom);
    assert.equal(c('piege').valeur, p.plan.oeuvres.find(o => o.piege).nom);
    if (n > 1) assert.ok(!p.a(c('mots').a, 'hackeur'), 'les mots de passe sont chez quelqu’un d’autre');
    if (n >= 4) { assert.equal(Number(c('somme').valeur), p.code.reduce((a, b) => a + b)); assert.ok(p.ids.includes(p.taupe)); } else assert.equal(p.taupe, null);
    assert.equal(cree(n, g, 'equipe').taupe, null);
  }
});

test('casse : à deux guetteurs ou deux hackeurs, chacun n’a que sa moitié', () => {
  for (let g = 1; g <= 20; g++) {
    const p = cree(6, g); p.commence(); passe(p, 5);
    const guets = p.ids.filter(id => p.a(id, 'guetteur')), hacks = p.ids.filter(id => p.a(id, 'hackeur'));
    assert.deepEqual([guets.length, hacks.length], [2, 2]);
    const vus = guets.map(id => p.pour(id).gardes.map(x => x[0]));
    assert.equal(vus[0].length + vus[1].length, p.gardes.length);
    assert.ok(!vus[0].some(i => vus[1].includes(i)));
    const lasers = hacks.map(id => p.pour(id).systeme.lasers.map(x => x[0]));
    assert.equal(lasers[0].length + lasers[1].length, p.lasers.length);
    assert.ok(Math.abs(lasers[0].length - lasers[1].length) <= 2 && !lasers[0].some(k => lasers[1].includes(k)), 'à peu près autant de lasers chacun');
    const pasLeSien = lasers[1][0];
    if (pasLeSien !== undefined) assert.equal(p.coupe(hacks[0], pasLeSien), false);
  }
});

test('casse : quelqu’un part, un autre reprend ses rôles et ses cartes ; il revient, il les retrouve', () => {
  for (let n = 2; n <= 8; n++) for (let g = 1; g <= 12; g++) {
    const p = cree(n, g), avant = JSON.stringify([p.postes.map(x => x.a), p.cartes.map(x => x.a), p.voleurs.map(v => [v.j, v.cache])]);
    p.commence();
    const h = de(g + 50), partis = p.melange(p.ids).slice(0, 1 + Math.floor(h() * (n - 1)));
    for (const id of partis) p.absent(id, true);
    const ici = p.actifs();
    assert.ok(p.postes.every(x => ici.includes(x.a)) && p.cartes.every(x => ici.includes(x.a)), 'aucun rôle, aucune carte ne se perd');
    for (const id of ici) assert.ok(p.voleurs.filter(v => v.j === id && !v.cache).length <= 1, 'un seul personnage par joueur');
    assert.ok(p.voleurs.some(v => !v.cache));
    assert.ok(ici.some(id => p.perso(id) && p.a(id, 'infiltre')) && ici.some(id => p.perso(id) && p.a(id, 'perceur')));
    passe(p, 1);
    for (const id of partis) p.absent(id, false);
    assert.equal(JSON.stringify([p.postes.map(x => x.a), p.cartes.map(x => x.a), p.voleurs.map(v => [v.j, v.cache])]), avant);
  }
});
test('casse : le butin ne se perd pas avec celui qui le portait', () => {
  const p = cree(4, 3); p.commence();
  const v = p.voleurs[0]; v.butin = true; p.coffre.etat = 'vide';
  p.absent(v.j, true);
  assert.equal(p.voleurs.filter(x => x.butin && !x.cache).length, 1);
});

test('casse : un seul vote par partie, pas avant quarante secondes, et l’égalité n’accuse personne', () => {
  const p = cree(4, 2); p.commence();
  assert.equal(p.demandeVote('a'), false);
  p.reste -= REGLES.voteDes;
  assert.equal(p.demandeVote('a'), true);
  const reste = p.reste, gardes = JSON.stringify(p.gardes.map(g => [g.x, g.y]));
  passe(p, 3);
  assert.equal(p.reste, reste, 'le chrono attend');
  assert.equal(JSON.stringify(p.gardes.map(g => [g.x, g.y])), gardes, 'les gardes aussi');
  assert.equal(p.accuse('a', 'a'), false);
  p.accuse('a', 'b'); p.accuse('b', 'a'); p.accuse('c', 'b'); p.accuse('c', 'a'); p.accuse('d', 'b');
  assert.equal(p.vote.resultat, 'personne');
  passe(p, 7);
  assert.equal(p.phase, 'casse');
  assert.equal(p.demandeVote('b'), false);
  assert.equal(cree(3, 2).peutVoter(), false);
});
test('casse : la taupe démasquée perd ses rôles et ses secrets, un innocent garde les siens', () => {
  for (let g = 1; g <= 20; g++) {
    const p = cree(5, g); p.commence(); p.reste -= 60; p.alarme = 50;
    const accuse = g % 2 ? p.taupe : p.ids.find(id => id !== p.taupe);
    p.demandeVote('a');
    for (const id of p.ids) p.accuse(id, id === accuse ? 'personne' : accuse);
    assert.equal(p.vote.resultat, g % 2 ? 'taupe' : 'innocent');
    assert.equal(p.alarme, g % 2 ? 30 : 70);
    passe(p, 7);
    assert.equal(p.roles(accuse).length > 0, g % 2 === 0);
    assert.equal(p.cartes.some(c => c.a === accuse), g % 2 === 0);
    fouille(p);
    if (g % 2) { assert.equal(p.pouvoir(accuse), false); p.t += 20; assert.equal(p.sifflet(accuse), true); assert.equal(p.sifflet(accuse), false); }
  }
});
test('casse : le sabotage et le coup de pouce se déclenchent en retard, et le sabotage est annoncé sans nom', () => {
  const p = cree(4, 6); p.commence(); passe(p, 26); p.evenements = [];
  const loyal = p.ids.find(id => id !== p.taupe);
  p.alarme = 40;
  assert.ok(p.pouvoir(p.taupe) && p.pouvoir(loyal) && !p.pouvoir(loyal));
  passe(p, 1.5);
  assert.ok(!p.evenements.some(e => e.genre === 'sabotage'));
  passe(p, 4);
  const s = p.evenements.filter(e => e.genre === 'sabotage');
  assert.equal(s.length, 1);
  assert.deepEqual(Object.keys(s[0]).sort(), ['genre', 'quoi']);
});

const final = (n, traitres, arrete = null) => { const p = cree(n, 5, 'equipe'); p.commence(); p.arrete = arrete; p.sorti(); for (const id of p.actifs()) p.partage(id, traitres.includes(id) ? 'trahir' : 'partager'); return p; };
test('casse : partager ou trahir', () => {
  const tous = final(4, []);
  assert.equal(tous.fin.issue, 'partage');
  assert.deepEqual([...tous.fin.gains.values()], [250000, 250000, 250000, 250000]);
  const un = final(4, ['c']);
  assert.deepEqual([un.fin.issue, un.fin.gains.get('c'), un.fin.gains.get('a')], ['trahison', 1000000, 0]);
  const deux = final(4, ['b', 'c']);
  assert.equal(deux.fin.issue, 'police');
  assert.ok([...deux.fin.gains.values()].every(v => v === 0));
  const pt = (p, id) => p.scores().find(s => s.id === id).points;
  assert.ok(pt(un, 'c') > pt(tous, 'c') && pt(tous, 'a') > pt(deux, 'a') && pt(deux, 'a') > pt(deux, 'b'));
  const sans = final(4, [], 'd');
  assert.equal(sans.fin.gains.get('a'), 333333);
  assert.equal(sans.fin.gains.get('d'), 0);
  const p = cree(3, 5); p.commence(); p.sorti(); p.partage('a', 'trahir'); passe(p, REGLES.partage + 1);
  assert.deepEqual([p.phase, p.fin.issue], ['fini', 'trahison'], 'qui ne répond pas partage');
});

test('casse : le code, la fausse sortie et l’œuvre piégée', () => {
  const p = cree(2, 4); p.commence();
  const v = p.voleurs[0], id = v.j;
  assert.equal(p.compose(id, p.code), false, 'pas de code avant d’avoir percé');
  p.coffre.etat = 'perce'; v.x = p.plan.coffre.x; v.y = p.plan.coffre.y + 5;
  const faux = p.code.slice(); faux[0] = (faux[0] + 1) % 10;
  assert.equal(p.compose(id, faux), false);
  assert.equal(p.compose(id, p.code), false, 'quatre secondes d’attente après une erreur');
  p.gardes = []; passe(p, 4.2);
  assert.equal(p.compose(id, p.code), true);
  assert.ok(v.butin);
  const mauvaise = p.plan.issues.find(i => !i.bonne), bonne = p.plan.issues.find(i => i.bonne);
  p.alarme = 0; v.x = mauvaise.x; v.y = mauvaise.y; p.agit(id, true); passe(p, 1.2);
  assert.ok(mauvaise.barree && p.phase === 'casse' && p.alarme > 5);
  v.x = bonne.x; v.y = bonne.y; p.agit(id, true); passe(p, 1.2);
  assert.equal(p.phase, 'partage');
});
test('casse : la perceuse chauffe, et trop de chaleur la bloque', () => {
  const p = cree(2, 4); p.commence(); p.gardes = [];
  const v = p.voleurs[0], d = p.plan.portes.find(x => x.genre === 'blindee');
  v.x = p.plan.coffre.x; v.y = p.plan.coffre.y + 5; p.agit(v.j, true); passe(p, 5.5);
  assert.ok(p.evenements.some(e => e.genre === 'surchauffe') && p.coffre.etat === 'ferme');
  assert.ok(p.evenements.some(e => e.genre === 'perce' && !e.fort) && p.evenements.some(e => e.genre === 'perce' && e.fort), 'discrète d’abord, bruyante ensuite');
  assert.ok(d);
});
test('casse : les gardes ne voient pas à travers les murs', () => {
  const p = cree(4, 9), s = p.plan.salles, m = i => ({ x: s[i].rects[0].x + 5, y: s[i].rects[0].y + 5 });
  for (let i = 0; i < s.length; i++) for (let j = 0; j < s.length; j++) if (Math.abs(m(i).x - m(j).x) > 25 && Math.abs(m(i).y - m(j).y) > 20) assert.equal(voit(p.plan, m(i).x, m(i).y, m(j).x, m(j).y), false);
});

test('casse : deux voleurs qui passent ensemble dans un laser ne déclenchent qu’une alerte', () => {
  const p = cree(6, 2), [a, b] = p.voleurs, l = p.lasers[0]; p.commence(); p.gardes = [];
  a.x = b.x = l.porte.x; a.y = b.y = l.porte.y; passe(p, 5);
  assert.equal(p.evenements.filter(e => e.genre === 'laser').length, 1);
});
test('casse : à trois, si le voleur part, celui qui le remplace a bien un personnage et les deux métiers', () => {
  for (let g = 1; g <= 10; g++) {
    const p = cree(3, g), v = p.voleurs[0]; p.commence(); p.absent(v.base, true);
    assert.ok(p.perso(v.j) && p.a(v.j, 'infiltre') && p.a(v.j, 'perceur') && v.j !== v.base);
  }
});
test('casse : au départ, chacun est dans la salle d’entrée, et personne n’est caché derrière un autre', () => {
  for (let g = 1; g <= 40; g++) {
    const p = new Partie('abcdefgh'.split(''), { hasard: de(g) }), d = p.plan.depart;
    for (const v of p.voleurs) assert.equal(salleDe(p.plan, v.x, v.y), salleDe(p.plan, d.x, d.y));
    assert.ok(new Set(p.voleurs.map(v => Math.round(v.x / 2) + '/' + Math.round(v.y / 2))).size >= 2);
    for (const garde of p.gardes) assert.ok(p.voleurs.every(v => !garde.voit(v.x, v.y, p.plan.portes.map(x => x.bloc))));
  }
});
test('casse : un mauvais code de trop fait bien sonner l’alarme', () => {
  const p = cree(2, 4); p.commence(); p.gardes = [];
  const v = p.voleurs[0]; p.coffre.etat = 'perce'; v.x = p.plan.coffre.x; v.y = p.plan.coffre.y + 5; p.alarme = 95;
  p.compose(v.j, p.code.map(c => (c + 1) % 10)); passe(p, 0.1);
  assert.deepEqual([p.phase, p.fin.raison], ['fini', 'alarme']);
});
test('casse : à la fin, le téléphone ne dit « Gagné ! » qu’à ceux qui ont gagné', () => {
  const titres = p => Object.fromEntries(p.scores().map(s => [s.id, s.titre]));
  assert.deepEqual(titres(final(3, [])), { a: 'Gagné !', b: 'Gagné !', c: 'Gagné !' });
  assert.deepEqual(titres(final(3, ['b'])), { a: 'Trahi !', b: 'Tu as tout pris !', c: 'Trahi !' });
  assert.deepEqual(titres(final(3, ['a', 'b'])), { a: 'Perdu !', b: 'Perdu !', c: 'Perdu !' });
  const p = cree(5, 3); p.commence(); p.alerte(100); passe(p, 0.1);
  for (const id of p.ids) assert.equal(titres(p)[id], id === p.taupe ? 'Gagné !' : 'Perdu !');
});
test('casse : un garde entré dans la salle du coffre en ressort et reprend sa ronde', () => {
  for (const graine of [1, 2, 3, 4, 5]) {
    const p = cree(4, graine), { plan } = p;
    p.commence();
    passe(p, 40); // chaque garde a déjà appris sa ronde, portes fermées
    for (const d of plan.portes) if (d.genre === 'blindee') d.ouverte = true;
    p.gardes.forEach(g => { g.x = plan.coffre.x; g.y = plan.coffre.y + 5; g.etat = 'ronde'; g.but = null; g.pause = 0; });
    passe(p, 14);
    for (const g of p.gardes) assert.notEqual(salleDe(plan, g.x, g.y), plan.salleCoffre, `musée ${graine} : le garde ${g.i} est resté dans la salle du coffre`);
  }
});
