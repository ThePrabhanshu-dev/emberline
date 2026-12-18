import { describe, expect, it } from 'vitest';
import { LEVELS } from '../game/levels';
import type { ResultSummary } from '../game/types';
import {
  SAVE_KEY,
  clearedCount,
  createDefaultSave,
  loadSave,
  nextUnlockedLevel,
  recordResult,
  sanitizeSave,
  totalBestScore,
  writeSave,
  type StorageLike,
} from '../lib/save';

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

function summary(overrides: Partial<ResultSummary> = {}): ResultSummary {
  return {
    levelId: 1,
    won: true,
    score: 2400,
    baseScore: 1650,
    bonus: 750,
    hearts: 3,
    maxHearts: 3,
    hits: 0,
    dispelled: 5,
    prisms: 8,
    motes: 10,
    dodges: 6,
    reflected: 0,
    maxMultiplier: 3,
    elapsed: 45.5,
    rank: 'S',
    perfect: true,
    ...overrides,
  };
}

describe('save data', () => {
  it('falls back to defaults for missing, broken or hostile data', () => {
    const empty = memoryStorage();
    expect(loadSave(empty, 5)).toEqual(createDefaultSave());
    expect(loadSave(memoryStorage({ [SAVE_KEY]: '{broken json' }), 5)).toEqual(createDefaultSave());
    expect(loadSave(null, 5)).toEqual(createDefaultSave());
    expect(sanitizeSave(null, 5)).toEqual(createDefaultSave());
    expect(sanitizeSave('hello', 5)).toEqual(createDefaultSave());
    expect(sanitizeSave({ unlocked: 'lots', soundOn: 'yes', best: [] }, 5)).toEqual(createDefaultSave());
  });

  it('clamps unlocked levels and sanitizes best entries', () => {
    const clean = sanitizeSave(
      {
        version: 1,
        unlocked: 99,
        soundOn: false,
        best: {
          '1': { score: 1200, rank: 'S', maxMultiplier: 2.5, elapsed: 45 },
          '2': { score: -50, rank: 'A' },
          '3': { score: 800, rank: 'Z' },
          '4': 'nope',
          '9': { score: 5000, rank: 'S' },
        },
      },
      5,
    );
    expect(clean.unlocked).toBe(5);
    expect(clean.soundOn).toBe(false);
    expect(Object.keys(clean.best)).toEqual(['1']);
    expect(clean.best[1]).toEqual({ score: 1200, rank: 'S', maxMultiplier: 2.5, elapsed: 45 });
    expect(sanitizeSave({ unlocked: -3 }, 5).unlocked).toBe(1);
    expect(sanitizeSave({ unlocked: 2.9 }, 5).unlocked).toBe(2);
  });

  it('round-trips a save through storage', () => {
    const storage = memoryStorage();
    const save = { ...createDefaultSave(), unlocked: 3, soundOn: false };
    expect(writeSave(save, storage)).toBe(true);
    expect(loadSave(storage, 5)).toEqual(save);
    expect(writeSave(save, null)).toBe(false);
  });

  it('survives storage that throws', () => {
    const hostile: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(loadSave(hostile, 5)).toEqual(createDefaultSave());
    expect(writeSave(createDefaultSave(), hostile)).toBe(false);
  });

  it('records a first clear, unlocks the next route and saves the best score', () => {
    const save = createDefaultSave();
    const first = recordResult(save, 1, summary(), 5);
    expect(first.firstClear).toBe(true);
    expect(first.newBest).toBe(true);
    expect(first.save.unlocked).toBe(2);
    expect(first.save.best[1]).toMatchObject({ score: 2400, rank: 'S', maxMultiplier: 3 });
    expect(save.unlocked).toBe(1); // input is not mutated

    const lower = recordResult(first.save, 1, summary({ score: 1800, rank: 'A' }), 5);
    expect(lower.newBest).toBe(false);
    expect(lower.firstClear).toBe(false);
    expect(lower.save.best[1].score).toBe(2400);
    expect(lower.save.best[1].rank).toBe('S');

    const higher = recordResult(first.save, 1, summary({ score: 3100, rank: 'S' }), 5);
    expect(higher.newBest).toBe(true);
    expect(higher.save.best[1].score).toBe(3100);
  });

  it('does not unlock or record a lost run', () => {
    const save = createDefaultSave();
    const result = recordResult(save, 1, summary({ won: false, rank: null, score: 4000, hearts: 0 }), 5);
    expect(result.newBest).toBe(false);
    expect(result.firstClear).toBe(false);
    expect(result.save).toBe(save);
    expect(result.save.unlocked).toBe(1);
    expect(result.save.best[1]).toBeUndefined();
  });

  it('caps unlocked at the last route and clears all five', () => {
    let save = createDefaultSave();
    for (const level of LEVELS) {
      const result = recordResult(save, level.id, summary({ levelId: level.id, score: 1500 + level.id * 100 }), 5);
      save = result.save;
    }
    expect(save.unlocked).toBe(5);
    expect(clearedCount(save, 5)).toBe(5);
    expect(totalBestScore(save)).toBe(1600 + 1700 + 1800 + 1900 + 2000);
    expect(nextUnlockedLevel(save, LEVELS).id).toBe(5);
    expect(recordResult(save, 5, summary({ levelId: 5, score: 9999 }), 5).save.unlocked).toBe(5);
  });

  it('nextUnlockedLevel follows progress', () => {
    const save = { ...createDefaultSave(), unlocked: 3 };
    expect(nextUnlockedLevel(save, LEVELS).id).toBe(3);
    expect(nextUnlockedLevel({ ...createDefaultSave(), unlocked: 0 }, LEVELS).id).toBe(1);
  });
});
