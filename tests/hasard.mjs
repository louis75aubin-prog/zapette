// Un hasard qu'on peut rejouer : la même graine donne la même partie.
export function de(graine) {
  let g = (graine * 7919 + 1) % 2147483647;
  return () => (g = (g * 16807) % 2147483647) / 2147483647;
}
export const mediane = v => [...v].sort((a, b) => a - b)[v.length >> 1];
