import { describe, expect, it } from 'vitest';
import { LevelGenerator } from '@/core/level-generator';
import { solve } from '@/core/solver';
import { toColorStacks } from '@/core/types';

const generator = new LevelGenerator(123456);

describe('LevelGenerator', () => {
  it('is deterministic for the same level and salt', () => {
    expect(new LevelGenerator(5).generate(12)).toEqual(new LevelGenerator(5).generate(12));
  });

  it('gives different players different deals', () => {
    expect(toColorStacks(new LevelGenerator(1).generate(10).vials)).not.toEqual(
      toColorStacks(new LevelGenerator(2).generate(10).vials),
    );
  });

  it('only produces solvable levels with the right amount of liquid', () => {
    for (let index = 1; index <= 40; index++) {
      const level = generator.generate(index);
      const stacks = toColorStacks(level.vials);
      const counts = new Map<number, number>();
      stacks.flat().forEach((c) => counts.set(c, (counts.get(c) ?? 0) + 1));
      expect(counts.size).toBe(level.colorCount);
      counts.forEach((n) => expect(n).toBe(level.capacity));
      expect(level.capacities).toHaveLength(level.vials.length);
      expect(solve(stacks, level.capacity, 300_000, level.capacities).solved).toBe(true);
    }
  });

  it('never repeats a deal across consecutive levels', () => {
    const seen = new Set<string>();
    for (let index = 1; index <= 60; index++)
      seen.add(JSON.stringify(toColorStacks(generator.generate(index).vials)));
    expect(seen.size).toBe(60);
  });

  it('ramps difficulty up over time', () => {
    expect(generator.generate(1).colorCount).toBe(3);
    expect(generator.generate(40).colorCount).toBeGreaterThan(generator.generate(10).colorCount);
    expect(generator.generate(50).capacity).toBeGreaterThanOrEqual(5);
    expect(generator.generate(3).hiddenRatio).toBe(0);
    expect(generator.generate(20).hiddenRatio).toBeGreaterThan(0);
  });

  it('introduces smaller spare vials from level 10, always empty and solvable', () => {
    const mixed = Array.from({ length: 60 }, (_, i) => generator.generate(i + 1)).filter((l) =>
      l.capacities.some((c) => c < l.capacity),
    );
    expect(mixed.length).toBeGreaterThan(5);
    for (const level of mixed) {
      expect(level.index).toBeGreaterThanOrEqual(10);
      level.capacities.forEach((c, i) => {
        if (c < level.capacity) expect(level.vials[i]).toHaveLength(0);
      });
    }
  });

  it('keeps the top layer of every vial visible', () => {
    for (let index = 7; index <= 30; index++) {
      for (const vial of generator.generate(index).vials) {
        if (vial.length) expect(vial[vial.length - 1]!.hidden).toBe(false);
      }
    }
  });
});
