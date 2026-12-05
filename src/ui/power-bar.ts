/** The six charm buttons with their charge counters (or price, when empty). */
import type { EventBus } from '@/game/event-bus';
import type { GameEvents } from '@/game/events';
import type { Game } from '@/game/game';
import { powerById, POWERS } from '@/game/powers/powers';
import type { PowerId } from '@/game/types';
import type { Strings } from '@/i18n/it';
import { byId, replayClass } from './dom';
import { PowerIcons, UiIcons } from './icons';

export class PowerBar {
  private readonly root = byId('powers');
  private readonly buttons = new Map<PowerId, { button: HTMLButtonElement; badge: HTMLElement }>();

  constructor(
    private readonly game: Game,
    bus: EventBus<GameEvents>,
    strings: Strings,
  ) {
    for (const power of POWERS) {
      const copy = strings.powers[power.id];
      const button = document.createElement('button');
      button.className = 'pw';
      button.type = 'button';
      button.setAttribute('aria-label', `${copy.name}: ${copy.description}`);
      button.innerHTML = `<span class="ic">${PowerIcons[power.id]}</span><span class="ct"></span><span class="lb">${copy.name}</span>`;
      button.addEventListener('click', () => game.usePower(power.id));
      this.root.append(button);
      this.buttons.set(power.id, { button, badge: button.querySelector('.ct') as HTMLElement });
    }

    const refresh = () => this.render();
    (
      [
        'level:loaded',
        'economy:changed',
        'board:reset',
        'board:revealed',
        'vial:added',
        'pour:started',
      ] as const
    ).forEach((e) => bus.on(e, refresh));
    bus.on('power:used', ({ id }) => this.pulse(id));
    bus.on('power:purchased', ({ id }) => this.pulse(id));
  }

  get top(): number {
    return this.root.getBoundingClientRect().top;
  }

  render(): void {
    const { game } = this;
    for (const [id, { button, badge }] of this.buttons) {
      const count = game.economy.count(id);
      if (count > 0) {
        badge.className = 'ct';
        badge.textContent = String(count);
      } else {
        badge.className = 'ct buy';
        badge.innerHTML = UiIcons.petal + powerById(id).cost;
      }
      const dim =
        (id === 'moon' && game.board.hiddenCount() === 0) ||
        (id === 'flask' && game.extraVialCount >= 2) ||
        (id === 'undo' && !game.canUndo);
      button.classList.toggle('dim', dim);
    }
  }

  private pulse(id: PowerId): void {
    const entry = this.buttons.get(id);
    if (entry) replayClass(entry.button, 'pulse');
    this.render();
  }
}
