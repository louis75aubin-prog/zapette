// Côté téléphone : trouve l'écran, garde la liaison, et recommence tout seul si elle casse.
import { Relais } from './relais.js';
import { Horloge } from './horloge.js';
import { REGLAGE, canaux, chemins, envoie, lit } from './webrtc.js';
import { alea } from './coffre.js';

const BATTEMENT_MS = 500;
const SILENCE_MS = 2500;   // sans réponse de l'écran pendant ce temps, on recommence
const ESSAI_MS = 9000;     // durée maximale d'un essai de liaison
const RAPPEL_MS = 2000;    // l'offre est répétée tant que l'écran n'a pas répondu

// États : 'cherche', 'relie', 'coupe', et trois pannes expliquées au joueur :
// 'horsligne' (aucun relais joignable), 'muet' (l'écran ne répond pas), 'isole' (il répond, mais pas de chemin direct).
export class LienManette {
  constructor({ coffre, id, surEtat, surMessage, surLiaison }) {
    Object.assign(this, { coffre, id, surEtat, surMessage, surLiaison });
    this.etat = '';
    this.horloge = new Horloge();
    this.essai = null;
    this.lien = null;
    this.dejaRelie = false;
    this.panne = '';
    this.relais = new Relais({
      coffre, sujet: coffre.sujetManette(id),
      surOuverture: () => this.offre(),
      surMessage: m => this.surRelais(m),
    });
  }

  demarre() {
    this.actif = true;
    this.battement = setInterval(() => this.bat(), BATTEMENT_MS);
    this.surRetour = () => { if (document.visibilityState === 'visible') this.reveille(); };
    document.addEventListener('visibilitychange', this.surRetour);
    window.addEventListener('pageshow', this.surRetour);
    window.addEventListener('online', this.surRetour);
    this.tente();
  }

  // Au retour d'un écran éteint ou d'un appel, la liaison est souvent morte : on ne lui laisse qu'une seconde.
  reveille() {
    if (!this.actif) return;
    if (this.lien) { this.lien.vu = performance.now() - SILENCE_MS + 1000; this.bat(); }
    else this.tente();
  }

  change(etat) {
    if (etat === this.etat) return;
    this.etat = etat;
    this.surEtat(etat);
  }

  async tente() {
    this.oublie();
    this.change(this.panne || (this.dejaRelie ? 'coupe' : 'cherche'));
    const pc = new RTCPeerConnection(REGLAGE);
    const essai = this.essai = { n: alea(6), pc, texte: '', repondu: false, file: Promise.resolve() };
    essai.limite = setTimeout(() => {
      this.panne = essai.repondu ? 'isole' : this.relais.prets ? 'muet' : 'horsligne';
      this.tente();
    }, ESSAI_MS);
    Object.assign(essai, canaux(pc));
    essai.controle.onopen = () => this.relie(essai);
    const prets = chemins(pc, 500, c => this.relais.publie(this.coffre.sujetEcran, { t: 'chemin', j: this.id, n: essai.n, c }));
    this.relais.ouvre();
    await pc.setLocalDescription(await pc.createOffer());
    await prets;
    if (this.essai !== essai) return;
    essai.texte = pc.localDescription.sdp;
    this.offre();
    essai.rappel = setInterval(() => this.offre(), RAPPEL_MS);
  }

  offre() {
    const e = this.essai;
    if (e && e.texte && !e.repondu) this.relais.publie(this.coffre.sujetEcran, { t: 'offre', j: this.id, n: e.n, sdp: e.texte });
  }

  surRelais(m) {
    const e = this.essai;
    if (!e || m.n !== e.n) return;
    if (m.t === 'reponse' && !e.repondu) {
      e.repondu = true;
      e.file = e.file.then(() => e.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp })).catch(() => {});
    } else if (m.t === 'chemin') {
      e.file = e.file.then(() => e.pc.addIceCandidate(m.c)).catch(() => {});
    }
  }

  relie(essai) {
    if (this.essai !== essai) return;
    clearTimeout(essai.limite);
    clearInterval(essai.rappel);
    this.essai = null;
    this.lien = essai;
    essai.vu = performance.now();
    this.dejaRelie = true;
    this.panne = '';
    this.horloge = new Horloge();
    this.relais.ferme(); // la liaison est directe : les relais ne servent plus
    essai.controle.onmessage = e => this.surControle(lit(e.data));
    essai.controle.onclose = () => { if (this.lien === essai) this.tente(); };
    this.surLiaison();
    this.change('relie');
    for (let i = 0; i < 4; i++) setTimeout(() => this.sonde(), i * 60);
  }

  surControle(m) {
    if (!m || !this.lien) return;
    this.lien.vu = performance.now();
    if (m.t === 'echo') this.horloge.ajoute(m.a, m.b, performance.now());
    else this.surMessage(m);
  }

  sonde() { if (this.lien) envoie(this.lien.controle, { t: 'sonde', a: performance.now() }); }

  bat() {
    if (!this.lien) return;
    if (performance.now() - this.lien.vu > SILENCE_MS) return this.tente();
    this.sonde();
  }

  dis(objet) { return !!this.lien && envoie(this.lien.controle, objet); }

  geste(donnees) {
    const l = this.lien;
    // Si le tuyau est bouché, mieux vaut sauter un geste que de faire la queue.
    if (l && l.gestes.bufferedAmount < 2000) envoie(l.gestes, donnees);
  }

  oublie() {
    for (const e of [this.essai, this.lien]) {
      if (!e) continue;
      clearTimeout(e.limite);
      clearInterval(e.rappel);
      e.controle.onopen = e.controle.onclose = null;
      e.pc.close();
    }
    this.essai = this.lien = null;
  }

  arrete() {
    this.actif = false;
    clearInterval(this.battement);
    document.removeEventListener('visibilitychange', this.surRetour);
    window.removeEventListener('pageshow', this.surRetour);
    window.removeEventListener('online', this.surRetour);
    this.oublie();
    this.relais.ferme();
  }
}
