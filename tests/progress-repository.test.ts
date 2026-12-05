import { describe, expect, it } from 'vitest';
import {
  LEGACY_SAVE_KEY,
  SAVE_KEY,
  StorageProgressRepository,
  type KeyValueStorage,
} from '@/game/progress-repository';

class FakeStorage implements KeyValueStorage {
  readonly data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

describe('StorageProgressRepository', () => {
  it('returns a fresh save when storage is empty or missing', () => {
    expect(new StorageProgressRepository(new FakeStorage()).load()).toMatchObject({
      level: 1,
      sessions: {},
    });
    expect(new StorageProgressRepository(null).load().level).toBe(1);
  });

  it('round-trips a save', () => {
    const storage = new FakeStorage();
    const repo = new StorageProgressRepository(storage);
    const save = repo.load();
    save.level = 9;
    save.petals = 77;
    repo.save(save);
    expect(new StorageProgressRepository(storage).load()).toMatchObject({ level: 9, petals: 77 });
    expect(storage.data.has(SAVE_KEY)).toBe(true);
  });

  it('migrates the legacy single-file save', () => {
    const storage = new FakeStorage();
    storage.setItem(
      LEGACY_SAVE_KEY,
      JSON.stringify({
        level: 12,
        petals: 40,
        inv: { undo: 1, hint: 9 },
        salt: 99,
        sound: false,
        seen: { hid: 1, c5: 1 },
        cur: { level: 12, M: [[{ c: 1, h: true }], []], extras: 1, used: true, hist: [] },
      }),
    );
    const save = new StorageProgressRepository(storage).load();
    expect(save).toMatchObject({ level: 12, petals: 40, salt: 99, soundOn: false });
    expect(save.inventory.undo).toBe(1);
    expect(save.inventory.hint).toBe(9);
    expect(save.seen).toEqual(['hidden', 'tall-5']);
    expect(save.sessions.journey).toMatchObject({ key: 'journey:12', assisted: true, moves: 0 });
    expect(save.sessions.journey?.vials[0]).toEqual([{ color: 1, hidden: true }]);
  });

  it('survives corrupt data', () => {
    const storage = new FakeStorage();
    storage.setItem(SAVE_KEY, '{not json');
    expect(new StorageProgressRepository(storage).load().level).toBe(1);
  });
});
