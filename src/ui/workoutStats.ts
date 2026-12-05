import { totalReps, type Workout } from '../core/index.ts';

/** Total weight × reps of completed working sets, in the workout's own unit. */
export const workoutVolume = (w: Workout): number =>
  w.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done && s.type !== 'warmup').reduce((b, s) => b + (s.weight ?? 0) * totalReps(s), 0), 0);

export const prCount = (w: Workout): number => w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.isPR).length, 0);
