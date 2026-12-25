// Remplace les capteurs d'un téléphone : de vraies secousses calculées, 60 fois par seconde.
// ?simule=secoue | joue | immobile | refuse | silence     &prenom=Zoé remplit le prénom et passe les écrans.
// « joue » secoue quand le téléphone le demande et s'arrête comme une main : &reaction=300 (ms), &rate=0.2 (part d'oublis).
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
  if (mode !== 'silence' && mode !== 'refuse') setInterval(() => {
    const t = performance.now() / 1000;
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
  }, 1000 / 60);
  if (p.has('prenom')) {
    sessionStorage.setItem('zapette-prenom', p.get('prenom'));
    sessionStorage.setItem('zapette-pret', '1');
    addEventListener('load', () => setTimeout(() => document.getElementById('tenir').click(), 50));
  }
})();
