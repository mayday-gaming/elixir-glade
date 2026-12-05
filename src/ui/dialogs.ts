/** Intro / help, level-complete and charm-shop sheets. */
import type { EventBus } from '@/game/event-bus';
import type { GameEvents } from '@/game/events';
import type { Game } from '@/game/game';
import { powerById, POWERS } from '@/game/powers/powers';
import type { PowerId } from '@/game/types';
import type { Strings } from '@/i18n/it';
import { byId } from './dom';
import { PowerIcons } from './icons';
import { Modal } from './modal';

const WIN_DIALOG_DELAY_MS = 1500;

export class IntroDialog {
  private readonly modal = new Modal(byId('intro'));
  private readonly playButton = byId<HTMLButtonElement>('btn-play');

  constructor(strings: Strings, onPlay: () => void) {
    byId('intro-title').textContent = strings.title;
    byId('intro-text').textContent = strings.intro;
    byId('intro-powers').innerHTML = POWERS.map(
      (p) =>
        `<div class="pi"><span class="ic">${PowerIcons[p.id]}</span><span><b>${strings.powers[p.id].name}</b>${strings.powers[p.id].description}</span></div>`,
    ).join('');
    this.playButton.addEventListener('click', () => {
      this.modal.close();
      onPlay();
    });
  }

  open(label: string): void {
    this.playButton.textContent = label;
    this.modal.open(this.playButton);
  }
}

export class WinDialog {
  private readonly modal = new Modal(byId('win'));
  private readonly next = byId<HTMLButtonElement>('btn-next');

  constructor(game: Game, bus: EventBus<GameEvents>, strings: Strings) {
    byId('win-title').textContent = strings.winTitle;
    this.next.textContent = strings.next;
    this.next.addEventListener('click', () => {
      this.modal.close();
      void game.nextLevel();
    });
    bus.on('level:won', ({ level, reward, gift, pure }) => {
      setTimeout(() => {
        byId('win-name').textContent = level.name + (pure ? strings.winPure : '');
        byId('win-gain').textContent = `+${reward}`;
        byId('win-gift').innerHTML = gift
          ? strings.gift(strings.powers[gift].name)
          : pure
            ? strings.pureBonus
            : '';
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
