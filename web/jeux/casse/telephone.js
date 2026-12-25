// L'écran du téléphone au Casse. Il ne sait que ce que la télé lui envoie : ses rôles, ses cartes, et rien des autres.
import { faisceau } from './murs.js';
import { LAMPE } from './gardes.js';
import { PERSONNAGES } from '../../js/personnages.js';

const NOMS = { infiltre: 'Infiltré', perceur: 'Perceur', guetteur: 'Guetteur', hackeur: 'Hackeur' };
const TACHES = {
  infiltre: 'Vole les œuvres, compose le code du coffre et emporte le butin. Ton personnage est sur la télé.',
  perceur: 'Perce les portes blindées et le coffre. Si la perceuse chauffe trop, les gardes l’entendent.',
  guetteur: 'Toi seul vois les gardes. Compare avec la télé, et préviens les autres.',
  hackeur: 'Toi seul vois les lasers. Coupe-les un par un, au bon moment.',
};
const SALLE = { infiltre: 'Vole le diamant au fond de la salle, puis reviens à la porte. Ton personnage est sur la télé.' };
const euros = v => String(v).replace(/\B(?=(\d{3})+$)/g, ' ') + ' €';
const el = (nom, classe, texte) => { const e = document.createElement(nom); if (classe) e.className = classe; if (texte !== undefined) e.textContent = texte; return e; };
const bouton = (classe, texte, agit) => { const b = el('button', classe, texte); b.type = 'button'; if (agit) b.addEventListener('click', agit); return b; };

