/** Each glade gets a poetic name; 37 is coprime with 256, so 256 consecutive levels never repeat a name. */
const PLACES = [
  'Radura',
  'Bosco',
  'Lago',
  'Giardino',
  'Valle',
  'Torre',
  'Fonte',
  'Prato',
  'Grotta',
  'Isola',
  'Sentiero',
  'Serra',
  'Ponte',
  'Cascata',
  'Collina',
  'Stagno',
] as const;

const EPITHETS = [
  'delle Lucciole',
  'dei Sussurri',
  'della Luna',
  'di Cristallo',
  'delle Fate',
  'del Muschio',
  'delle Stelle',
  'dei Sogni',
  'della Rugiada',
  "d'Argento",
  'delle Nebbie',
  'dei Gigli',
  'del Vento Lieve',
  'delle Campanule',
  "dell'Aurora",
  'dei Petali',
] as const;

export function levelName(levelIndex: number, salt: number): string {
  const idx = (Math.imul(levelIndex, 37) + (salt & 255)) & 255;
  return `${PLACES[idx >> 4]} ${EPITHETS[idx & 15]}`;
}
