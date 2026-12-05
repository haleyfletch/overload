/**
 * Progressive-overload suggestions (double progression).
 *
 * Each exercise has a target rep range. Keep the weight and add reps each session until
 * the top of the range, then add load (~5%, or ~10% when the range was beaten by 2+ reps)
 * at the reps the estimated 1RM predicts. Two sessions below the range in a row -> ~10% deload.
 * Based on the ACSM 2009 position stand ("2-10% increase in load ... when the individual can
 * perform the current workload for one to two repetitions over the desired number").
 */
import type { ExercisePrefs, ID, Settings, Unit, Workout } from './types.ts';
import { convertWeight, effectiveReps, floorTo, fmtNum, isLive, isSplit } from './util.ts';
import { e1rm } from './records.ts';

export interface PastSet {
  weight: number | null;
  /** Reps that count (the weaker side for single-leg / single-arm sets). */
  reps: number;
  /** Left/right reps, for single-leg / single-arm sets. */
  sides?: [number, number];
}

/** One earlier session of an exercise: its completed working sets, in order. */
export interface PastSession {
  workoutId: ID;
  date: number;
  sets: PastSet[];
}

export interface Suggestion {
  weight: number | null;
  reps: number;
  /** Short label for the UI, e.g. "+1 rep", "+5 lb", "Deload -10 lb". */
  tag: string;
  /** One-sentence explanation. */
  why: string;
}

export interface SuggestInput {
  /** Earlier sessions, newest first. Weights already in `unit`. */
  history: PastSession[];
  /** Index of this set among the working sets of the exercise (0-based). */
  workingIndex: number;
  repMin: number;
  repMax: number;
  /** Smallest weight jump available, in `unit`. */
  step: number;
  repStep?: number;
  unit: Unit;
  bodyweight?: boolean;
  /** Last completed working set earlier in the current session, used when there is no history. */
  currentPrevious?: PastSet | null;
}

export interface SuggestResult {
  /** The matching set from last session, shown in the "Previous" column. */
  previous: PastSet | null;
  /** Options, primary first. Empty when there is nothing to base a suggestion on. */
  options: Suggestion[];
}

/** Smallest multiple of `step` that is at least `pct` of `w`, but never less than `step`. */
export function weightJump(w: number, step: number, pct: number): number {
  const j = floorTo(w * pct, step);
  return j < step ? step : j;
}

export function suggestSet(input: SuggestInput): SuggestResult {
  const { history, workingIndex, repMin: lo, repMax: hi, step, unit, bodyweight = false, currentPrevious = null } = input;
  const repStep = input.repStep ?? 1;
  const last = history[0];

  if (!last || last.sets.length === 0) {
    if (currentPrevious?.reps) {
      return {
        previous: null,
        options: [{ weight: currentPrevious.weight, reps: currentPrevious.reps, tag: 'Match', why: 'No history yet. Matching your last set.' }],
      };
    }
    return { previous: null, options: [] };
  }

  const pick = (s: PastSession): PastSet => s.sets[Math.min(workingIndex, s.sets.length - 1)];
  const p = pick(last);
  const w = p.weight ?? 0;
  const r = p.reps;
  const previous: PastSet = { weight: p.weight, reps: r, ...(p.sides ? { sides: p.sides } : {}) };
  const u = ' ' + unit;

  if (bodyweight || !w) {
    return {
      previous,
      options: [{ weight: p.weight, reps: r + repStep, tag: `+${repStep} rep`, why: `Beat last time (${r} reps) by ${repStep}.` }],
    };
  }

  // Below the range.
  if (r < lo) {
    const p2 = history[1] ? pick(history[1]) : null;
    const target = Math.min(lo, r + repStep);
    if (p2 && p2.reps < lo && (p2.weight ?? 0) >= w) {
      const dw = Math.max(step, floorTo(w * 0.9, step));
      return {
        previous,
        options: [
          { weight: dw, reps: lo, tag: `Deload −${fmtNum(w - dw)}${u}`, why: `Below ${lo} reps two sessions in a row. Drop about 10% and build back up.` },
          { weight: w, reps: target, tag: 'Retry', why: `Same weight, aim for ${target} reps.` },
        ],
      };
    }
    const lw = Math.max(step, w - weightJump(w, step, 0.05));
    return {
      previous,
      options: [
        { weight: w, reps: target, tag: `+${target - r} rep`, why: `Below your ${lo}–${hi} range. Same weight, a rep more.` },
        { weight: lw, reps: lo, tag: `−${fmtNum(w - lw)}${u}`, why: `Lighter, so you land in your ${lo}–${hi} range.` },
      ],
    };
  }

  // At or above the top of the range: add load.
  if (r >= hi) {
    const big = r >= hi + 2;
    const j = weightJump(w, step, big ? 0.1 : 0.05);
    const nw = w + j;
    const predicted = Math.round(30 * (e1rm(w, r) / nw - 1)); // Epley, solved for reps
    const nr = Math.min(hi, Math.max(lo, predicted));
    return {
      previous,
      options: [
        { weight: nw, reps: nr, tag: `+${fmtNum(j)}${u}`, why: `You hit the top of your ${lo}–${hi} range. Add weight (about ${Math.round((j / w) * 100)}%).` },
        { weight: w, reps: r + repStep, tag: `+${repStep} rep`, why: 'Or keep the weight and add a rep.' },
      ],
    };
  }

  // Inside the range: add a rep (primary) or a little load (alternative).
  const j = weightJump(w, step, 0.05);
  const nw = w + j;
  const tooBig = j / w > 0.1;
  const nr = Math.min(hi, r + repStep);
  return {
    previous,
    options: [
      { weight: w, reps: nr, tag: `+${nr - r} rep`, why: `Same weight, one more rep. Add weight once you reach ${hi}.` },
      {
        weight: nw,
        reps: tooBig ? lo : r,
        tag: `+${fmtNum(j)}${u}`,
        why: tooBig
          ? `Smallest jump is about ${Math.round((j / w) * 100)}%, so drop to ${lo} reps.`
          : `Or add weight (about ${Math.round((j / w) * 100)}%) at the same reps.`,
      },
    ],
  };
}

