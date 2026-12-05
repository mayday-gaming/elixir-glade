/** State pattern (table-driven): guards the game flow against impossible transitions. */
export class StateMachine<S extends string> {
  private current: S;

  constructor(
    initial: S,
    private readonly transitions: Readonly<Record<S, readonly S[]>>,
  ) {
    this.current = initial;
  }

  get state(): S {
    return this.current;
  }

  is(state: S): boolean {
    return this.current === state;
  }

  can(next: S): boolean {
    return this.transitions[this.current].includes(next);
  }

  transition(next: S): void {
    if (!this.can(next)) throw new Error(`Invalid transition ${this.current} → ${next}`);
    this.current = next;
  }
}

export type GamePhase = 'playing' | 'won' | 'leaving';

export const createGameFlow = (): StateMachine<GamePhase> =>
  new StateMachine<GamePhase>('playing', {
    playing: ['playing', 'won'],
    won: ['leaving'],
    leaving: ['playing'],
  });
