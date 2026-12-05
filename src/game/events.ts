/** Every event the game publishes. Presentation layers subscribe; the domain never knows who listens. */
import type { Board, PourResult } from '@/core/board';
import type { ColorId, Level, Move } from '@/core/types';
import type { Stars } from '@/core/scoring';
import type { GameMode } from './level-source';
import type { Inventory, PowerId } from './types';

export type ResetEffect = 'undo' | 'restart' | 'swirl';

export interface GameEvents {
  'level:loaded': { level: Level; board: Board; mode: GameMode; resumed: boolean };
  'level:novelty': { kind: 'hidden' } | { kind: 'small' } | { kind: 'tall'; capacity: number };
  'level:won': {
    level: Level;
    mode: GameMode;
    reward: number;
    gift: PowerId | null;
    stars: Stars;
    /** Best rating ever obtained on this level, this one included. */
    best: Stars;
    moves: number;
    par: number;
    assisted: boolean;
  };
  'moves:changed': { moves: number; par: number };
  'level:exiting': Record<string, never>;
  'selection:changed': { index: number; previous: number };
  'vial:rejected': { index: number };
  'vial:completed': { index: number; color: ColorId; combo: number; bonus: number };
  'vial:added': { index: number };
  'pour:started': PourResult;
  'board:reset': { effect: ResetEffect; changed: number[] };
  'board:revealed': { positions: Array<[number, number]> };
  'hint:changed': { move: Move | null };
  'economy:changed': { petals: number; inventory: Readonly<Inventory> };
  'power:used': { id: PowerId };
  'power:unavailable': { id: PowerId };
  'power:purchased': { id: PowerId };
  notice: { message: string; duration?: number };
  stuck: Record<string, never>;
}
