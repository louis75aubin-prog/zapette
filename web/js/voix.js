// La voix : celle de l'appareil, en français. On n'accepte que les voix qui parlent sur place :
// certaines voix de Chrome envoient le texte à Google, et les prénoms ne doivent pas sortir de la pièce.

const synthese = typeof window !== 'undefined' ? window.speechSynthesis : null;
const FANTAISIE = /eddy|flo|grandma|grandpa|jacques|reed|rocko|sandy|shelley/i; // voix « déguisées » des Mac et iPhone
let voix = null, enCours = null, muette = false, ratees = 0;

function choisit() {
  const v = synthese.getVoices().filter(x => x.localService && /^fr/i.test(x.lang) && !FANTAISIE.test(x.name));
  const note = x => (/fr.FR/i.test(x.lang) ? 4 : 0) + (/premium|enhanced|améliorée|siri/i.test(x.name + x.voiceURI) ? 2 : 0) + (x.default ? 1 : 0);
  voix = v.sort((a, b) => note(b) - note(a))[0] || null;
}
if (synthese) {
  choisit();
  if (synthese.addEventListener) synthese.addEventListener('voiceschanged', choisit);
}

export const existe = () => !!voix;
export const nom = () => (voix ? voix.name : null);
export const tais = oui => { muette = oui; if (oui && synthese) synthese.cancel(); };

// À appeler pendant un toucher : les iPhone refusent de parler tant qu'on ne leur a pas demandé une première fois.
export function debloque() {
  if (!synthese) return;
  if (!voix) { ratees = 0; choisit(); }
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  synthese.speak(u);
}

// Dit un texte. auDebut est appelé une fois, quand la voix se fait vraiment entendre (ou tout de suite s'il n'y en a pas).
export function dis(texte, { debit = 1, hauteur = 1, auDebut } = {}) {
  let fait = false;
  const debut = () => { if (!fait) { fait = true; if (auDebut) auDebut(); } };
  if (!synthese || !voix || muette) { debut(); return; }
  const u = new SpeechSynthesisUtterance(texte);
  u.voice = voix;
  u.lang = voix.lang;
  u.rate = debit;
  u.pitch = hauteur;
  u.onstart = () => { ratees = 0; debut(); };
  u.onerror = debut;
  // Certains navigateurs annoncent une voix qui ne parle jamais, sans le dire : après deux silences, les sons la remplacent.
  setTimeout(() => {
    if (fait || synthese.speaking || synthese.pending) return;
    if (++ratees > 1) voix = null;
    debut();
  }, 900);
  enCours = u; // sans cette référence, Chrome peut oublier la phrase en route
  synthese.speak(u);
}

export function chut() { if (synthese && enCours) synthese.cancel(); }
