// Le secret est dans le QR code, après le « # » : les navigateurs n'envoient jamais cette partie à un serveur.
// Il donne le nom de la salle et la clé qui chiffre la mise en relation. Les relais ne voient que du bruit.

const encodeur = new TextEncoder();
const decodeur = new TextDecoder();

export function alea(octets) {
  const o = crypto.getRandomValues(new Uint8Array(octets));
  return btoa(String.fromCharCode(...o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

export const nouveauSecret = () => alea(16);
export const secretValide = s => /^[\w-]{22}$/.test(s || '');

const empreinte = texte => crypto.subtle.digest('SHA-256', encodeur.encode(texte));

export async function ouvrirCoffre(secret) {
  const [salle, cle] = await Promise.all([empreinte('zapette salle ' + secret), empreinte('zapette clé ' + secret)]);
  const nom = Array.from(new Uint8Array(salle).slice(0, 12), o => o.toString(16).padStart(2, '0')).join('');
  const aes = await crypto.subtle.importKey('raw', cle, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const reglage = (iv, sujet) => ({ name: 'AES-GCM', iv, additionalData: encodeur.encode(sujet) });

  return {
    sujetEcran: `zapette/${nom}/ecran`,
    sujetManette: id => `zapette/${nom}/${id}`,

    async ferme(sujet, objet) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const chiffre = new Uint8Array(await crypto.subtle.encrypt(reglage(iv, sujet), aes, encodeur.encode(JSON.stringify(objet))));
      const sortie = new Uint8Array(12 + chiffre.length);
      sortie.set(iv);
      sortie.set(chiffre, 12);
      return sortie;
    },

    // Rend null si le message n'a pas été écrit avec notre QR code.
    async ouvre(sujet, octets) {
      try {
        const clair = await crypto.subtle.decrypt(reglage(octets.slice(0, 12), sujet), aes, octets.slice(12));
        return JSON.parse(decodeur.decode(clair));
      } catch (e) {
        return null;
      }
    },
  };
}
