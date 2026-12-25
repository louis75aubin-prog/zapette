import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Partie, REGLAGES } from '../web/jeux/soleil/partie.js';
import { Secousses } from '../web/js/gestes.js';

// Hasard qui donne toujours la même suite : un essai raté se rejoue à l'identique.
function des(graine) {
  let s = graine;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

// Un faux téléphone : « mouvement(t) » donne l'accélération de la main, en m/s². Chaque modèle a ses défauts.
function telephone({ hz = 60, bruit = 0, sansGyro = false, plafond = Infinity, trajet = 20, perte = 0 }, de) {
  const s = new Secousses();
  let prochain = de() * 16;
  return {
    mesures(t, main) {
      const sorties = [];
      while (prochain <= t) {
        const borne = v => Math.max(-plafond, Math.min(plafond, v));
        const x = main(prochain) + (de() - 0.5) * 2 * bruit;
        const g = s.ajoute(sansGyro ? { acceleration: null, accelerationIncludingGravity: { x: borne(x), y: 0, z: 9.81 } } : { acceleration: { x: borne(x), y: 0, z: 0 } }, prochain);
        if (de() >= perte) sorties.push({ elan: Math.round(g.elan * 1000) / 1000, quand: prochain, arrive: prochain + trajet });
        prochain += 1000 / hz;
      }
      return sorties;
    },
  };
}

// Joue une partie entière. joueurs : { id: { modele, amplitude, reaction, freine } }.
function joue(joueurs, { graine = 1, retard = 0, voix = 80, max = 200000 } = {}) {
  const de = des(graine), ids = Object.keys(joueurs);
  const p = new Partie(ids, { hasard: de, retard });
  const tel = {}, file = [], journal = [];
  for (const id of ids) tel[id] = telephone(joueurs[id].modele || {}, de);
  let soleil = Infinity, repart = 0, appel = null, t = 1000;
  p.demarre(t);
  for (; t < max && p.phase !== 'fini'; t += 1000 / 60) {
    for (const id of ids) {
      const j = joueurs[id];
      const stop = soleil + (j.reaction || 300);
      const main = q => {
        if (q < p.debut || (j.sage && q < repart)) return 0;
        // Après la réaction, le bras met encore « freine » ms à s'arrêter.
        const reste = q < stop ? 1 : Math.max(0, 1 - (q - stop) / (j.freine || 200));
        return reste * (j.amplitude || 15) * Math.sin(2 * Math.PI * 3 * q / 1000);
      };
      for (const g of tel[id].mesures(t, main)) file.push({ id, ...g });
    }
    for (let i = 0; i < file.length;) { if (file[i].arrive <= t) { const [g] = file.splice(i, 1); p.geste(g.id, g.elan, g.quand); } else i++; }
    for (const f of p.avance(t)) {
      journal.push({ t, ...f });
      if (f.type === 'appel') appel = t;
      if (f.type === 'soleil') soleil = p.soleilA;
      if (f.type === 'compte') { soleil = Infinity; repart = t; }
    }
    if (appel !== null && t - appel >= voix) { appel = null; p.soleil(t); }
  }
  return { p, journal, duree: t - 1000, x: Object.fromEntries([...p.coureurs.values()].map(c => [c.id, c.x])) };
}

test('soleil : qui s’arrête à temps n’est jamais pris et finit par gagner', () => {
  for (let graine = 1; graine <= 20; graine++) {
    const r = joue({ a: { amplitude: 15, reaction: 300, freine: 200 } }, { graine });
    assert.equal(r.journal.filter(f => f.type === 'pris').length, 0, 'graine ' + graine);
    assert.equal(r.p.gagnant, 'a');
  }
});

test('soleil : qui continue à bouger est pris et repart du début', () => {
  const r = joue({ a: { reaction: 5000 }, b: { reaction: 300 } }, { graine: 3 });
  assert.ok(r.journal.some(f => f.type === 'pris' && f.id === 'a'));
  assert.ok(!r.journal.some(f => f.type === 'pris' && f.id === 'b'));
  assert.equal(r.p.gagnant, 'b');
  assert.ok(r.journal.some(f => f.type === 'ralenti' && f.ids.includes('a')));
});

test('soleil : moins de deux minutes, même si personne n’arrive', () => {
  for (let graine = 1; graine <= 10; graine++) {
    const r = joue({ a: { reaction: 5000 }, b: { reaction: 5000 } }, { graine });
    assert.equal(r.journal[r.journal.length - 1].type, 'temps');
    assert.ok(r.duree < 120000, `${r.duree}`);
  }
});

const MODELES = {
  iphone: { hz: 60, bruit: 0.05 },
  android60: { hz: 60, bruit: 0.25 },
  androidLent: { hz: 50, bruit: 0.3, trajet: 90, perte: 0.1 },
  androidPlafond: { hz: 60, bruit: 0.2, plafond: 19.6 },
  androidSansGyro: { hz: 60, bruit: 0.3, sansGyro: true },
};

test('soleil : la même secousse donne la même avance sur tous les téléphones (à 6 % près)', () => {
  for (const amplitude of [8, 15, 28]) {
    const avances = Object.entries(MODELES).map(([nom, modele]) => {
      const de = des(7), p = new Partie(['a'], { hasard: de }), tel = telephone(modele, de);
      p.demarre(0); p.debut = 0; p.avance(0); p.finCompte = Infinity; p.mots = [];
      for (const g of tel.mesures(8000, q => amplitude * Math.sin(2 * Math.PI * 3 * q / 1000))) p.geste('a', g.elan, g.quand);
      return [nom, p.coureurs.get('a').x];
    });
    const ref = avances[0][1];
    for (const [nom, x] of avances) assert.ok(Math.abs(x / ref - 1) < 0.06, `${nom} à ${amplitude} : ${x.toFixed(3)} contre ${ref.toFixed(3)}`);
  }
});

test('soleil : à réaction égale, aucun modèle n’est pris plus que les autres', () => {
  const pris = {};
  for (const [nom, modele] of Object.entries(MODELES)) {
    pris[nom] = 0;
    for (let graine = 1; graine <= 12; graine++) {
      pris[nom] += joue({ a: { modele, reaction: 330, freine: 220 } }, { graine }).journal.filter(f => f.type === 'pris').length;
    }
  }
  assert.deepEqual(new Set(Object.values(pris)), new Set([0]), JSON.stringify(pris));
});

test('soleil : bouger est vu sur tous les modèles', () => {
  for (const [nom, modele] of Object.entries(MODELES)) {
    const r = joue({ a: { modele, reaction: 5000, amplitude: 6 } }, { graine: 5 });
    assert.ok(r.journal.some(f => f.type === 'pris'), nom);
  }
});

test('soleil : secouer deux fois plus fort ne fait pas aller deux fois plus vite', () => {
  const avance = amplitude => {
    const de = des(2), p = new Partie(['a'], { hasard: de }), tel = telephone({}, de);
    p.demarre(0); p.debut = 0; p.avance(0); p.finCompte = Infinity; p.mots = [];
    for (const g of tel.mesures(8000, q => amplitude * Math.sin(2 * Math.PI * 3 * q / 1000))) p.geste('a', g.elan, g.quand);
    return p.coureurs.get('a').x;
  };
  assert.ok(avance(30) / avance(15) < 1.3);
  assert.ok(avance(30) > avance(15));
});

test('soleil : télé en retard, on laisse plus de temps', () => {
  const lent = { a: { reaction: 750, freine: 200 } };
  assert.ok(joue(lent, { graine: 4 }).journal.some(f => f.type === 'pris'));
  assert.ok(!joue(lent, { graine: 4, retard: 400 }).journal.some(f => f.type === 'pris'));
});

test('soleil : un doigt qui tapote ou un téléphone rechargé ne fait pas perdre', () => {
  const p = new Partie(['a'], { hasard: () => 0.5 });
  p.phase = 'regard'; p.soleilA = 0; p.finRegard = 5000;
  let elan = 50;
  for (let q = 0; q < 3000; q += 16) { if (q > 1500 && q < 1530) elan += 0.1; p.geste('a', elan, q); }
  assert.deepEqual(p.pris, []);
  p.geste('a', 0, 3016); p.geste('a', 0, 3032);
  assert.deepEqual(p.pris, []);
});

test('soleil : rythme imprévisible, jamais deux fois le même de suite', () => {
  const p = new Partie(['a'], { hasard: des(9) });
  const fins = [];
  let avant = null;
  for (p.manche = 1; p.manche < 40; p.manche++) {
    const { fin, mots } = p.programme();
    if (p.manche > 2) assert.notEqual(p.rythme, avant);
    avant = p.rythme;
    fins.push(fin);
    assert.ok(mots.length <= 4 && fin >= 1200 && fin <= 8500, `${fin}`);
  }
  assert.ok(Math.max(...fins) - Math.min(...fins) > 2500);
  assert.ok(REGLAGES.duree <= 105000);
});

test('affichage : le nom de style de la scène ne sert à rien d’autre, sinon son fond cache les joueurs', () => {
  const code = readFileSync(new URL('../web/jeux/soleil/soleil.js', import.meta.url), 'utf8');
  assert.equal((code.match(/className = 'soleil'/g) || []).length, 1);
  assert.ok(!/class(Name)?=["'`][^"'`]*\bsoleil\b/.test(code) && !/dit\([^)]*, *'soleil'/.test(code) && !/classList\.(add|toggle)\('soleil'/.test(code));
});
