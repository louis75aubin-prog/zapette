// Outils communs aux tests du Casse.
import assert from 'node:assert/strict';
import { Partie } from '../web/jeux/casse/partie.js';
import { genere } from '../web/jeux/casse/plan.js';
import { Robot } from '../essais/robot-casse.js';
import { de } from './hasard.mjs';

export const IDS = 'abcdefgh'.split('');
// Quelques musées dessinés une fois pour toutes : les tests de règles n'ont pas besoin d'un plan neuf à chaque fois.
const banque = new Map();
const plan = (n, graine) => {
  const cle = `${n > 3}/${graine % 5}`;
  if (!banque.has(cle)) banque.set(cle, genere(de(graine % 5 + 1), { gardes: 3, lasers: n > 3 ? 6 : 5 }));
  return structuredClone(banque.get(cle));
};
export const cree = (n, graine = 1, mode = 'casse') => new Partie(IDS.slice(0, n), { mode, hasard: de(graine), plan: plan(n, graine) });
export const passe = (p, s) => { for (let i = 0; i < s * 60; i++) p.avance(1000 / 60); };
// Une équipe entière jouée par des robots, trente images par seconde. « chaque » est appelé à chaque image.
export function joue(n, graine, { mode = 'casse', adresse = 0.6, chaque = () => {} } = {}) {
  const h = de(graine), p = new Partie(IDS.slice(0, n), { mode, hasard: h }), robots = p.ids.map(id => new Robot(p, id, adresse, h));
  p.commence();
  for (let i = 0; i < 30 * 420 && p.phase !== 'fini'; i++) { chaque(p, i); for (const r of robots) if (!p.absents.has(r.id)) r.joue(); p.avance(1000 / 30); }
  return p;
}

// Tout ce qui part vers un téléphone passe par pour() et planPublic() : on fouille chaque message.
export function fouille(p) {
  const publi = JSON.stringify(p.planPublic());
  assert.ok(!/laser|bonne|piege|ronde|gauche/.test(publi), 'le plan envoyé ne trahit ni laser, ni bonne sortie, ni piège, ni ronde');
  for (const id of p.ids) {
    const m = p.pour(id), siennes = p.cartes.filter(c => c.a === id), vues = m.dossier ? m.dossier.cartes.map(c => c.titre + c.valeur + JSON.stringify(c.liste)) : [];
    if (p.arrete === id) { assert.ok(!m.gardes && !m.systeme && !m.voleur && !vues.length && !m.vote && !m.partage); continue; }
    assert.deepEqual(vues.sort(), siennes.map(c => c.titre + (c.valeur || '') + JSON.stringify(c.liste || null)).sort());
    assert.equal(!!m.gardes, p.a(id, 'guetteur'), 'seul un guetteur reçoit les gardes');
    assert.equal(!!m.systeme, p.a(id, 'hackeur'), 'seul un hackeur reçoit les lasers');
    assert.ok(!m.voleur || p.perso(id));
    if (m.systeme && m.systeme.question) assert.ok(!('reponse' in m.systeme.question));
    if (m.dossier) assert.equal(m.dossier.camp, !p.taupe ? '' : id === p.taupe ? 'taupe' : 'loyal');
    const texte = JSON.stringify(id === p.taupe ? {} : { ...m, dossier: { ...m.dossier, camp: '' } });
    assert.ok(!/taupe|sabotage/i.test(texte), 'rien ne dit à un joueur qui est la taupe');
    for (const autre of p.ids) if (autre !== id && m.partage) assert.ok(!JSON.stringify(m.partage).includes(`"${autre}"`)); // ni ce que les autres ont choisi
    if (m.vote) assert.deepEqual(Object.keys(m.vote).sort(), ['candidats', 'choisi', 'fini']);
  }
}
