// Pour les jeux qui se jouent à deux quand on est plus nombreux.
// La file d'attente : le gagnant reste, le perdant repart au bout.
export class File {
  // manche : le nombre de points d'un duel, à deux puis à plusieurs. mot : ce qu'on compte.
  constructor(ids, { manche = [5, 3], mot = 'touche' } = {}) {
    this.manche = manche; this.mot = mot;
    this.file = ids.slice();
    this.total = ids.length < 3 ? 1 : ids.length <= 4 ? ids.length : ids.length - 1;
    this.joues = 0;
    this.victoires = new Map(ids.map(id => [id, 0]));
    this.touches = new Map(ids.map(id => [id, 0]));
    this.duo = [this.file.shift(), this.file.shift()];
  }
  get pourGagner() { return this.manche[this.victoires.size < 3 ? 0 : 1]; }
  // Rend vrai s'il reste un duel.
  suivant(gagnant, touches) {
    this.joues++;
    this.victoires.set(gagnant, this.victoires.get(gagnant) + 1);
    for (const [id, n] of touches) this.touches.set(id, this.touches.get(id) + n);
    if (this.joues >= this.total) return false;
    const perdant = this.duo[0] === gagnant ? 1 : 0;
    this.file.push(this.duo[perdant]);
    this.duo[perdant] = this.file.shift();
    return true;
  }
  scores() {
    return [...this.victoires].map(([id, v]) => {
      const n = this.touches.get(id), s = x => (x > 1 ? 's' : ''), points = `${n} ${this.mot}${this.mot === 'KO' ? '' : s(n)}`;
      return { id, points: Math.min(100, v * 12 + Math.min(11, n) + 1), texte: this.victoires.size < 3 ? points : `${v} victoire${s(v)}, ${points}` };
    });
  }
}
