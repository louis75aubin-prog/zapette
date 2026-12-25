// Les gardes : leur ronde, leur lampe, et ce qui les attire.
import { champ, suit, voit, degage, salleDe } from './murs.js';

export const LAMPE = { portee: 25, demi: 0.5 };
const ALLURE = { ronde: 7.5, cherche: 11.5, chasse: 15 };
const tourne = (a, b, pas) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return a + Math.max(-pas, Math.min(pas, d)); };

export class Garde {
  // ronde : [{ x, y, pause }], parcourue en boucle.
  constructor(plan, i, ronde) {
    this.plan = plan; this.i = i; this.ronde = ronde;
    this.x = ronde[0].x; this.y = ronde[0].y; this.a = 0;
    this.etape = 0; this.pause = ronde[0].pause; this.etat = 'ronde'; this.but = null; this.regarde = 0; this.vite = 1;
    this.champs = [];
    this.retours = []; // les mêmes chemins, depuis une salle qui était fermée au départ
  }

  // Va voir ce qui se passe là-bas.
  attire(x, y, etat = 'cherche') {
    if (this.etat === 'chasse' && etat !== 'chasse') return;
    if (this.but && this.etat === etat && Math.hypot(this.but.x - x, this.but.y - y) < 3) { this.regarde = 0; return; }
    this.etat = etat; this.but = { x, y, champ: champ(this.plan, x, y) }; this.regarde = 0;
    if (suit(this.plan, this.but.champ, this.x, this.y).reste === Infinity) { this.etat = 'ronde'; this.but = null; } // derrière une porte blindée : il laisse tomber
  }

  voit(x, y, portes, noires = null) {
    const dx = x - this.x, dy = y - this.y, d = Math.hypot(dx, dy);
    if (d > LAMPE.portee) return false;
    if (d > 3) { let e = Math.abs(Math.atan2(dy, dx) - this.a) % (2 * Math.PI); if (e > Math.PI) e = 2 * Math.PI - e; if (e > LAMPE.demi) return false; }
    if (noires && noires.size && (noires.has(salleDe(this.plan, x, y)) || noires.has(salleDe(this.plan, this.x, this.y)))) return false;
    return voit(this.plan, this.x, this.y, x, y, portes);
  }

  avance(s) {
    const ici = this.ronde[this.etape];
    let vers = null;
    if (this.etat === 'ronde') {
      if (this.pause > 0) { // il s'arrête et balaie la salle de sa lampe
        this.pause -= s;
        this.a = tourne(this.a, ici.angle + Math.sin(this.pause * 1.9) * 1.1, 2.4 * s);
        if (this.pause <= 0) this.etape = (this.etape + 1) % this.ronde.length;
        return;
      }
      if (!this.champs[this.etape]) this.champs[this.etape] = champ(this.plan, ici.x, ici.y);
      vers = suit(this.plan, this.champs[this.etape], this.x, this.y);
      if (vers.reste === Infinity) { // entré par une porte percée après coup : son chemin d'origine ne sait pas en sortir
        if (!this.retours[this.etape]) this.retours[this.etape] = champ(this.plan, ici.x, ici.y);
        vers = suit(this.plan, this.retours[this.etape], this.x, this.y);
      }
      if (Math.hypot(ici.x - this.x, ici.y - this.y) < 1.2) { this.pause = ici.pause; if (!this.pause) this.etape = (this.etape + 1) % this.ronde.length; return; }
    } else {
      vers = suit(this.plan, this.but.champ, this.x, this.y);
      if (vers.reste < 3 || this.regarde > 0) {
        this.regarde += s;
        this.a += Math.sin(this.regarde * 2.6) * 3 * s;
        if (this.regarde > 2.4) { this.etat = 'ronde'; this.but = null; this.pause = 0; }
        return;
      }
    }
    const v = ALLURE[this.etat] * this.vite * s, angle = Math.atan2(vers.y, vers.x);
    this.a = tourne(this.a, angle, 4.2 * s);
    // Il ralentit pour prendre un virage : sa lampe tourne avant lui.
    let e = Math.abs(angle - this.a) % (2 * Math.PI); if (e > Math.PI) e = 2 * Math.PI - e;
    const k = e > 1.2 ? 0.25 : 1;
    this.x += vers.x * v * k; this.y += vers.y * v * k;
    degage(this.plan, this, 1.6);
  }
}
