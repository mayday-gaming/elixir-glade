import { shuffleInPlace } from '@/core/random';
import { isUniform, prefixUntilNextCompletion, solve } from '@/core/solver';
import type { ColorId } from '@/core/types';
import type { PowerId } from '../types';
import { PowerMessages as Msg } from './messages';
import type { Power, PowerContext } from './power';

const HINT_NODE_LIMIT = 150_000;
const SHUFFLE_NODE_LIMIT = 30_000;
const SHUFFLE_ATTEMPTS = 40;
export const MAX_EXTRA_VIALS = 2;

export class UndoPower implements Power {
  readonly id = 'undo';
  readonly cost = 5;
  readonly allowedWhileBusy = false;

  activate(ctx: PowerContext): boolean {
    if (!ctx.undoAvailable) {
      ctx.notify(Msg.nothingToUndo);
      return false;
    }
    ctx.undo();
    return true;
  }
}

export class ExtraVialPower implements Power {
  readonly id = 'flask';
  readonly cost = 25;
  readonly allowedWhileBusy = true;

  activate(ctx: PowerContext): boolean {
    if (ctx.extraVials >= MAX_EXTRA_VIALS) {
      ctx.notify(Msg.maxExtraVials);
      return false;
    }
    ctx.addExtraVial();
    return true;
  }
}

export class FireflyHintPower implements Power {
  readonly id = 'hint';
  readonly cost = 10;
  readonly allowedWhileBusy = false;

  activate(ctx: PowerContext): boolean {
    const { solved, path } = solve(
      ctx.board.toColorStacks(),
      ctx.board.capacity,
      HINT_NODE_LIMIT,
      ctx.board.capacities,
    );
    const first = path[0];
    if (!solved || !first) {
      ctx.notify(Msg.fireflyConfused);
      return false;
    }
    ctx.showHint(first);
    return true;
  }
}

export class MoonRevealPower implements Power {
  readonly id = 'moon';
  readonly cost = 15;
  readonly allowedWhileBusy = true;

  activate(ctx: PowerContext): boolean {
    if (!ctx.board.hiddenCount()) {
      ctx.notify(Msg.nothingHidden);
      return false;
    }
    ctx.revealHidden();
    return true;
  }
}

export class VortexShufflePower implements Power {
  readonly id = 'swirl';
  readonly cost = 20;
  readonly allowedWhileBusy = false;

  activate(ctx: PowerContext): boolean {
    const { board } = ctx;
    const unsorted = Array.from({ length: board.size }, (_, i) => i).filter(
      (i) => board.layers(i).length > 0 && !board.isComplete(i),
    );
    if (unsorted.length < 2) {
      ctx.notify(Msg.alreadySorted);
      return false;
    }
    const pool = unsorted.flatMap((i) => board.layers(i).map((l) => l.color));
    const rng = () => ctx.random();

    for (let attempt = 0; attempt < SHUFFLE_ATTEMPTS; attempt++) {
      shuffleInPlace(pool, rng);
      const stacks = board.toColorStacks();
      const contents = new Map<number, ColorId[]>();
      let offset = 0;
      for (const i of unsorted) {
        const next = pool.slice(offset, offset + board.layers(i).length);
        offset += next.length;
        stacks[i] = next;
        contents.set(i, next);
      }
      // Never hand out a finished vial for free, and never create a dead end.
      if (unsorted.some((i) => stacks[i]?.length === board.capacity && isUniform(stacks[i] ?? []))) continue;
      if (!solve(stacks, board.capacity, SHUFFLE_NODE_LIMIT, board.capacities).solved) continue;
      ctx.rearrange(contents);
      return true;
    }
    ctx.notify(Msg.vortexFailed);
    return false;
  }
}

export class FairySpellPower implements Power {
  readonly id = 'magic';
  readonly cost = 30;
  readonly allowedWhileBusy = false;

  activate(ctx: PowerContext): boolean {
    const stacks = ctx.board.toColorStacks();
    const { solved, path } = solve(stacks, ctx.board.capacity, HINT_NODE_LIMIT, ctx.board.capacities);
    if (!solved || !path.length) {
      ctx.notify(Msg.fairyLost);
      return false;
    }
    ctx.autoPlay(prefixUntilNextCompletion(stacks, ctx.board.capacity, path, ctx.board.capacities));
    return true;
  }
}

/** Registry, in the order the charms appear in the UI. */
export const POWERS: readonly Power[] = [
  new UndoPower(),
  new ExtraVialPower(),
  new FireflyHintPower(),
  new MoonRevealPower(),
  new VortexShufflePower(),
  new FairySpellPower(),
];

export function powerById(id: PowerId): Power {
  const power = POWERS.find((p) => p.id === id);
  if (!power) throw new Error(`Unknown power ${id}`);
  return power;
}
