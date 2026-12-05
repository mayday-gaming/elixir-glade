export const POWER_IDS = ['undo', 'flask', 'hint', 'moon', 'swirl', 'magic'] as const;
export type PowerId = (typeof POWER_IDS)[number];

export type Inventory = Record<PowerId, number>;

export const STARTING_INVENTORY: Readonly<Inventory> = {
  undo: 5,
  flask: 2,
  hint: 3,
  moon: 2,
  swirl: 2,
  magic: 1,
};

export const STARTING_PETALS = 20;
