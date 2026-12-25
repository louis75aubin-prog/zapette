import test from 'node:test';
import assert from 'node:assert/strict';
import { Lecteur, message, abonnement, connexion } from '../web/js/mqtt.js';
import { nouveauSecret, secretValide, ouvrirCoffre } from '../web/js/coffre.js';
import { Horloge } from '../web/js/horloge.js';
import { Delais, centile } from '../web/js/delai.js';

test('MQTT : paquets coupés n’importe où, collés, et plus longs que 127 octets', () => {
  const corps = new Uint8Array(1500).map((_, i) => i % 251);
  const flux = [...message('zapette/a/ecran', corps), 0x90, 3, 0, 1, 0, ...message('b', new Uint8Array([7]))];
  for (const pas of [1, 2, 7, 128, 5000]) {
    const recus = [];
    const l = new Lecteur(p => recus.push(p));
    for (let i = 0; i < flux.length; i += pas) l.ajoute(new Uint8Array(flux.slice(i, i + pas)));
    assert.deepEqual(recus.map(p => p.type), ['message', 'abonne', 'message']);
    assert.equal(recus[0].sujet, 'zapette/a/ecran');
    assert.deepEqual(recus[0].octets, corps);
    assert.deepEqual([...recus[2].octets], [7]);
  }
});

test('MQTT : rien n’est demandé à garder au relais', () => {
  assert.equal(message('a', new Uint8Array(1))[0], 0x30); // ni retenu, ni à confirmer
  assert.equal(connexion('x')[9] & 2, 2);                 // session propre
  assert.equal(abonnement('a').at(-1), 0);
});

test('coffre : seul le même QR code, sur le même sujet, ouvre le message', async () => {
  const secret = nouveauSecret();
  assert.ok(secretValide(secret));
  const a = await ouvrirCoffre(secret), b = await ouvrirCoffre(secret), autre = await ouvrirCoffre(nouveauSecret());
  assert.equal(a.sujetEcran, b.sujetEcran);
  assert.notEqual(a.sujetEcran, autre.sujetEcran);
  const ferme = await a.ferme(a.sujetEcran, { sdp: 'adresse 192.168.1.20' });
  assert.deepEqual(await b.ouvre(a.sujetEcran, ferme), { sdp: 'adresse 192.168.1.20' });
  assert.equal(await autre.ouvre(a.sujetEcran, ferme), null);
  assert.equal(await b.ouvre(a.sujetManette('x'), ferme), null);
  assert.equal(await b.ouvre(a.sujetEcran, new Uint8Array(3)), null);
});

test('coffre : ni le secret ni les adresses ne se lisent dans ce que voit le relais', async () => {
  const secret = nouveauSecret();
  const c = await ouvrirCoffre(secret);
  const vu = Buffer.from(message(c.sujetEcran, await c.ferme(c.sujetEcran, { sdp: '192.168.1.20' }))).toString('latin1');
  assert.ok(!vu.includes(secret) && !vu.includes('192.168') && !vu.includes('sdp'));
});

test('horloge : retrouve l’écart malgré des trajets irréguliers', () => {
  const h = new Horloge(), vrai = 81234.5;
  assert.equal(h.versEcran(10), null);
  let t = 1000, graine = 7;
  const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 30; i++) {
    const aller = 3 + hasard() * hasard() * 60, retour = 3 + hasard() * hasard() * 60;
    h.ajoute(t, t + aller + vrai, t + aller + retour);
    t += 500;
  }
  const erreur = Math.abs(h.versEcran(0) - vrai);
  assert.ok(erreur <= h.meilleure.allerRetour / 2 && erreur < 5, `erreur ${erreur}`);
});

test('délais : médiane, 95 %, et fenêtre glissante', () => {
  const d = new Delais();
  assert.equal(d.resume().mediane, null);
  for (let i = 0; i < 1000; i++) d.ajoute(1, 500);
  for (let i = 1; i <= 600; i++) d.ajoute(i / 10, i / 5);
  const r = d.resume();
  assert.equal(r.mesures, 600);
  assert.ok(Math.abs(r.mediane - 60) < 1 && Math.abs(r.p95 - 114) < 1);
  assert.equal(centile([3], 0.95), 3);
});
