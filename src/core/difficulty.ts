/**
 * Strategy pattern: how hard level N is. Swap the curve to tune pacing
 * (or to build a "challenge" mode) without touching the generator.
 */
import { MAX_COLORS } from './palette';
import type { Rng } from './random';

export interface DifficultyProfile {
  readonly colorCount: number;
  readonly capacity: number;
  /** Probability that a non-top layer starts hidden. */
  readonly hiddenRatio: number;
  /** How many solvable deals to compare before picking one. */
  readonly candidateCount: number;
  /** Early levels pick the easiest candidate, later ones the hardest. */
  readonly preferHarder: boolean;
  /** Rejects deals with too many same-colour neighbours (they play too easily). */
  readonly maxAdjacentPairs: number;
}

export interface DifficultyCurve {
  profileFor(levelIndex: number, rng: Rng): DifficultyProfile;
}

export class ProgressiveDifficulty implements DifficultyCurve {
  profileFor(level: number, rng: Rng): DifficultyProfile {
    const colorCount = Math.min(MAX_COLORS, 3 + Math.floor((level - 1) / 3));

    let capacity = 4;
    if (level >= 14 && rng() < Math.min(0.8, (level - 10) / 36)) capacity = 5;
    if (level >= 45) capacity = Math.max(capacity, 5);
    if (level >= 55 && rng() < Math.min(0.5, (level - 50) / 90)) capacity = 6;

    return {
      colorCount,
      capacity,
      hiddenRatio: level < 7 ? 0 : Math.min(0.62, 0.14 + (level - 7) * 0.016),
      candidateCount: level < 6 ? 1 : Math.min(4, 1 + Math.floor(level / 8)),
      preferHarder: level >= 6,
      maxAdjacentPairs: level < 5 ? 3 : 2 + Math.floor(colorCount / 6),
    };
  }
}
