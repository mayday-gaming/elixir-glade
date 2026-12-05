/** Star rating: optional goals that reward efficient play without ever punishing slow play. */

export type Stars = 1 | 2 | 3;

/** Within this many moves over par (plus a small slack) the player still earns two stars. */
const TWO_STAR_RATIO = 1.35;
const TWO_STAR_SLACK = 2;

export function twoStarLimit(par: number): number {
  return Math.ceil(par * TWO_STAR_RATIO) + TWO_STAR_SLACK;
}

/**
 * @param assisted true when a charm did part of the work (hint, extra vial, shuffle, fairy spell):
 *   the level still counts, but at most two stars are awarded.
 */
export function starsFor(moves: number, par: number, assisted: boolean): Stars {
  const earned: Stars = moves <= par ? 3 : moves <= twoStarLimit(par) ? 2 : 1;
  return assisted ? (Math.min(earned, 2) as Stars) : earned;
}
