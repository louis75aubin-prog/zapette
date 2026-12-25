// 1, 2, 3, soleil : la cour d'école, le soleil qui se cache les yeux, et les joueurs qui courent.
// Les règles sont dans partie.js ; ici, on montre et on fait entendre.
import { PERSONNAGES, dessine, anime } from '../../js/personnages.js';
import { Partie } from './partie.js';

export const fiche = {
  id: 'soleil',
  nom: '1, 2, 3, soleil',
  regle: 'Secoue pour avancer, et ne bouge plus d’un poil quand le soleil regarde.',
  vignette: `<svg viewBox="0 0 720 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path fill="#1E7FE0" d="M0 0H720V300H0Z"/><path fill="#6BB9FA" d="M0 110H720V300H0Z"/>
    <path fill="#3E9B57" d="M0 220v-50q50-50 110-22 60-50 130-8 70-40 120 10 70-30 110 20 60-60 130-20 60-30 120 0v70Z"/><path fill="#E4DCCF" d="M0 206H720V300H0Z"/>
    <g fill="#FFB800">${Array.from({ length: 12 }, (_, i) => `<rect x="553" y="12" width="14" height="28" rx="7" transform="rotate(${i * 30} 560 122)"/>`).join('')}</g>
    <circle cx="560" cy="122" r="72" fill="#FFD02E"/><path d="M552 156q8 7 16 0" fill="none" stroke="#6B4300" stroke-width="7" stroke-linecap="round"/>
    <g fill="#fff"><rect x="508" y="92" width="48" height="44" rx="20"/><rect x="564" y="92" width="48" height="44" rx="20"/></g><path d="M521 96v18M532 94v20M543 96v18M577 96v18M588 94v20M599 96v18" stroke="#D5D5DA" stroke-width="4" stroke-linecap="round"/>
    <g transform="translate(-68 128) scale(.5)">${dessine(0)}</g><g transform="translate(62 150) scale(.5)">${dessine(1)}</g><g transform="translate(178 116) scale(.5)">${dessine(2)}</g></svg>`,
};

const DEPART = 12, LONGUEUR = 60;  // le couloir du bas, en % de la largeur
const LOIN = 57, PRES = 96;        // les pieds du premier et du dernier couloir, en % de la hauteur
const BIAIS = 13;                  // la cour est vue de travers : les couloirs du fond sont décalés, personne ne cache personne

const DECOR = `
  <div class="ciel"></div><div class="ciel rouge"></div>
  <div class="astre"><svg viewBox="0 0 240 240" aria-hidden="true">
    <g class="rayons">${Array.from({ length: 12 }, (_, i) => `<rect x="113" y="6" width="14" height="30" rx="7" transform="rotate(${i * 30} 120 120)"/>`).join('')}</g>
    <circle class="disque" cx="120" cy="120" r="74"/>
    <circle class="joue" cx="74" cy="142" r="11"/><circle class="joue" cx="166" cy="142" r="11"/>
    <g class="regard"><circle class="blanc" cx="94" cy="112" r="20"/><circle class="blanc" cx="146" cy="112" r="20"/>
      <g class="iris"><circle cx="94" cy="114" r="10"/><circle cx="146" cy="114" r="10"/></g>
      <path class="sourcils" d="M72 88 112 96M168 88 128 96"/></g>
    <path class="sifflote" d="M112 152q8 7 16 0"/><ellipse class="crie" cx="120" cy="158" rx="13" ry="15"/>
    <g class="mains"><rect x="66" y="88" width="50" height="46" rx="20"/><rect x="124" y="88" width="50" height="46" rx="20"/>
      <path d="M80 92v20M92 90v22M104 92v20M136 92v20M148 90v22M160 92v20"/></g>
  </svg></div>
  <svg class="fond" viewBox="0 0 1600 240" preserveAspectRatio="none" aria-hidden="true">
    <path class="arbres" d="M0 240V120q40-70 110-40 50-70 130-20 60-60 130 10 70-30 100 40V240ZM620 240V130q30-60 90-34 60-60 130-4 60-20 80 50V240Z"/>
    <path class="mur" d="M0 150H1600V240H0Z"/><path class="chaperon" d="M0 140H1600V156H0Z"/></svg>
  <div class="cour"></div>
  <svg class="lignes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="depart" d="M25.4 0h.7L4.5 100h-.7Z"/><path class="arrivee" d="M93.6 0h1.3L73.3 100h-1.3Z"/></svg>`;

