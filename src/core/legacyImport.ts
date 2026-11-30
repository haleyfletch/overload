/**
 * Import a backup copied from the first (single-page) version of Overload
 * (Settings -> "Copy backup"), so nothing logged there is lost.
 */
import type { CustomExercise, ExercisePrefs, Snapshot, Template, Workout, WorkoutSet } from './types.ts';
import { DEFAULT_SETTINGS } from './types.ts';
import { newId } from './util.ts';

/* Shape of the v1 backup. Loosely typed on purpose: it is untrusted input. */
interface V1Set { type?: string; w?: number | null; r?: number | null; done?: boolean; pr?: boolean }
interface V1Workout { id: string; name?: string; tplId?: string | null; start: number; end?: number; unit?: string; notes?: string; exercises?: { exId: string; sets?: V1Set[] }[] }
interface V1Backup {
  app: 'overload';
  v: 1;
  meta: {
    settings?: Record<string, unknown>;
    prefs?: Record<string, { repMin?: number; repMax?: number; rest?: number }>;
    templates?: { id: string; name?: string; items?: { exId: string; sets?: number }[] }[];
    custom?: { id: string; name?: string; cat?: string; equip?: string }[];
    active?: V1Workout | null;
  };
  workouts?: Record<string, V1Workout>;
}

export function isV1Backup(x: unknown): x is V1Backup {
  return !!x && typeof x === 'object' && (x as V1Backup).app === 'overload' && !!(x as V1Backup).meta;
}

const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const str = (v: unknown, d: string): string => (typeof v === 'string' ? v : d);

export function importV1(b: V1Backup, now = Date.now()): Snapshot {
  const s = b.meta.settings ?? {};
  const settings = {
    ...DEFAULT_SETTINGS,
    unit: s.unit === 'kg' ? 'kg' as const : 'lb' as const,
    defaultRepMin: num(s.repMin, DEFAULT_SETTINGS.defaultRepMin),
    defaultRepMax: num(s.repMax, DEFAULT_SETTINGS.defaultRepMax),
    defaultRestSec: num(s.rest, DEFAULT_SETTINGS.defaultRestSec),
    repStep: num(s.repStep, 1),
    incrementLb: num(s.incLb, 5),
    incrementKg: num(s.incKg, 2.5),
    restSound: s.sound !== false,
  };
  const prefs: Record<string, ExercisePrefs> = {};
  for (const [id, p] of Object.entries(b.meta.prefs ?? {})) {
    prefs[id] = { repMin: num(p.repMin, settings.defaultRepMin), repMax: num(p.repMax, settings.defaultRepMax), restSec: num(p.rest, settings.defaultRestSec) };
  }
  const sync = (id?: string, t = now) => ({ id: id || newId(), ownerId: null, createdAt: t, updatedAt: now, deletedAt: null });
  const customExercises: CustomExercise[] = (b.meta.custom ?? []).map((c) => ({
    ...sync(c.id),
    name: str(c.name, 'Custom exercise'),
    category: (str(c.cat, 'Full body') as CustomExercise['category']),
    equipment: (str(c.equip, 'other') as CustomExercise['equipment']),
  }));
  const templates: Template[] = (b.meta.templates ?? []).map((t) => ({
    ...sync(t.id),
    name: str(t.name, 'Template'),
    items: (t.items ?? []).map((i) => ({ exerciseId: i.exId, sets: num(i.sets, 3) })),
  }));
  const convSet = (x: V1Set): WorkoutSet => ({
    id: newId(),
    type: x.type === 'w' ? 'warmup' : 'working',
    weight: typeof x.w === 'number' ? x.w : null,
    reps: typeof x.r === 'number' ? x.r : null,
    done: !!x.done,
    isPR: !!x.pr,
  });
  const convW = (w: V1Workout, finished: boolean): Workout => ({
    ...sync(w.id, num(w.start, now)),
    name: str(w.name, 'Workout'),
    templateId: w.tplId ?? null,
    startedAt: num(w.start, now),
    finishedAt: finished ? num(w.end, num(w.start, now)) : null,
    unit: w.unit === 'kg' ? 'kg' : 'lb',
    notes: str(w.notes, ''),
    exercises: (w.exercises ?? []).map((e) => ({ id: newId(), exerciseId: e.exId, sets: (e.sets ?? []).map(convSet) })),
  });
  const workouts = Object.values(b.workouts ?? {}).map((w) => convW(w, true));
  if (b.meta.active) workouts.push(convW(b.meta.active, false));
  return { format: 'overload-snapshot', version: 2, exportedAt: now, settings, prefs, customExercises, templates, workouts };
}
