/** Petals (the soft currency) and the charm inventory. */
import type { EventBus } from './event-bus';
import type { GameEvents } from './events';
import { type Inventory, type PowerId, POWER_IDS } from './types';

export class Economy {
  private inventory: Inventory;

  constructor(
    private petalCount: number,
    inventory: Readonly<Inventory>,
    private readonly bus: EventBus<GameEvents>,
  ) {
    this.inventory = { ...inventory };
  }

  get petals(): number {
    return this.petalCount;
  }

  count(id: PowerId): number {
    return this.inventory[id];
  }

  snapshot(): Inventory {
    return { ...this.inventory };
  }

  consume(id: PowerId): boolean {
    if (this.inventory[id] <= 0) return false;
    this.inventory[id]--;
    this.changed();
    return true;
  }

  grant(id: PowerId, amount = 1): void {
    this.inventory[id] += amount;
    this.changed();
  }

  addPetals(amount: number): void {
    this.petalCount += amount;
    this.changed();
  }

  /** Spends petals to obtain one charge. Returns false if the player cannot afford it. */
  purchase(id: PowerId, cost: number): boolean {
    if (this.petalCount < cost) return false;
    this.petalCount -= cost;
    this.inventory[id]++;
    this.changed();
    return true;
  }

  static sanitize(
    raw: Partial<Record<string, unknown>> | undefined,
    fallback: Readonly<Inventory>,
  ): Inventory {
    const result = { ...fallback };
    for (const id of POWER_IDS) {
      const v = raw?.[id];
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) result[id] = Math.floor(v);
    }
    return result;
  }

  private changed(): void {
    this.bus.emit('economy:changed', { petals: this.petalCount, inventory: this.snapshot() });
  }
}
