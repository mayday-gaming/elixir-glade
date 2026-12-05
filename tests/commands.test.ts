import { describe, expect, it } from 'vitest';
import { Board } from '@/core/board';
import { CommandHistory, PourCommand, RearrangeCommand, RestoredCommand } from '@/core/commands';

const L = (color: number, hidden = false) => ({ color, hidden });

describe('commands & history', () => {
  it('undoes a pour exactly, hidden layers included', () => {
    const board = new Board([[L(0, true), L(1)], []], 2);
    const before = board.snapshot();
    const history = new CommandHistory();
    const pour = new PourCommand(board, 0, 1);
    pour.execute();
    history.push(pour);
    expect(history.undo()).toBe(true);
    expect(board.snapshot()).toEqual(before);
    expect(history.undo()).toBe(false);
  });

  it('undoes a rearrangement', () => {
    const board = new Board(
      [
        [L(0), L(1)],
        [L(1), L(0)],
      ],
      2,
    );
    const before = board.snapshot();
    const cmd = new RearrangeCommand(board, new Map([[0, [1, 0]]]));
    cmd.execute();
    expect(board.layers(0).map((l) => l.color)).toEqual([1, 0]);
    cmd.undo();
    expect(board.snapshot()).toEqual(before);
  });

  it('keeps only the most recent commands', () => {
    const board = new Board([[L(0)], []], 2);
    const history = new CommandHistory(2);
    for (let i = 0; i < 5; i++) {
      const cmd = new PourCommand(board, i % 2, (i + 1) % 2);
      cmd.execute();
      history.push(cmd);
    }
    expect(history.size).toBe(2);
  });

  it('rebuilds undo steps from a saved game', () => {
    const board = new Board([[], [L(0)]], 1);
    const history = new CommandHistory();
    history.push(new RestoredCommand(board, [[L(0)], []]));
    history.undo();
    expect(board.layers(0)).toHaveLength(1);
  });
});
