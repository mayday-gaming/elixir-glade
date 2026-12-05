import { describe, expect, it } from 'vitest';
import { Board } from '@/core/board';
import type { Layer } from '@/core/types';

const L = (color: number, hidden = false): Layer => ({ color, hidden });

describe('Board', () => {
  it('moves the whole same-colour run, limited by free space', () => {
    const board = new Board([[L(0), L(1), L(1)], [L(1), L(1)], []], 3);
    expect(board.pourAmount(0, 1)).toBe(1);
    expect(board.pourAmount(0, 2)).toBe(2);
  });

  it('rejects pours onto a different colour, into full vials or from complete vials', () => {
    const board = new Board([[L(0)], [L(1)], [L(2), L(2)], [L(1), L(1)]], 2);
    expect(board.canPour(0, 1)).toBe(false);
    expect(board.canPour(1, 3)).toBe(false);
    expect(board.canPour(2, 0)).toBe(false);
  });

  it('reveals the layer uncovered by a pour', () => {
    const board = new Board([[L(0, true), L(1)], []], 2);
    const result = board.pour(0, 1);
    expect(result).toMatchObject({ amount: 1, color: 1, revealedBelow: true });
    expect(board.layers(0)[0]!.hidden).toBe(false);
  });

  it('carries hidden layers of the same colour along', () => {
    const board = new Board([[L(2), L(1, true), L(1)], []], 3);
    expect(board.pour(0, 1).amount).toBe(2);
    expect(board.layers(1).every((l) => !l.hidden)).toBe(true);
  });

  it('detects completion and the solved state', () => {
    const board = new Board([[L(0), L(0)], [L(1)], [L(1)]], 2);
    expect(board.isComplete(0)).toBe(true);
    expect(board.isSolved()).toBe(false);
    board.pour(1, 2);
    expect(board.isSolved()).toBe(true);
  });

  it('throws on illegal pours', () => {
    expect(() => new Board([[L(0)], [L(1)]], 2).pour(0, 1)).toThrow();
  });

  it('restores snapshots and keeps vials added later', () => {
    const board = new Board([[L(0), L(1)], []], 2);
    const snapshot = board.snapshot();
    board.pour(0, 1);
    board.addEmptyVial();
    board.restore(snapshot);
    expect(board.size).toBe(3);
    expect(board.layers(0)).toHaveLength(2);
  });

  it('reveals all hidden layers at once', () => {
    const board = new Board([[L(0, true), L(1, true), L(2)]], 3);
    expect(board.revealAll()).toEqual([
      [0, 0],
      [0, 1],
    ]);
    expect(board.hiddenCount()).toBe(0);
  });
});
