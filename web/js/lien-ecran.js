// Côté écran : répond aux téléphones et garde une liaison directe avec chacun.
import { Relais } from './relais.js';
import { REGLAGE, canaux, chemins, envoie, lit } from './webrtc.js';

const SILENCE_MS = 3000; // un téléphone relié parle au moins deux fois par seconde
const EN_COURS_MAX = 16; // au-delà, on ignore : c'est forcément autre chose que huit joueurs

export class LienEcran {
  // surMessage(id, message), surGeste(id, donnees, recuA), surDepart(id)
  constructor({ coffre, surMessage, surGeste, surDepart, surRelais }) {
    Object.assign(this, { coffre, surMessage, surGeste, surDepart });
    this.essais = new Map(); // une demande en cours par téléphone
    this.liens = new Map();  // une liaison ouverte par téléphone
    this.relais = new Relais({ coffre, sujet: coffre.sujetEcran, surOuverture: surRelais, surMessage: m => this.surRelais(m) });
  }

  demarre() {
    this.relais.ouvre();
    setInterval(() => {
      const t = performance.now();
      for (const l of [...this.liens.values()]) if (t - l.vu > SILENCE_MS) this.perd(l);
    }, 1000);
  }

  surRelais(m) {
    if (typeof m.j !== 'string' || typeof m.n !== 'string') return;
    const e = this.essais.get(m.j);
    const l = this.liens.get(m.j);
    if (l && l.n === m.n) return; // copie en retard d'une demande déjà aboutie
    if (m.t === 'offre') {
      // Le même message arrive par les trois relais, et le téléphone le répète : on ne répond de nouveau que si besoin.
      if (e && e.n === m.n) return this.repond(e);
      if (!e && this.essais.size >= EN_COURS_MAX) return;
      this.accepte(m);
    } else if (m.t === 'chemin' && e && e.n === m.n) {
      e.file = e.file.then(() => e.pc.addIceCandidate(m.c)).catch(() => {});
    }
  }

  accepte(m) {
    const ancien = this.essais.get(m.j);
    if (ancien) this.abandonne(ancien);
    const pc = new RTCPeerConnection(REGLAGE);
    const essai = { j: m.j, n: m.n, pc, texte: '', dernier: 0 };
    Object.assign(essai, canaux(pc));
    this.essais.set(m.j, essai);
    essai.limite = setTimeout(() => this.abandonne(essai), 15000);
    essai.controle.onopen = () => this.relie(essai);
    const prets = chemins(pc, 500, c => this.relais.publie(this.coffre.sujetManette(m.j), { t: 'chemin', n: m.n, c }));
    essai.file = (async () => {
      await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
      await pc.setLocalDescription(await pc.createAnswer());
      await prets;
      essai.texte = pc.localDescription.sdp;
      this.repond(essai);
    })().catch(() => this.abandonne(essai));
  }

  repond(essai) {
    const t = performance.now();
    if (!essai.texte || t - essai.dernier < 1000) return;
    essai.dernier = t;
    this.relais.publie(this.coffre.sujetManette(essai.j), { t: 'reponse', n: essai.n, sdp: essai.texte });
  }

  abandonne(essai) {
    clearTimeout(essai.limite);
    essai.controle.onopen = null;
    essai.pc.close();
    if (this.essais.get(essai.j) === essai) this.essais.delete(essai.j);
  }

  relie(lien) {
    clearTimeout(lien.limite);
    this.essais.delete(lien.j);
    const ancien = this.liens.get(lien.j);
    this.liens.set(lien.j, lien); // le téléphone revient : la nouvelle liaison remplace l'ancienne sans coupure visible
    if (ancien) this.coupe(ancien);
    lien.vu = performance.now();
    lien.controle.onmessage = e => {
      lien.vu = performance.now();
      const m = lit(e.data);
      if (!m) return;
      if (m.t === 'sonde') envoie(lien.controle, { t: 'echo', a: m.a, b: performance.now() });
      else this.surMessage(lien.j, m);
    };
    lien.gestes.onmessage = e => {
      const recuA = lien.vu = performance.now();
      const g = lit(e.data);
      if (g) this.surGeste(lien.j, g, recuA);
    };
    lien.controle.onclose = () => this.perd(lien);
    lien.pc.onconnectionstatechange = () => { if (lien.pc.connectionState === 'failed') this.perd(lien); };
  }

  coupe(lien) {
    lien.controle.onclose = lien.controle.onmessage = lien.gestes.onmessage = lien.pc.onconnectionstatechange = null;
    lien.pc.close();
  }

  perd(lien) {
    if (this.liens.get(lien.j) !== lien) return;
    this.liens.delete(lien.j);
    this.coupe(lien);
    this.surDepart(lien.j);
  }

  dis(id, objet) {
    const l = this.liens.get(id);
    return !!l && envoie(l.controle, objet);
  }
}
