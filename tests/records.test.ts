import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeRecords, e1rm, leaderboard, markPRs, toShared } from '../src/core/records.ts';
import type { Unit, Workout } from '../src/core/types.ts';

let n = 0;
function wk(unit: Unit, day: number, sets: [number, number][], ex = 'b-bench-press-barbell'): Workout {
  n++;
  return {
    id: 'w' + n, ownerId: null, createdAt: day, updatedAt: day, deletedAt: null,
    name: 'W', templateId: null, startedAt: day, finishedAt: day + 1, unit, notes: '',
    exercises: [{ id: 'e' + n, exerciseId: ex, sets: sets.map(([weight, reps], i) => ({ id: `s${n}-${i}`, type: 'working', weight, reps, done: true })) }],
  };
}

test('e1rm (Epley)', () => {
  assert.equal(e1rm(100, 1), 100);
  assert.equal(Math.round(e1rm(100, 8) * 10) / 10, 126.7);
  assert.equal(e1rm(0, 5), 0);
});

test('computeRecords picks the best of each metric and counts sessions', () => {
  const r = computeRecords([wk('lb', 1, [[100, 8], [110, 3]]), wk('lb', 2, [[100, 10]])]).get('b-bench-press-barbell')!;
  assert.equal(r.sessions, 2);
  assert.equal(r.heaviest!.reps, 3);
  assert.equal(r.mostReps!.reps, 10);
  assert.equal(r.bestE1rm!.reps, 10); // 100x10 (133) beats 110x3 (121)
});

test('soft-deleted and unfinished workouts are ignored', () => {
  const a = wk('lb', 1, [[200, 5]]);
  a.deletedAt = 5;
  const b = wk('lb', 2, [[300, 5]]);
  b.finishedAt = null;
  assert.equal(computeRecords([a, b]).size, 0);
});

test('markPRs flags only the best set that beats history', () => {
  const past = [wk('lb', 1, [[100, 8]])];
  const now = wk('lb', 2, [[100, 9], [105, 9], [95, 8]]);
  const { workout, prCount } = markPRs(now, past);
  assert.equal(prCount, 1);
  assert.deepEqual(workout.exercises[0].sets.map((s) => !!s.isPR), [false, true, false]);
  assert.equal(markPRs(wk('lb', 3, [[50, 5]]), []).prCount, 0, 'first session of an exercise is not a PR');
});

test('leaderboard compares across units and shares ranks on ties', () => {
  const haley = toShared('u1', 'Haley', [wk('lb', 1, [[135, 5]])]);
  const friend = toShared('u2', 'Friend', [wk('kg', 1, [[70, 5]])]); // 70 kg = 154 lb
  const tie = toShared('u3', 'Twin', [wk('lb', 1, [[135, 5]])]);
  const none = toShared('u4', 'Nobody', []);
  const rows = leaderboard([haley, friend, tie, none], 'b-bench-press-barbell', 'heaviest');
  assert.deepEqual(rows.map((r) => [r.displayName, r.rank]), [['Friend', 1], ['Haley', 2], ['Twin', 2]]);
});
