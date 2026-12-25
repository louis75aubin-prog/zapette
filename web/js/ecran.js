// La télé : affiche le QR code, assoit les joueurs, tient le menu, fait tourner les jeux et mesure le délai.
import { generate, correction } from '../tiers/lean-qr.mjs';
import { nouveauSecret, secretValide, ouvrirCoffre } from './coffre.js';
import { LienEcran } from './lien-ecran.js';
import { Table } from './table.js';
import { Delais } from './delai.js';
import { garderAllume } from './veille.js';
import { PERSONNAGES, dessine } from './personnages.js';
import * as son from './son.js';
import * as voix from './voix.js';
import * as salon from '../jeux/salon/salon.js';
import { JEUX } from '../jeux/liste.js';

const $ = id => document.getElementById(id);
const table = new Table();
const delais = new Map();   // par joueur : les délais mesurés
const cadences = new Map(); // par joueur : nombre de gestes reçus et force maximale, pour le panneau de détails
const vues = new Map();     // par joueur : ce que son téléphone affiche pendant le jeu
let enAttente = [];         // gestes reçus depuis la dernière image, à dater quand elle s'affiche

let etat = 'accueil';       // 'accueil', 'jeu' ou 'podium'
let choisi = 0;             // le jeu mis en avant dans le menu
let dernier = null;         // le dernier jeu joué, pour « Rejouer »
let dejaJoue = '';          // la règle complète n'est dite qu'à la première partie de ce jeu
const modes = {};           // la variante choisie pour chaque jeu qui en a
let robots = [];            // les joueurs inventés pour compléter une partie
let module, lien, resultats = [];

const memoire = {
  lit(cle) { try { return sessionStorage.getItem('zapette-' + cle); } catch (e) { return null; } },
  ecrit(cle, v) { try { sessionStorage.setItem('zapette-' + cle, v); } catch (e) { /* stockage bloqué : on s'en passe */ } },
};

