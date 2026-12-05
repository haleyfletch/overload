import type { Syncable, Timestamp, Unit, WorkoutSet } from './types.ts';

export const LB_PER_KG = 2.20462262;

export const floorTo = (x: number, step: number): number => Math.floor(x / step + 1e-9) * step;
export const roundTo = (x: number, step: number): number => Math.round(x / step) * step;

/** Format a number without trailing float noise: 102.50000001 -> "102.5". */
export const fmtNum = (x: number | null | undefined): string =>
  x == null ? '' : String(Math.round(x * 100) / 100);

/** Convert a weight between units, rounded to a loadable value (0.5 lb / 0.25 kg). */
export function convertWeight(w: number, from: Unit, to: Unit): number {
  if (from === to) return w;
  return to === 'kg' ? roundTo(w / LB_PER_KG, 0.25) : roundTo(w * LB_PER_KG, 0.5);
}

/** Exact conversion to kg for comparisons (records, leaderboards). No rounding. */
export const toKg = (w: number, unit: Unit): number => (unit === 'kg' ? w : w / LB_PER_KG);
export const fromKg = (kg: number, unit: Unit): number => (unit === 'kg' ? kg : kg * LB_PER_KG);

/** Random id. Uses crypto.randomUUID where available (web, Node, Hermes with polyfill). */
export function newId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}

export function newSyncable(now: Timestamp = Date.now()): Syncable {
  return { id: newId(), ownerId: null, createdAt: now, updatedAt: now, deletedAt: null };
}

export const isLive = (r: Syncable): boolean => r.deletedAt == null;

/* ---------- single-leg / single-arm sets ---------- */

type RepsOnly = Pick<WorkoutSet, 'reps' | 'repsRight'>;

export const isSplit = (s: RepsOnly): boolean => s.repsRight !== undefined;

/** Reps that count for progression and records: the weaker side for single-leg / single-arm sets. */
export function effectiveReps(s: RepsOnly): number {
  if (isSplit(s)) return Math.min(s.reps ?? 0, s.repsRight ?? 0);
  return s.reps ?? 0;
}

/** Reps that count for volume: both sides added together for single-leg / single-arm sets. */
export function totalReps(s: RepsOnly): number {
  return (s.reps ?? 0) + (isSplit(s) ? s.repsRight ?? 0 : 0);
}

/** "10" or "10/9" (left/right). */
export function repsLabel(s: RepsOnly): string {
  return isSplit(s) ? `${s.reps ?? '–'}/${s.repsRight ?? '–'}` : String(s.reps ?? '–');
}
