import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LocalStore } from '../src/data/LocalStore.ts';
import { MemoryKV } from '../src/data/kv.ts';
import { importV1, isV1Backup } from '../src/core/legacyImport.ts';
import { newSyncable } from '../src/core/util.ts';
import type { Workout } from '../src/core/types.ts';

let clock = 1000;
const mk = () => new LocalStore(new MemoryKV(), () => ++clock);
const workout = (finished: boolean): Workout => ({
  ...newSyncable(clock), name: 'Push', templateId: null, startedAt: clock, finishedAt: finished ? clock + 1 : null,
  unit: 'lb', notes: '', exercises: [{ id: 'e', exerciseId: 'b-bench-press-barbell', sets: [{ id: 's', type: 'working', weight: 100, reps: 8, done: true }] }],
});

test('workouts: save, list, soft delete', async () => {
  const s = mk();
  const w = workout(true);
  await s.saveWorkout(w);
  assert.equal((await s.listWorkouts()).length, 1);
  assert.ok((await s.getWorkout(w.id))!.updatedAt > w.updatedAt, 'save stamps updatedAt');
  await s.deleteWorkout(w.id);
  assert.equal((await s.listWorkouts()).length, 0);
  const snap = await s.exportSnapshot();
  assert.ok(snap.workouts[0].deletedAt, 'deletion is kept as a tombstone for future sync');
});

test('active workout is separate from history', async () => {
  const s = mk();
  await s.saveActiveWorkout(workout(false));
  assert.equal((await s.listWorkouts()).length, 0);
  assert.ok(await s.getActiveWorkout());
  await s.saveActiveWorkout(null);
  assert.equal(await s.getActiveWorkout(), null);
});

test('templates and subscribe', async () => {
  const s = mk();
  const events: string[] = [];
  const off = s.subscribe((e) => events.push(e.type));
  const t = { ...newSyncable(), name: 'Upper', items: [{ exerciseId: 'b-squat-barbell', sets: 3 }] };
  await s.saveTemplate(t);
  await s.saveTemplate({ ...t, name: 'Upper A' });
  assert.deepEqual((await s.listTemplates()).map((x) => x.name), ['Upper A']);
  off();
  await s.deleteTemplate(t.id);
  assert.deepEqual(events, ['templates', 'templates']);
  assert.equal((await s.listTemplates()).length, 0);
});

test('snapshot round trip into a fresh store', async () => {
  const a = mk();
  await a.saveWorkout(workout(true));
  await a.saveSettings({ ...(await a.getSettings()), unit: 'kg' });
  const b = mk();
  await b.importSnapshot(await a.exportSnapshot());
  assert.equal((await b.listWorkouts()).length, 1);
  assert.equal((await b.getSettings()).unit, 'kg');
});

test('imports a backup from the first web version', async () => {
  const v1 = {
    app: 'overload', v: 1,
    meta: {
      settings: { unit: 'lb', repMin: 6, repMax: 10, rest: 120 },
      prefs: { 'b-squat-barbell': { repMin: 3, repMax: 5, rest: 180 } },
      templates: [{ id: 't1', name: 'Legs', items: [{ exId: 'b-squat-barbell', sets: 4 }] }],
      custom: [{ id: 'c-1', name: 'Sled Push', cat: 'Legs', equip: 'other' }],
      active: null,
    },
    workouts: { h1: { id: 'h1', name: 'Legs', start: 5, end: 9, unit: 'lb', exercises: [{ exId: 'b-squat-barbell', sets: [{ type: 'w', w: 45, r: 10, done: true }, { type: 'n', w: 185, r: 5, done: true, pr: true }] }] } },
  };
  assert.ok(isV1Backup(v1));
  const snap = importV1(v1 as never);
  const s = mk();
  await s.importSnapshot(snap);
  const [w] = await s.listWorkouts();
  assert.deepEqual(w.exercises[0].sets.map((x) => [x.type, x.weight, x.reps]), [['warmup', 45, 10], ['working', 185, 5]]);
  assert.equal((await s.getPrefs())['b-squat-barbell'].restSec, 180);
  assert.equal((await s.getSettings()).defaultRepMin, 6);
  assert.equal((await s.listCustomExercises())[0].name, 'Sled Push');
});
