// Le Casse : un musée la nuit, et chacun ne sait qu'une partie de ce qu'il faut savoir. Les règles sont dans partie.js.
import { Toile, Eclats, borne } from '../../js/toile.js';
import { panneau, depart, partis } from '../../js/panneau.js';
import { Partie, REGLES } from './partie.js';
import * as D from './dessin.js';

const REGLE = 'Videz le coffre du musée ensemble : chacun a sur son téléphone des informations que les autres n’ont pas, alors parlez-vous.';
export const fiche = {
  id: 'casse',
  nom: 'Le Casse',
  regle: REGLE,
  modes: [
    { id: 'casse', nom: 'Le casse', texte: REGLE + ' À quatre joueurs ou plus, une taupe se cache parmi vous.' },
    { id: 'equipe', nom: 'Sans taupe', texte: 'Le même musée et le même final, mais personne ne sabote.' },
    { id: 'salle', nom: 'Une salle', texte: 'Pour apprendre : un voleur traverse la salle, et les autres lui disent où sont les gardes.' },
  ],
  vignette: `<svg viewBox="0 0 720 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="720" height="300" fill="#0A1D20"/>
    <path fill="#6B5326" d="M40 30h190v110H40z"/><path fill="#33496B" d="M230 30h220v110H230z"/><path fill="#6B2E38" d="M450 30h230v110H450z"/><path fill="#2C5C3B" d="M40 140h260v130H40z"/><path fill="#3A3263" d="M300 140h180v130H300z"/><path fill="#33383C" d="M480 140h200v130H480z"/>
    <path fill="none" stroke="#F4EBD6" stroke-width="10" d="M40 30h640v240H40zM230 30v36M230 112v28M450 30v24M450 100v40M40 140h70M160 140h210M420 140h120M596 140h84M300 140v40M300 226v44M480 140v36M480 222v48"/>
    <path fill="#FFDE78" fill-opacity=".55" d="M560 86 400 40v88Z"/><circle cx="566" cy="86" r="17" fill="#1B2E57" stroke="#FFE1D9" stroke-width="3"/><circle cx="558" cy="86" r="8" fill="#F0C9A8"/>
    <g stroke="#FF5442" stroke-width="5" stroke-linecap="round"><path d="M112 134h46M112 146h46"/></g>
    <circle cx="590" cy="212" r="36" fill="#9AA4A6"/><circle cx="590" cy="212" r="27" fill="#5B6669"/><g stroke="#D7DEDF" stroke-width="6"><path d="M572 212h36M581 196l18 32M599 196l-18 32"/></g><circle cx="590" cy="212" r="8" fill="#F2B544"/>
    <g transform="translate(196 206)"><circle r="33" fill="#34C759"/><rect x="-28" y="-16" width="56" height="22" rx="11" fill="#12181A"/><circle cx="-10" cy="-5" r="8" fill="#fff"/><circle cx="12" cy="-5" r="8" fill="#fff"/><circle cx="-7" cy="-5" r="4"/><circle cx="15" cy="-5" r="4"/></g>
    <g transform="translate(388 210)"><path d="M0-34 32 24H-32Z" fill="#FF453A" stroke="#FF453A" stroke-width="8" stroke-linejoin="round"/><rect x="-24" y="-8" width="48" height="20" rx="10" fill="#12181A"/><circle cx="-9" cy="2" r="7" fill="#fff"/><circle cx="10" cy="2" r="7" fill="#fff"/><circle cx="-6" cy="2" r="3.5"/><circle cx="13" cy="2" r="3.5"/></g></svg>`,
};

const SABOTAGES = { garde: 'Sabotage : un garde a été prévenu !', lasers: 'Sabotage : les lasers se rallument !', porte: 'Sabotage : une porte s’est refermée !' };
const euros = v => String(v).replace(/\B(?=(\d{3})+$)/g, ' ') + ' €';

