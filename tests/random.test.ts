import { describe, expect, it } from 'vitest';
import { createRng, hash2, shuffleInPlace } from '@/core/random';

describe('random', () => {
  it('is deterministic for a given seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    expect(Array.from({ length: 5 }, a)).toEqual(Array.from({ length: 5 }, b));
  });

  it('produces values in [0, 1)', () => {
    const rng = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('hashes different inputs to different values', () => {
    expect(hash2(1, 99)).not.toBe(hash2(2, 99));
    expect(hash2(1, 99)).not.toBe(hash2(1, 98));
  });

  it('shuffles without losing items', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    shuffleInPlace(items, createRng(3));
    expect([...items].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