export function creer() {
  let scene, places, outils, partie, monde, astre, mot, bandeau, chrono, coureurs, camera, lent = 1, tenu = '', attendVoix = false, fini = false, seconde = -1;
  const id = j => j.id;

  function installe(j, rang, total) {
    const ecart = (PRES - LOIN) / total, pied = LOIN + ecart * (rang + (total < 3 ? 0.72 : 0.85)), fond = (PRES - pied) / (PRES - LOIN);
    const haut = Math.max(12.5, Math.min(25, ecart * 1.85)) * (1.1 - 0.25 * fond);
    const el = document.createElement('div');
    el.className = 'coureur';
    el.innerHTML = `<div class="ombre"></div><div class="corps-coureur">${dessine(j.place)}</div><div class="etiquette"></div>`;
    el.style.height = haut + 'vh';
    el.style.width = haut * 14 / 15 + 'vh';
    el.style.top = pied - haut + 'vh';
    el.style.zIndex = 10 + rang;
    el.children[2].textContent = j.prenom;
    el.children[2].style.setProperty('--couleur', PERSONNAGES[j.place].couleur);
    monde.append(el);
    return { j, el, svg: el.querySelector('.perso'), corps: el.children[1], pied, haut, gauche: DEPART + BIAIS * fond, x: 0, vif: 0, cote: 1, hautDeja: false, pas: 0, tour: 0, pris: false };
  }

  const abscisse = c => c.gauche + c.x * LONGUEUR;
  const nomDe = i => coureurs.get(i).j.prenom;
  const liste = noms => (noms.length < 2 ? noms.join('') : noms.slice(0, -1).join(', ') + ' et ' + noms[noms.length - 1]);

  function dit(texte, classe = '') {
    mot.textContent = texte;
    mot.className = 'mot ' + classe;
    void mot.offsetWidth;
    mot.classList.add('surgit');
  }

  function humeur(classe) { astre.className = 'astre ' + classe; }

  // Ce que chaque téléphone affiche. On ne renvoie rien si rien n'a changé.
  function telephones(cle, vue) {
    if (tenu === cle) return;
    tenu = cle;
    for (const c of coureurs.values()) outils.montre(c.j, vue(c));
  }

  const suites = {
    compte(f) {
      scene.classList.remove('alerte', 'zoom');
      humeur('cache');
      bandeau.textContent = '';
      dit('');
      lent = 1;
      camera.but = { x: 50, y: 50, z: 1 };
      for (const c of coureurs.values()) { c.pris = false; c.el.classList.remove('vise'); }
      outils.son.musique(Math.min(176, 126 + f.manche * 7));
      telephones('va' + f.manche, () => ({ fond: 'joueur', titre: 'Secoue !', texte: 'Avance pendant que le soleil compte.', bouge: true }));
      for (const c of coureurs.values()) outils.sens(c.j, 'depart');
    },
    mot(f) {
      const debit = Math.max(0.75, Math.min(1.7, 620 / f.ecart));
      if (f.piege) { dit(f.mot, 'piege'); outils.voix.dis(f.mot, { debit: 1.15, hauteur: 1.25 }); return; }
      dit(f.mot);
      outils.son.effet(f.mot.toLowerCase());
      outils.voix.dis(f.mot, { debit, hauteur: 1.1 });
    },
    // La voix a un petit temps de démarrage, jamais le même : on ne juge qu'à partir du moment où elle s'entend.
    appel() {
      attendVoix = true;
      outils.voix.dis('Soleil !', { debit: 1.25, hauteur: 1.3, auDebut: () => { attendVoix = false; partie.soleil(performance.now()); } });
    },
    soleil() {
      outils.son.silence();
      if (!outils.voix.existe()) outils.son.effet('gong');
      dit('Soleil !', 'soleil');
      scene.classList.add('alerte');
      humeur('regarde');
      telephones('stop' + partie.manche, () => ({ fond: 'nuit', titre: 'Plus un geste', texte: 'Le soleil te regarde.', bouge: false }));
      for (const c of coureurs.values()) if (c.j.present) outils.sens(c.j, 'stop');
    },
    pris(f) {
      const c = coureurs.get(f.id);
      c.pris = true;
      c.el.classList.add('surpris', 'vise');
      lent = 0.12;
      if (partie.pris.length === 1) outils.son.effet('ralenti');
      humeur('regarde vu');
      cadre();
      outils.montre(c.j, { fond: 'alerte', titre: 'Pris !', texte: 'Tu as bougé : retour au départ.', bouge: false });
      outils.sens(c.j, 'pris');
    },
    ralenti(f) {
      scene.classList.add('zoom');
      cadre();
      const noms = liste(f.ids.map(nomDe));
      dit('');
      bandeau.textContent = noms + (f.ids.length > 1 ? ' ont bougé !' : ' a bougé !');
      setTimeout(() => { if (!fini) outils.voix.dis(noms + ' !', { debit: 1, hauteur: 0.8 }); }, 500);
    },
    retour(f) {
      outils.son.effet('retour');
      for (const i of f.ids) { const c = coureurs.get(i); c.el.classList.remove('surpris'); c.tour = 1; }
    },
    arrivee(f) { termine(f.id, nomDe(f.id) + ' touche le soleil !'); },
    temps(f) { termine(f.id, f.id ? 'Temps écoulé : ' + nomDe(f.id) + ' est devant !' : 'Temps écoulé !'); },
  };

  // La caméra vise ceux qui viennent d'être pris.
  function cadre() {
    const vus = [...coureurs.values()].filter(c => c.pris);
    if (!vus.length) return;
    const xs = vus.map(c => abscisse(c) + 5), ys = vus.map(c => c.pied - c.haut * 0.55);
    const l = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
    camera.but = { x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2, z: Math.max(1.3, Math.min(2.4, 62 / (l + 24), 70 / (h + 28))) };
  }

  function termine(gagnant, texte) {
    fini = true;
    outils.son.silence();
    scene.classList.remove('alerte', 'zoom');
    dit('');
    bandeau.textContent = texte;
    if (gagnant) {
      const c = coureurs.get(gagnant);
      camera.but = { x: abscisse(c) + 5, y: c.pied - c.haut * 0.6, z: 1.7 };
      lent = 0.35;
      humeur('regarde content');
      c.fete = true;
      c.el.classList.add('vise');
      outils.sens(c.j, 'gagne');
      outils.son.effet('gagne');
      setTimeout(() => outils.voix.dis(texte, { hauteur: 1.1 }), 250);
    }
    setTimeout(() => outils.fini(), 3600);
  }

  return {
    demarrer(s, p, o) {
      scene = s; places = p; outils = o;
      scene.className = 'soleil';
      scene.innerHTML = `<div class="monde">${DECOR}</div><p class="mot"></p><p class="bandeau"></p><div class="chrono verre"><span></span></div>`;
      monde = scene.querySelector('.monde');
      astre = scene.querySelector('.astre');
      mot = scene.querySelector('.mot');
      bandeau = scene.querySelector('.bandeau');
      chrono = scene.querySelector('.chrono span');
      camera = { x: 50, y: 50, z: 1, but: { x: 50, y: 50, z: 1 } };
      const joueurs = places.filter(j => j && j.present);
      coureurs = new Map(joueurs.map((j, i) => [j.id, installe(j, i, joueurs.length)]));
      partie = new Partie(joueurs.map(id), { retard: o.retard, intro: o.rejoue ? 2800 : 6500 });
      partie.demarre(performance.now());
      humeur('regarde content');
      dit(o.rejoue ? 'Prêts ?' : '');
      bandeau.textContent = o.rejoue ? '' : fiche.regle;
      if (!o.rejoue) outils.voix.dis(fiche.regle, { debit: 1.05 });
      telephones('intro', () => ({ fond: 'joueur', titre: 'Ne bouge plus', texte: 'On règle ton téléphone. Tiens-le bien !', bouge: false }));
    },

    recevoir(j, geste) {
      const c = coureurs.get(j.id);
      if (!c) return;
      partie.geste(j.id, geste.elan, geste.quand);
      const v = Math.min(1, geste.force / 20);
      c.vif = Math.max(c.vif, v);
      if (v > 0.55 && !c.hautDeja) { c.hautDeja = true; c.cote = -c.cote; } else if (v < 0.3) c.hautDeja = false;
    },

    afficher(t, ecart) {
      if (!fini) for (const f of partie.avance(t)) suites[f.type](f);
      const doux = tau => 1 - Math.exp(-ecart / tau);
      for (const c of coureurs.values()) {
        const vrai = partie.coureurs.get(c.j.id).x, avant = c.x;
        c.x += (vrai - c.x) * doux(vrai < c.x ? 260 : 90);
        // Pendant le ralenti, les membres bougent au ralenti eux aussi : on voit bien le geste de trop.
        c.vif *= Math.exp(-ecart * lent / 200);
        if (c.fete) { c.vif = 0.65 + 0.35 * Math.sin(t / 130); c.cote = Math.sin(t / 300) > 0 ? 1 : -1; }
        c.pas += Math.max(0, c.x - avant) * 260 + (c.pris ? ecart * 0.0022 : 0);
        c.tour = Math.max(0, c.tour - ecart / 650);
        const saut = c.fete ? Math.abs(Math.sin(t / 190)) * 18 : c.vif * 9;
        c.el.style.transform = `translateX(${abscisse(c)}vw)`;
        c.corps.style.transform = `translateY(${-saut}%) rotate(${-c.tour * 720}deg)`;
        anime(c.svg, Math.min(1, c.pris ? Math.max(c.vif, 0.45) : c.vif), c.cote, c.pas);
        c.el.classList.toggle('dort', !c.j.present);
      }
      const k = doux(170), b = camera.but;
      camera.x += (b.x - camera.x) * k; camera.y += (b.y - camera.y) * k; camera.z += (b.z - camera.z) * k;
      monde.style.transform = `scale(${camera.z}) translate(${50 / camera.z - camera.x}vw, ${50 / camera.z - camera.y}vh)`;
      const s = Math.ceil(partie.reste(t) / 1000);
      if (s !== seconde) { seconde = s; chrono.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
      // Plus personne : inutile de continuer à compter dans le vide.
      if (!fini && [...coureurs.values()].every(c => !c.j.present && t - c.j.partiA > 10000)) { fini = true; outils.fini(); }
    },

    scores() { return partie.scores(); },

    arreter() {
      fini = true;
      outils.son.silence();
      outils.voix.chut();
      scene.className = '';
      scene.textContent = '';
    },
  };
}