export function creer() {
  let scene, outils, places, toile, top, eclats, decor, joueurs, partie, compte = null, limite = 0, fini = false, finA = 0, tempo = 0;
  let effets = [], annonces = [], flash = 0, avantEnvoi = 0, dernierBip = 99, sonPerce = 0, resolu = 0;
  const envoyes = new Map(); // par joueur : ce que son téléphone a déjà reçu
  const joueur = id => joueurs.find(j => j.id === id);
  const son = nom => outils.son.effet(nom);
  const dis = (texte, alerte = false, voix = true) => { annonces.push({ texte, alerte, a: 0 }); if (voix) outils.voix.dis(texte, { debit: 1.1 }); };
  const taupeEst = () => (partie.taupe ? joueur(partie.taupe).prenom : '');

  // Ne part vers un téléphone que ce que partie.pour() lui accorde, et seulement ce qui a changé.
  function envoie(j) {
    if (!envoyes.has(j.id)) envoyes.set(j.id, new Map([['depart', '']]));
    const vu = envoyes.get(j.id), d = {}, tout = partie.pour(j.id);
    if (vu.delete('depart')) { d.plan = partie.planPublic(); d.joueurs = {}; for (const x of joueurs) d.joueurs[x.id] = { prenom: x.prenom, place: x.place }; }
    for (const k of Object.keys(tout)) { const s = JSON.stringify(tout[k]); if (vu.get(k) !== s) { vu.set(k, s); d[k] = tout[k]; } }
    for (const k of [...vu.keys()]) if (!(k in tout)) { vu.delete(k); d[k] = null; }
    if (Object.keys(d).length) outils.envoie(j, d);
  }

  function musique() {
    const vif = partie.phase === 'vote' ? 1 : partie.phase !== 'casse' ? 0 : partie.alarme >= 68 || partie.reste < 30 ? 3 : partie.alarme >= 34 || partie.voleurs.some(v => v.butin) ? 2 : 1;
    if (vif === tempo) return;
    tempo = vif;
    if (vif) outils.son.musique([0, 100, 124, 150][vif], 'casse'); else outils.son.silence();
  }

  function evenement(e) {
    const j = e.a && joueur(e.a), sens = effet => { if (j) outils.sens(j, effet); };
    if (e.x !== undefined) effets.push({ ...e, age: 0 });
    if (e.genre === 'vu') { son('alerte'); sens('stop'); }
    if (e.genre === 'attrape') { son('pris'); sens('touche-recue'); toile.tremble(2.4); flash = 0.5; dis(`${j.prenom} est attrapé !`, true); }
    if (e.genre === 'laser') { son('laser'); sens('choc'); flash = 0.4; toile.tremble(1.4); }
    if (e.genre === 'perce') { if (sonPerce <= 0) { son(e.fort ? 'perceuse-forte' : 'perceuse'); sonPerce = 0.5; } if (e.fort) eclats.gerbe(e.x, e.y, 5, 16, ['#FFD98A', '#FF9230'], { duree: 380, taille: 0.7, genre: 'trait' }); }
    if (e.genre === 'surchauffe') { son('stop'); sens('stop'); eclats.gerbe(e.x, e.y, 14, 9, ['#9AA4A6', '#6F7A7C'], { duree: 1200, taille: 1.4 }); }
    if (e.genre === 'porte') { son('serrure'); dis('Porte percée !', false, false); eclats.gerbe(e.x, e.y, 16, 18, ['#F2B544', '#fff'], { duree: 500, taille: 0.8, genre: 'trait' }); }
    if (e.genre === 'coffre') { son('serrure'); dis('Coffre percé : il faut le code !'); }
    if (e.genre === 'faux') { son('stop'); flash = 0.3; dis('Mauvais code !', true); for (const x of joueurs) outils.sens(x, 'stop'); }
    if (e.genre === 'butin') { son('caisse'); dis(partie.salle ? 'Diamant volé, revenez à la porte !' : 'Butin en main, fuyez !'); eclats.gerbe(e.x, e.y, 26, 22, ['#8FE9FF', '#fff', '#F2B544'], { duree: 800, taille: 1, genre: 'carre' }); for (const x of joueurs) outils.sens(x, 'tour'); }
    if (e.genre === 'oeuvre') { son('caisse'); eclats.gerbe(e.x, e.y, 14, 16, ['#F2B544', '#fff'], { duree: 600, taille: 0.9, genre: 'carre' }); dis('Une œuvre de plus dans le sac', false, false); }
    if (e.genre === 'piege') { son('sirene'); sens('choc'); flash = 0.6; toile.tremble(2); dis('Cette œuvre était piégée !', true); }
    if (e.genre === 'barree') { son('sirene'); sens('choc'); flash = 0.6; dis(`Fausse sortie : ${e.nom} est condamné !`, true); }
    if (e.genre === 'question') { sens('arrive'); }
    if (e.genre === 'juste') sens('tour');
    if (e.genre === 'rate') { son('stop'); sens('stop'); }
    if (e.genre === 'coupe') son('coupe');
    if (e.genre === 'sabotage') { son('sabotage'); flash = 0.35; dis(SABOTAGES[e.quoi], true); }
    if (e.genre === 'sifflet') { son('sifflet'); dis('La taupe siffle un garde !', true, false); }
    if (e.genre === 'vote') { son('gong'); outils.voix.dis(`${joueur(e.qui).prenom} demande un vote.`); annonces = []; for (const x of joueurs) outils.sens(x, 'stop'); }
    if (e.genre === 'verdict') { son(e.resultat === 'taupe' ? 'gagne' : e.resultat === 'innocent' ? 'pris' : 'retour'); if (e.qui) { outils.voix.dis(e.resultat === 'taupe' ? `${joueur(e.qui).prenom} était la taupe !` : `${joueur(e.qui).prenom} est innocent !`); outils.sens(joueur(e.qui), 'pris'); } }
    if (e.genre === 'dehors') { son('gagne'); annonces = []; outils.voix.dis('Vous êtes dehors. Partager, ou trahir ?'); }
    if (e.genre === 'fin') { finA = 0; resolu = -1; annonces = []; if (!e.reussi) { son('sirene'); toile.tremble(3); outils.voix.dis(e.raison === 'temps' ? 'Trop tard ! La police est là.' : 'Alarme générale !'); for (const x of joueurs) outils.sens(x, 'pris'); } else if (e.issue === 'net') { son('gagne'); for (const x of joueurs) outils.sens(x, 'gagne'); outils.voix.dis('Casse réussi !'); } }
  }

  // --- Les images ---
  function dessineMusee(t) {
    const c = toile.c, p = partie, s = p.t;
    D.voile(c, toile, 1);
    c.drawImage(decor, 0, 0, 160, 90);
    D.portes(c, p.plan);
    D.choses(c, p.plan, t);
    D.ouvertures(c, p.plan, t, p.voleurs.some(v => v.butin));
    D.coffre(c, p.plan, p.coffre.etat, p.coffre.perce / REGLES.coffre, t);
    for (const g of p.gardes) if (g.montre > s) D.garde(c, p.plan, g, borne((g.montre - s) / 0.5, 0, 1), t);
    for (const e of effets) {
      if (e.genre === 'pas' || e.genre === 'perce') D.onde(c, e, e.age / 700);
      if (e.genre === 'laser') D.rayon(c, e, borne(1.4 - e.age / 900, 0, 1));
    }
    for (const v of p.voleurs) if (!v.cache) { const j = joueur(v.j); D.voleur(c, v, j, t, !j.present); }
    eclats.dessine(c);
    for (const e of effets) if (e.genre === 'vu' || e.genre === 'attrape') D.ecrit(c, e.genre === 'vu' ? 'Vu !' : 'Attrapé !', e.x, e.y - 8 - e.age / 260, e.genre === 'vu' ? 5 : 6, D.ROUGE, { gras: 900, contour: '#fff' });
    D.rougeoie(c, toile, Math.max(flash, p.phase === 'casse' && p.alarme > 45 ? (p.alarme - 45) / 55 * (0.28 + 0.2 * Math.sin(t / (300 - p.alarme * 1.8))) : 0));
    D.bandeau(c, toile, { objectif: p.objectif(), reste: p.reste, alarme: p.alarme, t, oeuvres: p.oeuvres });
    const a = annonces[0];
    if (a) D.annonce(c, a.texte, a.a < 200 ? a.a / 200 : a.a > 2600 ? Math.max(0, 1 - (a.a - 2600) / 200) : 1, a.alerte);
  }
  function dessineBriefing(t) {
    const c = toile.c;
    D.voile(c, toile, 0.82);
    if (compte) return;
    D.ecrit(c, 'Lisez votre rôle, en secret', 80, 24, 8.4, D.IVOIRE, { gras: 800 });
    D.ecrit(c, partie.salle ? 'Le voleur ne voit pas les gardes : dites-lui où ils sont.' : partie.taupe ? 'Personne ne sait tout. Et l’un de vous est une taupe.' : 'Personne ne sait tout : il va falloir se parler.', 80, 35, 4.6, D.OR);
    D.rangee(c, joueurs, 56, t, { sous: j => (partie.prets.has(j.id) ? 'Prêt' : j.present ? 'Lit…' : 'Parti'), teinte: j => (partie.prets.has(j.id) ? D.VERT : '#B9CFC9'), gris: j => !j.present });
    if (limite < 12000) D.ecrit(c, `On commence dans ${Math.max(0, Math.ceil(limite / 1000))} s`, 80, 80, 4.6, D.IVOIRE);
  }
  function dessineVote(t) {
    const c = toile.c, w = partie.vote;
    D.voile(c, toile, 0.86);
    if (!w.resultat) {
      D.ecrit(c, 'Qui est la taupe ?', 80, 20, 10, D.IVOIRE, { gras: 800 });
      D.ecrit(c, `${joueur(w.par).prenom} a demandé le seul vote de la partie. Le chrono est arrêté.`, 80, 31, 4.4, D.OR, { large: 150 });
      D.rangee(c, joueurs.filter(j => w.candidats.includes(j.id)), 54, t, { sous: j => (w.voix.has(j.id) ? 'A voté' : ''), teinte: () => D.VERT, gris: j => !j.present });
      D.ecrit(c, String(Math.max(0, Math.ceil(w.reste))), 80, 81, 9, w.reste < 8 ? '#FF8B76' : D.IVOIRE, { gras: 800 });
      return;
    }
    const nb = id => (w.compte.find(x => x[0] === id) || [0, 0])[1], voix = n => (n ? `${n} voix` : ''), elu = w.elu && joueur(w.elu);
    D.ecrit(c, w.resultat === 'taupe' ? `${elu.prenom} était la taupe !` : w.resultat === 'innocent' ? `${elu.prenom} est innocent !` : 'Personne n’est accusé', 80, 20, 9.4, w.resultat === 'taupe' ? D.VERT : w.resultat === 'innocent' ? '#FF8B76' : D.IVOIRE, { gras: 800 });
    D.ecrit(c, w.resultat === 'taupe' ? 'Les autres reprennent son rôle, et l’alarme redescend.' : w.resultat === 'innocent' ? 'La taupe court toujours, et l’alarme monte.' : 'La taupe court toujours.', 80, 31, 4, D.OR);
    D.rangee(c, joueurs.filter(j => w.candidats.includes(j.id)), 56, t, { sous: j => voix(nb(j.id)), gris: j => !!elu && j !== elu, humeur: j => (j === elu ? 'oh' : '') });
  }
  function dessinePartage(t) {
    const c = toile.c;
    D.voile(c, toile, 0.88);
    D.ecrit(c, 'Partager ou trahir ?', 80, 17, 10, D.IVOIRE, { gras: 800 });
    D.ecrit(c, `${euros(partie.butin())} sur la table`, 80, 28, 5.2, D.OR, { gras: 800 });
    D.rangee(c, joueurs.filter(j => j.id !== partie.arrete), 50, t, { sous: j => (partie.partages.has(j.id) ? 'A choisi' : ''), teinte: () => D.VERT, gris: j => !j.present });
    D.ecrit(c, 'Un seul traître prend tout. Deux traîtres, et la police saisit tout.', 80, 74, 4.4, '#CFE0DA');
    D.ecrit(c, String(Math.max(0, Math.ceil(partie.resteFinal))), 80, 82, 8, partie.resteFinal < 8 ? '#FF8B76' : D.IVOIRE, { gras: 800 });
  }
  // La révélation, un joueur à la fois. Rend la durée totale.
  function dessineFin(t) {
    const c = toile.c, f = partie.fin;
    D.voile(c, toile, 0.88);
    if (!f.reussi || f.issue === 'net') {
      D.ecrit(c, f.reussi ? 'Casse réussi !' : f.raison === 'temps' ? 'Trop tard !' : 'Alarme générale !', 80, 24, 12, f.reussi ? D.VERT : '#FF8B76', { gras: 800 });
      D.ecrit(c, f.reussi ? (partie.salle ? `Diamant volé en ${Math.round(partie.duree - partie.reste)} secondes` : euros(partie.butin())) : 'La police vous attend à la sortie.', 80, 37, 5, D.OR);
      const montre = partie.taupe && finA > 2600;
      D.rangee(c, joueurs, 58, t, { sous: j => (montre && j.id === partie.taupe ? 'La taupe' : ''), teinte: () => '#FF8B76', gris: j => montre && j.id !== partie.taupe, humeur: () => (f.reussi ? '' : 'oh') });
      if (montre && resolu < 0) { resolu = 0; son('ralenti'); outils.voix.dis(partie.arrete ? `La taupe, c’était bien ${taupeEst()}.` : `La taupe, c’était ${taupeEst()}.`); }
      return partie.taupe ? 6400 : 4200;
    }
    const n = f.choix.length, vus = borne(Math.floor((finA - 900) / 850), 0, n), tout = 900 + n * 850 + 500, vu = id => f.choix.findIndex(x => x[0] === id) < vus, traitre = id => f.traitres.includes(id);
    while (resolu < vus - 1) { resolu++; son(f.choix[resolu][1] === 'trahir' ? 'stop' : 'tour'); }
    const dit = finA > tout, taupe = partie.taupe && finA > tout + 2400;
    const titre = !dit ? 'Les choix…' : f.issue === 'partage' ? 'Parole tenue !' : f.issue === 'trahison' ? `${joueur(f.traitres[0]).prenom} prend tout !` : 'Trop de traîtres !';
    D.ecrit(c, titre, 80, 19, 10, !dit ? D.IVOIRE : f.issue === 'partage' ? D.VERT : '#FF8B76', { gras: 800 });
    if (dit) D.ecrit(c, f.issue === 'partage' ? `${euros(f.gains.get(f.choix[0][0]))} chacun` : f.issue === 'trahison' ? euros(partie.butin()) : 'La police saisit tout le butin.', 80, 30, 5, D.OR);
    if (dit && resolu < 90) { resolu = 90; son(f.issue === 'partage' ? 'gagne' : f.issue === 'trahison' ? 'caisse' : 'sirene'); outils.voix.dis(titre); for (const [id] of f.choix) outils.sens(joueur(id), f.gains.get(id) ? 'gagne' : 'pris'); }
    if (taupe && resolu < 91) { resolu = 91; son('ralenti'); outils.voix.dis(`La taupe, c’était ${taupeEst()}.`); }
    D.rangee(c, joueurs.filter(j => j.id !== partie.arrete), 54, t, { sous: j => (!vu(j.id) ? '' : traitre(j.id) ? 'Trahit' : 'Partage'), teinte: j => (traitre(j.id) ? '#FF8B76' : D.VERT), humeur: j => (dit && !f.gains.get(j.id) ? 'oh' : '') });
    if (taupe) D.ecrit(c, `La taupe, c’était ${taupeEst()}`, 80, 80, 6, D.IVOIRE, { gras: 800 });
    return tout + (partie.taupe ? 5600 : 3200);
  }

  return {
    get partie() { return partie; }, // pour les essais
    demarrer(s, tables, o) {
      scene = s; outils = o; places = tables;
      scene.className = 'casse-tele';
      joueurs = places.filter(j => j && j.present);
      partie = new Partie(joueurs.map(j => j.id), { mode: o.mode || 'casse' });
      toile = new Toile(scene); top = panneau(scene); eclats = new Eclats(300);
      decor = D.musee(toile, partie.plan);
      limite = (o.rejoue ? 30 : 45) * 1000;
      for (const j of joueurs) outils.montre(j, { fond: 'nuit', titre: '', texte: '', bouge: false, ecran: 'casse' });
      if (!o.rejoue) outils.voix.dis(partie.salle ? fiche.modes[2].texte : REGLE, { debit: 1.05 });
    },
    recevoir() {}, // ici, on ne secoue pas
    message(j, d) {
      const id = j.id, p = partie;
      if (!joueur(id)) return;
      if (d.pret) { envoyes.delete(id); return; }
      if (d.ok) p.pret(id);
      if (Array.isArray(d.m) && d.m.length === 3 && d.m.every(Number.isFinite)) p.bouge(id, borne(d.m[0], -1, 1), borne(d.m[1], -1, 1), !!d.m[2]);
      if (d.a !== undefined) p.agit(id, !!d.a);
      if (Number.isInteger(d.l)) p.coupe(id, d.l);
      if (typeof d.r === 'string') p.repond(id, d.r);
      if (Array.isArray(d.c) && d.c.length === 4) p.compose(id, d.c.map(Number));
      if (d.p) p.pouvoir(id);
      if (d.s) p.sifflet(id);
      if (d.vote) p.demandeVote(id);
      if (typeof d.v === 'string') p.accuse(id, d.v);
      if (typeof d.f === 'string') p.partage(id, d.f);
    },
    afficher(t, ecart) {
      if (fini) return;
      if (toile.debut(ecart)) decor = D.musee(toile, partie.plan);
      // Un téléphone qui se tait : son personnage s'arrête, puis ses rôles passent à un autre. Il revient : il les retrouve.
      joueurs = joueurs.map(j => places.find(x => x && x.id === j.id) || j);
      for (const j of joueurs) {
        const la = j.present && places.includes(j);
        if (!la) { partie.bouge(j.id, 0, 0); partie.agit(j.id, false); envoyes.delete(j.id); }
        partie.absent(j.id, !la && t - (j.partiA || 0) > REGLES.absence);
      }
      if (partis(joueurs, t)) { fini = true; outils.fini(); return; }

      if (partie.phase === 'briefing') {
        limite -= ecart;
        if (!compte && (limite <= 0 || partie.actifs().every(id => partie.prets.has(id)))) compte = depart(top, outils, '', t);
        if (compte) { compte.suit(t); if (t >= compte.a) partie.commence(); }
      }
      if (compte) compte.suit(t);
      partie.avance(ecart);
      for (const e of partie.evenements) evenement(e);
      partie.evenements = [];
      const s = partie.reste;
      if (partie.phase === 'casse' && s < 10.5 && Math.ceil(s) !== dernierBip) { dernierBip = Math.ceil(s); son('bip'); }
      musique();
      if (partie.phase === 'fini') finA += ecart;
      sonPerce -= ecart / 1000;
      flash *= Math.exp(-ecart / 260);
      for (const e of effets) e.age += ecart;
      effets = effets.filter(e => e.age < (e.genre === 'pas' || e.genre === 'perce' ? 700 : 1300));
      if (annonces.length && (partie.phase === 'casse' || partie.phase === 'briefing')) { annonces[0].a += ecart * (annonces.length > 2 ? 2 : 1); if (annonces[0].a > 2800) annonces.shift(); }
      eclats.avance(ecart);

      dessineMusee(t);
      if (partie.phase === 'briefing') dessineBriefing(t);
      if (partie.phase === 'vote') dessineVote(t);
      if (partie.phase === 'partage') dessinePartage(t);
      if (partie.phase === 'fini' && finA > dessineFin(t)) { fini = true; outils.fini(); return; }

      if (t - avantEnvoi >= 95) { avantEnvoi = t; for (const j of joueurs) if (j.present) envoie(j); }
    },
    scores() { return partie.scores(); },
    verdict() {
      const f = partie.fin;
      if (!f) return 'Partie interrompue';
      if (!f.reussi) return partie.taupe && !partie.arrete ? `${taupeEst()}, la taupe, a gagné !` : f.raison === 'temps' ? 'Trop tard !' : 'Alarme générale !';
      return f.issue === 'partage' ? 'Butin partagé !' : f.issue === 'trahison' ? `${joueur(f.traitres[0]).prenom} a tout pris !` : f.issue === 'police' ? 'La police a tout pris !' : 'Casse réussi !';
    },
    arreter() { outils.son.silence(); outils.voix.chut(); scene.textContent = ''; scene.className = ''; },
  };
}
