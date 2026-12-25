// Le téléphone : prénom, « Tiens bien ton téléphone », puis la manette.
import { alea, secretValide, ouvrirCoffre } from './coffre.js';
import { LienManette } from './lien-manette.js';
import { autoriser, ecouter } from './gestes.js';
import { garderAllume } from './veille.js';
import { PERSONNAGES, dessine, anime } from './personnages.js';
import { nettoiePrenom } from './table.js';

const $ = id => document.getElementById(id);
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const secret = location.hash.slice(1);

// Tout reste dans l'onglet et disparaît avec lui. Le numéro sert à retrouver sa place après une coupure.
const memoire = {
  lit(cle) { try { return sessionStorage.getItem('zapette-' + cle); } catch (e) { return null; } },
  ecrit(cle, v) { try { sessionStorage.setItem('zapette-' + cle, v); } catch (e) { /* stockage bloqué : on s'en passe */ } },
};

function montre(etape) {
  for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== etape;
  document.body.dataset.etape = etape;
}

function prenomDemande() {
  montre('prenom');
  $('champ').value = memoire.lit('prenom') || '';
  $('formulaire').addEventListener('submit', e => {
    e.preventDefault();
    const prenom = nettoiePrenom($('champ').value);
    if (!prenom) { $('champ').focus(); return; }
    memoire.ecrit('prenom', prenom);
    memoire.ecrit('pret', '1');
    // On recharge exprès : sinon l'iPhone propose « Annuler la saisie » dès qu'on le secoue.
    if (memoire.lit('pret')) location.reload();
    else pret(prenom);
  });
}

function pret(prenom) {
  montre('pret');
  $('bonjour').textContent = `Tiens bien ton téléphone, ${prenom} !`;
  $('note-iphone').hidden = !iphone;
  $('tenir').onclick = async () => {
    garderAllume(allume => { $('note-veille').hidden = allume; });
    const droit = await autoriser();
    if (droit === 'ok') joue(prenom);
    else capteursRefuses(droit, prenom);
  };
}

function capteursRefuses(cause, prenom) {
  montre('refus');
  const etapes = cause === 'absent' ? ['Ce navigateur ne donne pas accès aux mouvements.', 'Ouvre le lien dans Safari (iPhone) ou Chrome (Android), puis scanne de nouveau le QR code.']
    : iphone ? ['Ferme complètement ton navigateur : balaie vers le haut depuis le bas de l’écran et garde le doigt posé, puis chasse Safari vers le haut.', 'Scanne de nouveau le QR code sur la télé.', 'Quand l’iPhone pose la question, touche « Autoriser ».']
    : ['Touche l’icône à gauche de l’adresse, puis « Autorisations » ou « Paramètres du site ».', 'Autorise « Capteurs de mouvement ».', 'Reviens ici et touche « Réessayer ».'];
  $('etapes').textContent = '';
  for (const texte of etapes) { const li = document.createElement('li'); li.textContent = texte; $('etapes').append(li); }
  $('reessayer').onclick = () => (cause === 'silence' ? location.reload() : pret(prenom));
}

const MESSAGES = {
  cherche: ['Connexion à la télé…', ''],
  coupe: ['Liaison coupée', 'Ça revient tout seul, garde cette page ouverte.'],
  horsligne: ['Pas d’Internet', 'Vérifie le Wi-Fi de ton téléphone. La connexion reprendra toute seule.'],
  muet: ['La télé ne répond pas', 'Vérifie que Zapette est ouvert sur la télé. Si le QR code a changé, scanne-le de nouveau.'],
  isole: ['Ton téléphone ne voit pas la télé', 'Mets ton téléphone sur le même Wi-Fi que la télé (pas le Wi-Fi « invités ») et coupe le VPN.'],
  complet: ['C’est complet', 'Huit joueurs sont déjà là. Tu entreras dès qu’une place se libère.'],
};

async function joue(prenom) {
  montre('jeu');
  let id = memoire.lit('id');
  if (!/^[\w-]{12}$/.test(id || '')) { id = alea(9); memoire.ecrit('id', id); }

  let numero = 0, vif = 0, cote = 1, svg = null, retente = 0;
  const affiche = etat => {
    const m = MESSAGES[etat];
    $('voile').hidden = !m;
    if (m) { $('titre-voile').textContent = m[0]; $('texte-voile').textContent = m[1]; }
  };
  affiche('cherche');

  const salue = () => lien.dis({ t: 'bonjour', prenom });
  const lien = new LienManette({
    coffre: await ouvrirCoffre(secret),
    id,
    surLiaison: salue,
    surEtat(etat) { clearTimeout(retente); if (etat !== 'relie') affiche(etat); },
    surMessage(m) {
      if (m.t === 'complet') { affiche('complet'); retente = setTimeout(salue, 3000); }
      if (m.t !== 'place' || !PERSONNAGES[m.place]) return;
      document.documentElement.style.setProperty('--couleur', PERSONNAGES[m.place].couleur);
      $('moi').innerHTML = dessine(m.place);
      svg = $('moi').firstElementChild;
      $('mon-nom').textContent = m.prenom;
      affiche('relie');
    },
  });
  lien.demarre();

  const arreteCapteurs = ecouter((g, t) => {
    lien.geste([numero++, lien.horloge.versEcran(t), Math.round(g.force * 100) / 100, Math.round(g.elan * 1000) / 1000]);
    const v = Math.min(1, g.force / 22);
    if (v > 0.55 && vif < 0.3) cote = -cote;
    vif = Math.max(vif, v);
  }, () => { arreteCapteurs(); lien.arrete(); capteursRefuses('silence', prenom); });

  let avant = performance.now();
  requestAnimationFrame(function tour(t) {
    if (svg) anime(svg, vif, cote);
    vif *= Math.exp(-Math.max(0, t - avant) / 220);
    avant = t;
    requestAnimationFrame(tour);
  });

  window.addEventListener('pagehide', () => lien.dis({ t: 'pause' }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') lien.dis({ t: 'pause' });
    else salue(); // si la liaison a tenu, on reprend sa place tout de suite
  });
  window.zapette = { lien }; // pour les essais, depuis la console
}

if (!secretValide(secret)) montre('perdu');
else if (typeof RTCPeerConnection === 'undefined' || !window.crypto || !crypto.subtle) capteursRefuses('absent', '');
else if (memoire.lit('pret') && memoire.lit('prenom')) pret(memoire.lit('prenom'));
else prenomDemande();
$('changer').onclick = () => { memoire.ecrit('pret', ''); location.reload(); };
