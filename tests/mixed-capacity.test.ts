import { describe, expect, it } from 'vitest';
import { Board } from '@/core/board';
import { isSortedState, solve } from '@/core/solver';

const L = (color: number) => ({ color, hidden: false });

describe('vials of different sizes', () => {
  it('limits pours to the target vial capacity', () => {
    const board = new Board([[L(0), L(0), L(0)], []], 4, [4, 2]);
    expect(board.pourAmount(0, 1)).toBe(2);
    board.pour(0, 1);
    expect(board.layers(1)).toHaveLength(2);
    expect(board.canPour(0, 1)).toBe(false);
  });

  it('never counts a small vial as complete', () => {
    const board = new Board(
      [
        [L(0), L(0)],
        [L(0), L(0)],
      ],
      4,
      [2, 4],
    );
    expect(board.isComplete(0)).toBe(false);
    expect(board.isSolved()).toBe(false);
  });

  it('adds extra vials at the standard size', () => {
    const board = new Board([[L(0)]], 4, [2]);
    const index = board.addEmptyVial();
    expect(board.vialCapacity(index)).toBe(4);
  });

  it('solves puzzles that need the small vial as temporary storage', () => {
    const start = [[0, 1, 0, 1], [1, 0, 1, 0], [], []];
    const capacities = [4, 4, 4, 2];
    const { solved, path } = solve(start, 4, 100_000, capacities);
    expect(solved).toBe(true);

    const stacks = start.map((s) => s.slice());
    for (const { from, to } of path) {
      const src = stacks[from]!;
      const dst = stacks[to]!;
      const color = src[src.length - 1];
      while (src.length && src[src.length - 1] === color && dst.length < capacities[to]!)
        dst.push(src.pop()!);
      expect(dst.length).toBeLessThanOrEqual(capacities[to]!);
    }
    expect(isSortedState(stacks, 4)).toBe(true);
  });
});
