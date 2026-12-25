// Le strict nécessaire de MQTT 3.1.1, le langage des relais : se connecter, s'abonner, publier, rester éveillé.

const encodeur = new TextEncoder();
const decodeur = new TextDecoder();

function chaine(s) {
  const octets = encodeur.encode(s);
  return [octets.length >> 8, octets.length & 255, ...octets];
}

function paquet(type, corps) {
  const taille = [];
  let reste = corps.length;
  do {
    let octet = reste % 128;
    reste = Math.floor(reste / 128);
    if (reste) octet |= 128;
    taille.push(octet);
  } while (reste);
  const sortie = new Uint8Array(1 + taille.length + corps.length);
  sortie[0] = type;
  sortie.set(taille, 1);
  sortie.set(corps, 1 + taille.length);
  return sortie;
}

export const VEILLE_S = 60;

export function connexion(client, compte) {
  const drapeaux = compte ? 0xc2 : 0x02; // « session propre » : le relais ne garde rien pour nous
  const corps = [...chaine('MQTT'), 4, drapeaux, 0, VEILLE_S, ...chaine(client)];
  if (compte) corps.push(...chaine(compte), ...chaine(compte));
  return paquet(0x10, corps);
}

export const abonnement = sujet => paquet(0x82, [0, 1, ...chaine(sujet), 0]);

export function message(sujet, octets) {
  const entete = chaine(sujet);
  const corps = new Uint8Array(entete.length + octets.length);
  corps.set(entete);
  corps.set(octets, entete.length);
  return paquet(0x30, corps); // jamais « retenu » : le relais oublie dès que c'est livré
}

export const coucou = () => paquet(0xc0, []);

// Les paquets arrivent parfois collés ou coupés : le lecteur les remet d'aplomb.
export class Lecteur {
  constructor(surPaquet) {
    this.surPaquet = surPaquet;
    this.tampon = new Uint8Array(0);
  }

  ajoute(octets) {
    const t = new Uint8Array(this.tampon.length + octets.length);
    t.set(this.tampon);
    t.set(octets, this.tampon.length);
    let debut = 0;
    for (;;) {
      let taille = 0, facteur = 1, i = debut + 1, complet = false;
      while (i < t.length && i < debut + 5) {
        taille += (t[i] & 127) * facteur;
        facteur *= 128;
        if (!(t[i++] & 128)) { complet = true; break; }
      }
      if (!complet || i + taille > t.length) break;
      this.surPaquet(lire(t[debut], t.subarray(i, i + taille)));
      debut = i + taille;
    }
    this.tampon = t.slice(debut);
  }
}

function lire(entete, corps) {
  const type = entete >> 4;
  if (type === 2) return { type: 'connecte', accepte: corps[1] === 0 };
  if (type === 9) return { type: 'abonne', accepte: corps[2] !== 128 };
  if (type === 3) {
    const n = (corps[0] << 8) | corps[1];
    const saut = entete & 6 ? 2 : 0;
    return { type: 'message', sujet: decodeur.decode(corps.subarray(2, 2 + n)), octets: corps.slice(2 + n + saut) };
  }
  return { type: 'autre' };
}
