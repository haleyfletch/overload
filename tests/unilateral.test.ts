import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sessionsFor, suggestSet } from '../src/core/progression.ts';
import { computeRecords, markPRs } from '../src/core/records.ts';
import { BUILT_IN_EXERCISES, builtInId } from '../src/core/exercises.ts';
import { effectiveReps, repsLabel, totalReps } from '../src/core/util.ts';
import type { Workout, WorkoutSet } from '../src/core/types.ts';

const BSS = 'b-bulgarian-split-squat-dumbbell';
let n = 0;
function wk(day: number, sets: [number, number, number?][]): Workout {
  n++;
  return {
    id: 'u' + n, ownerId: null, createdAt: day, updatedAt: day, deletedAt: null, name: 'Legs', templateId: null,
    startedAt: day, finishedAt: day + 1, unit: 'lb', notes: '',
    exercises: [{ id: 'e' + n, exerciseId: BSS, sets: sets.map(([weight, l, r], i): WorkoutSet => ({
      id: `s${n}-${i}`, type: 'working', weight, reps: l, ...(r !== undefined ? { repsRight: r } : {}), done: true,
    })) }],
  };
}

test('helpers: weaker side counts, both sides add to volume', () => {
  assert.equal(effectiveReps({ reps: 10, repsRight: 8 }), 8);
  assert.equal(effectiveReps({ reps: 10 }), 10);
  assert.equal(totalReps({ reps: 10, repsRight: 8 }), 18);
  assert.equal(repsLabel({ reps: 10, repsRight: 8 }), '10/8');
  assert.equal(repsLabel({ reps: 10 }), '10');
});

test('built-ins: split squats are single-leg, ids unchanged', () => {
  const bss = BUILT_IN_EXERCISES.find((x) => x.id === BSS)!;
  assert.equal(bss.unilateral, true);
  assert.equal(builtInId('Bulgarian Split Squat', 'dumbbell'), BSS);
  assert.ok(BUILT_IN_EXERCISES.find((x) => x.id === 'b-single-leg-romanian-deadlift-dumbbell')?.unilateral);
  assert.equal(BUILT_IN_EXERCISES.find((x) => x.id === 'b-squat-barbell')!.unilateral, undefined);
});

test('progression follows the weaker side and keeps the split for display', () => {
  const hist = sessionsFor([wk(1, [[25, 10, 9]])], BSS, 'lb');
  assert.deepEqual(hist[0].sets[0], { weight: 25, reps: 9, sides: [10, 9] });
  const r = suggestSet({ history: hist, workingIndex: 0, repMin: 8, repMax: 12, step: 5, unit: 'lb' });
  assert.deepEqual(r.previous, { weight: 25, reps: 9, sides: [10, 9] });
  assert.equal(r.options[0].reps, 10); // weaker side 9 -> aim for 10 on both
});

test('only progresses weight when BOTH sides reach the top of the range', () => {
  const hist = sessionsFor([wk(1, [[25, 12, 11]])], BSS, 'lb');
  const r = suggestSet({ history: hist, workingIndex: 0, repMin: 8, repMax: 12, step: 5, unit: 'lb' });
  assert.deepEqual([r.options[0].weight, r.options[0].reps], [25, 12]);
});

test('records and PRs use the weaker side; volume counts both', () => {
  const rec = computeRecords([wk(1, [[30, 10, 8]])]).get(BSS)!;
  assert.equal(rec.mostReps!.reps, 8);
  assert.ok(Math.abs(rec.bestSetVolume!.volumeKg - (30 * 18) / 2.20462262) < 1e-6);
  const { prCount } = markPRs(wk(2, [[30, 12, 9]]), [wk(1, [[30, 10, 8]])]);
  assert.equal(prCount, 1);
  assert.equal(markPRs(wk(3, [[30, 14, 8]]), [wk(1, [[30, 10, 8]])]).prCount, 0, 'a stronger left side alone is not a PR');
});
