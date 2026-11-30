import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestSet, type PastSession } from '../src/core/progression.ts';

const hist = (...sessions: [number | null, number][][]): PastSession[] =>
  sessions.map((sets, i) => ({ workoutId: 'w' + i, date: 1000 - i, sets: sets.map(([weight, reps]) => ({ weight, reps })) }));
const base = { workingIndex: 0, repMin: 8, repMax: 12, step: 5, unit: 'lb' as const };
const opts = (r: ReturnType<typeof suggestSet>) => r.options.map((o) => `${o.weight}x${o.reps}`);

test('inside the range: +1 rep, or +5% weight at same reps', () => {
  const r = suggestSet({ ...base, history: hist([[100, 8]]) });
  assert.deepEqual(opts(r), ['100x9', '105x8']);
  assert.deepEqual(r.previous, { weight: 100, reps: 8 });
});

test('top of range: add ~5% at the reps the e1RM predicts', () => {
  assert.deepEqual(opts(suggestSet({ ...base, history: hist([[100, 12]]) })), ['105x10', '100x13']);
});

test('beat the range by 2+: ~10% jump', () => {
  assert.deepEqual(opts(suggestSet({ ...base, history: hist([[100, 15]]) })), ['110x11', '100x16']);
});

test('low-rep strength range', () => {
  assert.deepEqual(opts(suggestSet({ ...base, repMin: 3, repMax: 5, history: hist([[225, 5]]) })), ['235x4', '225x6']);
});

test('below range once: same weight +1 rep, or lighter', () => {
  assert.deepEqual(opts(suggestSet({ ...base, history: hist([[100, 6]]) })), ['100x7', '95x8']);
});

test('below range two sessions running: deload ~10%', () => {
  const r = suggestSet({ ...base, history: hist([[100, 6]], [[100, 7]]) });
  assert.deepEqual(opts(r), ['90x8', '100x7']);
  assert.match(r.options[0].tag, /Deload/);
});

test('small dumbbells: jump > 10% drops reps to bottom of range', () => {
  assert.deepEqual(opts(suggestSet({ ...base, history: hist([[20, 10]]) })), ['20x11', '25x8']);
});

test('kg increments', () => {
  assert.deepEqual(opts(suggestSet({ ...base, step: 2.5, unit: 'kg', history: hist([[60, 12]]) })), ['62.5x10', '60x13']);
});

test('bodyweight: reps only', () => {
  assert.deepEqual(opts(suggestSet({ ...base, bodyweight: true, history: hist([[null, 7]]) })), ['nullx8']);
});

test('more sets than last time: uses the last set', () => {
  assert.deepEqual(opts(suggestSet({ ...base, workingIndex: 3, history: hist([[100, 10], [100, 9]]) })), ['100x10', '105x9']);
});

test('no history: match the previous set this session, else nothing', () => {
  assert.deepEqual(opts(suggestSet({ ...base, history: [], currentPrevious: { weight: 50, reps: 10 } })), ['50x10']);
  assert.deepEqual(suggestSet({ ...base, history: [] }).options, []);
});

test('repStep 2', () => {
  assert.deepEqual(opts(suggestSet({ ...base, repStep: 2, history: hist([[100, 8]]) })), ['100x10', '105x8']);
});
