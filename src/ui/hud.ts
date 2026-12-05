/** Top bar: level number and name, petal counter, restart / help / sound buttons. */
import type { EventBus } from '@/game/event-bus';
import type { GameEvents } from '@/game/events';
import type { Game } from '@/game/game';
import type { Strings } from '@/i18n/it';
import { byId } from './dom';
import { UiIcons } from './icons';

export interface HudActions {
  restart(): void;
  help(): void;
  toggleSound(): boolean;
}

export class Hud {
  private readonly levelNumber = byId('level-number');
  private readonly levelMoves = byId('level-moves');
  private readonly levelName = byId('level-name');
  private readonly petals = byId('petals');
  private readonly soundButton = byId<HTMLButtonElement>('btn-sound');

  constructor(game: Game, bus: EventBus<GameEvents>, strings: Strings, actions: HudActions) {
    byId('btn-restart').addEventListener('click', () => actions.restart());
    byId('btn-help').addEventListener('click', () => actions.help());
    this.soundButton.addEventListener('click', () => this.renderSound(actions.toggleSound()));
    this.renderSound(game.soundOn);

    bus.on('level:loaded', ({ level, mode }) => {
      this.levelNumber.textContent =
        mode === 'daily' ? strings.dailyLabel(game.dailyStatus().date) : strings.levelLabel(level.index);
      this.levelName.textContent = level.name;
    });
    bus.on('moves:changed', ({ moves, par }) => {
      this.levelMoves.textContent = ` · ${strings.moves(moves, par)}`;
      this.levelMoves.setAttribute('aria-label', strings.movesLabel(moves, par));
      this.levelMoves.title = strings.movesLabel(moves, par);
    });
    bus.on('economy:changed', ({ petals }) => this.setPetals(petals));
  }

  setPetals(value: number): void {
    this.petals.textContent = String(value);
  }

  /** The header bottom, used to keep vials clear of it. */
  get bottom(): number {
    return byId('hud').getBoundingClientRect().bottom;
  }

  private renderSound(on: boolean): void {
    this.soundButton.innerHTML = on ? UiIcons.soundOn : UiIcons.soundOff;
    this.soundButton.setAttribute('aria-pressed', String(on));
  }
}
