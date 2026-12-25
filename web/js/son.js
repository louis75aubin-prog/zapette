// Tous les sons, fabriqués sur place : aucun fichier à télécharger. Le même moteur sert à la télé et au téléphone.
// Les navigateurs n'autorisent le son qu'après un premier toucher : debloque() est à appeler à ce moment-là.

let ctx = null, sortie = null, orchestre = null, souffle = null;
let coupe = false, minuterie = 0;

export const pret = () => !!ctx && ctx.state === 'running';

export function debloque() {
  const Contexte = window.AudioContext || window.webkitAudioContext;
  if (!Contexte) return Promise.resolve(false);
  if (!ctx) {
    // Sur iPhone, sans cette ligne, le bouton « silence » du téléphone couperait aussi le jeu.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* ancien iPhone */ }
    ctx = new Contexte();
    const limite = ctx.createDynamicsCompressor(); // évite que huit sons ensemble saturent
    limite.connect(ctx.destination);
    sortie = ctx.createGain();
    sortie.gain.value = coupe ? 0 : 0.9;
    sortie.connect(limite);
    orchestre = ctx.createGain();
    orchestre.connect(sortie);
    souffle = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = souffle.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ctx.state === 'running' ? Promise.resolve(true) : ctx.resume().then(pret, () => false);
}

export function muet(oui) {
  coupe = oui;
  if (sortie) sortie.gain.value = oui ? 0 : 0.9;
}
export const estMuet = () => coupe;

// Une note qui glisse de f1 à f2 et s'éteint en « duree » secondes.
function note(t, f1, f2, duree, volume, forme = 'sine', vers = sortie) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = forme;
  o.frequency.setValueAtTime(f1, t);
  if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(f2, t + duree);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g).connect(vers);
  o.start(t);
  o.stop(t + duree + 0.02);
}

function chuintement(t, duree, volume, frequence, vers = sortie) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = souffle;
  f.type = 'bandpass';
  f.frequency.value = frequence;
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  s.connect(f).connect(g).connect(vers);
  s.start(t, Math.random() * 0.2, duree);
}

