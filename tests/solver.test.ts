import { describe, expect, it } from 'vitest';
import { isSortedState, prefixUntilNextCompletion, solve, topRun } from '@/core/solver';

const apply = (stacks: number[][], capacity: number, moves: readonly { from: number; to: number }[]) => {
  const s = stacks.map((x) => x.slice());
  for (const { from, to } of moves) {
    const src = s[from]!;
    const dst = s[to]!;
    const c = src[src.length - 1];
    expect(dst.length === 0 || dst[dst.length - 1] === c).toBe(true);
    while (src.length && src[src.length - 1] === c && dst.length < capacity) dst.push(src.pop()!);
  }
  return s;
};

describe('solver', () => {
  it('measures the top run', () => {
    expect(topRun([0, 1, 1, 1])).toBe(3);
    expect(topRun([2])).toBe(1);
  });

  it('solves a small puzzle with a legal path', () => {
    const start = [[0, 1, 0, 1], [1, 0, 1, 0], [], []];
    const result = solve(start, 4);
    expect(result.solved).toBe(true);
    expect(isSortedState(apply(start, 4, result.path), 4)).toBe(true);
  });

  it('reports an already sorted board as solved with no moves', () => {
    expect(solve([[0, 0], [1, 1], []], 2)).toMatchObject({ solved: true, path: [] });
  });

  it('gives up when the node budget is exhausted', () => {
    const start = [
      [0, 1, 2, 3],
      [3, 2, 1, 0],
      [1, 3, 0, 2],
      [2, 0, 3, 1],
    ];
    expect(solve(start, 4, 5).solved).toBe(false);
  });

  it('cuts a path right after the next vial completes', () => {
    const start = [[0, 1], [1, 0], []];
    const { path } = solve(start, 2);
    const prefix = prefixUntilNextCompletion(start, 2, path);
    expect(prefix.length).toBeGreaterThan(0);
    expect(prefix.length).toBeLessThanOrEqual(path.length);
  });
});
