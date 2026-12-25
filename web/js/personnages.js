// Les huit personnages : des touches de télécommande avec des yeux, des bras et des jambes.
// Chacun a sa couleur ET sa forme, pour qu'on se retrouve aussi quand on distingue mal les couleurs.

export const PERSONNAGES = [
  { nom: 'rond', couleur: '#F4F4EF', corps: '<circle cx="70" cy="70" r="42"/>' },
  { nom: 'carré', couleur: '#FFD21F', corps: '<rect x="31" y="31" width="78" height="78" rx="12"/>' },
  { nom: 'triangle', couleur: '#28C8E0', corps: '<path d="M70 26 116 108 24 108Z"/>' },
  { nom: 'croix', couleur: '#35C463', corps: '<path d="M52 27h36v25h25v36H88v22H52V88H27V52h25Z"/>' },
  { nom: 'losange', couleur: '#F06BB8', corps: '<path d="M70 20 118 69 70 114 22 69Z"/>' },
  { nom: 'hexagone', couleur: '#FF5A4A', corps: '<path d="M46 28h48l25 41-25 41H46L21 69Z"/>' },
  { nom: 'pilule', couleur: '#6C8CFF', corps: '<rect x="40" y="18" width="60" height="94" rx="30"/>' },
  { nom: 'étoile', couleur: '#FF8F1F', corps: '<path d="M70 18 85 50 120 54 94 78 101 112 70 95 39 112 46 78 20 54 55 50Z"/>' },
];

const YEUX = { triangle: 76, étoile: 66, croix: 66 };

export function dessine(place) {
  const p = PERSONNAGES[place];
  const y = YEUX[p.nom] || 62;
  return `<svg class="perso" viewBox="0 0 140 150" aria-hidden="true">
    <g class="jambes"><path d="M57 100v36h-9"/><path d="M83 100v36h9"/></g>
    <g class="bras gauche"><path d="M34 74 14 92"/></g>
    <g class="bras droit"><path d="M106 74 126 92"/></g>
    <g class="corps" fill="${p.couleur}">${p.corps}</g>
    <g class="yeux-ouverts"><circle class="oeil" cx="57" cy="${y}" r="10"/><circle class="oeil" cx="83" cy="${y}" r="10"/>
      <circle class="pupille" cx="59" cy="${y + 1}" r="4.5"/><circle class="pupille" cx="85" cy="${y + 1}" r="4.5"/>
      <path class="bouche" d="M62 ${y + 17}q8 8 16 0"/></g>
    <g class="yeux-fermes"><path d="M48 ${y}q9 7 18 0M74 ${y}q9 7 18 0M65 ${y + 18}h10"/></g>
  </svg>`;
}

// Anime un personnage dessiné. « vif » va de 0 (immobile) à 1 (secousse maximale), « cote » vaut -1 ou 1.
export function anime(svg, vif, cote) {
  const [gauche, droit] = svg.querySelectorAll('.bras');
  gauche.setAttribute('transform', `rotate(${vif * 95} 34 74)`);
  droit.setAttribute('transform', `rotate(${-vif * 95} 106 74)`);
  svg.style.transform = `rotate(${cote * vif * 9}deg) scale(${1 - vif * 0.06}, ${1 + vif * 0.1})`;
}
