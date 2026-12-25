// Les textes posés sur l'image d'un jeu, et le départ : la règle, puis 3, 2, 1.
export function panneau(scene) {
  const el = document.createElement('div');
  el.className = 'panneau';
  el.innerHTML = '<p class="p-grand"></p><p class="p-phrase"></p><div class="p-coin verre" hidden><span></span></div>';
  scene.append(el);
  const [grand, phrase, coin] = el.children;
  let vuCoin = null;
  return {
    el,
    grand(texte, classe = '') {
      grand.textContent = texte;
      grand.className = 'p-grand ' + classe;
      if (!texte) return;
      void grand.offsetWidth; // relance l'animation
      grand.classList.add('surgit');
    },
    phrase(texte, classe = '') { phrase.textContent = texte; phrase.className = 'p-phrase ' + classe; },
    coin(texte) { if (texte === vuCoin) return; vuCoin = texte; coin.hidden = !texte; coin.firstChild.textContent = texte; },
  };
}

export const horloge = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const secondes = ms => (ms / 1000).toFixed(1).replace('.', ',') + ' s';
export const liste = noms => (noms.length < 2 ? noms.join('') : noms.slice(0, -1).join(', ') + ' et ' + noms[noms.length - 1]);

// Le compte à rebours. « regle » n'est dite que la première fois. Rend l'heure du départ et une fonction à appeler à chaque image.
export function depart(p, outils, regle, t, attente = 0) {
  const lecture = outils.rejoue || !regle ? 0 : 5200, a = t + attente + lecture + 3000;
  let dit = 4, lu = false;
  return {
    a,
    suit(maintenant) {
      if (dit < 0) return;
      const reste = a - maintenant;
      if (!lu && maintenant >= t + attente) { lu = true; if (lecture) { p.phrase(regle); outils.voix.dis(regle, { debit: 1.05 }); } }
      const n = Math.ceil(reste / 1000);
      if (reste > 3000 || n >= dit) return;
      dit = n;
      if (n > 0) { p.phrase(''); p.grand(String(n), 'compte'); outils.son.effet('bip'); } else {
        dit = -1;
        p.grand('Partez !', 'compte');
        outils.son.effet('partez');
        setTimeout(() => p.grand(''), 900);
      }
    },
  };
}

// Plus aucun téléphone depuis dix secondes : inutile de jouer dans le vide.
export const partis = (joueurs, t) => joueurs.length > 0 && joueurs.every(j => j.robot || (!j.present && t - j.partiA > 10000));
