/**
 * Ports (hexagonal architecture): what the game needs from the outside world.
 * The canvas renderer implements `BoardPresenter`; tests use an instant fake.
 */
import type { PourResult } from '@/core/board';

export interface BoardPresenter {
  /** Resolves once the pour animation has fully settled. */
  animatePour(result: PourResult): Promise<void>;
  /** Resolves once the current level has faded out. */
  animateExit(): Promise<void>;
  isBusy(vialIndex: number): boolean;
  isAnimating(): boolean;
}

export type Scheduler = (callback: () => void, delayMs: number) => void;