/** Past sessions of one exercise from finished workouts, newest first, weights converted to `unit`. */
export function sessionsFor(workouts: Workout[], exerciseId: ID, unit: Unit, excludeWorkoutId?: ID, limit = 12): PastSession[] {
  const out: PastSession[] = [];
  const sorted = workouts.filter((w) => isLive(w) && w.finishedAt != null && w.id !== excludeWorkoutId).sort((a, b) => b.startedAt - a.startedAt);
  for (const w of sorted) {
    for (const ex of w.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      const sets = ex.sets
        .filter((s) => s.done && s.type === 'working' && effectiveReps(s) > 0)
        .map((s): PastSet => ({
          weight: s.weight == null ? null : convertWeight(s.weight, w.unit, unit),
          reps: effectiveReps(s),
          ...(isSplit(s) ? { sides: [s.reps ?? 0, s.repsRight ?? 0] as [number, number] } : {}),
        }));
      if (sets.length) out.push({ workoutId: w.id, date: w.startedAt, sets });
    }
    if (out.length >= limit) break;
  }
  return out;
}

export function resolvePrefs(exerciseId: ID, prefs: Record<ID, ExercisePrefs>, settings: Settings): ExercisePrefs {
  const p: Partial<ExercisePrefs> = prefs[exerciseId] ?? {};
  return {
    repMin: p.repMin ?? settings.defaultRepMin,
    repMax: p.repMax ?? settings.defaultRepMax,
    restSec: p.restSec ?? settings.defaultRestSec,
    ...(p.unilateral !== undefined ? { unilateral: p.unilateral } : {}),
  };
}

export const incrementFor = (s: Settings): number => (s.unit === 'kg' ? s.incrementKg : s.incrementLb);

/**
 * Convenience wrapper for the UI: suggestion for set `setIndex` of exercise `exIndex`
 * in the in-progress `active` workout.
 */
export function suggestForActiveSet(args: {
  active: Workout;
  exIndex: number;
  setIndex: number;
  finished: Workout[];
  prefs: Record<ID, ExercisePrefs>;
  settings: Settings;
  bodyweight: boolean;
}): (SuggestResult & { chosen: Suggestion | null }) | null {
  const { active, exIndex, setIndex, finished, prefs, settings, bodyweight } = args;
  const ex = active.exercises[exIndex];
  const set = ex.sets[setIndex];
  if (set.type === 'warmup') return null;
  const workingIndex = ex.sets.slice(0, setIndex).filter((s) => s.type !== 'warmup').length;
  let currentPrevious: PastSet | null = null;
  for (let k = setIndex - 1; k >= 0; k--) {
    const q = ex.sets[k];
    if (q.type !== 'warmup' && q.done && effectiveReps(q)) { currentPrevious = { weight: q.weight, reps: effectiveReps(q) }; break; }
  }
  const p = resolvePrefs(ex.exerciseId, prefs, settings);
  const res = suggestSet({
    history: sessionsFor(finished, ex.exerciseId, settings.unit, active.id),
    workingIndex,
    repMin: p.repMin,
    repMax: p.repMax,
    step: incrementFor(settings),
    repStep: settings.repStep,
    unit: settings.unit,
    bodyweight,
    currentPrevious,
  });
  const chosen = res.options.length ? res.options[Math.min(set.suggestionIndex ?? 0, res.options.length - 1)] : null;
  return { ...res, chosen };
}
