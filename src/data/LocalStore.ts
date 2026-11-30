/**
 * On-device DataStore. Small records live under single keys; each workout has its own key
 * (`ov:w:<id>`) so saving one workout doesn't rewrite the whole history.
 */
import type { CustomExercise, ExercisePrefs, ID, Settings, Snapshot, Syncable, Template, Workout } from '../core/index.ts';
import { DEFAULT_SETTINGS, isLive } from '../core/index.ts';
import type { DataStore, StoreEvent } from './DataStore.ts';
import type { KeyValueStorage } from './kv.ts';

const K = {
  settings: 'ov:settings',
  prefs: 'ov:prefs',
  exercises: 'ov:exercises',
  templates: 'ov:templates',
  active: 'ov:active',
  workoutPrefix: 'ov:w:',
} as const;

export class LocalStore implements DataStore {
  private listeners = new Set<(e: StoreEvent) => void>();
  private workoutCache: Map<ID, Workout> | null = null;

  private kv: KeyValueStorage;
  private now: () => number;

  constructor(kv: KeyValueStorage, now: () => number = Date.now) {
    this.kv = kv;
    this.now = now;
  }

  /* ---------- plumbing ---------- */
  private async read<T>(key: string, fallback: T): Promise<T> {
    const raw = await this.kv.getItem(key);
    if (raw == null) return fallback;
    try { return JSON.parse(raw) as T; } catch { return fallback; }
  }
  private write(key: string, value: unknown) { return this.kv.setItem(key, JSON.stringify(value)); }
  private emit(e: StoreEvent) { for (const l of this.listeners) { try { l(e); } catch { /* listener errors must not break saves */ } } }
  private stamp<T extends Syncable>(r: T): T { return { ...r, updatedAt: this.now() }; }

  private async upsertIn<T extends Syncable>(key: string, rec: T, event: StoreEvent) {
    const list = await this.read<T[]>(key, []);
    const i = list.findIndex((x) => x.id === rec.id);
    const next = this.stamp(rec);
    if (i >= 0) list[i] = next; else list.push(next);
    await this.write(key, list);
    this.emit(event);
  }
  private async softDeleteIn<T extends Syncable>(key: string, id: ID, event: StoreEvent) {
    const list = await this.read<T[]>(key, []);
    const i = list.findIndex((x) => x.id === id);
    if (i < 0) return;
    const t = this.now();
    list[i] = { ...list[i], deletedAt: t, updatedAt: t };
    await this.write(key, list);
    this.emit(event);
  }

  private async allWorkoutsRaw(): Promise<Map<ID, Workout>> {
    if (this.workoutCache) return this.workoutCache;
    const keys = (await this.kv.getAllKeys()).filter((k) => k.startsWith(K.workoutPrefix));
    const pairs = keys.length ? await this.kv.multiGet(keys) : [];
    const m = new Map<ID, Workout>();
    for (const [, v] of pairs) {
      if (!v) continue;
      try { const w = JSON.parse(v) as Workout; m.set(w.id, w); } catch { /* skip corrupt record */ }
    }
    this.workoutCache = m;
    return m;
  }

  /* ---------- settings & prefs ---------- */
  async getSettings(): Promise<Settings> { return { ...DEFAULT_SETTINGS, ...(await this.read<Partial<Settings>>(K.settings, {})) }; }
  async saveSettings(s: Settings) { await this.write(K.settings, s); this.emit({ type: 'settings' }); }
  async getPrefs() { return this.read<Record<ID, ExercisePrefs>>(K.prefs, {}); }
  async savePrefs(id: ID, p: ExercisePrefs) {
    const all = await this.getPrefs();
    all[id] = p;
    await this.write(K.prefs, all);
    this.emit({ type: 'prefs' });
  }

