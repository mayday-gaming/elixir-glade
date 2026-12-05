import { describe, expect, it } from 'vitest';
import { LevelGenerator } from '@/core/level-generator';
import { solve } from '@/core/solver';
import { toColorStacks } from '@/core/types';
import { DailySource, dailyDifficulty, JourneySource, localDateKey } from '@/game/level-source';

describe('level sources', () => {
  it('gives everyone the same daily glade for a date', () => {
    const a = new DailySource('2026-12-05', 'Radura del giorno').create();
    const b = new DailySource('2026-12-05', 'Radura del giorno').create();
    expect(a).toEqual(b);
    expect(a.name).toBe('Radura del giorno');
    expect(solve(toColorStacks(a.vials), a.capacity, 300_000, a.capacities).solved).toBe(true);
  });

  it('changes the daily glade every day', () => {
    const today = toColorStacks(new DailySource('2026-12-05', 'x').create().vials);
    const tomorrow = toColorStacks(new DailySource('2026-12-06', 'x').create().vials);
    expect(today).not.toEqual(tomorrow);
  });

  it('makes the daily glade harder through the week', () => {
    expect(dailyDifficulty('2026-11-30')).toBeLessThan(dailyDifficulty('2026-12-06')); // Monday < Sunday
  });

  it('keys journey levels by index', () => {
    const source = new JourneySource(new LevelGenerator(1), 7);
    expect(source.key).toBe('journey:7');
    expect(source.create().index).toBe(7);
  });

  it('formats local dates as YYYY-MM-DD', () => {
    expect(localDateKey(new Date(2026, 0, 3))).toBe('2026-01-03');
  });
});
