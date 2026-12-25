// La table des huit places. Un joueur qui décroche garde sa place, sa couleur et son personnage.

export const PLACES = 8;
const LETTRES = 14;
const ABSENCE_MAX_MS = 120000;
const RELAIS_MS = 5000; // si le premier joueur décroche, un autre prend la main après ce délai
const COUPURE_MS = 15000; // une place n'est donnée à un autre qu'après ce délai : une petite coupure ne la fait pas perdre

export function nettoiePrenom(texte) {
  const propre = String(texte || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  return Array.from(propre).slice(0, LETTRES).join('').trim();
}

export class Table {
  constructor() { this.places = new Array(PLACES).fill(null); this.arrivees = 0; this.meneur = null; }

  joueur(id) { return this.places.find(j => j && j.id === id) || null; }
  get presents() { return this.places.filter(j => j && j.present).length; }

  // Rend le joueur assis, ou null si aucune place n'est libre.
  accueille(id, prenom, t) {
    this.range(t);
    let j = this.joueur(id);
    if (!j) {
      let place = this.places.indexOf(null);
      if (place < 0) {
        const partis = this.places.filter(x => !x.present && t - x.partiA > COUPURE_MS).sort((a, b) => a.partiA - b.partiA);
        if (!partis.length) return null;
        place = partis[0].place;
      }
      j = this.places[place] = { id, place, prenom: '', arrivee: this.arrivees++ };
    }
    j.prenom = nettoiePrenom(prenom) || 'Joueur ' + (j.place + 1);
    j.present = true;
    j.dernierNumero = -1;
    return j;
  }

  absent(id, t) {
    const j = this.joueur(id);
    if (j && j.present) { j.present = false; j.partiA = t; }
  }

  // Celui dont le téléphone commande le menu : le premier arrivé encore là. Il garde la main pendant une petite coupure.
  pilote(t) {
    const m = this.meneur && this.joueur(this.meneur);
    if (!m || (!m.present && t - m.partiA > RELAIS_MS)) {
      const la = this.places.filter(j => j && j.present).sort((a, b) => a.arrivee - b.arrivee)[0];
      if (la || !m) this.meneur = la ? la.id : null;
    }
    return this.meneur ? this.joueur(this.meneur) : null;
  }

  // Libère les places de ceux qui sont partis depuis longtemps.
  range(t) {
    this.places.forEach((j, i) => { if (j && !j.present && t - j.partiA > ABSENCE_MAX_MS) this.places[i] = null; });
  }
}
