/**
 * Strategy for "where does the next level come from": the endless journey
 * (personal seed, growing difficulty) or the daily glade (same puzzle for everyone).
 */
import { LevelGenerator } from '@/core/level-generator';
import { hash2 } from '@/core/random';
import type { Level } from '@/core/types';

export type GameMode = 'journey' | 'daily';

export interface LevelSource {
  readonly mode: GameMode;
  /** Identifies the level for saves, e.g. `journey:12` or `daily:2026-12-05`. */
  readonly key: string;
  create(): Level;
}

export class JourneySource implements LevelSource {
  readonly mode = 'journey';

  constructor(
    private readonly generator: LevelGenerator,
    readonly index: number,
  ) {}

  get key(): string {
    return `journey:${this.index}`;
  }

  create(): Level {
    return this.generator.generate(this.index);
  }
}

const DAILY_SALT = 0x5eed;
/** Monday is gentle, Sunday is the hardest daily glade. */
const DAILY_BASE_DIFFICULTY = 16;
const DAILY_STEP_PER_WEEKDAY = 3;

export function dailySeed(date: string): number {
  return hash2(Number(date.replaceAll('-', '')), DAILY_SALT);
}

export function dailyDifficulty(date: string): number {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const mondayBased = (weekday + 6) % 7;
  return DAILY_BASE_DIFFICULTY + mondayBased * DAILY_STEP_PER_WEEKDAY;
}

/** Local calendar date as `YYYY-MM-DD`. */
export function localDateKey(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export class DailySource implements LevelSource {
  readonly mode = 'daily';

  constructor(
    readonly date: string,
    private readonly name: string,
  ) {}

  get key(): string {
    return `daily:${this.date}`;
  }

  create(): Level {
    // The seed depends only on the date, never on the player: everyone plays the same glade.
    const level = new LevelGenerator(dailySeed(this.date)).generate(dailyDifficulty(this.date));
    return { ...level, name: this.name };
  }
}
