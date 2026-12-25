// La télé : affiche le QR code, assoit les joueurs, fait tourner le jeu et mesure le délai.
import { generate, correction } from '../tiers/lean-qr.mjs';
import { nouveauSecret, secretValide, ouvrirCoffre } from './coffre.js';
import { LienEcran } from './lien-ecran.js';
import { Table } from './table.js';
import { Delais } from './delai.js';
import { garderAllume } from './veille.js';
import * as salon from '../jeux/salon/salon.js';

const $ = id => document.getElementById(id);
const table = new Table();
const delais = new Map();  // par joueur : les délais mesurés
const cadences = new Map(); // par joueur : nombre de gestes reçus et force maximale, pour le panneau de détails
let enAttente = [];        // gestes reçus depuis la dernière image, à dater quand elle s'affiche

// Le secret vit dans l'onglet : recharger la page garde la même salle, fermer l'onglet l'oublie.
function secretDeLaSalle() {
  let s = null;
  try { s = sessionStorage.getItem('zapette-salle'); } catch (e) { /* stockage bloqué : salle neuve */ }
  if (!secretValide(s)) {
    s = nouveauSecret();
    try { sessionStorage.setItem('zapette-salle', s); } catch (e) { /* idem */ }
  }
  return s;
}

function dessineQR(adresse) {
  const qr = generate(adresse, { minCorrectionLevel: correction.M });
  let d = '';
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (!qr.get(x, y)) continue;
      let l = 1;
      while (x + l < qr.size && qr.get(x + l, y)) l++;
      d += `M${x} ${y}h${l}v1h-${l}z`;
      x += l;
    }
  }
  $('qr').innerHTML = `<svg viewBox="0 0 ${qr.size} ${qr.size}" shape-rendering="crispEdges" role="img" aria-label="QR code à scanner pour jouer"><path d="${d}"/></svg>`;
}

function consigne() {
  const n = table.presents;
  $('consigne').textContent = n === 0 ? 'Scanne avec l’appareil photo de ton téléphone.'
    : n === 1 ? 'Un joueur est là. Les autres peuvent scanner aussi.'
    : n < 8 ? `${n} joueurs sont là. Il reste ${8 - n} place${8 - n > 1 ? 's' : ''}.`
    : 'Les huit places sont prises.';
}

function panne(texte) {
  $('panne').textContent = texte;
  $('panne').hidden = !texte;
}

async function lance() {
  if (!window.isSecureContext || !window.crypto || !crypto.subtle || typeof RTCPeerConnection === 'undefined') {
    panne('Ce navigateur ne sait pas se relier aux téléphones. Ouvre Zapette sur un ordinateur branché à la télé.');
    return;
  }
  const secret = secretDeLaSalle();
  dessineQR(new URL('manette/#' + secret, location.href.split('#')[0].replace(/index\.html$/, '')).href);
  consigne();

  if (document.fonts) await document.fonts.ready;
  const jeu = salon.creer();
  jeu.demarrer($('scene'), table.places);

  const lien = new LienEcran({
    coffre: await ouvrirCoffre(secret),
    surRelais: () => panne(''),
    surMessage(id, m) {
      if (m.t === 'bonjour') {
        const j = table.accueille(id, m.prenom, performance.now());
        if (j && !delais.has(id)) { delais.set(id, new Delais()); cadences.set(id, { gestes: 0, force: 0 }); }
        lien.dis(id, j ? { t: 'place', place: j.place, prenom: j.prenom } : { t: 'complet' });
        consigne();
      } else if (m.t === 'pause') {
        table.absent(id, performance.now());
        consigne();
      }
    },
    surGeste(id, [numero, quand, force, elan], recuA) {
      const j = table.joueur(id);
      if (!j || !j.present || numero <= j.dernierNumero) return; // un geste arrivé après son suivant ne sert plus
      j.dernierNumero = numero;
      jeu.recevoir(j, { force, elan });
      const c = cadences.get(id);
      c.gestes++;
      c.force = Math.max(c.force, force);
      if (quand !== null) enAttente.push({ id, quand, recuA });
    },
    surDepart(id) { table.absent(id, performance.now()); consigne(); },
  });
  lien.demarre();
  setTimeout(() => { if (!lien.relais.prets) panne('Pas de connexion à Internet : il en faut un peu, juste pour relier les téléphones.'); }, 9000);

  let avant = performance.now(), image = 16.7;
  requestAnimationFrame(function tour() {
    const t = performance.now(), ecart = Math.min(100, t - avant);
    avant = t;
    if (ecart > 4 && ecart < 40) image += (ecart - image) * 0.05;
    jeu.afficher(t, ecart);
    // Ce qu'on vient de dessiner part à l'écran à l'image suivante : on compte aussi cette attente.
    for (const g of enAttente) { const d = delais.get(g.id); if (d) d.ajoute(g.recuA - g.quand, t + image - g.quand); }
    enAttente = [];
    requestAnimationFrame(tour);
  });

  setInterval(() => { afficheDelais(); table.range(performance.now()); }, 1000);
  window.zapette = { table, delais, lien, jeu }; // pour les essais, depuis la console
}

function afficheDelais() {
  const mesures = document.querySelectorAll('.mesure');
  const lignes = [];
  const tous = [];
  table.places.forEach((j, i) => {
    const r = j && j.present && delais.get(j.id) ? delais.get(j.id).resume() : null;
    const c = j && cadences.get(j.id);
    mesures[i].textContent = !j ? '' : !j.present ? 'parti' : r && r.mesures ? Math.round(r.mediane) + ' ms' : '…';
    if (!r || !r.mesures) return;
    tous.push(...delais.get(j.id).totaux);
    lignes.push(`<tr><td>${i + 1}</td><td class="qui"></td><td>${r.mediane.toFixed(0)}</td><td>${r.p95.toFixed(0)}</td><td>${r.trajet.toFixed(0)}</td><td>${c.gestes}</td><td>${c.force.toFixed(0)}</td></tr>`);
    c.gestes = 0;
  });
  $('lignes').innerHTML = lignes.join('');
  document.querySelectorAll('.qui').forEach((td, n) => { td.textContent = table.places.filter(j => j && j.present && delais.get(j.id).totaux.length)[n].prenom; });
  tous.sort((a, b) => a - b);
  $('delai').hidden = !tous.length;
  if (tous.length) $('delai-valeur').textContent = `${Math.round(tous[tous.length >> 1])} ms`;
}

const detailler = () => { $('details').hidden = !$('details').hidden; };
const pleinEcran = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
$('delai').addEventListener('click', detailler);
$('plein').addEventListener('click', pleinEcran);
if (!document.documentElement.requestFullscreen) $('plein').hidden = true;
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'd') detailler();
  if (e.key === 'f') pleinEcran();
});
garderAllume();
lance();
