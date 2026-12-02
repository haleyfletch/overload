import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RemoteKV, type KVBackend } from '../src/data/RemoteKV.ts';
import { LocalStore } from '../src/data/LocalStore.ts';
import { newSyncable } from '../src/core/util.ts';
import type { Workout } from '../src/core/types.ts';

class FakeServer implements KVBackend {
  rows = new Map<string, string>();
  failNext = 0;
  puts = 0;
  async loadAll() { return [...this.rows].map(([key, value]) => ({ key, value })); }
  async put(k: string, v: string) { this.puts++; if (this.failNext > 0) { this.failNext--; throw new Error('offline'); } this.rows.set(k, v); }
  async remove(k: string) { if (this.failNext > 0) { this.failNext--; throw new Error('offline'); } this.rows.delete(k); }
}
const noWait = async () => {};

test('writes reach the server and reads come from memory', async () => {
  const server = new FakeServer();
  const kv = await RemoteKV.open(server, noWait);
  await kv.setItem('a', '1');
  assert.equal(await kv.getItem('a'), '1');
  await kv.flush();
  assert.equal(server.rows.get('a'), '1');
  await kv.removeItem('a');
  await kv.flush();
  assert.equal(server.rows.has('a'), false);
  assert.equal(kv.syncStatus, 'saved');
});

test('loads existing rows on open', async () => {
  const server = new FakeServer();
  server.rows.set('x', '"hello"');
  const kv = await RemoteKV.open(server, noWait);
  assert.deepEqual(await kv.getAllKeys(), ['x']);
});

test('retries after failures and keeps the newest value', async () => {
  const server = new FakeServer();
  const kv = await RemoteKV.open(server, noWait);
  const statuses: string[] = [];
  kv.onStatus((s) => statuses.push(s));
  server.failNext = 2;
  await kv.setItem('k', 'v1');
  await kv.setItem('k', 'v2');
  await kv.flush();
  assert.equal(server.rows.get('k'), 'v2');
  assert.ok(statuses.includes('retrying'));
  assert.equal(statuses.at(-1), 'saved');
});

test('rapid edits to one key are coalesced', async () => {
  const server = new FakeServer();
  const kv = await RemoteKV.open(server, noWait);
  for (let i = 0; i < 20; i++) await kv.setItem('active', String(i));
  await kv.flush();
  assert.equal(server.rows.get('active'), '19');
  assert.ok(server.puts < 20, `expected coalescing, got ${server.puts} puts`);
});

test('LocalStore on RemoteKV: data survives a "new device" opening the account', async () => {
  const server = new FakeServer();
  const s1 = new LocalStore(await RemoteKV.open(server, noWait));
  const w: Workout = {
    ...newSyncable(), name: 'Push', templateId: null, startedAt: 1, finishedAt: 2, unit: 'lb', notes: '',
    exercises: [{ id: 'e', exerciseId: 'b-bench-press-barbell', sets: [{ id: 's', type: 'working', weight: 100, reps: 8, done: true }] }],
  };
  await s1.saveWorkout(w);
  await s1.saveSettings({ ...(await s1.getSettings()), unit: 'kg' });
  // Wait for writes, then open from scratch like another phone would.
  const kv1 = (s1 as unknown as { kv: RemoteKV }).kv;
  await kv1.flush();
  const s2 = new LocalStore(await RemoteKV.open(server, noWait));
  assert.equal((await s2.listWorkouts()).length, 1);
  assert.equal((await s2.getSettings()).unit, 'kg');
});