// Le secret vit dans l'onglet : recharger la page garde la même salle, fermer l'onglet l'oublie.
function secretDeLaSalle() {
  let s = memoire.lit('salle');
  if (!secretValide(s)) { s = nouveauSecret(); memoire.ecrit('salle', s); }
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

function panne(texte) {
  $('panne').textContent = texte;
  $('panne').hidden = !texte;
}

// --- Le menu ---

function construisMenu() {
  JEUX.forEach(({ fiche }, i) => {
    const feuille = document.createElement('link'); // chaque jeu apporte son style, dans son dossier
    feuille.rel = 'stylesheet';
    feuille.href = `jeux/${fiche.id}/${fiche.id}.css`;
    document.head.append(feuille);
    if (fiche.modes) modes[fiche.id] = 0;
    const image = document.createElement('div');
    image.className = 'vignette';
    image.innerHTML = fiche.vignette;
    $('affiche').append(image);
    const b = document.createElement('button');
    b.innerHTML = `<span class="mini">${fiche.vignette}</span><span class="nom-jeu"></span>`;
    b.lastChild.textContent = fiche.nom;
    b.addEventListener('click', () => { choisi = i; actualise(); });
    $('liste').append(b);
  });
  $('jouer').addEventListener('click', () => lance(JEUX[choisi].fiche.id));
}

// Le jeu mis en avant : son affiche, sa règle et ses variantes.
function montreChoisi() {
  const { fiche } = JEUX[choisi];
  [...$('affiche').children].forEach((v, i) => { v.hidden = i !== choisi; });
  [...$('liste').children].forEach((b, i) => { b.setAttribute('aria-pressed', i === choisi); });
  $('nom-choisi').textContent = fiche.nom;
  $('regle-choisie').textContent = fiche.modes ? fiche.modes[modes[fiche.id]].texte : fiche.regle;
  if ($('modes').dataset.jeu !== fiche.id) {
    $('modes').dataset.jeu = fiche.id;
    $('modes').textContent = '';
    (fiche.modes || []).forEach((m, i) => {
      const b = document.createElement('button');
      b.textContent = m.nom;
      b.addEventListener('click', () => { modes[fiche.id] = i; actualise(); });
      $('modes').append(b);
    });
  }
  [...$('modes').children].forEach((b, i) => b.setAttribute('aria-pressed', i === modes[fiche.id]));
}

const rang = n => (n === 1 ? '1er' : n + 'e');

// Ce que doit montrer le téléphone d'un joueur, selon le moment.
function vueDe(j, pilote) {
  const chef = pilote === j;
  if (etat === 'jeu') {
    return { t: 'vue', mode: 'jeu', ...(vues.get(j.id) || { fond: 'joueur', titre: 'La partie a commencé', texte: 'Tu joueras à la prochaine.', bouge: true }) };
  }
  if (etat === 'podium') {
    const r = resultats.find(x => x.id === j.id);
    return { t: 'vue', mode: 'podium', chef, titre: !r ? 'Partie finie' : r.titre ? r.titre : r.rang === 1 ? 'Gagné !' : rang(r.rang), texte: chef ? '' : pilote ? `${pilote.prenom} peut relancer une partie.` : '' };
  }
  return { t: 'vue', mode: 'menu', chef, choisi, variante: modes[JEUX[choisi].fiche.id], jeux: chef ? JEUX.map(m => ({ nom: m.fiche.nom, regle: m.fiche.regle, modes: m.fiche.modes })) : [], texte: pilote ? `${pilote.prenom} lance la partie depuis son téléphone.` : '' };
}

function actualise() {
  const pilote = table.pilote(performance.now()), n = table.presents;
  for (const j of table.places) if (j && j.present) lien.dis(j.id, vueDe(j, pilote));
  $('consigne').textContent = n === 0 ? 'Scanne avec l’appareil photo de ton téléphone.'
    : n < 8 ? `${n} joueur${n > 1 ? 's' : ''}. Les autres peuvent scanner aussi.` : 'Les huit places sont prises.';
  montreChoisi();
  $('jouer').disabled = !n;
  $('rejouer').disabled = !n;
  $('podium-aide').textContent = pilote ? `${pilote.prenom} peut aussi relancer depuis son téléphone.` : 'Plus aucun téléphone relié.';
}

function change(nouveau) {
  etat = document.body.dataset.etat = nouveau;
  $('podium').hidden = nouveau !== 'podium';
  enAttente = [];
}

function accueil() {
  if (module) module.arreter();
  $('scene').hidden = true;
  change('accueil');
  module = salon.creer();
  module.demarrer($('salon'), table.places);
  actualise();
}

function lance(idJeu) {
  if (etat === 'jeu' || !table.presents) return;
  const jeu = JEUX.find(m => m.fiche.id === idJeu);
  if (!jeu) return;
  if (!$('voile-feuille').hidden) feuille(false); // on lance depuis un téléphone : l'aide ne doit pas cacher la partie
  if (module) module.arreter();
  const mode = jeu.fiche.modes ? jeu.fiche.modes[modes[idJeu]].id : null, partieDe = idJeu + ':' + (mode ? jeu.fiche.modes[modes[idJeu]].texte : '');
  const rejoue = dejaJoue === partieDe;
  dernier = idJeu;
  dejaJoue = partieDe;
  robots = [];
  vues.clear();
  change('jeu');
  $('scene').hidden = false;
  const partie = module = jeu.creer();
  module.demarrer($('scene'), table.places, {
    son, voix, rejoue, mode,
    retard: $('retard').checked ? 350 : 0,
    robots: inventeRobots,
    montre(j, vue) { if (j.robot) return; vues.set(j.id, vue); lien.dis(j.id, { t: 'vue', mode: 'jeu', ...vue }); },
    envoie(j, d) { if (!j.robot) lien.dis(j.id, { t: 'jeu', d }); },
    sens(j, effet) { if (!j.robot) lien.dis(j.id, { t: 'sens', effet }); },
    fini() { if (module === partie && etat === 'jeu') podium(); },
  });
  for (const j of table.places) if (j && j.present && !vues.has(j.id)) lien.dis(j.id, vueDe(j, null));
}

// Des joueurs tenus par la télé, pour compléter une partie. Ils prennent les couleurs encore libres.
function inventeRobots(combien) {
  const libres = table.places.map((j, i) => (j ? -1 : i)).filter(i => i >= 0 && !robots.some(r => r.place === i));
  const nouveaux = libres.slice(0, combien).map(place => ({ id: 'robot-' + place, place, prenom: 'Robot ' + PERSONNAGES[place].nom, present: true, robot: true }));
  robots.push(...nouveaux);
  return nouveaux;
}

function podium() {
  const quiEst = id => table.joueur(id) || robots.find(r => r.id === id);
  const verdict = module.verdict ? module.verdict() : null;
  const scores = module.scores().map(s => ({ texte: s.points + ' %', ...s, j: quiEst(s.id) })).filter(s => s.j).sort((a, b) => b.points - a.points);
  resultats = scores.map(s => ({ ...s, rang: 1 + scores.filter(x => x.points > s.points).length }));
  module.arreter();
  module = null;
  $('scene').hidden = true;
  change('podium');
  const premiers = resultats.filter(r => r.rang === 1);
  $('podium-titre').textContent = verdict ? verdict : !premiers.length || premiers[0].points === 0 ? 'Personne n’a avancé !'
    : premiers.length > 1 ? 'Égalité !' : `${premiers[0].j.prenom} gagne !`;
  const bloc = (r, classe) => {
    const el = document.createElement('div');
    el.className = 'marche ' + classe;
    el.innerHTML = `${dessine(r.j.place)}<div class="bloc"><span class="rang">${r.perdu ? '' : rang(r.rang)}</span><b></b><span class="resultat"></span></div>`;
    el.querySelector('b').textContent = r.j.prenom;
    el.querySelector('.resultat').textContent = r.texte;
    return el;
  };
  $('marches').textContent = $('suivants').textContent = '';
  const [un, deux, trois] = resultats;
  if (deux) $('marches').append(bloc(deux, 'deuxieme'));
  if (un) $('marches').append(bloc(un, 'premier'));
  if (trois) $('marches').append(bloc(trois, 'troisieme'));
  for (const r of resultats.slice(3)) {
    const li = document.createElement('li');
    li.innerHTML = `${r.perdu ? '' : rang(r.rang)}${dessine(r.j.place)}<b></b><span class="resultat"></span>`;
    li.querySelector('b').textContent = r.j.prenom;
    li.querySelector('.resultat').textContent = r.texte;
    $('suivants').append(li);
  }
  actualise();
}

// Un ordre venu d'un téléphone : seul celui du premier joueur compte.
function ordre(id, m) {
  const p = table.pilote(performance.now());
  if (!p || p.id !== id) return;
  if (m.t === 'choisit' && etat === 'accueil' && JEUX[m.jeu]) { choisi = m.jeu; actualise(); }
  const variantes = JEUX[choisi].fiche.modes;
  if (m.t === 'variante' && etat === 'accueil' && variantes && variantes[m.mode]) { modes[JEUX[choisi].fiche.id] = m.mode; actualise(); }
  if (m.t === 'lance' && etat === 'accueil' && JEUX[choisi]) lance(JEUX[choisi].fiche.id);
  if (m.t === 'rejoue' && etat === 'podium') lance(dernier);
  if (m.t === 'menu' && etat === 'podium') accueil();
}

// Un bouton touché ou un choix secret, pendant une partie. L'heure est celle du doigt, pas celle de l'arrivée.
function duTelephone(id, m) {
  const j = table.joueur(id), t = performance.now();
  if (!j) return;
  if (m.t === 'capteurs') { j.vise = m.viser !== false; return; }
  if (etat !== 'jeu' || !module) return;
  if (m.t === 'jeu' && module.message && m.d && typeof m.d === 'object') module.message(j, m.d);
  if (m.t === 'choix' && module.choix && Array.isArray(m.ids)) module.choix(j, m.ids.map(String));
  if (m.t === 'touche' && module.touche) module.touche(j, { id: String(m.id), bas: !!m.bas, quand: typeof m.quand === 'number' && m.quand <= t && m.quand > t - 1000 ? m.quand : t });
}

async function demarre() {
  if (!window.isSecureContext || !window.crypto || !crypto.subtle || typeof RTCPeerConnection === 'undefined') {
    panne('Ce navigateur ne sait pas se relier aux téléphones. Ouvre Zapette sur un ordinateur relié à la télé.');
    return;
  }
  const secret = secretDeLaSalle(), racine = location.href.split('#')[0].replace(/index\.html$/, '');
  dessineQR(new URL('manette/#' + secret, racine).href);
  $('adresse').textContent = racine.replace(/^https?:\/\//, '').replace(/\?.*$/, '');
  construisMenu();

  lien = new LienEcran({
    coffre: await ouvrirCoffre(secret),
    surRelais: () => panne(''),
    surMessage(id, m) {
      if (m.t === 'bonjour') {
        const nouveau = !table.joueur(id), j = table.accueille(id, m.prenom, performance.now());
        if (j && !delais.has(id)) { delais.set(id, new Delais()); cadences.set(id, { gestes: 0, force: 0 }); }
        lien.dis(id, j ? { t: 'place', place: j.place, prenom: j.prenom } : { t: 'complet' });
        if (j && nouveau) { son.effet('arrive'); lien.dis(id, { t: 'sens', effet: 'arrive' }); }
        actualise();
      } else if (m.t === 'pause') {
        table.absent(id, performance.now());
        actualise();
      } else if (m.t === 'touche' || m.t === 'choix' || m.t === 'capteurs' || m.t === 'jeu') duTelephone(id, m);
      else ordre(id, m);
    },
    surGeste(id, [numero, quand, force, elan, qx, qy, qz, qw], recuA) {
      const j = table.joueur(id);
      if (!j || !j.present || numero <= j.dernierNumero) return; // un geste arrivé après son suivant ne sert plus
      j.dernierNumero = numero;
      const q = typeof qw === 'number' ? [qx, qy, qz, qw] : null; // comment il tient son téléphone
      if (module) module.recevoir(j, { force, elan, q, quand: quand === null ? recuA : quand });
      const c = cadences.get(id);
      c.gestes++;
      c.force = Math.max(c.force, force);
      if (quand !== null) enAttente.push({ id, quand, recuA });
    },
    surDepart(id) { table.absent(id, performance.now()); actualise(); },
  });
  accueil();
  lien.demarre();
  setTimeout(() => { if (!lien.relais.prets) panne('Pas de connexion à Internet : il en faut un peu, juste pour relier les téléphones.'); }, 9000);

  let avant = performance.now(), image = 16.7;
  requestAnimationFrame(function tour() {
    requestAnimationFrame(tour); // d'abord : si une image se passe mal, la suivante vient quand même
    const t = performance.now(), ecart = Math.min(100, t - avant);
    avant = t;
    if (ecart > 4 && ecart < 40) image += (ecart - image) * 0.05;
    if (module) module.afficher(t, ecart);
    // Ce qu'on vient de dessiner part à l'écran à l'image suivante : on compte aussi cette attente.
    for (const g of enAttente) { const d = delais.get(g.id); if (d) d.ajoute(g.recuA - g.quand, t + image - g.quand); }
    enAttente = [];
  });

  let meneur = null;
  setInterval(() => {
    afficheDelais();
    table.range(performance.now());
    const p = table.pilote(performance.now()), qui = p ? p.id : null;
    if (qui !== meneur) { meneur = qui; actualise(); } // la main vient de passer à un autre
  }, 1000);
  window.zapette = { table, delais, lien, voix, son, get module() { return module; }, get etat() { return etat; }, get jeu() { return dernier; } }; // pour les essais, depuis la console
}

function afficheDelais() {
  const mesures = document.querySelectorAll('.mesure');
  const lignes = [], assis = [], tous = [];
  table.places.forEach((j, i) => {
    const r = j && j.present && delais.get(j.id) ? delais.get(j.id).resume() : null;
    const c = j && cadences.get(j.id);
    if (mesures[i]) mesures[i].textContent = !j ? '' : !j.present ? 'parti' : r && r.mesures ? Math.round(r.mediane) + ' ms' : '…';
    if (!r || !r.mesures) return;
    tous.push(...delais.get(j.id).totaux);
    assis.push(j.prenom);
    lignes.push(`<tr><td>${i + 1}</td><td class="qui"></td><td>${r.mediane.toFixed(0)}</td><td>${r.p95.toFixed(0)}</td><td>${r.trajet.toFixed(0)}</td><td>${c.gestes}</td><td>${c.force.toFixed(0)}</td></tr>`);
    c.gestes = 0;
  });
  $('lignes').innerHTML = lignes.join('');
  document.querySelectorAll('.qui').forEach((td, n) => { td.textContent = assis[n]; });
  tous.sort((a, b) => a - b);
  $('delai').hidden = !tous.length;
  if (tous.length) $('delai-valeur').textContent = `${Math.round(tous[tous.length >> 1])} ms`;
}

// --- Le son : les navigateurs l'interdisent tant qu'on n'a pas touché l'écran une fois ---

function boutonSon() {
  const actif = son.pret();
  $('son').textContent = !actif ? 'Activer le son' : son.estMuet() ? 'Remettre le son' : 'Couper le son';
  $('son').classList.toggle('appel', !actif);
}
let parle = false;
function reveilleSon() {
  if (!parle) { parle = true; voix.debloque(); }
  if (son.pret()) return;
  son.debloque().then(boutonSon);
}
$('son').addEventListener('click', () => {
  if (!son.pret()) return; // le premier toucher ne fait que l'activer
  son.muet(!son.estMuet());
  voix.tais(son.estMuet());
  boutonSon();
});
document.addEventListener('click', reveilleSon); // n'importe quel toucher suffit
document.addEventListener('keydown', reveilleSon);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') boutonSon(); });

// --- La feuille « Sur la télé » ---

let ouvertPar = null;
function feuille(ouverte) {
  $('voile-feuille').hidden = !ouverte;
  if (ouverte) { ouvertPar = document.activeElement; $('fermer').focus(); } else if (ouvertPar) ouvertPar.focus();
}
const ua = navigator.userAgent;
const ici = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iphone' : /TV|Tizen|Web0S|WebOS/i.test(ua) ? 'tele' : /Android/.test(ua) ? 'android' : 'mac';
document.querySelector(`[data-pour=${ici}]`).classList.add('ici'); // la méthode de cet appareil passe en premier
$('retard').checked = memoire.lit('retard') === null ? ici === 'iphone' || ici === 'android' : memoire.lit('retard') === '1';
$('retard').addEventListener('change', () => memoire.ecrit('retard', $('retard').checked ? '1' : '0'));
$('tele').addEventListener('click', () => feuille(true));
$('fermer').addEventListener('click', () => feuille(false));
$('voile-feuille').addEventListener('click', e => { if (e.target === $('voile-feuille')) feuille(false); });

$('rejouer').addEventListener('click', () => lance(dernier));
$('retour').addEventListener('click', accueil);

const detailler = () => { $('details').hidden = !$('details').hidden; };
const pleinEcran = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
$('delai').addEventListener('click', detailler);
$('plein').addEventListener('click', pleinEcran);
if (!document.documentElement.requestFullscreen) $('plein').hidden = true; // l'iPhone ne le permet pas
document.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') { if (!$('voile-feuille').hidden) feuille(false); else if (etat !== 'accueil') accueil(); }
  if (e.key === 'd') detailler();
  if (e.key === 'f') pleinEcran();
});
boutonSon();
garderAllume();
demarre();
