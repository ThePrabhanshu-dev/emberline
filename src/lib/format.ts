export function formatScore(value: number): string {
  return Math.max(0, Math.round(value)).toLocaleString('en-US');
}

/** Clock-style duration: 0:46 or 1:05. */
export function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/** Flowing number that rises on every pickup, kindle and slip. */
export function formatMultiplier(value: number): string {
  return `×${value}`;
}

export function formatPercent(progress: number): string {
  return `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`;
}

export function padLevel(id: number): string {
  return id.toString().padStart(2, '0');
}
