// Remplace les capteurs d'un téléphone : de vraies secousses calculées, 60 fois par seconde.
// ?simule=secoue | joue | immobile | refuse | silence     &prenom=Zoé remplit le prénom et passe les écrans.
// « joue » joue vraiment à tous les jeux, comme une main. Au soleil : &reaction=300 (ms), &rate=0.2 (part d'oublis).
// Aux autres jeux, il regarde la partie sur la télé d'à côté (voir parc.html) et se sert du robot du jeu,
// mais tout passe par le vrai chemin : capteurs, téléphone, WebRTC, télé.
(() => {
  const p = new URLSearchParams(location.search), mode = p.get('simule');
  // Plusieurs faux téléphones dans un même onglet : chacun sa mémoire.
  if (window.name) {
    for (const f of ['getItem', 'setItem']) {
      const vrai = Storage.prototype[f];
      Storage.prototype[f] = function (cle, ...v) { return vrai.call(this, window.name + ':' + cle, ...v); };
    }
  }
  window.DeviceMotionEvent = class extends Event {};
  window.DeviceMotionEvent.requestPermission = async () => (mode === 'refuse' ? 'denied' : 'granted');
  window.faux = { secoue: mode === 'secoue', gestes: 0 };
  const phase = Math.random() * 6;
  const reaction = Number(p.get('reaction')) || 300, rate = Number(p.get('rate')) || 0;
  let fond = '', depuis = 0, oublie = false;
  const main = maintenant => { // de 1 (secoue) à 0 (immobile), avec le temps de réagir puis de freiner le bras
    const jeu = document.getElementById('jeu'), f = jeu && jeu.dataset.mode === 'jeu' ? jeu.dataset.fond + jeu.querySelector('#titre').textContent : '';
    if (f !== fond) { fond = f; depuis = maintenant; oublie = Math.random() < rate; }
    const va = f === 'joueurSecoue !', passe = maintenant - depuis - reaction;
    if (!f) return 0;
    if (va) return passe > 0 ? 1 : 0;
    return oublie && f.startsWith('nuit') ? 1 : passe < 0 ? (f.startsWith('nuit') ? 1 : 0) : Math.max(0, 1 - passe / 200) * (f.startsWith('nuit') ? 1 : 0);
  };
  // --- L'orientation ---
  window.DeviceOrientationEvent = class extends Event {};
  const RAD = Math.PI / 180, bruit = () => (Math.random() - 0.5) * 0.5;
  const fois = ([a, b, c, d], [e, f, g, h]) => [d * e + a * h + b * g - c * f, d * f - a * g + b * h + c * e, d * g + a * f - b * e + c * h, d * h - a * e - b * f - c * g];
  const autour = (axe, deg) => { const s = Math.sin(deg * RAD / 2), q = [0, 0, 0, Math.cos(deg * RAD / 2)]; q[axe] = s; return q; };
  const oriente = ([x, y, z, w]) => {
    const e = new DeviceOrientationEvent('deviceorientation');
    e.alpha = Math.atan2(-2 * (x * y - w * z), 1 - 2 * (x * x + z * z)) / RAD;
    e.beta = Math.asin(Math.max(-1, Math.min(1, 2 * (y * z + w * x)))) / RAD;
    e.gamma = Math.atan2(-2 * (x * z - w * y), 1 - 2 * (x * x + y * y)) / RAD;
    window.dispatchEvent(e);
  };
  const cap = Math.random() * 360; // personne n'a la télé au nord
  const comme = {
    volant: deg => fois(fois(autour(2, cap), autour(0, 65 + bruit())), autour(2, -deg + bruit())),
    viseur: (cote, haut) => fois(fois(autour(2, cap - cote + bruit()), autour(0, 8 + haut + bruit())), autour(1, 10 * Math.sin(performance.now() / 900))),
  };
  const appuie = (id, duree = 70) => {
    const b = document.querySelector(`.touche[data-id="${id}"]`);
    if (!b || b.getAttribute('aria-disabled') === 'true') return false;
    b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 7, bubbles: true }));
    if (duree) setTimeout(() => b.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, bubbles: true })), duree);
    return true;
  };
  window.faux.appuie = appuie;

  // Le robot du jeu en cours, branché sur ce téléphone au lieu de la partie.
  const tele = () => { try { return window.parent !== window && window.parent.frames.tele.zapette; } catch (e) { return null; } };
  const jeux = {
    fusee: (R, partie, moi, main) => new R.Robot(Object.create(partie, { incline: { value: (id, a) => { main.q = comme.volant(a); } }, turbo: { value: () => appuie('turbo') } }), moi, 0.35 + Math.random() * 0.4),
    voiture: (R, partie, moi, main) => new R.Robot(Object.create(partie, { incline: { value: (id, a) => { main.q = comme.volant(a); } }, objet: { value: () => { appuie('objet'); return null; } } }), moi, 0.35 + Math.random() * 0.5),
    // À Arsenal, la main du robot vise avec le téléphone et ses doigts touchent les vrais boutons.
    arsenal: (R, partie, moi, main) => {
      const vers = (x, y) => comme.viseur((x - 80) / 80 * 22, -(y - 45) / 45 * 12.4);
      if (partie.choix) {
        let a = 0;
        return { joue(t) { main.q = vers(80, 45); if (!partie.faut(moi)) return; if (!a) a = t + 1200 + Math.random() * 2500; if (t < a) return; a = t + 700; const b = [...document.querySelectorAll('#secret button')], armes = b.slice(0, 5), pris = armes.filter(x => x.getAttribute('aria-pressed') === 'true'); if (pris.length < 2) armes.filter(x => !pris.includes(x))[Math.floor(Math.random() * 3)].click(); else b[b.length - 1].click(); } };
      }
      if (partie.essai) {
        let x = 80, y = 45, tir = 0, bx = 0, by = 0;
        return { joue(t) { const c = partie.cible(moi); if (c) { bx += -bx * 0.04 + (Math.random() - 0.5) * 0.7; by += -by * 0.04 + (Math.random() - 0.5) * 0.7; x += (c.x + bx - x) * 0.07; y += (c.y + by - y) * 0.07; if (Math.hypot(c.x - x, c.y - y) < 2.5 && t > tir) { tir = t + 500; appuie('feu'); } } main.q = vers(x, y); } };
      }
      const f = partie.f.get(moi);
      if (!f) return { joue(t) { main.q = vers(80, 45); main.force = Math.sin(t / 900) > 0 ? 20 * Math.sin(t / 50) : 0; } };
      const r = new R.Robot(partie, moi, 0.3 + Math.random() * 0.5);
      let bas = false, x = 80, y = 45;
      r.leve = oui => { if (r.cache === !oui) return; r.cache = !oui; bas = !oui; };
      r.viser = (a, b) => { x = a; y = b; };
      r.gachette = (b, t) => { if (b) appuie('feu', f.armes[f.en] === 'arc' ? 0 : 70); else document.querySelector('.touche[data-id="feu"]').dispatchEvent(new PointerEvent('pointerup', { pointerId: 7, bubbles: true })); };
      r.changer = () => appuie('change');
      return { joue(t) { main.force = 0; if (partie.phase !== 'combat') { main.q = vers(80, 45); return; } r.joue(t); main.q = bas ? comme.viseur(0, -40) : vers(x, y); } };
    },
    // Au Casse, tout se touche : le robot (robot-casse.js) se sert des vrais boutons du téléphone.
    casse: (R, partie, moi, main, M) => {
      main.q = comme.volant(0);
      const clic = x => x && !x.disabled && x.getAttribute('aria-disabled') !== 'true' && (x.click(), true), quoi = (s, texte) => [...document.querySelectorAll(s)].find(b => b.textContent.trim().startsWith(texte));
      const pointe = (e, type, x, y, id) => e && e.dispatchEvent(new PointerEvent(type, { pointerId: id, bubbles: true, clientX: x, clientY: y }));
      let agit = false, court = false, tape = 0;
      const relais = Object.create(partie, {
        pret: { value: () => { if (Math.random() < 0.02) clic(quoi('.c-gros', 'Je suis prêt')); } },
        bouge: { value: (id, x, y, vite) => {
          const m = document.querySelector('.c-manche'), b = m && m.getBoundingClientRect(), cx = b && b.left + b.width / 2, cy = b && b.top + b.height / 2;
          if (!b || !b.width) return;
          const tenu = m.classList.contains('tenu'); // un panneau qui s'ouvre fait lâcher le manche : il faut reposer le pouce
          if (!!vite !== court) { court = !!vite; pointe(document.querySelector('.c-courir'), court ? 'pointerdown' : 'pointerup', 0, 0, 8); }
          if (!x && !y) { if (tenu) { pointe(m, 'pointerup', cx, cy, 9); } return; }
          if (!tenu) pointe(m, 'pointerdown', cx, cy, 9);
          pointe(m, 'pointermove', cx + x * 58, cy + y * 58, 9);
        } },
        agit: { value: (id, oui) => { if (oui === agit && (!oui || document.querySelector('.c-agir.bas'))) return; agit = oui; pointe(document.querySelector('.c-agir'), oui ? 'pointerdown' : 'pointerup', 0, 0, 7); } },
        coupe: { value: (id, k) => !!clic(document.querySelector(`.c-laser[data-k="${k}"]`)) },
        repond: { value: (id, mot) => !!clic(quoi('.c-mot', mot)) },
        compose: { value: (id, code) => { code.forEach((n, i) => setTimeout(() => clic([...document.querySelectorAll('.c-chiffres button')].find(b => b.textContent === String(n))), i * 220)); return true; } },
        pouvoir: { value: () => { const t = performance.now(); if (t < tape) return; tape = t + 4000; clic(quoi('.c-bas button', 'Mon dossier')); setTimeout(() => clic(document.querySelector('.c-pouvoir')), 900); setTimeout(() => clic(quoi('.c-ferme', 'Fermer')), 1500); } },
        demandeVote: { value: () => { const t = performance.now(); if (t < tape) return; tape = t + 3000; clic(quoi('.c-bas button', 'Voter')); setTimeout(() => clic(quoi('.c-gros', 'Lancer le vote')), 600); } },
        accuse: { value: (id, qui) => { const j = window.parent.frames.tele.zapette.table.joueur(qui); clic(quoi('.c-choix', j ? j.prenom : 'Personne')); } },
        partage: { value: (id, quoi2) => clic(quoi('.c-gros', quoi2 === 'trahir' ? 'Trahir' : 'Partager')) },
      });
      return (window.faux.robot = new M.RobotCasse(relais, moi, 0.4 + Math.random() * 0.5, Math.random, partie));
    },
    // Au duel, une vraie fausse main fait les gestes (main-sabre.js), et c'est la télé qui doit les reconnaître.
    duel: (R, partie, moi, main, { Main }) => {
      const m = window.faux.main || (window.faux.main = new Main(Math.random, 0.4 + Math.random() * 0.6));
      if (partie.essai) { let vu = -1; return { joue(t) { const d = partie.demande(); if (d && d[0] !== vu) { vu = d[0]; setTimeout(() => m.frappe(d[1]), 250 + Math.random() * 200); } main.q = d || vu >= 0 ? m.a(t) : m.versLaTele(); } }; }
      if (!partie.f.has(moi)) return { joue(t) { main.q = m.a(t); main.force = Math.sin(t / 900) > 0 ? 20 * Math.sin(t / 50) : 0; } };
      const r = new R.Robot(partie, moi, { adresse: 0.3 + Math.random() * 0.6, audace: Math.random() });
      let pret = false;
      return { joue(t) {
        main.force = 0;
        if (partie.phase === 'attente') { main.q = m.versLaTele(); return; }
        if (!pret) { pret = true; m.p = [0, 0.99, 0.1]; m.garde('haut'); }
        const o = r.joue(t);
        if (o && o.garde) m.garde(o.garde, 170); else if (o) { m.frappe(o.frappe); window.faux.frappes = (window.faux.frappes || 0) + 1; }
        main.q = m.a(t);
      } };
    },
  };
  let suivie = null, robot = null, mainRobot = null;
  const joueAuJeu = () => {
    const z = tele(), partie = z && z.etat === 'jeu' && z.module && z.module.partie;
    if (!partie) { suivie = robot = null; return false; }
    if (partie !== suivie) {
      suivie = partie; robot = null; mainRobot = { q: comme.volant(0), force: 0 };
      const j = z.table.places.find(x => x && x.prenom === p.get('prenom')), nom = z.jeu;
      if (j && jeux[nom]) Promise.all([import(`/jeux/${nom}/partie.js`), import('/essais/main-sabre.js'), import('/essais/robot-casse.js')]).then(([R, S, C]) => { const M = { Main: S.Main, RobotCasse: C.Robot }; robot = jeux[nom](R, partie, j.id, mainRobot, M); });
    }
    if (robot) robot.joue(window.parent.frames.tele.performance.now());
    return true;
  };

  // Le moteur de Safari ralentit les minuteries d'une page cachée : dans le parc, on bat au rythme de la télé.
  const bat = f => { const ecran = window.parent !== window && window.parent.frames.tele; if (!ecran) { setInterval(f, 1000 / 60); return; } const tour = () => { f(); (window.parent.frames.tele || ecran).requestAnimationFrame(tour); }; tour(); };
  if (mode !== 'silence' && mode !== 'refuse') bat(() => {
    const t = performance.now() / 1000;
    if (mode === 'joue' && joueAuJeu()) {
      const e = new DeviceMotionEvent('devicemotion'), f = mainRobot.force || 0;
      e.acceleration = { x: f + bruit() * 0.4, y: f * 0.3, z: 0.1 };
      window.faux.gestes++;
      window.dispatchEvent(e);
      oriente(mainRobot.q);
      return;
    }
    if (mode === 'joue') {
      const e = new DeviceMotionEvent('devicemotion'), v = main(performance.now()) * 16 * Math.sin(t * 2 * Math.PI * 3 + phase);
      e.acceleration = { x: v + (Math.random() - 0.5) * 0.3, y: v * 0.3, z: 0.1 };
      window.faux.gestes++;
      window.dispatchEvent(e);
      return;
    }
    // Une main fait environ 3 allers-retours par seconde, avec des pauses.
    const actif = window.faux.secoue && Math.sin(t * 1.3 + phase) > -0.4;
    const x = actif ? 24 * Math.sin(t * 2 * Math.PI * 3 + phase) : 0.1;
    const e = new DeviceMotionEvent('devicemotion');
    e.acceleration = { x, y: x * 0.3, z: 0.2 };
    window.faux.gestes++;
    window.dispatchEvent(e);
  });
  if (p.has('prenom')) {
    sessionStorage.setItem('zapette-prenom', p.get('prenom'));
    sessionStorage.setItem('zapette-pret', '1');
    addEventListener('load', () => setTimeout(() => document.getElementById('tenir').click(), 50));
  }
})();
