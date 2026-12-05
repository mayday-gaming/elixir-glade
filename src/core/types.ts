/** Core domain types. Pure data: no behaviour, no DOM. */

/** Index into a level's palette. */
export type ColorId = number;

/** One unit of liquid inside a vial. Hidden layers are revealed once they reach the top. */
export interface Layer {
  color: ColorId;
  hidden: boolean;
}

/** Layers from bottom (index 0) to top. */
export type Vial = Layer[];

/** A vial reduced to its colours, used by the solver. */
export type ColorStack = ColorId[];

export interface Move {
  readonly from: number;
  readonly to: number;
}

export interface Level {
  /** 1-based level number. */
  readonly index: number;
  readonly seed: number;
  /** Layers of each colour, which is also the capacity of a standard vial. */
  readonly capacity: number;
  /** Capacity of each vial: spare vials can be smaller than the standard ones. */
  readonly capacities: readonly number[];
  readonly colorCount: number;
  /** Hex colour per ColorId. */
  readonly palette: readonly string[];
  readonly vials: readonly (readonly Layer[])[];
  readonly hiddenRatio: number;
  readonly name: string;
  readonly themeIndex: number;
  readonly hueShift: number;
  /** Moves of the solution found while generating: the three-star target. */
  readonly par: number;
}

export const cloneVials = (vials: readonly (readonly Layer[])[]): Vial[] =>
  vials.map((vial) => vial.map((layer) => ({ color: layer.color, hidden: layer.hidden })));

export const toColorStacks = (vials: readonly (readonly Layer[])[]): ColorStack[] =>
  vials.map((vial) => vial.map((layer) => layer.color));
