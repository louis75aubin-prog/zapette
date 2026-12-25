// La mise en relation passe par trois relais publics à la fois, tenus par trois sociétés différentes.
// Le premier arrivé suffit : si l'un tombe, les autres prennent la suite sans qu'on s'en aperçoive.
import { connexion, abonnement, message, coucou, Lecteur, VEILLE_S } from './mqtt.js';
import { alea } from './coffre.js';

export const RELAIS = [
  { nom: 'shiftr.io', url: 'wss://public.cloud.shiftr.io/mqtt', compte: 'public' },
  { nom: 'HiveMQ', url: 'wss://broker.hivemq.com:8884/mqtt' },
  { nom: 'EMQX', url: 'wss://broker.emqx.io:8084/mqtt' },
];

const ATTENTE_MAX_MS = 30000;

export class Relais {
  // surOuverture : un relais de plus est prêt. surMessage : un message déchiffré.
  constructor({ coffre, sujet, surOuverture, surMessage }) {
    Object.assign(this, { coffre, sujet, surOuverture, surMessage });
    this.ouvert = false;
    this.lignes = RELAIS.map(r => ({ relais: r, ws: null, prete: false, echecs: 0, minuteur: 0 }));
  }

  get prets() { return this.lignes.filter(l => l.prete).length; }

  ouvre() {
    if (this.ouvert) return;
    this.ouvert = true;
    for (const l of this.lignes) { l.echecs = 0; this.branche(l); }
  }

  ferme() {
    this.ouvert = false;
    for (const l of this.lignes) this.debranche(l);
  }

  debranche(l) {
    clearTimeout(l.minuteur);
    clearInterval(l.veille);
    l.prete = false;
    const ws = l.ws;
    l.ws = null;
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null; ws.close(); }
  }

  branche(l) {
    this.debranche(l);
    let ws;
    try { ws = new WebSocket(l.relais.url, 'mqtt'); } catch (e) { return this.rebranche(l); }
    l.ws = ws;
    ws.binaryType = 'arraybuffer';
    l.minuteur = setTimeout(() => this.rebranche(l), 8000);
    ws.onopen = () => ws.send(connexion('zapette-' + alea(8), l.relais.compte));
    ws.onclose = () => this.rebranche(l);
    const lecteur = new Lecteur(p => {
      if (p.type === 'connecte') p.accepte ? ws.send(abonnement(this.sujet)) : this.rebranche(l);
      else if (p.type === 'abonne') {
        if (!p.accepte) return this.rebranche(l);
        clearTimeout(l.minuteur);
        l.prete = true;
        l.echecs = 0;
        l.veille = setInterval(() => ws.send(coucou()), VEILLE_S * 500);
        if (this.surOuverture) this.surOuverture();
      } else if (p.type === 'message') {
        this.coffre.ouvre(p.sujet, p.octets).then(objet => { if (objet && this.ouvert) this.surMessage(objet); });
      }
    });
    ws.onmessage = e => { if (l.ws === ws) lecteur.ajoute(new Uint8Array(e.data)); };
  }

  rebranche(l) {
    this.debranche(l);
    if (!this.ouvert) return;
    const attente = Math.min(ATTENTE_MAX_MS, 1000 * 2 ** l.echecs++);
    l.minuteur = setTimeout(() => this.branche(l), attente);
  }

  async publie(sujet, objet) {
    const octets = await this.coffre.ferme(sujet, objet);
    const paquet = message(sujet, octets);
    for (const l of this.lignes) if (l.prete) l.ws.send(paquet);
  }
}
