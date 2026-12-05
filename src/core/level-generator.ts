/**
 * Factory for levels. Generation is deterministic in (levelIndex, salt):
 * restarting a level replays the same deal, while every player (salt) gets their own path.
 * Every generated level is proven solvable by the solver before it is returned.
 */
import { hueShift } from './color';
import { type DifficultyCurve, type DifficultyProfile, ProgressiveDifficulty } from './difficulty';
import { levelName } from './level-names';
import { PALETTE } from './palette';
import { createRng, hash2, type Rng, shuffleInPlace } from './random';
import { isUniform, solve } from './solver';
import type { ColorStack, Layer, Level } from './types';

export const THEME_COUNT = 6;

export interface GeneratorOptions {
  readonly solverNodeLimit: number;
  readonly maxAttempts: number;
  /** After this many unsolvable deals in a row, one more empty vial is added. */
  readonly failuresBeforeExtraVial: number;
  readonly maxEmptyVials: number;
}

const DEFAULT_OPTIONS: GeneratorOptions = {
  solverNodeLimit: 22_000,
  maxAttempts: 400,
  failuresBeforeExtraVial: 14,
  maxEmptyVials: 4,
};

interface Candidate {
  readonly stacks: ColorStack[];
  readonly capacities: number[];
  readonly moves: number;
}

export class LevelGenerator {
  private readonly options: GeneratorOptions;

  constructor(
    private readonly salt: number,
    private readonly curve: DifficultyCurve = new ProgressiveDifficulty(),
    options: Partial<GeneratorOptions> = {},
  ) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  generate(index: number): Level {
    const seed = hash2(index, this.salt);
    const rng = createRng(seed);
    const profile = this.curve.profileFor(index, rng);
    const { colorCount, capacity } = profile;

    const palette = shuffleInPlace(PALETTE.slice(), rng)
      .slice(0, colorCount)
      .map((hex) => hueShift(hex, rng() * 12 - 6, rng() * 0.04 - 0.02));

    const best = this.pickDeal(rng, colorCount, capacity, profile);
    const vials: Layer[][] = best.stacks.map((stack) =>
      stack.map((color, k) => ({ color, hidden: k < stack.length - 1 && rng() < profile.hiddenRatio })),
    );

    return {
      index,
      seed,
      capacity,
      capacities: best.capacities,
      colorCount,
      palette,
      vials,
      hiddenRatio: profile.hiddenRatio,
      name: levelName(index, this.salt),
      themeIndex: (index * 5 + (this.salt % THEME_COUNT)) % THEME_COUNT,
      hueShift: rng() * 36 - 18,
      par: best.moves,
    };
  }

  private pickDeal(rng: Rng, colorCount: number, capacity: number, profile: DifficultyProfile): Candidate {
    const { solverNodeLimit, maxAttempts, failuresBeforeExtraVial, maxEmptyVials } = this.options;
    const spares = [...profile.spareCapacities];
    let failures = 0;
    let found = 0;
    let best: Candidate | null = null;

    for (let attempt = 0; attempt < maxAttempts && found < profile.candidateCount; attempt++) {
      const stacks = this.deal(rng, colorCount, capacity);
      if (!this.isInteresting(stacks, profile.maxAdjacentPairs)) continue;
      spares.forEach(() => stacks.push([]));
      const capacities = [...Array<number>(colorCount).fill(capacity), ...spares];

      const result = solve(stacks, capacity, solverNodeLimit, capacities);
      if (!result.solved) {
        // Too tight: after repeated failures, grant one more standard spare vial.
        if (++failures >= failuresBeforeExtraVial && spares.length < maxEmptyVials) {
          spares.push(capacity);
          failures = 0;
        }
        continue;
      }
      found++;
      const moves = result.path.length;
      const better = !best || (profile.preferHarder ? moves > best.moves : moves < best.moves);
      if (better) best = { stacks, capacities, moves };
    }

    // Practically unreachable; a sorted board is still a valid (trivial) level.
    return best ?? this.fallback(colorCount, capacity);
  }

  private deal(rng: Rng, colorCount: number, capacity: number): ColorStack[] {
    const pool: number[] = [];
    for (let c = 0; c < colorCount; c++) for (let k = 0; k < capacity; k++) pool.push(c);
    shuffleInPlace(pool, rng);
    return Array.from({ length: colorCount }, (_, b) => pool.slice(b * capacity, (b + 1) * capacity));
  }

  private isInteresting(stacks: readonly ColorStack[], maxPairs: number): boolean {
    let pairs = 0;
    for (const s of stacks) {
      if (isUniform(s)) return false;
      for (let k = 1; k < s.length; k++) if (s[k] === s[k - 1]) pairs++;
    }
    return pairs <= maxPairs;
  }

  private fallback(colorCount: number, capacity: number): Candidate {
    const stacks: ColorStack[] = Array.from({ length: colorCount }, (_, c) => Array(capacity).fill(c));
    stacks.push([], []);
    return { stacks, capacities: stacks.map(() => capacity), moves: 0 };
  }
}
