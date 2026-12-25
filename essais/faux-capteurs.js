// Remplace les capteurs d'un téléphone : de vraies secousses calculées, 60 fois par seconde.
// ?simule=secoue | immobile | refuse | silence     &prenom=Zoé remplit le prénom et passe les écrans.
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
  if (mode !== 'silence' && mode !== 'refuse') setInterval(() => {
    const t = performance.now() / 1000;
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
