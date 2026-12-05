/**
 * Loads everything the screens read (settings, prefs, templates, custom exercises, finished workouts)
 * from the DataStore and keeps it fresh by listening to store events.
 * Screens read from here and write through `store`.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  BUILT_IN_EXERCISES,
  DEFAULT_SETTINGS,
  exerciseLabel,
  resolvePrefs,
  type CustomExercise,
  type ExerciseDef,
  type ExercisePrefs,
  type ID,
  type Settings,
  type Template,
  type Workout,
} from '../core/index.ts';
import type { DataStore } from '../data/DataStore.ts';
import { useStore } from '../data/StoreContext.tsx';

export interface AppData {
  ready: boolean;
  store: DataStore;
  settings: Settings;
  prefs: Record<ID, ExercisePrefs>;
  templates: Template[];
  customExercises: CustomExercise[];
  /** Finished workouts, newest first. */
  workouts: Workout[];
  allExercises: ExerciseDef[];
  exercise(id: ID): ExerciseDef;
  label(id: ID): string;
  prefsFor(id: ID): ExercisePrefs;
  /** Single-leg / single-arm: log left and right reps separately. */
  isUnilateral(id: ID): boolean;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  updatePrefs(id: ID, patch: Partial<ExercisePrefs>): Promise<void>;
}

const Ctx = createContext<AppData | null>(null);

const UNKNOWN = (id: ID): ExerciseDef => ({ id, name: 'Unknown exercise', category: 'Full body', equipment: 'other' });

export function AppDataProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [prefs, setPrefs] = useState<Record<ID, ExercisePrefs>>({});
  const [templates, setTemplates] = useState<Template[]>([]);
  const [customExercises, setCustom] = useState<CustomExercise[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);

  useEffect(() => {
    let alive = true;
    const load = async (what: string) => {
      const all = what === 'all';
      const [s, p, t, c, w] = await Promise.all([
        all || what === 'settings' ? store.getSettings() : null,
        all || what === 'prefs' ? store.getPrefs() : null,
        all || what === 'templates' ? store.listTemplates() : null,
        all || what === 'exercises' ? store.listCustomExercises() : null,
        all || what === 'workouts' ? store.listWorkouts() : null,
      ]);
      if (!alive) return;
      if (s) setSettings(s);
      if (p) setPrefs(p);
      if (t) setTemplates(t);
      if (c) setCustom(c);
      if (w) setWorkouts(w);
      setReady(true);
    };
    void load('all');
    const off = store.subscribe((e) => void load(e.type));
    return () => { alive = false; off(); };
  }, [store]);

  const allExercises = useMemo<ExerciseDef[]>(
    () => [...BUILT_IN_EXERCISES, ...customExercises].sort((a, b) => exerciseLabel(a).localeCompare(exerciseLabel(b))),
    [customExercises],
  );
  const byId = useMemo(() => new Map(allExercises.map((x) => [x.id, x])), [allExercises]);

  const exercise = useCallback((id: ID) => byId.get(id) ?? UNKNOWN(id), [byId]);
  const label = useCallback((id: ID) => exerciseLabel(byId.get(id) ?? UNKNOWN(id)), [byId]);
  const prefsFor = useCallback((id: ID) => resolvePrefs(id, prefs, settings), [prefs, settings]);
  const isUnilateral = useCallback((id: ID) => prefs[id]?.unilateral ?? byId.get(id)?.unilateral ?? false, [prefs, byId]);
  const updateSettings = useCallback((patch: Partial<Settings>) => store.saveSettings({ ...settings, ...patch }), [store, settings]);
  const updatePrefs = useCallback(
    (id: ID, patch: Partial<ExercisePrefs>) => {
      const next = { ...resolvePrefs(id, prefs, settings), ...patch };
      if (next.repMin > next.repMax) {
        if ('repMin' in patch) next.repMax = next.repMin; else next.repMin = next.repMax;
      }
      return store.savePrefs(id, next);
    },
    [store, prefs, settings],
  );

  const value: AppData = {
    ready, store, settings, prefs, templates, customExercises, workouts, allExercises,
    exercise, label, prefsFor, isUnilateral, updateSettings, updatePrefs,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppData(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppData must be used inside <AppDataProvider>');
  return v;
}
