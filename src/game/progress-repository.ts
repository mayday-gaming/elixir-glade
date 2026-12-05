/**
 * Repository pattern: the game asks for "the save", not for localStorage.
 * Storage failures (private mode, quota, sandboxed frames) never break the game,
 * and saves from older versions are migrated on load.
 */
import { randomSalt } from '@/core/random';
import type { Layer } from '@/core/types';
import { Economy } from './economy';
import type { GameMode } from './level-source';
import { type Inventory, STARTING_INVENTORY, STARTING_PETALS } from './types';

/** An unfinished level, so the player can close the app and resume. */
export interface SessionState {
  /** Level key, see `LevelSource.key`. */
  readonly key: string;
  readonly vials: Layer[][];
  readonly extraVials: number;
  /** A charm did part of the work: at most two stars. */
  readonly assisted: boolean;
  readonly moves: number;
  readonly history: Layer[][][];
}

export interface DailyRecord {
  readonly date: string;
  readonly stars: number;
}

export interface SaveData {
  readonly version: 3;
  /** Next journey level. */
  level: number;
  petals: number;
  inventory: Inventory;
  salt: number;
  soundOn: boolean;
  /** Tutorials / novelty notices already shown. */
  seen: string[];
  /** Best star rating per journey level. */
  stars: Record<string, number>;
  /** Last completed daily glade. */
  daily: DailyRecord | null;
  lastMode: GameMode;
  sessions: Partial<Record<GameMode, SessionState>>;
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
    version: 3,
    level: 1,
    petals: STARTING_PETALS,
    inventory: { ...STARTING_INVENTORY },
    salt,
    soundOn: true,
    seen: [],
    stars: {},
    daily: null,
    lastMode: 'journey',
    sessions: {},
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
      // v2+ uses {color, hidden}; v1 used {c, h}.
      const color = num(l.color ?? l.c, NaN);
      if (!Number.isInteger(color) || color < 0) return null;
      layers.push({ color, hidden: Boolean(l.hidden ?? l.h) });
    }
    vials.push(layers);
  }
  return vials;
}

function parseSession(raw: unknown, fallbackKey?: string): SessionState | null {
  if (!isObject(raw)) return null;
  const vials = parseLayers(raw.vials ?? raw.M);
  if (!vials) return null;
  const key = typeof raw.key === 'string' ? raw.key : (fallbackKey ?? `journey:${num(raw.level, 0)}`);
  const historyRaw = Array.isArray(raw.history) ? raw.history : Array.isArray(raw.hist) ? raw.hist : [];
  return {
    key,
    vials,
    extraVials: num(raw.extraVials ?? raw.extras, 0),
    assisted: Boolean(raw.assisted ?? raw.usedPower ?? raw.used),
    moves: Math.max(0, Math.floor(num(raw.moves, 0))),
    history: historyRaw.map(parseLayers).filter((h): h is Layer[][] => h !== null),
  };
}

function parseSeen(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((s): s is string => typeof s === 'string');
  if (isObject(raw)) {
    // v1 stored flags as {hid: 1, c5: 1}.
    return Object.keys(raw).map((k) =>
      k === 'hid' ? 'hidden' : k.startsWith('c') ? `tall-${k.slice(1)}` : k,
    );
  }
  return [];
}

function parseStars(raw: unknown): Record<string, number> {
  if (!isObject(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw))
    if (typeof v === 'number' && v >= 1 && v <= 3) out[k] = Math.floor(v);
  return out;
}

export function parseSave(raw: unknown, salt = randomSalt()): SaveData {
  const base = createDefaultSave(salt);
  if (!isObject(raw)) return base;

  const sessions: SaveData['sessions'] = {};
  if (isObject(raw.sessions)) {
    const journey = parseSession(raw.sessions.journey);
    const daily = parseSession(raw.sessions.daily);
    if (journey) sessions.journey = journey;
    if (daily) sessions.daily = daily;
  } else {
    // v1/v2 had a single journey session.
    const legacy = parseSession(raw.session ?? raw.cur);
    if (legacy) sessions.journey = legacy;
  }

  const daily =
    isObject(raw.daily) && typeof raw.daily.date === 'string'
      ? { date: raw.daily.date, stars: num(raw.daily.stars, 1) }
      : null;

  return {
    version: 3,
    level: Math.max(1, Math.floor(num(raw.level, 1))),
    petals: Math.max(0, Math.floor(num(raw.petals, base.petals))),
    inventory: Economy.sanitize(
      isObject(raw.inventory) ? raw.inventory : isObject(raw.inv) ? raw.inv : undefined,
      STARTING_INVENTORY,
    ),
    salt: num(raw.salt, base.salt) >>> 0,
    soundOn: (raw.soundOn ?? raw.sound) !== false,
    seen: parseSeen(raw.seen),
    stars: parseStars(raw.stars),
    daily,
    lastMode: raw.lastMode === 'daily' ? 'daily' : 'journey',
    sessions,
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
