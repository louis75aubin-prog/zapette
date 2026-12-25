// Ce qui est commun aux deux bouts de la liaison directe.

export const REGLAGE = {
  // Un serveur STUN répond seulement « voici ton adresse vue d'Internet ». Rien du jeu n'y passe.
  iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }],
};

// Deux tuyaux : « controle » n'oublie rien ; « gestes » préfère perdre un mouvement plutôt que d'arriver en retard.
export function canaux(pc) {
  return {
    controle: pc.createDataChannel('controle', { negotiated: true, id: 0 }),
    gestes: pc.createDataChannel('gestes', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }),
  };
}

// On part avec les chemins trouvés en « delai » ms ; ceux qui arrivent après sont envoyés à part.
export function chemins(pc, delai, surRetardataire) {
  return new Promise(fini => {
    let parti = false;
    const pars = () => { if (!parti) { parti = true; fini(); } };
    pc.addEventListener('icecandidate', e => {
      if (!e.candidate) pars();
      else if (parti) surRetardataire(e.candidate.toJSON());
    });
    setTimeout(pars, delai);
  });
}

export function envoie(canal, objet) {
  if (canal.readyState !== 'open') return false;
  try { canal.send(JSON.stringify(objet)); return true; } catch (e) { return false; }
}

export function lit(texte) {
  try { return JSON.parse(texte); } catch (e) { return null; }
}
