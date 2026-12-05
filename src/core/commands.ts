/**
 * Command pattern for undoable board changes, implemented with Mementos:
 * each command captures the board before applying itself, so undo is exact
 * (hidden layers included) regardless of how complex the command is.
 */
import type { Board, BoardSnapshot, PourResult } from './board';
import type { ColorId } from './types';

export interface UndoableCommand {
  execute(): void;
  undo(): void;
  /** The state before execution, used for persistence. */
  readonly memento: BoardSnapshot;
}

abstract class SnapshotCommand implements UndoableCommand {
  private before: BoardSnapshot | null = null;

  constructor(protected readonly board: Board) {}

  execute(): void {
    this.before = this.board.snapshot();
    this.apply();
  }

  undo(): void {
    if (!this.before) throw new Error('Command was never executed');
    this.board.restore(this.before);
  }

  get memento(): BoardSnapshot {
    if (!this.before) throw new Error('Command was never executed');
    return this.before;
  }

  /** Lets the history rewrite stored states (e.g. when hidden layers become known). */
  rewriteMemento(fn: (snapshot: BoardSnapshot) => BoardSnapshot): void {
    if (this.before) this.before = fn(this.before);
  }

  protected abstract apply(): void;
}

export class PourCommand extends SnapshotCommand {
  private outcome: PourResult | null = null;

  constructor(
    board: Board,
    readonly from: number,
    readonly to: number,
  ) {
    super(board);
  }

  get result(): PourResult {
    if (!this.outcome) throw new Error('Pour not executed yet');
    return this.outcome;
  }

  protected apply(): void {
    this.outcome = this.board.pour(this.from, this.to);
  }
}

export class RearrangeCommand extends SnapshotCommand {
  constructor(
    board: Board,
    private readonly contents: ReadonlyMap<number, readonly ColorId[]>,
  ) {
    super(board);
  }

  protected apply(): void {
    this.contents.forEach((colors, index) => this.board.replaceColors(index, colors));
  }
}

/** A command rebuilt from a saved game: it can only be undone. */
export class RestoredCommand extends SnapshotCommand {
  constructor(board: Board, snapshot: BoardSnapshot) {
    super(board);
    // Recreate the "before" state without touching the board.
    this.execute();
    this.rewriteMemento(() => snapshot);
  }

  protected apply(): void {
    /* already applied in a previous session */
  }
}

/** Caretaker: a bounded stack of executed commands. */
export class CommandHistory {
  private readonly stack: SnapshotCommand[] = [];

  constructor(private readonly limit = 60) {}

  get size(): number {
    return this.stack.length;
  }

  push(command: SnapshotCommand): void {
    this.stack.push(command);
    if (this.stack.length > this.limit) this.stack.shift();
  }

  /** Undoes and discards the most recent command. Returns false when there is nothing to undo. */
  undo(): boolean {
    const command = this.stack.pop();
    if (!command) return false;
    command.undo();
    return true;
  }

  clear(): void {
    this.stack.length = 0;
  }

  rewriteAll(fn: (snapshot: BoardSnapshot) => BoardSnapshot): void {
    this.stack.forEach((c) => c.rewriteMemento(fn));
  }

  mementos(maxEntries = this.limit): BoardSnapshot[] {
    return this.stack.slice(-maxEntries).map((c) => c.memento);
  }
}

export type { SnapshotCommand };
