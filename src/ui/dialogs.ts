/** Intro / help, level-complete and charm-shop sheets. */
import type { EventBus } from '@/game/event-bus';
import type { GameEvents } from '@/game/events';
import type { Game } from '@/game/game';
import { powerById, POWERS } from '@/game/powers/powers';
import type { PowerId } from '@/game/types';
import type { Strings } from '@/i18n/it';
import { byId } from './dom';
import { PowerIcons, UiIcons } from './icons';
import { Modal } from './modal';

const WIN_DIALOG_DELAY_MS = 1500;

/** Welcome sheet, also reachable from the help button. Offers the journey and the daily glade. */
export class IntroDialog {
  private readonly modal = new Modal(byId('intro'));
  private readonly playButton = byId<HTMLButtonElement>('btn-play');
  private readonly dailyButton = byId<HTMLButtonElement>('btn-daily');
  private readonly dailyNote = byId('daily-note');
  private firstOpen = true;

  constructor(
    private readonly game: Game,
    private readonly strings: Strings,
    onClose: () => void,
  ) {
    byId('intro-title').textContent = strings.title;
    byId('intro-text').textContent = strings.intro;
    byId('intro-powers').innerHTML = POWERS.map(
      (p) =>
        `<div class="pi"><span class="ic">${PowerIcons[p.id]}</span><span><b>${strings.powers[p.id].name}</b>${strings.powers[p.id].description}</span></div>`,
    ).join('');
    this.playButton.addEventListener('click', () => {
      this.modal.close();
      onClose();
    });
    this.dailyButton.addEventListener('click', () => {
      const switched = this.game.mode === 'daily' ? this.game.playJourney() : this.game.playDaily();
      if (switched) {
        this.modal.close();
        onClose();
      }
    });
  }

  open(): void {
    const { game, strings } = this;
    const inDaily = game.mode === 'daily';
    const daily = game.dailyStatus();
    if (this.firstOpen) {
      this.playButton.textContent = inDaily
        ? strings.dailyContinue
        : game.journeyLevel > 1
          ? strings.continueAt(game.journeyLevel)
          : strings.play;
    } else {
      this.playButton.textContent = strings.backToGame;
    }
    this.firstOpen = false;
    this.dailyButton.innerHTML = inDaily ? strings.backToJourney : `${UiIcons.calendar}${strings.dailyPlay}`;
    this.dailyNote.textContent = inDaily
      ? ''
      : daily.completed
        ? strings.dailyDone(daily.stars)
        : strings.dailyNote;
    this.modal.open(this.playButton);
  }
}

const starIcon = (filled: boolean, index: number) =>
  `<svg viewBox="0 0 24 24" class="${filled ? 'on' : ''}" style="--i:${index}" aria-hidden="true"><path d="M12 2.8l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 16.8l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>`;

export class WinDialog {
  private readonly modal = new Modal(byId('win'));
  private readonly next = byId<HTMLButtonElement>('btn-next');

  constructor(game: Game, bus: EventBus<GameEvents>, strings: Strings) {
    byId('win-title').textContent = strings.winTitle;
    this.next.addEventListener('click', () => {
      this.modal.close();
      void game.nextLevel();
    });
    bus.on('level:won', (e) => {
      setTimeout(() => {
        byId('win-name').textContent = e.level.name;
        const stars = byId('win-stars');
        stars.innerHTML = [0, 1, 2].map((i) => starIcon(i < e.stars, i)).join('');
        stars.setAttribute('aria-label', strings.starsLabel(e.stars));
        byId('win-moves').textContent =
          strings.winMoves(e.moves, e.par) + (e.best > e.stars ? ` · ${strings.bestStars(e.best)}` : '');
        const gain = byId('win-gain');
        gain.textContent = `+${e.reward}`;
        (gain.parentElement as HTMLElement).hidden = e.reward === 0;
        byId('win-gift').innerHTML = e.gift
          ? strings.gift(strings.powers[e.gift].name)
          : e.assisted && e.stars < 3
            ? strings.winAssisted
            : e.mode === 'daily'
              ? strings.dailyComeBack
              : '';
        this.next.textContent = e.mode === 'daily' ? strings.backToJourney : strings.next;
        this.modal.open(this.next);
      }, WIN_DIALOG_DELAY_MS);
    });
  }
}

export class ShopDialog {
  private readonly root = byId('shop');
  private readonly modal = new Modal(this.root);
  private readonly buy = byId<HTMLButtonElement>('shop-buy');
  private current: PowerId | null = null;

  constructor(
    private readonly game: Game,
    bus: EventBus<GameEvents>,
    private readonly strings: Strings,
  ) {
    this.root.dataset.dismissible = 'true';
    byId('shop-later').textContent = strings.shopLater;
    byId('shop-later').addEventListener('click', () => this.modal.close());
    this.buy.addEventListener('click', () => {
      if (this.current && this.game.buyPower(this.current)) this.modal.close();
    });
    bus.on('power:unavailable', ({ id }) => this.open(id));
  }

  private open(id: PowerId): void {
    const { strings, game } = this;
    const cost = powerById(id).cost;
    const affordable = game.economy.petals >= cost;
    this.current = id;
    byId('shop-icon').innerHTML = PowerIcons[id];
    byId('shop-name').textContent = strings.powers[id].name;
    byId('shop-desc').textContent = strings.powers[id].description;
    this.buy.textContent = strings.shopBuy(cost);
    this.buy.disabled = !affordable;
    byId('shop-note').textContent = affordable
      ? strings.shopBalance(game.economy.petals)
      : strings.shopShort(game.economy.petals);
    this.modal.open(affordable ? this.buy : byId('shop-later'));
  }
}
