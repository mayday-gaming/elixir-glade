/**
 * Repository pattern: the game asks for "the save", not for localStorage.
 * Storage failures (private mode, quota, sandboxed frames) never break the game.
 */
import { randomSalt } from '@/core/random';
import type { Layer } from '@/core/types';
import { Economy } from './economy';
import { type Inventory, STARTING_INVENTORY, STARTING_PETALS } from './types';

export interface SessionState {
  readonly level: number;
  readonly vials: Layer[][];
  readonly extraVials: number;
  readonly usedPower: boolean;
  readonly history: Layer[][][];
}

export interface SaveData {
  readonly version: 2;
  level: number;
  petals: number;
  inventory: Inventory;
  salt: number;
  soundOn: boolean;
  /** Tutorials / novelty notices already shown. */
  seen: string[];
  session: SessionState | null;
}

export interface ProgressRepository {
  load(): SaveData;
  save(data: SaveData): void;
}

/** The subset of the Web Storage API we rely on, so tests can pass a fake. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const SAVE_KEY = 'elixir-glade:v2';
export const LEGACY_SAVE_KEY = 'ampolle-incantate-v1';

export function createDefaultSave(salt = randomSalt()): SaveData {
  return {
    version: 2,
    level: 1,
    petals: STARTING_PETALS,
    inventory: { ...STARTING_INVENTORY },
    salt,
    soundOn: true,
    seen: [],
    session: null,
  };
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

function parseLayers(raw: unknown): Layer[][] | null {
  if (!Array.isArray(raw)) return null;
  const vials: Layer[][] = [];
  for (const vial of raw) {
    if (!Array.isArray(vial)) return null;
    const layers: Layer[] = [];
    for (const l of vial) {
      if (!isObject(l)) return null;
      // v2 uses {color, hidden}; v1 used {c, h}.
      const color = num(l.color ?? l.c, NaN);
      if (!Number.isInteger(color) || color < 0) return null;
      layers.push({ color, hidden: Boolean(l.hidden ?? l.h) });
    }
    vials.push(layers);
  }
  return vials;
}

function parseSession(raw: unknown): SessionState | null {
  if (!isObject(raw)) return null;
  const vials = parseLayers(raw.vials ?? raw.M);
  if (!vials) return null;
  const historyRaw = Array.isArray(raw.history) ? raw.history : Array.isArray(raw.hist) ? raw.hist : [];
  const history = historyRaw.map(parseLayers).filter((h): h is Layer[][] => h !== null);
  return {
    level: num(raw.level, 0),
    vials,
    extraVials: num(raw.extraVials ?? raw.extras, 0),
    usedPower: Boolean(raw.usedPower ?? raw.used),
    history,
  };
}

export function parseSave(raw: unknown, salt = randomSalt()): SaveData {
  const base = createDefaultSave(salt);
  if (!isObject(raw)) return base;
  const seenRaw = raw.seen;
  const seen = Array.isArray(seenRaw)
    ? seenRaw.filter((s): s is string => typeof s === 'string')
    : isObject(seenRaw)
      ? Object.keys(seenRaw).map((k) =>
          k === 'hid' ? 'hidden' : k.startsWith('c') ? `tall-${k.slice(1)}` : k,
        )
      : [];
  return {
    version: 2,
    level: Math.max(1, Math.floor(num(raw.level, 1))),
    petals: Math.max(0, Math.floor(num(raw.petals, base.petals))),
    inventory: Economy.sanitize(
      isObject(raw.inventory) ? raw.inventory : isObject(raw.inv) ? raw.inv : undefined,
      STARTING_INVENTORY,
    ),
    salt: num(raw.salt, base.salt) >>> 0,
    soundOn: (raw.soundOn ?? raw.sound) !== false,
    seen,
    session: parseSession(raw.session ?? raw.cur),
  };
}

export class StorageProgressRepository implements ProgressRepository {
  constructor(private readonly storage: KeyValueStorage | null) {}

  load(): SaveData {
    const raw = this.read(SAVE_KEY) ?? this.read(LEGACY_SAVE_KEY);
    return parseSave(raw);
  }

  save(data: SaveData): void {
    try {
      this.storage?.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      /* storage full or unavailable: progress simply is not persisted */
    }
  }

  private read(key: string): unknown {
    try {
      const text = this.storage?.getItem(key);
      return text ? JSON.parse(text) : null;
    } catch {
      return null;
    }
  }
}

export class InMemoryProgressRepository implements ProgressRepository {
  constructor(private data: SaveData = createDefaultSave(1)) {}

  load(): SaveData {
    return structuredClone(this.data);
  }

  save(data: SaveData): void {
    this.data = structuredClone(data);
  }
}