  /* ---------- exercises & templates ---------- */
  async listCustomExercises() { return (await this.read<CustomExercise[]>(K.exercises, [])).filter(isLive); }
  saveCustomExercise(ex: CustomExercise) { return this.upsertIn(K.exercises, ex, { type: 'exercises' }); }
  deleteCustomExercise(id: ID) { return this.softDeleteIn<CustomExercise>(K.exercises, id, { type: 'exercises' }); }

  async listTemplates() { return (await this.read<Template[]>(K.templates, [])).filter(isLive); }
  saveTemplate(t: Template) { return this.upsertIn(K.templates, t, { type: 'templates' }); }
  deleteTemplate(id: ID) { return this.softDeleteIn<Template>(K.templates, id, { type: 'templates' }); }

  /* ---------- workouts ---------- */
  async listWorkouts() {
    const m = await this.allWorkoutsRaw();
    return [...m.values()].filter((w) => isLive(w) && w.finishedAt != null).sort((a, b) => b.startedAt - a.startedAt);
  }
  async getWorkout(id: ID) {
    const w = (await this.allWorkoutsRaw()).get(id);
    return w && isLive(w) ? w : null;
  }
  async saveWorkout(w: Workout) {
    const next = this.stamp(w);
    await this.write(K.workoutPrefix + w.id, next);
    (await this.allWorkoutsRaw()).set(w.id, next);
    this.emit({ type: 'workouts' });
  }
  async deleteWorkout(id: ID) {
    const m = await this.allWorkoutsRaw();
    const w = m.get(id);
    if (!w) return;
    const t = this.now();
    const next = { ...w, deletedAt: t, updatedAt: t };
    await this.write(K.workoutPrefix + id, next);
    m.set(id, next);
    this.emit({ type: 'workouts' });
  }

  async getActiveWorkout() { return this.read<Workout | null>(K.active, null); }
  async saveActiveWorkout(w: Workout | null) {
    if (w) await this.write(K.active, this.stamp(w)); else await this.kv.removeItem(K.active);
    this.emit({ type: 'active' });
  }

  /* ---------- snapshot ---------- */
  async exportSnapshot(): Promise<Snapshot> {
    const active = await this.getActiveWorkout();
    return {
      format: 'overload-snapshot',
      version: 2,
      exportedAt: this.now(),
      settings: await this.getSettings(),
      prefs: await this.getPrefs(),
      customExercises: await this.read<CustomExercise[]>(K.exercises, []),
      templates: await this.read<Template[]>(K.templates, []),
      workouts: [...(await this.allWorkoutsRaw()).values(), ...(active ? [active] : [])],
    };
  }

  async importSnapshot(s: Snapshot) {
    await this.write(K.settings, { ...DEFAULT_SETTINGS, ...s.settings });
    await this.write(K.prefs, { ...(await this.getPrefs()), ...s.prefs });
    const merge = <T extends Syncable>(a: T[], b: T[]): T[] => {
      const m = new Map(a.map((x) => [x.id, x]));
      for (const x of b) { const cur = m.get(x.id); if (!cur || x.updatedAt >= cur.updatedAt) m.set(x.id, x); }
      return [...m.values()];
    };
    await this.write(K.exercises, merge(await this.read<CustomExercise[]>(K.exercises, []), s.customExercises));
    await this.write(K.templates, merge(await this.read<Template[]>(K.templates, []), s.templates));
    const m = await this.allWorkoutsRaw();
    for (const w of s.workouts) {
      if (w.finishedAt == null) {
        const cur = await this.getActiveWorkout();
        if (!cur || w.updatedAt >= cur.updatedAt) await this.write(K.active, w);
        continue;
      }
      const cur = m.get(w.id);
      if (!cur || w.updatedAt >= cur.updatedAt) { await this.write(K.workoutPrefix + w.id, w); m.set(w.id, w); }
    }
    this.emit({ type: 'all' });
  }

  subscribe(l: (e: StoreEvent) => void) { this.listeners.add(l); return () => { this.listeners.delete(l); }; }
}
