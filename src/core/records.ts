/**
 * Personal records, computed from workouts. Records are always derived, never stored
 * as the source of truth, so they can't drift from the log. All record values are in kg
 * so records from friends using different units compare directly.
 */
import type { ID, Workout } from './types.ts';
import { effectiveReps, isLive, toKg, totalReps } from './util.ts';

/** Estimated one-rep max (Epley). */
export const e1rm = (weight: number, reps: number): number =>
  weight > 0 && reps > 0 ? (reps === 1 ? weight : weight * (1 + reps / 30)) : 0;

export interface RecordSet {
  weightKg: number;
  reps: number;
  workoutId: ID;
  date: number;
}

export interface ExerciseRecords {
  exerciseId: ID;
  /** Best estimated 1RM and the set that produced it. */
  bestE1rm: (RecordSet & { e1rmKg: number }) | null;
  /** Heaviest completed working set. */
  heaviest: RecordSet | null;
  /** Most reps in one set (useful for bodyweight exercises). */
  mostReps: RecordSet | null;
  /** Largest weight × reps in one set. */
  bestSetVolume: (RecordSet & { volumeKg: number }) | null;
  sessions: number;
}

export type RecordMetric = 'e1rm' | 'heaviest' | 'mostReps' | 'setVolume';

export function computeRecords(workouts: Workout[]): Map<ID, ExerciseRecords> {
  const out = new Map<ID, ExerciseRecords>();
  for (const w of workouts) {
    if (!isLive(w) || w.finishedAt == null) continue;
    for (const ex of w.exercises) {
      let rec = out.get(ex.exerciseId);
      if (!rec) {
        rec = { exerciseId: ex.exerciseId, bestE1rm: null, heaviest: null, mostReps: null, bestSetVolume: null, sessions: 0 };
        out.set(ex.exerciseId, rec);
      }
      let counted = false;
      for (const s of ex.sets) {
        const reps = effectiveReps(s);
        if (!s.done || s.type !== 'working' || !reps) continue;
        counted = true;
        const kg = s.weight ? toKg(s.weight, w.unit) : 0;
        const base: RecordSet = { weightKg: kg, reps, workoutId: w.id, date: w.startedAt };
        const est = e1rm(kg, reps);
        if (est > 0 && (!rec.bestE1rm || est > rec.bestE1rm.e1rmKg)) rec.bestE1rm = { ...base, e1rmKg: est };
        if (kg > 0 && (!rec.heaviest || kg > rec.heaviest.weightKg)) rec.heaviest = base;
        if (!rec.mostReps || reps > rec.mostReps.reps) rec.mostReps = base;
        const vol = kg * totalReps(s);
        if (vol > 0 && (!rec.bestSetVolume || vol > rec.bestSetVolume.volumeKg)) rec.bestSetVolume = { ...base, volumeKg: vol };
      }
      if (counted) rec.sessions++;
    }
  }
  return out;
}

export function metricValue(r: ExerciseRecords | undefined, m: RecordMetric): number {
  if (!r) return 0;
  switch (m) {
    case 'e1rm': return r.bestE1rm?.e1rmKg ?? 0;
    case 'heaviest': return r.heaviest?.weightKg ?? 0;
    case 'mostReps': return r.mostReps?.reps ?? 0;
    case 'setVolume': return r.bestSetVolume?.volumeKg ?? 0;
  }
}

/**
 * Mark sets in a just-finished workout that beat the user's previous best e1RM
 * (one PR per exercise, the best set). Exercises with no earlier history don't count.
 * Returns a copy of the workout and the number of PRs.
 */
export function markPRs(workout: Workout, earlier: Workout[]): { workout: Workout; prCount: number } {
  const before = computeRecords(earlier.filter((w) => w.id !== workout.id));
  let prCount = 0;
  const exercises = workout.exercises.map((ex) => {
    const prev = before.get(ex.exerciseId);
    const sets = ex.sets.map((s) => ({ ...s, isPR: false }));
    if (!prev?.bestE1rm) return { ...ex, sets };
    let bestIdx = -1;
    let bestVal = prev.bestE1rm.e1rmKg;
    sets.forEach((s, i) => {
      const reps = effectiveReps(s);
      if (!s.done || s.type !== 'working' || !s.weight || !reps) return;
      const v = e1rm(toKg(s.weight, workout.unit), reps);
      if (v > bestVal + 1e-9) { bestVal = v; bestIdx = i; }
    });
    if (bestIdx >= 0) { sets[bestIdx].isPR = true; prCount++; }
    return { ...ex, sets };
  });
  return { workout: { ...workout, exercises }, prCount };
}

/* ---------- Friends (future): leaderboards over shared records ---------- */

/** What a user shares with friends: their derived records only, never the raw log. */
export interface SharedRecords {
  userId: ID;
  displayName: string;
  /** Plain object so it serializes over an API. */
  records: Record<ID, ExerciseRecords>;
}

export function toShared(userId: ID, displayName: string, workouts: Workout[]): SharedRecords {
  return { userId, displayName, records: Object.fromEntries(computeRecords(workouts)) };
}

export interface LeaderboardRow {
  rank: number;
  userId: ID;
  displayName: string;
  /** In kg for weight metrics, reps for `mostReps`. */
  value: number;
  date: number | null;
}

/** Rank friends on one exercise and metric. Ties share a rank; people without a record are left out. */
export function leaderboard(people: SharedRecords[], exerciseId: ID, metric: RecordMetric): LeaderboardRow[] {
  const rows = people
    .map((p) => {
      const r = p.records[exerciseId];
      const value = metricValue(r, metric);
      const src = !r ? null : metric === 'e1rm' ? r.bestE1rm : metric === 'heaviest' ? r.heaviest : metric === 'mostReps' ? r.mostReps : r.bestSetVolume;
      return { userId: p.userId, displayName: p.displayName, value, date: src?.date ?? null };
    })
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value);
  let rank = 0;
  let prev = 0;
  return rows.map((r, i) => {
    if (i === 0 || Math.abs(r.value - prev) > 1e-9) { rank = i + 1; prev = r.value; }
    return { rank, ...r };
  });
}
