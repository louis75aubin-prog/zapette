// Délai entre le geste et l'image : on garde les dernières mesures et on en tire la médiane et le « 95 % sous… ».

const GARDEES = 600; // environ 10 secondes de gestes

export function centile(valeurs, p) {
  if (!valeurs.length) return null;
  const tri = [...valeurs].sort((a, b) => a - b);
  return tri[Math.min(tri.length - 1, Math.floor(p * tri.length))];
}

export class Delais {
  constructor() { this.trajets = []; this.totaux = []; }

  ajoute(trajet, total) {
    this.trajets.push(trajet);
    this.totaux.push(total);
    if (this.totaux.length > GARDEES) { this.totaux.shift(); this.trajets.shift(); }
  }

  resume() {
    return {
      mesures: this.totaux.length,
      mediane: centile(this.totaux, 0.5),
      p95: centile(this.totaux, 0.95),
      trajet: centile(this.trajets, 0.5),
    };
  }
}
