// Les huit personnages : des touches de télécommande avec des yeux, des bras et des jambes.
// Chacun a sa couleur ET sa forme, pour qu'on se retrouve aussi quand on distingue mal les couleurs.

export const PERSONNAGES = [
  { nom: 'rond', couleur: '#0A84FF', ombre: '#0059B8', corps: '<circle cx="70" cy="70" r="40"/>' },
  { nom: 'carré', couleur: '#FFCC00', ombre: '#B98900', corps: '<rect x="34" y="34" width="72" height="72" rx="10"/>' },
  { nom: 'triangle', couleur: '#FF453A', ombre: '#B3221A', corps: '<path d="M70 28 112 105 28 105Z"/>' },
  { nom: 'croix', couleur: '#34C759', ombre: '#1B8037', corps: '<path d="M54 30h32v24h24v32H86v21H54V86H30V54h24Z"/>' },
  { nom: 'losange', couleur: '#FF7AB8', ombre: '#C23F7F', corps: '<path d="M70 24 114 69 70 110 26 69Z"/>' },
  { nom: 'hexagone', couleur: '#FF9230', ombre: '#B85A07', corps: '<path d="M48 32h44l23 37-23 37H48L25 69Z"/>' },
  { nom: 'pilule', couleur: '#9A6BFF', ombre: '#5E35C4', corps: '<rect x="42" y="20" width="56" height="90" rx="28"/>' },
  { nom: 'étoile', couleur: '#1CC8D8', ombre: '#0A8391', corps: '<path d="M70 22 84 52 116 56 92 79 98 109 70 94 42 109 48 79 24 56 56 52Z"/>' },
];

const YEUX = { triangle: 78, étoile: 68, croix: 68 };

export function dessine(place) {
  const p = PERSONNAGES[place];
  const y = YEUX[p.nom] || 62;
  return `<svg class="perso" viewBox="0 0 140 150" aria-hidden="true">
    <g class="membres" stroke="${p.ombre}"><path class="jambe" d="M57 98v39h-8"/><path class="jambe" d="M83 98v39h8"/>
      <path class="bras" d="M36 74 15 92"/><path class="bras" d="M104 74 125 92"/></g>
    <g class="corps" fill="${p.couleur}" stroke="${p.couleur}">${p.corps}</g>
    <g class="yeux-ouverts"><circle class="oeil" cx="57" cy="${y}" r="11"/><circle class="oeil" cx="83" cy="${y}" r="11"/>
      <circle class="pupille" cx="59" cy="${y + 1}" r="5.5"/><circle class="pupille" cx="85" cy="${y + 1}" r="5.5"/>
      <path class="bouche" d="M62 ${y + 18}q8 8 16 0"/><circle class="oh" cx="70" cy="${y + 21}" r="6"/></g>
    <g class="yeux-fermes"><path d="M48 ${y}q9 7 18 0M74 ${y}q9 7 18 0M65 ${y + 18}h10"/></g>
  </svg>`;
}

// Anime un personnage dessiné. « vif » va de 0 (immobile) à 1 (secousse maximale), « cote » vaut -1 ou 1.
// « pas » fait marcher les jambes : c'est le chemin parcouru.
export function anime(svg, vif, cote, pas = 0) {
  const [gauche, droit] = svg.querySelectorAll('.bras'), [jg, jd] = svg.querySelectorAll('.jambe');
  gauche.setAttribute('transform', `rotate(${vif * 95} 36 74)`);
  droit.setAttribute('transform', `rotate(${-vif * 95} 104 74)`);
  const foulee = Math.sin(pas) * 26 * Math.min(1, vif * 1.6);
  jg.setAttribute('transform', `rotate(${foulee} 57 98)`);
  jd.setAttribute('transform', `rotate(${-foulee} 83 98)`);
  svg.style.transform = `rotate(${cote * vif * 8}deg) scale(${1 - vif * 0.06}, ${1 + vif * 0.1})`;
}