const EFFETS = {
  // Dans la main : un choc grave et court. Le petit haut-parleur le fait un peu sentir, faute de vibreur sur iPhone.
  tic(t) { note(t, 210, 95, 0.09, 0.9); chuintement(t, 0.03, 0.25, 2600); },
  touche(t) { note(t, 700, 700, 0.05, 0.2); },
  arrive(t) { note(t, 523, 523, 0.18, 0.35, 'triangle'); note(t + 0.09, 784, 784, 0.28, 0.35, 'triangle'); },
  depart(t) { note(t, 392, 392, 0.14, 0.4, 'triangle'); note(t + 0.12, 587, 587, 0.24, 0.4, 'triangle'); },
  stop(t) { note(t, 330, 110, 0.16, 0.7, 'square'); },
  un(t) { note(t, 523, 523, 0.4, 0.22, 'triangle'); },
  deux(t) { note(t, 659, 659, 0.4, 0.22, 'triangle'); },
  trois(t) { note(t, 784, 784, 0.4, 0.22, 'triangle'); },
  gong(t) { note(t, 196, 188, 1.1, 0.5); note(t, 311, 300, 0.7, 0.25); chuintement(t, 0.25, 0.3, 900); },
  pris(t) { note(t, 440, 70, 0.7, 0.5, 'sawtooth'); note(t + 0.02, 220, 55, 0.8, 0.6); },
  // Le ralenti : une bande qui freine, puis deux battements de cœur.
  ralenti(t) {
    note(t, 330, 42, 1.3, 0.35, 'sawtooth'); note(t, 165, 38, 1.5, 0.5);
    for (const d of [1.1, 1.35, 1.95, 2.2]) note(t + d, 78, 46, 0.2, 0.8);
  },
  retour(t) { note(t, 320, 1100, 0.32, 0.22); note(t + 0.3, 1100, 180, 0.42, 0.22); },
  bip(t) { note(t, 440, 440, 0.16, 0.4, 'triangle'); },
  partez(t) { note(t, 880, 880, 0.5, 0.45, 'triangle'); note(t, 440, 440, 0.4, 0.25); },
  etoile(t) { note(t, 988, 988, 0.08, 0.2, 'triangle'); note(t + 0.07, 1319, 1319, 0.2, 0.2, 'triangle'); },
  turbo(t) { note(t, 90, 420, 0.55, 0.3, 'sawtooth'); chuintement(t, 0.6, 0.35, 1400); },
  choc(t) { note(t, 150, 45, 0.24, 0.7); chuintement(t, 0.14, 0.5, 700); },
  glisse(t) { note(t, 900, 380, 0.45, 0.12, 'sawtooth'); chuintement(t, 0.4, 0.2, 2600); },
  onde(t) { note(t, 520, 60, 0.5, 0.5); note(t + 0.04, 700, 90, 0.5, 0.2, 'square'); },
  tour(t) { note(t, 659, 659, 0.1, 0.25, 'triangle'); note(t + 0.1, 988, 988, 0.22, 0.25, 'triangle'); },
  tir(t) { note(t, 1250, 180, 0.11, 0.22, 'square'); },
  pompe(t) { chuintement(t, 0.22, 0.9, 900); note(t, 190, 48, 0.2, 0.6); },
  lance(t) { note(t, 240, 620, 0.22, 0.2); },
  explosion(t) { chuintement(t, 0.48, 1, 320); note(t, 120, 30, 0.6, 0.9); chuintement(t + 0.02, 0.2, 0.5, 2200); },
  corde(t) { note(t, 330, 160, 0.16, 0.35, 'triangle'); chuintement(t, 0.12, 0.3, 3400); },
  lame(t) { chuintement(t, 0.2, 0.5, 3000); note(t, 1500, 500, 0.16, 0.08, 'sawtooth'); },
  acier(t) { for (const [f, v] of [[1870, 0.2], [2790, 0.14], [4130, 0.08]]) note(t, f, f * 0.985, 0.4, v, 'triangle'); chuintement(t, 0.05, 0.5, 5200); },
  parfaite(t) { for (const [f, v] of [[1397, 0.25], [2093, 0.2], [3136, 0.14]]) note(t, f, f, 0.9, v, 'triangle'); note(t, 98, 60, 0.6, 0.6); },
  abri(t) { note(t, 620, 480, 0.09, 0.18, 'square'); },
  impact(t) { note(t, 260, 70, 0.14, 0.5, 'square'); chuintement(t, 0.08, 0.4, 1500); },
  elimine(t) { chuintement(t, 0.4, 0.8, 500); [784, 587, 440, 294].forEach((f, i) => note(t + i * 0.06, f, f * 0.9, 0.14, 0.25, 'square')); },
  'touche-recue'(t) { note(t, 170, 50, 0.3, 0.9); chuintement(t, 0.1, 0.5, 700); },
  parade(t) { note(t, 240, 110, 0.12, 0.9); note(t, 1870, 1850, 0.25, 0.12, 'triangle'); },
  recharge(t) { note(t, 500, 500, 0.04, 0.16, 'square'); note(t + 0.08, 760, 760, 0.05, 0.16, 'square'); },
  vide(t) { note(t, 170, 150, 0.05, 0.2, 'square'); },
  // Le Casse
  alerte(t) { note(t, 880, 880, 0.09, 0.3, 'square'); note(t + 0.1, 1175, 1175, 0.16, 0.3, 'square'); },
  laser(t) { note(t, 2200, 320, 0.3, 0.25, 'sawtooth'); note(t, 95, 60, 0.35, 0.6); },
  coupe(t) { note(t, 620, 110, 0.18, 0.12, 'triangle'); },
  perceuse(t) { note(t, 128, 122, 0.42, 0.13, 'sawtooth'); chuintement(t, 0.4, 0.07, 2400); },
  'perceuse-forte'(t) { note(t, 235, 215, 0.42, 0.28, 'sawtooth'); note(t, 471, 440, 0.4, 0.12, 'square'); chuintement(t, 0.42, 0.25, 3600); },
  serrure(t) { note(t, 190, 120, 0.09, 0.6, 'square'); chuintement(t + 0.1, 0.05, 0.6, 2600); note(t + 0.16, 98, 62, 0.4, 0.8); },
  caisse(t) { note(t, 1568, 1568, 0.09, 0.25, 'triangle'); note(t + 0.08, 2093, 2093, 0.5, 0.3, 'triangle'); note(t + 0.08, 2637, 2637, 0.4, 0.14, 'triangle'); chuintement(t, 0.06, 0.3, 4800); },
  sirene(t) { for (let i = 0; i < 3; i++) { note(t + i * 0.5, 520, 940, 0.26, 0.3, 'sawtooth'); note(t + i * 0.5 + 0.25, 940, 520, 0.26, 0.3, 'sawtooth'); } },
  sabotage(t) { note(t, 311, 293, 0.5, 0.3, 'sawtooth'); note(t + 0.02, 220, 207, 0.6, 0.35, 'sawtooth'); note(t + 0.3, 110, 52, 0.7, 0.6); },
  sifflet(t) { for (let i = 0; i < 6; i++) note(t + i * 0.055, 2350 + (i % 2) * 260, 2350 + (i % 2) * 260, 0.06, 0.2, 'square'); },
  gagne(t) {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { note(t + i * 0.11, f, f, 0.34, 0.3, 'triangle'); note(t + i * 0.11, f / 2, f / 2, 0.3, 0.2); });
    for (let i = 0; i < 8; i++) chuintement(t + 0.8 + i * 0.06, 0.12, 0.16, 5200);
  },
};

export function effet(nom) {
  if (!pret() || coupe || !EFFETS[nom]) return;
  EFFETS[nom](ctx.currentTime);
}

