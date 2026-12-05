/**
 * The Board aggregate owns the vials and enforces every pouring rule.
 * All mutations go through it, so the rules live in exactly one place.
 */
import { type ColorId, type Layer, type Vial, cloneVials, toColorStacks, type ColorStack } from './types';

export interface PourResult {
  readonly from: number;
  readonly to: number;
  /** Layers moved. */
  readonly amount: number;
  readonly color: ColorId;
  /** True when the pour uncovered a hidden layer in the source vial. */
  readonly revealedBelow: boolean;
}

/** Memento: an opaque deep copy of the board contents. */
export type BoardSnapshot = readonly (readonly Layer[])[];

export class Board {
  private vials: Vial[];
  private readonly sizes: number[];

  /**
   * @param capacity layers of each colour, also the size of a standard vial
   * @param capacities size of each vial (spares may be smaller); defaults to `capacity`
   */
  constructor(
    vials: readonly (readonly Layer[])[],
    readonly capacity: number,
    capacities?: readonly number[],
  ) {
    this.vials = cloneVials(vials);
    this.sizes = this.vials.map((_, i) => capacities?.[i] ?? capacity);
  }

  get size(): number {
    return this.vials.length;
  }

  /** How many layers vial `index` can hold. */
  vialCapacity(index: number): number {
    return this.sizes[index] ?? this.capacity;
  }

  get capacities(): readonly number[] {
    return this.sizes;
  }

  layers(index: number): readonly Readonly<Layer>[] {
    return this.vials[index] ?? [];
  }

  topColor(index: number): ColorId | undefined {
    const vial = this.layers(index);
    return vial[vial.length - 1]?.color;
  }

  isComplete(index: number): boolean {
    const vial = this.layers(index);
    return vial.length === this.capacity && vial.every((l) => l.color === vial[0]?.color);
  }

  isSolved(): boolean {
    return this.vials.every((v, i) => v.length === 0 || this.isComplete(i));
  }

  /** How many layers a pour from → to would move; 0 when the move is illegal. */
  pourAmount(from: number, to: number): number {
    const src = this.vials[from];
    const dst = this.vials[to];
    if (from === to || !src || !dst || !src.length || dst.length >= this.vialCapacity(to)) return 0;
    if (this.isComplete(from)) return 0;
    const top = src[src.length - 1] as Layer;
    if (top.hidden) return 0;
    if (dst.length && (dst[dst.length - 1] as Layer).color !== top.color) return 0;
    // Same-colour layers travel together, including hidden ones (it is the same liquid).
    let run = 0;
    for (let k = src.length - 1; k >= 0 && (src[k] as Layer).color === top.color; k--) run++;
    return Math.min(run, this.vialCapacity(to) - dst.length);
  }

  canPour(from: number, to: number): boolean {
    return this.pourAmount(from, to) > 0;
  }

  hasAnyMove(): boolean {
    for (let i = 0; i < this.size; i++)
      for (let j = 0; j < this.size; j++) if (this.canPour(i, j)) return true;
    return false;
  }

  pour(from: number, to: number): PourResult {
    const amount = this.pourAmount(from, to);
    if (!amount) throw new Error(`Illegal pour ${from} → ${to}`);
    const src = this.vials[from] as Vial;
    const dst = this.vials[to] as Vial;
    const color = (src[src.length - 1] as Layer).color;
    for (let q = 0; q < amount; q++) {
      const layer = src.pop() as Layer;
      layer.hidden = false;
      dst.push(layer);
    }
    const newTop = src[src.length - 1];
    const revealedBelow = !!newTop?.hidden;
    if (newTop) newTop.hidden = false;
    return { from, to, amount, color, revealedBelow };
  }

  addEmptyVial(capacity = this.capacity): number {
    this.vials.push([]);
    this.sizes.push(capacity);
    return this.vials.length - 1;
  }

  hiddenCount(): number {
    return this.vials.reduce((n, v) => n + v.filter((l) => l.hidden).length, 0);
  }

  /** Reveals every hidden layer; returns their [vial, layer] positions. */
  revealAll(): Array<[number, number]> {
    const positions: Array<[number, number]> = [];
    this.vials.forEach((vial, i) =>
      vial.forEach((layer, k) => {
        if (layer.hidden) {
          layer.hidden = false;
          positions.push([i, k]);
        }
      }),
    );
    return positions;
  }

  /** Replaces a vial's contents (all revealed). Used by the shuffle power. */
  replaceColors(index: number, colors: readonly ColorId[]): void {
    if (index < 0 || index >= this.size) throw new RangeError(`No vial ${index}`);
    if (colors.length > this.vialCapacity(index)) throw new RangeError('Too many layers');
    this.vials[index] = colors.map((color) => ({ color, hidden: false }));
  }

  completedIndices(): number[] {
    return this.vials.map((_, i) => i).filter((i) => this.isComplete(i));
  }

  toColorStacks(): ColorStack[] {
    return toColorStacks(this.vials);
  }

  snapshot(): BoardSnapshot {
    return cloneVials(this.vials);
  }

  /** Restores a snapshot. Vials added after the snapshot was taken are kept, empty. */
  restore(snapshot: BoardSnapshot): void {
    const restored = cloneVials(snapshot);
    while (restored.length < this.vials.length) restored.push([]);
    this.vials = restored;
  }
}
