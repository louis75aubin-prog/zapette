// Le téléphone et l'écran n'ont pas la même heure. On fait des allers-retours : si l'aller et le retour
// durent pareil, l'heure de l'écran au milieu du trajet donne l'écart. L'aller-retour le plus court est le plus fiable.

const GARDES = 30;

export class Horloge {
  constructor() { this.mesures = []; }

  // depart, retour : heures du téléphone. ecran : heure de l'écran à la réception.
  ajoute(depart, ecran, retour) {
    this.mesures.push({ allerRetour: retour - depart, ecart: ecran - (depart + retour) / 2 });
    if (this.mesures.length > GARDES) this.mesures.shift();
  }

  get meilleure() {
    return this.mesures.reduce((a, b) => (b.allerRetour < a.allerRetour ? b : a));
  }

  get prete() { return this.mesures.length >= 3; }

  // Convertit une heure du téléphone en heure de l'écran. L'erreur possible est la moitié du meilleur aller-retour.
  versEcran(t) { return this.prete ? t + this.meilleure.ecart : null; }
}
