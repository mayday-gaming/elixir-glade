/**
 * Strategy pattern: every charm is an interchangeable `Power`.
 * Powers only talk to the game through `PowerContext`, so they are easy to add and to test.
 */
import type { Board } from '@/core/board';
import type { ColorId, Move } from '@/core/types';
import type { PowerId } from '../types';

export interface PowerContext {
  readonly board: Board;
  readonly extraVials: number;
  readonly undoAvailable: boolean;
  /** True while a pour is animating or an auto-play is running. */
  isBusy(): boolean;
  undo(): void;
  addExtraVial(): void;
  showHint(move: Move): void;
  revealHidden(): void;
  rearrange(contents: ReadonlyMap<number, readonly ColorId[]>): void;
  autoPlay(moves: readonly Move[]): void;
  notify(message: string): void;
  random(): number;
}

export interface Power {
  readonly id: PowerId;
  /** Price in petals when the player has no charge left. */
  readonly cost: number;
  /** Whether the power may run while pours are animating. */
  readonly allowedWhileBusy: boolean;
  /** Returns true if the power took effect (and a charge must be consumed). */
  activate(ctx: PowerContext): boolean;
}