export function creer(boite, { dit, sens }) {
  const e = {}; // le dernier état reçu, morceau par morceau
  let plan = null, joueurs = {}, ouvert = false, actif = true, code = [], gardes = new Map(), feuille = '';
  boite.textContent = '';
  const racine = el('div', 'casse');
  boite.append(racine);

  // --- La charpente ---
  const haut = el('div', 'c-haut'), role = el('b', 'c-role'), temps = el('span', 'c-temps');
  haut.append(role, temps);
  const objectif = el('p', 'c-objectif');
  const carte = el('div', 'c-carte'), toile = el('canvas'), c = toile.getContext('2d');
  carte.append(toile);
  const liste = el('div', 'c-liste'), astuce = el('p', 'c-astuce', 'Couche ton téléphone : le plan s’agrandit.');
  const pad = el('div', 'c-pad'), manche = el('div', 'c-manche'), boule = el('i'), droite = el('div', 'c-droite');
  manche.append(el('span', 'c-aide', 'Glisse ton pouce ici'), boule);
  const bCourir = el('button', 'c-touche c-courir'), bAgir = el('button', 'c-touche c-agir'), nomAgir = el('b'), texteAgir = el('span'), jauge = el('i');
  bCourir.append(el('b', '', 'Courir'), el('span', '', 'Ça fait du bruit'));
  bAgir.append(jauge, nomAgir, texteAgir);
  droite.append(bAgir, bCourir);
  pad.append(manche, droite);
  const clavier = el('div', 'c-clavier');
  const bas = el('div', 'c-bas'), bDossier = bouton('c-bouton', 'Mon dossier', () => { ouvert = !ouvert; sens('touche'); affiche(); }), bVote = bouton('c-bouton second', 'Voter', () => { sens('touche'); feuille = 'vote?'; affiche(); });
  bas.append(bDossier, bVote);
  const dessus = el('div', 'c-dessus');
  racine.append(haut, objectif, carte, liste, astuce, pad, clavier, bas, dessus);

  // --- Le manche : il naît sous le pouce, on n'a pas à le chercher des yeux ---
  let doigt = null, ox = 0, oy = 0, court = false, envoye = '', dernierEnvoi = 0, vecteur = [0, 0];
  const envoieManche = force => {
    const m = [Math.round(vecteur[0] * 20) / 20, Math.round(vecteur[1] * 20) / 20, court ? 1 : 0], s = m.join(), t = performance.now();
    if (s === envoye || (!force && t - dernierEnvoi < 50)) return;
    envoye = s; dernierEnvoi = t;
    dit({ m });
  };
  const bouge = ev => {
    const r = 58, dx = ev.clientX - ox, dy = ev.clientY - oy, l = Math.hypot(dx, dy), k = l > r ? r / l : 1;
    if (l > r * 1.5) { ox = ev.clientX - dx / l * r * 1.5; oy = ev.clientY - dy / l * r * 1.5; } // le socle suit un pouce qui dérive
    vecteur = l < 9 ? [0, 0] : [dx * k / r, dy * k / r];
    boule.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    envoieManche(false);
  };
  const lache = ev => { if (ev && ev.pointerId !== doigt) return; doigt = null; vecteur = [0, 0]; manche.classList.remove('tenu'); boule.style.transform = ''; envoieManche(true); };
  manche.addEventListener('pointerdown', ev => {
    ev.preventDefault();
    if (doigt !== null) return;
    try { manche.setPointerCapture(ev.pointerId); } catch (x) { /* doigt déjà parti */ }
    doigt = ev.pointerId; ox = ev.clientX; oy = ev.clientY;
    const b = manche.getBoundingClientRect();
    boule.style.left = ox - b.left + 'px'; boule.style.top = oy - b.top + 'px';
    manche.classList.add('tenu');
    bouge(ev);
  });
  manche.addEventListener('pointermove', ev => { if (ev.pointerId === doigt) bouge(ev); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) manche.addEventListener(n, lache);
  const tenir = (b, quand) => {
    let d = null;
    b.addEventListener('pointerdown', ev => { ev.preventDefault(); if (d !== null || b.getAttribute('aria-disabled') === 'true') return; try { b.setPointerCapture(ev.pointerId); } catch (x) { /* doigt déjà parti */ } d = ev.pointerId; b.classList.add('bas'); sens('touche'); quand(true); });
    const fin = ev => { if (ev.pointerId !== d) return; d = null; b.classList.remove('bas'); quand(false); };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, fin);
    return () => { if (d === null) return; d = null; b.classList.remove('bas'); quand(false); };
  };
  const lacheCourir = tenir(bCourir, oui => { court = oui; envoieManche(true); });
  const lacheAgir = tenir(bAgir, oui => dit({ a: oui ? 1 : 0 }));
  // La télé arrête tout quand un panneau s'ouvre ou qu'une action finit : un bouton ne doit pas rester enfoncé pour rien.
  const lacheTout = () => { if (doigt !== null) lache(); lacheCourir(); lacheAgir(); };
  racine.addEventListener('contextmenu', ev => ev.preventDefault());

  // --- La carte ---
  let taille = null, fond = null;
  const nomSalle = i => { const d = plan.portes[i], pres = (x, y) => { const s = plan.salles.find(q => q.rects.some(r => x > r.x && x < r.x + r.l && y > r.y && y < r.y + r.h)); return s ? s.nom : '?'; }; return d.debout ? [pres(d.x - 3, d.y), pres(d.x + 3, d.y)] : [pres(d.x, d.y - 3), pres(d.x, d.y + 3)]; };
  const ici = (x, y) => { const s = plan.salles.find(q => q.rects.some(r => x >= r.x && x <= r.x + r.l && y >= r.y && y <= r.y + r.h)); return s ? s.nom : ''; };
  // Où est ce garde, avec les mots qu'on dirait aux autres.
  const ou = (x, y) => (plan.salles.length > 1 ? ici(x, y) || 'Entre deux salles' : `${y < 38 ? 'En haut' : y > 62 ? 'En bas' : 'Au milieu'}, ${x < 55 ? 'à gauche' : x > 105 ? 'à droite' : 'au centre'}`);
  function mesure() {
    const b = carte.getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1);
    if (!b.width || !b.height) return false;
    if (taille && taille.l === b.width && taille.h === b.height) return true;
    const z = Math.min(b.width / 154, b.height / 76);
    taille = { l: b.width, h: b.height, d, z, x: (b.width - 152 * z) / 2 - 4 * z, y: (b.height - 74 * z) / 2 - 13 * z };
    toile.width = Math.round(b.width * d); toile.height = Math.round(b.height * d);
    fond = null;
    return true;
  }
  // Les murs et les noms ne changent pas : on les peint une fois.
  function peintFond() {
    fond = document.createElement('canvas');
    fond.width = toile.width; fond.height = toile.height;
    const f = fond.getContext('2d'), { d, z, x, y } = taille, zone = e.role ? e.role.zone : 2, limite = e.role ? e.role.limite : 80;
    f.setTransform(d * z, 0, 0, d * z, d * x, d * y);
    plan.salles.forEach((s, i) => { f.fillStyle = i % 2 ? '#14393C' : '#184347'; for (const r of s.rects) f.fillRect(r.x, r.y, r.l, r.h); });
    f.fillStyle = '#2B5F61';
    for (const b of plan.blocs) f.fillRect(b.x, b.y, b.l, b.h);
    for (const b of plan.ronds) { f.beginPath(); f.arc(b.x, b.y, b.r, 0, 7); f.fill(); }
    f.fillStyle = '#E9A93A'; f.beginPath(); f.arc(plan.coffre.x, plan.coffre.y, plan.coffre.r, 0, 7); f.fill();
    f.fillStyle = '#F4EBD6';
    for (const m of plan.murs) f.fillRect(m.x, m.y, m.l, m.h);
    f.textAlign = 'center'; f.textBaseline = 'middle';
    const t = Math.max(4.4, 11 / z);
    for (const s of plan.salles) {
      const r = s.rects[0];
      f.font = `600 ${t}px -apple-system, system-ui, sans-serif`;
      const large = f.measureText(s.nom).width, k = Math.min(1, (r.l - 3) / large);
      f.font = `600 ${t * k}px -apple-system, system-ui, sans-serif`;
      f.lineWidth = t * 0.3; f.strokeStyle = 'rgba(12,38,41,.85)'; f.lineJoin = 'round';
      f.strokeText(s.nom, r.x + r.l / 2, r.y + t * 0.95); f.fillStyle = '#F4EBD6'; f.fillText(s.nom, r.x + r.l / 2, r.y + t * 0.95);
    }
    if (zone !== 2) { f.fillStyle = 'rgba(8,24,27,.72)'; f.fillRect(zone === 0 ? limite : 3, 12, zone === 0 ? 157 - limite : limite - 3, 76); } // l'autre moitié est à quelqu'un d'autre
  }
  function peint(t) {
    if (!plan || carte.hidden || !mesure()) return;
    if (!fond) peintFond();
    const { d, z, x, y } = taille;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, toile.width, toile.height);
    c.drawImage(fond, 0, 0);
    c.setTransform(d * z, 0, 0, d * z, d * x, d * y);
    const ouvertes = e.ouvertes || [];
    c.fillStyle = '#B9791B';
    plan.portes.forEach((p, i) => { if (p.genre === 'blindee' && !ouvertes.includes(i)) c.fillRect(p.bloc.x, p.bloc.y, p.bloc.l, p.bloc.h); });
    if (e.systeme) for (const [, i, coupe] of e.systeme.lasers) {
      const p = plan.portes[i], b = p.bloc, bat = coupe ? 0.25 : 0.75 + 0.25 * Math.sin(t / 160);
      c.strokeStyle = coupe ? `rgba(120,220,160,.9)` : `rgba(255,84,66,${bat})`; c.lineCap = 'round';
      c.lineWidth = coupe ? 0.7 : 2.2;
      if (coupe) c.setLineDash([1.2, 1.8]);
      c.beginPath(); if (p.debout) { c.moveTo(p.x, b.y); c.lineTo(p.x, b.y + b.h); } else { c.moveTo(b.x, p.y); c.lineTo(b.x + b.l, p.y); } c.stroke();
      c.setLineDash([]);
    }
    if (e.gardes) {
      const portes = plan.portes.filter((p, i) => p.genre === 'blindee' && !ouvertes.includes(i)).map(p => p.bloc);
      for (const g of gardes.values()) {
        const k = Math.min(1, (t - g.quand) / 130);
        let da = (g.a - g.a0) % (2 * Math.PI); if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
        const px = g.x0 + (g.x - g.x0) * k, py = g.y0 + (g.y - g.y0) * k, a = g.a0 + da * k, teinte = g.etat === 2 ? '255,84,66' : g.etat === 1 ? '255,160,60' : '255,222,120';
        g.px = px; g.py = py; g.pa = a;
        const pts = faisceau(plan, px, py, a, LAMPE.portee, LAMPE.demi, portes);
        const h = c.createRadialGradient(px, py, 1, px, py, LAMPE.portee);
        h.addColorStop(0, `rgba(${teinte},.75)`); h.addColorStop(1, `rgba(${teinte},.18)`);
        c.fillStyle = h; c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath(); c.fill();
        c.fillStyle = `rgb(${teinte})`; c.strokeStyle = '#0C2629'; c.lineWidth = 0.7;
        c.beginPath(); c.arc(px, py, 2.7, 0, 7); c.fill(); c.stroke();
        if (g.etat) { c.font = '800 4.6px -apple-system, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#0C2629'; c.fillText(g.etat === 2 ? '!' : '?', px, py + 0.2); }
      }
    }
  }
  toile.addEventListener('pointerdown', ev => { // toucher un laser sur la carte le coupe
    if (!e.systeme || !taille) return;
    const b = toile.getBoundingClientRect(), x = (ev.clientX - b.left - taille.x) / taille.z, y = (ev.clientY - b.top - taille.y) / taille.z;
    const pres = e.systeme.lasers.map(l => ({ k: l[0], d: Math.hypot(plan.portes[l[1]].x - x, plan.portes[l[1]].y - y) })).sort((p, q) => p.d - q.d)[0];
    if (pres && pres.d < Math.max(9, 30 / taille.z)) coupe(pres.k);
  });
  const coupe = k => { if (e.systeme.attend || e.systeme.question) { sens('stop'); return; } sens('touche'); dit({ l: k }); };

  // --- Ce qui s'affiche ---
  let clefListe = '', clefDessus = '';
  function metListe() {
    const s = e.systeme, clef = JSON.stringify(s ? [s, plan && 1] : e.gardes ? [e.gardes.map(g => [plan && ou(g[1], g[2]), g[4]])] : 0);
    if (clef === clefListe) return;
    clefListe = clef;
    liste.textContent = '';
    liste.className = 'c-liste';
    if (!plan) return;
    if (s && s.question) {
      liste.classList.add('question');
      const p = el('p'); p.append('Mot de passe pour ', el('b', '', `« ${s.question.mot} »`), ' ?');
      liste.append(p, el('span', '', s.question.faux ? 'Raté. Encore une chance…' : 'Un autre joueur l’a dans son dossier.'));
      for (const m of s.question.choix) { const b = bouton('c-mot', m, () => { sens('touche'); dit({ r: m }); }); b.disabled = s.question.faux; liste.append(b); }
      return;
    }
    if (s) {
      liste.append(el('p', '', s.attend === 'brouille' ? `Système brouillé, ${s.reste} s` : s.attend === 'coupe' ? `Laser coupé, ${s.reste} s` : s.attend === 'recharge' ? `Recharge, ${s.reste} s` : 'Quel laser couper ?'));
      for (const [k, i, off] of s.lasers) { const b = bouton('c-laser' + (off ? ' coupe' : ''), nomSalle(i).join(' ↔ '), () => coupe(k)); b.dataset.k = k; b.setAttribute('aria-disabled', !!s.attend && !off); liste.append(b); }
      return;
    }
    if (e.gardes) {
      const etats = ['fait sa ronde', 'cherche', 'poursuit !'];
      for (const g of e.gardes) { const li = el('div', 'c-garde e' + g[4]); li.append(el('b', '', ou(g[1], g[2])), el('span', '', etats[g[4]])); liste.append(li); }
      if (!e.gardes.length) liste.append(el('p', '', 'Aucun garde de ton côté.'));
    }
  }

  // Le dossier est le même pour tous, taupe ou pas : seul son texte change.
  function dossier() {
    const d = e.dossier, f = el('div', 'c-papier');
    f.append(el('h2', '', 'Mon dossier'));
    if (d.camp) { const p = el('p', 'c-camp ' + d.camp); p.append(el('b', '', d.camp === 'taupe' ? 'Tu es la taupe.' : 'Tu es loyal.'), d.camp === 'taupe' ? ' Fais échouer le casse sans te faire repérer.' : ' Mais quelqu’un ment parmi vous.'); f.append(p); }
    for (const x of d.cartes) {
      const q = el('div', 'c-fiche'); q.append(el('span', '', x.titre));
      if (x.liste) { const t = el('dl'); for (const [a, b] of x.liste) t.append(el('dt', '', a), el('dd', '', b)); q.append(t); } else q.append(el('b', x.valeur.length > 12 ? 'long' : '', x.valeur));
      f.append(q);
    }
    if (!d.cartes.length) f.append(el('p', '', 'Rien pour le moment.'));
    if (d.pouvoir) {
      const b = bouton('c-pouvoir', '', () => { if (b.getAttribute('aria-disabled') === 'true') return; sens('touche'); dit({ p: 1 }); });
      b.append(el('b', '', d.pouvoir.nom), el('span', '', d.pouvoir.attend ? `Prêt dans ${d.pouvoir.attend} s` : d.pouvoir.texte));
      b.setAttribute('aria-disabled', d.pouvoir.attend > 0 || e.phase.nom !== 'casse');
      f.append(b);
    }
    f.append(bouton('c-ferme', 'Fermer', () => { ouvert = false; affiche(); }));
    return f;
  }
  const tete = id => { const j = joueurs[id], b = el('span', 'c-qui'); const p = el('i'); if (j) p.style.background = PERSONNAGES[j.place].couleur; b.append(p, j ? j.prenom : '?'); return b; };

  function panneau() { // ce qui passe devant tout le reste, selon le moment
    const ph = e.phase ? e.phase.nom : '', r = e.role;
    if (!e.phase || !r) return [null, ''];
    if (r.arrete && ph !== 'fini') return ['arrete', () => {
      const f = el('div', 'c-plein rouge'), s = e.sifflet || { attend: 0 };
      f.append(el('h2', '', 'Démasqué !'), el('p', '', 'Tu ne joues plus avec eux. Il te reste un sifflet : il attire un garde, et tout le monde l’entend.'));
      const b = bouton('c-gros', s.attend ? `Sifflet, ${s.attend} s` : 'Siffler', () => { sens('touche'); dit({ s: 1 }); });
      b.disabled = s.attend > 0 || ph !== 'casse';
      f.append(b);
      return f;
    }];
    if (ph === 'briefing') return ['briefing', () => {
      const f = el('div', 'c-plein');
      f.append(el('h2', '', r.roles.map(x => NOMS[x]).join(' et ')));
      for (const x of r.roles) f.append(el('p', '', (e.phase.salle && SALLE[x]) || TACHES[x]));
      if (e.dossier) f.append(el('p', 'c-note', 'Regarde ton dossier : personne d’autre n’a ces informations.' + (e.dossier.camp ? ' Il dit aussi de quel côté tu es.' : '')));
      if (e.dossier) f.append(bouton('c-gros second', 'Ouvrir mon dossier', () => { ouvert = true; sens('touche'); affiche(); }));
      const b = bouton('c-gros', r.pret ? 'On attend les autres…' : 'Je suis prêt', () => { sens('touche'); dit({ ok: 1 }); });
      b.disabled = r.pret;
      f.append(b);
      return f;
    }];
    if (ph === 'vote' && e.vote) return ['vote', () => {
      const f = el('div', 'c-plein');
      f.append(el('h2', '', e.vote.fini ? 'Regardez la télé' : 'Qui est la taupe ?'));
      if (e.vote.fini) return f;
      f.append(el('p', '', 'Ton vote reste secret. Une égalité n’accuse personne.'));
      const noms = el('div', 'c-noms');
      f.append(noms);
      for (const id of e.vote.candidats.concat('personne')) {
        const b = bouton('c-choix', '', () => { sens('touche'); dit({ v: id }); });
        b.append(id === 'personne' ? 'Personne' : tete(id));
        b.setAttribute('aria-pressed', e.vote.choisi === id);
        noms.append(b);
      }
      return f;
    }];
    if (ph === 'partage' && e.partage) return ['partage', () => {
      const f = el('div', 'c-plein partage'), p = e.partage;
      f.append(el('h2', '', euros(p.valeur)), el('p', '', `Tout le monde partage : ${euros(Math.floor(p.valeur / p.n))} chacun. Un seul trahit : il prend tout. Deux traîtres ou plus : la police saisit tout.`));
      for (const [id, nom] of [['partager', 'Partager'], ['trahir', 'Trahir']]) { const b = bouton('c-gros choix', nom, () => { sens('touche'); dit({ f: id }); }); b.setAttribute('aria-pressed', p.choisi === id); f.append(b); }
      f.append(el('p', 'c-note', p.choisi ? 'C’est noté. Tu peux encore changer d’avis tant que les autres réfléchissent.' : 'Personne ne voit ton choix avant la fin.'));
      return f;
    }];
    if (ph === 'fini' || ph === 'partage' || ph === 'vote') return ['fini', () => { const f = el('div', 'c-plein'); f.append(el('h2', '', 'Regarde la télé')); return f; }];
    if (feuille === 'vote?') return ['vote?', () => {
      const f = el('div', 'c-plein');
      f.append(el('h2', '', 'Lancer le vote ?'), el('p', '', 'Il n’y en a qu’un par partie. Si vous trouvez la taupe, elle est arrêtée et l’alarme redescend. Si vous accusez un innocent, elle monte.'),
        bouton('c-gros', 'Lancer le vote', () => { feuille = ''; sens('touche'); dit({ vote: 1 }); affiche(); }), bouton('c-gros second', 'Pas maintenant', () => { feuille = ''; affiche(); }));
      return f;
    }];
    return [null, ''];
  }

  let clefClavier = '';
  function metClavier() {
    const k = e.voleur && e.voleur.code, clef = k ? `${code.length}:${k.bloque > 0}` : '';
    clavier.hidden = !k;
    if (!k) { code = []; clefClavier = ''; return; }
    if (clef === clefClavier && !k.bloque) return;
    clefClavier = clef;
    clavier.textContent = '';
    const cases = el('div', 'c-cases');
    for (let i = 0; i < 4; i++) cases.append(el('b', '', code[i] === undefined ? '' : String(code[i])));
    clavier.append(el('p', '', k.bloque ? `Code faux. Attends ${k.bloque} s` : 'Le code du coffre : demande les chiffres aux autres'), cases);
    const grille = el('div', 'c-chiffres');
    const tape = n => { if (k.bloque || code.length >= 4) return; sens('touche'); code.push(n); if (code.length === 4) { const x = code; dit({ c: x }); setTimeout(() => { code = []; clefClavier = ''; affiche(); }, 500); } metClavier(); };
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 'efface', 0]) { const b = bouton('', n === 'efface' ? '⌫' : String(n), () => { if (n === 'efface') { code.pop(); metClavier(); } else tape(n); }); if (n === 'efface') b.setAttribute('aria-label', 'Effacer'); b.disabled = !!k.bloque; grille.append(b); }
    clavier.append(grille);
  }

  let heritage = '', annonce = 0;
  function affiche() {
    if (!e.phase || !e.role) return;
    const ph = e.phase, r = e.role, v = e.voleur;
    const noms = r.roles.map(x => NOMS[x]).filter((x, i, l) => l.indexOf(x) === i);
    role.textContent = noms.length > 3 ? 'Tous les rôles' : noms.length > 1 ? `${noms.slice(0, -1).join(', ')} et ${noms[noms.length - 1]}` : noms[0] || 'Prison';
    role.classList.toggle('long', noms.length === 3);
    // On hérite d'un métier : on le dit huit secondes, puis la consigne revient.
    const legs = r.herite.join();
    if (legs !== heritage) { heritage = legs; annonce = legs ? performance.now() + 8000 : 0; }
    temps.textContent = `${Math.floor(ph.reste / 60)}:${String(ph.reste % 60).padStart(2, '0')}`;
    temps.classList.toggle('presse', ph.reste <= 30);
    objectif.textContent = v && v.gele ? 'Attrapé ! Retour à l’entrée…' : v && v.vu ? 'On te voit, fuis !' : performance.now() < annonce ? `Tu remplaces quelqu’un : ${r.herite.map(x => NOMS[x]).join(' et ').toLowerCase()} en plus` : ph.objectif;
    objectif.classList.toggle('danger', !!v && (v.vu || v.gele));
    carte.hidden = !(e.gardes || e.systeme);
    liste.hidden = !(e.systeme || (e.gardes && !v));
    astuce.hidden = carte.hidden || !!v || !!(e.systeme && e.systeme.question);
    pad.hidden = !v || !!v.code;
    racine.classList.toggle('a-carte', !carte.hidden); racine.classList.toggle('a-pad', !!v);
    if (pad.hidden) lacheTout();
    if (v) {
      const a = v.action;
      bAgir.setAttribute('aria-disabled', !a || v.surchauffe);
      if (!a || v.surchauffe) lacheAgir();
      nomAgir.textContent = v.surchauffe ? 'Trop chaud' : a ? a.nom : 'Agir';
      texteAgir.textContent = v.surchauffe ? 'Attends un peu' : a ? a.texte : 'Approche-toi de quelque chose';
      jauge.style.transform = `scaleX(${a ? a.fait : 0})`;
      bAgir.style.setProperty('--chaud', v.chaleur);
      bAgir.classList.toggle('chauffe', v.chaleur > 0.02);
      bAgir.classList.toggle('brulant', v.chaleur > 0.72);
      manche.classList.toggle('gele', v.gele);
    }
    metClavier();
    metListe();
    bDossier.hidden = !e.dossier;
    bVote.hidden = !ph.vote;
    bas.hidden = bDossier.hidden && bVote.hidden;
    if (!ph.vote && feuille === 'vote?') feuille = '';
    let [nom, fabrique] = panneau();
    if (ouvert && e.dossier && nom !== 'arrete' && nom !== 'vote' && nom !== 'partage' && nom !== 'fini') { nom = 'dossier'; fabrique = dossier; }
    const clef = nom ? nom + JSON.stringify(nom === 'dossier' ? [e.dossier, ph.nom] : nom === 'briefing' ? [r, !!e.dossier] : nom === 'vote' ? [e.vote, joueurs] : nom === 'partage' ? e.partage : nom === 'arrete' ? [e.sifflet, ph.nom] : '') : '';
    if (clef === clefDessus) return;
    const place = dessus.firstElementChild ? dessus.firstElementChild.scrollTop : 0, meme = clefDessus.slice(0, 5) === clef.slice(0, 5);
    clefDessus = clef;
    dessus.textContent = '';
    dessus.hidden = !nom;
    if (nom) { const f = fabrique(); dessus.append(f); if (meme) f.scrollTop = place; }
    if (nom) lacheTout();
  }

  requestAnimationFrame(function tour(t) { if (!actif) return; requestAnimationFrame(tour); if (doigt !== null) envoieManche(false); peint(t); });

  return {
    recoit(d) {
      if (d.plan) { plan = d.plan; fond = null; }
      if (d.joueurs) joueurs = d.joueurs;
      for (const k in d) if (k !== 'plan' && k !== 'joueurs') { if (k === 'role') fond = null; if (d[k] === null) delete e[k]; else e[k] = d[k]; }
      if (d.gardes) {
        const t = performance.now(), vus = new Set();
        for (const [i, x, y, a, etat] of d.gardes) {
          vus.add(i);
          const g = gardes.get(i);
          if (g && Math.hypot(g.x - x, g.y - y) < 12) Object.assign(g, { x0: g.px, y0: g.py, a0: g.pa, x, y, a, etat, quand: t }); else gardes.set(i, { x0: x, y0: y, a0: a, px: x, py: y, pa: a, x, y, a, etat, quand: t });
        }
        for (const i of [...gardes.keys()]) if (!vus.has(i)) gardes.delete(i);
      }
      affiche();
    },
    arrete() { actif = false; boite.textContent = ''; },
  };
}
