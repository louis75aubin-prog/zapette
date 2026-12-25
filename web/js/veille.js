// Empêche l'écran de s'éteindre. Le système reprend ce droit dès qu'on change d'appli : on le redemande au retour.

let lance = false;

export function garderAllume(surEtat) {
  if (lance) return;
  lance = true;
  if (!('wakeLock' in navigator)) { if (surEtat) surEtat(false); return; }
  let verrou = null, enCours = false;
  const demande = async () => {
    if (enCours || (verrou && !verrou.released) || document.visibilityState !== 'visible') return;
    enCours = true;
    try {
      verrou = await navigator.wakeLock.request('screen');
      if (surEtat) surEtat(true);
    } catch (e) {
      if (surEtat) surEtat(false);
    }
    enCours = false;
  };
  demande();
  document.addEventListener('visibilitychange', demande);
  // Batterie faible ou refus passager : le prochain toucher retente.
  document.addEventListener('click', demande);
}
