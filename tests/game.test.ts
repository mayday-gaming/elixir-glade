import { describe, expect, it } from 'vitest';
import type { PourResult } from '@/core/board';
import { LevelGenerator } from '@/core/level-generator';
import { solve } from '@/core/solver';
import { EventBus } from '@/game/event-bus';
import type { GameEvents } from '@/game/events';
import { Game } from '@/game/game';
import type { BoardPresenter } from '@/game/ports';
import { createDefaultSave, InMemoryProgressRepository } from '@/game/progress-repository';

class InstantPresenter implements BoardPresenter {
  async animatePour(_r: PourResult) {}
  async animateExit() {}
  isBusy() {
    return false;
  }
  isAnimating() {
    return false;
  }
}

const flush = () => new Promise((r) => setTimeout(r, 0));

function setup(level = 1) {
  const bus = new EventBus<GameEvents>();
  const save = createDefaultSave(42);
  save.level = level;
  const repository = new InMemoryProgressRepository(save);
  const events: string[] = [];
  (['level:won', 'vial:completed', 'vial:rejected', 'power:unavailable'] as const).forEach((e) =>
    bus.on(e, () => events.push(e)),
  );
  const game = new Game({ bus, repository, presenter: new InstantPresenter(), schedule: (fn) => fn() });
  game.start();
  return { game, bus, repository, events };
}

async function solveCurrentLevel(game: Game) {
  const { path } = solve(game.board.toColorStacks(), game.board.capacity, 300_000);
  for (const { from, to } of path) {
    game.tapVial(from);
    game.tapVial(to);
    await flush();
  }
}

describe('Game', () => {
  it('loads the saved level from the generator', () => {
    const { game } = setup(4);
    expect(game.level).toEqual(new LevelGenerator(42).generate(4));
  });

  it('wins a level by playing the solver path and rewards the player', async () => {
    const { game, events } = setup(1);
    const petals = game.economy.petals;
    await solveCurrentLevel(game);
    expect(events).toContain('level:won');
    expect(game.phase).toBe('won');
    expect(game.economy.petals).toBeGreaterThan(petals);
    await game.nextLevel();
    expect(game.level.index).toBe(2);
    expect(game.phase).toBe('playing');
  });

  it('rejects taps on empty vials', () => {
    const { game, events } = setup(1);
    const empty = game.level.vials.findIndex((v) => v.length === 0);
    game.tapVial(empty);
    expect(events).toContain('vial:rejected');
    expect(game.selection).toBe(-1);
  });

  it('undo restores the previous board and consumes a charge', async () => {
    const { game } = setup(1);
    const before = game.board.snapshot();
    const [move] = solve(game.board.toColorStacks(), game.board.capacity).path;
    game.tapVial(move!.from);
    game.tapVial(move!.to);
    await flush();
    const charges = game.economy.count('undo');
    game.usePower('undo');
    expect(game.board.snapshot()).toEqual(before);
    expect(game.economy.count('undo')).toBe(charges - 1);
  });

  it('opens the shop when a charm has no charges left', () => {
    const { game, events } = setup(1);
    while (game.economy.count('flask') > 0) game.economy.consume('flask');
    game.usePower('flask');
    expect(events).toContain('power:unavailable');
  });

  it('limits extra vials to two per level', () => {
    const { game } = setup(1);
    game.economy.grant('flask', 5);
    const size = game.board.size;
    game.usePower('flask');
    game.usePower('flask');
    game.usePower('flask');
    expect(game.board.size).toBe(size + 2);
  });

  it('resumes an in-progress level from the save', async () => {
    const { game, repository } = setup(1);
    const [move] = solve(game.board.toColorStacks(), game.board.capacity).path;
    game.tapVial(move!.from);
    game.tapVial(move!.to);
    await flush();
    const snapshot = game.board.snapshot();
    const resumed = new Game({ bus: new EventBus(), repository, presenter: new InstantPresenter() });
    resumed.start();
    expect(resumed.board.snapshot()).toEqual(snapshot);
    expect(resumed.canUndo).toBe(true);
  });
});
