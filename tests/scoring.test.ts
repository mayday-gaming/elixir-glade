import { describe, expect, it } from 'vitest';
import { starsFor, twoStarLimit } from '@/core/scoring';

describe('starsFor', () => {
  it('gives three stars at or under par', () => {
    expect(starsFor(10, 12, false)).toBe(3);
    expect(starsFor(12, 12, false)).toBe(3);
  });

  it('gives two stars within the tolerance and one beyond it', () => {
    expect(starsFor(13, 12, false)).toBe(2);
    expect(starsFor(twoStarLimit(12), 12, false)).toBe(2);
    expect(starsFor(twoStarLimit(12) + 1, 12, false)).toBe(1);
  });

  it('caps assisted wins at two stars', () => {
    expect(starsFor(5, 12, true)).toBe(2);
    expect(starsFor(99, 12, true)).toBe(1);
  });
});