// Les musiques : des ritournelles de quelques mesures, une par ambiance, jouées note à note un peu d'avance.
const AIRS = {
  cour: {
    basse: [131, 0, 196, 0, 110, 0, 165, 0, 87, 0, 131, 0, 98, 0, 147, 0],
    air: [659, 0, 784, 659, 523, 0, 659, 0, 698, 0, 880, 698, 587, 659, 587, 0, 659, 784, 1047, 0, 880, 0, 784, 659, 698, 659, 587, 523, 587, 0, 784, 0],
    formes: ['triangle', 'sine'],
  },
  course: {
    basse: [82, 82, 165, 82, 82, 165, 82, 98, 110, 110, 220, 110, 123, 123, 98, 98],
    air: [330, 0, 392, 0, 494, 0, 440, 392, 440, 0, 0, 392, 370, 0, 294, 0, 330, 0, 392, 0, 494, 0, 587, 494, 659, 0, 587, 494, 440, 392, 370, 0],
    formes: ['sawtooth', 'square'], volume: 0.5,
  },
  espace: {
    basse: [65, 0, 0, 65, 0, 0, 98, 0, 87, 0, 0, 87, 0, 0, 98, 0],
    air: [523, 659, 784, 1047, 784, 659, 523, 659, 587, 698, 880, 1175, 880, 698, 587, 698, 494, 587, 784, 988, 784, 587, 494, 587, 523, 659, 880, 1047, 880, 659, 523, 0],
    formes: ['triangle', 'triangle'], volume: 0.7,
  },
  neon: {
    basse: [55, 0, 55, 110, 0, 55, 0, 110, 65, 0, 65, 131, 0, 49, 0, 98],
    air: [440, 0, 0, 523, 0, 0, 659, 0, 587, 0, 523, 0, 440, 0, 392, 0, 440, 0, 0, 659, 0, 0, 784, 0, 659, 0, 587, 0, 523, 0, 392, 0],
    formes: ['sawtooth', 'square'], volume: 0.5,
  },
  // Un pas de loup : une basse qui marche, et presque rien au-dessus.
  casse: {
    basse: [110, 0, 131, 0, 147, 0, 156, 0, 165, 0, 156, 0, 147, 0, 123, 0],
    air: [0, 0, 440, 0, 0, 523, 0, 0, 0, 0, 0, 622, 587, 0, 0, 0, 0, 0, 440, 0, 0, 523, 0, 0, 0, 659, 0, 0, 415, 0, 0, 0],
    formes: ['triangle', 'square'], volume: 0.8,
  },
  duel: {
    basse: [73, 0, 0, 73, 0, 0, 0, 110, 73, 0, 0, 98, 0, 0, 110, 0],
    air: [294, 0, 0, 0, 349, 0, 440, 0, 0, 0, 392, 0, 0, 0, 0, 0, 294, 0, 0, 0, 262, 0, 349, 0, 0, 0, 294, 0, 0, 0, 0, 0],
    formes: ['triangle', 'triangle'], volume: 0.8,
  },
};

export function musique(tempo, ambiance = 'cour') {
  const { basse: BASSE, air: AIR, formes, volume = 1 } = AIRS[ambiance];
  silence();
  if (!pret()) return;
  const pas = 60 / tempo / 2;
  let n = 0, quand = ctx.currentTime + 0.05;
  const joue = orchestre = ctx.createGain(); // une sortie neuve à chaque fois : couper l'ancienne la fait taire pour de bon
  joue.gain.value = 0.55;
  joue.connect(sortie);
  const avance = () => {
    if (quand < ctx.currentTime) quand = ctx.currentTime + 0.02; // onglet ralenti : on ne rattrape pas les notes perdues
    while (quand < ctx.currentTime + 0.25) {
      const b = BASSE[n % 16], a = AIR[n % 32];
      if (b) note(quand, b, b, pas * 1.7, 0.5 * volume, formes[0], joue);
      if (a) { note(quand, a, a, 0.26, 0.34 * volume * (formes[1] === 'square' ? 0.5 : 1), formes[1], joue); note(quand, a * 4, a * 4, 0.05, 0.05, 'sine', joue); }
      chuintement(quand, n % 4 === 2 ? 0.09 : 0.03, n % 4 === 2 ? 0.22 : 0.1, n % 4 === 2 ? 1900 : 7000, joue);
      quand += pas;
      n++;
    }
  };
  avance();
  minuterie = setInterval(avance, 60);
}

// Arrêt net, en 5 millièmes de seconde : le silence est le signal.
export function silence() {
  clearInterval(minuterie);
  if (!ctx || !orchestre) return;
  const t = ctx.currentTime, ancien = orchestre;
  ancien.gain.setValueAtTime(ancien.gain.value, t);
  ancien.gain.linearRampToValueAtTime(0, t + 0.005);
  setTimeout(() => ancien.disconnect(), 500);
  orchestre = null;
}
