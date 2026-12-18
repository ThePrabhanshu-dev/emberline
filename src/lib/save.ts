import type { LevelConfig, Rank, ResultSummary, SaveBest, SaveData } from '../game/types';

export const SAVE_KEY = 'emberline-save-v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const VALID_RANKS: readonly Rank[] = ['S', 'A', 'B'];

export function createDefaultSave(): SaveData {
  return { version: 1, unlocked: 1, soundOn: true, best: {} };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNonNegative(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

/** Turns untrusted storage data into a safe save. Unknown or broken fields fall back cleanly. */
export function sanitizeSave(raw: unknown, totalLevels: number): SaveData {
  const clean = createDefaultSave();
  if (!isRecord(raw)) return clean;

  const unlocked = Math.floor(finiteNonNegative(raw.unlocked, 1));
  clean.unlocked = Math.max(1, Math.min(Math.max(1, totalLevels), unlocked));
  clean.soundOn = typeof raw.soundOn === 'boolean' ? raw.soundOn : true;

  if (isRecord(raw.best)) {
    for (let id = 1; id <= totalLevels; id += 1) {
      const entry = raw.best[String(id)];
      if (!isRecord(entry)) continue;
      if (entry.rank !== undefined && !VALID_RANKS.includes(entry.rank as Rank)) continue;
      const score = finiteNonNegative(entry.score);
      if (score <= 0) continue;
      clean.best[id] = {
        score: Math.floor(score),
        rank: (entry.rank as Rank | undefined) ?? 'B',
        maxMultiplier: Math.max(1, Math.min(5, finiteNonNegative(entry.maxMultiplier, 1))),
        elapsed: finiteNonNegative(entry.elapsed),
      };
    }
  }

  return clean;
}

export function loadSave(
  storage: StorageLike | null = getBrowserStorage(),
  totalLevels = 5,
): SaveData {
  if (!storage) return createDefaultSave();
  try {
    const text = storage.getItem(SAVE_KEY);
    if (!text) return createDefaultSave();
    return sanitizeSave(JSON.parse(text) as unknown, totalLevels);
  } catch {
    return createDefaultSave();
  }
}

export function writeSave(
  save: SaveData,
  storage: StorageLike | null = getBrowserStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

export interface RecordResult {
  save: SaveData;
  newBest: boolean;
  firstClear: boolean;
}

/** Applies a finished run to the save. A loss never changes best scores or unlocks. */
export function recordResult(
  save: SaveData,
  levelId: number,
  summary: ResultSummary,
  totalLevels = 5,
): RecordResult {
  if (!summary.won) return { save, newBest: false, firstClear: false };

  const previous = save.best[levelId];
  const firstClear = !previous;
  const newBest = !previous || summary.score > previous.score;
  const nextBest: SaveBest = newBest
    ? {
        score: summary.score,
        rank: summary.rank ?? 'B',
        maxMultiplier: Math.max(1, Math.min(5, summary.maxMultiplier)),
        elapsed: finiteNonNegative(summary.elapsed),
      }
    : previous;

  return {
    save: {
      ...save,
      unlocked: Math.min(totalLevels, Math.max(save.unlocked, levelId + 1)),
      best: { ...save.best, [levelId]: nextBest },
    },
    newBest,
    firstClear,
  };
}

export function totalBestScore(save: SaveData): number {
  return Object.values(save.best).reduce((sum, entry) => sum + entry.score, 0);
}

export function clearedCount(save: SaveData, totalLevels = 5): number {
  return Object.keys(save.best).filter((key) => {
    const id = Number(key);
    return id >= 1 && id <= totalLevels && save.best[id] !== undefined;
  }).length;
}

export function nextUnlockedLevel(save: SaveData, levels: readonly LevelConfig[]): LevelConfig {
  const nextId = Math.min(levels.length, Math.max(1, save.unlocked));
  return levels.find((level) => level.id === nextId) ?? levels[0];
}

export function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}
