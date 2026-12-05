/**
 * The in-progress workout and the rest timer.
 * Edits update React state immediately and are saved to the store shortly after (debounced),
 * plus on app background / page hide, so nothing is lost if the phone locks mid-set.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { markPRs, newId, newSyncable, type ID, type TemplateItem, type Workout, type WorkoutSet } from '../core/index.ts';
import { beep } from '../ui/beep.ts';
import { useAppData } from './AppData.tsx';

export interface RestState {
  endsAt: number;
  total: number;
}

export interface FinishResult {
  workout: Workout;
  prCount: number;
}

interface ActiveCtx {
  loaded: boolean;
  active: Workout | null;
  start(name: string, items: TemplateItem[], templateId: ID | null): void;
  update(fn: (w: Workout) => Workout): void;
  discard(): Promise<void>;
  finish(): Promise<FinishResult | null>;
  rest: RestState | null;
  startRest(sec: number): void;
  adjustRest(deltaSec: number): void;
  stopRest(): void;
}

const Ctx = createContext<ActiveCtx | null>(null);

export const emptySet = (unilateral = false): WorkoutSet => ({ id: newId(), type: 'working', weight: null, reps: null, ...(unilateral ? { repsRight: null } : {}), done: false });

export function ActiveWorkoutProvider({ children }: { children: ReactNode }) {
  const { store, settings, workouts, isUnilateral } = useAppData();
  const [active, setActive] = useState<Workout | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [rest, setRest] = useState<RestState | null>(null);
  const ref = useRef<Workout | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);

  useEffect(() => {
    let alive = true;
    void store.getActiveWorkout().then((w) => {
      if (!alive) return;
      ref.current = w;
      setActive(w);
      setLoaded(true);
    });
    return () => { alive = false; };
  }, [store]);

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (!dirty.current) return;
    dirty.current = false;
    await store.saveActiveWorkout(ref.current);
  }, [store]);

  const commit = useCallback((w: Workout | null, immediate = false) => {
    ref.current = w;
    setActive(w);
    dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    if (immediate) void flush();
    else timer.current = setTimeout(() => void flush(), 400);
  }, [flush]);

  // Save when the app goes to the background or the page is hidden.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s !== 'active') void flush(); });
    let onHide: (() => void) | null = null;
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      onHide = () => { if (document.visibilityState === 'hidden') void flush(); };
      document.addEventListener('visibilitychange', onHide);
    }
    return () => {
      sub.remove();
      if (onHide) document.removeEventListener('visibilitychange', onHide);
    };
  }, [flush]);

  const start = useCallback((name: string, items: TemplateItem[], templateId: ID | null) => {
    const now = Date.now();
    commit({
      ...newSyncable(now),
      name,
      templateId,
      startedAt: now,
      finishedAt: null,
      unit: settings.unit,
      notes: '',
      exercises: items.map((i) => ({ id: newId(), exerciseId: i.exerciseId, sets: Array.from({ length: Math.max(1, i.sets) }, () => emptySet(isUnilateral(i.exerciseId))) })),
    }, true);
  }, [commit, settings.unit, isUnilateral]);

  const update = useCallback((fn: (w: Workout) => Workout) => {
    if (!ref.current) return;
    commit(fn(ref.current));
  }, [commit]);

  const stopRest = useCallback(() => setRest(null), []);

  const discard = useCallback(async () => {
    setRest(null);
    commit(null, true);
    await flush();
  }, [commit, flush]);

  const finish = useCallback(async (): Promise<FinishResult | null> => {
    const a = ref.current;
    if (!a) return null;
    const cleaned: Workout = {
      ...a,
      finishedAt: Date.now(),
      exercises: a.exercises
        .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done).map(({ suggestionIndex: _drop, ...s }) => s) }))
        .filter((e) => e.sets.length > 0),
    };
    const { workout, prCount } = markPRs(cleaned, workouts);
    await store.saveWorkout(workout);
    setRest(null);
    commit(null, true);
    await flush();
    return { workout, prCount };
  }, [commit, flush, store, workouts]);

  const startRest = useCallback((sec: number) => {
    if (sec > 0) setRest({ endsAt: Date.now() + sec * 1000, total: sec });
  }, []);
  const adjustRest = useCallback((d: number) => {
    setRest((r) => (r ? { endsAt: r.endsAt + d * 1000, total: Math.max(1, r.total + d) } : r));
  }, []);

  // Beep once when the rest timer runs out, then clear it shortly after.
  useEffect(() => {
    if (!rest) return;
    const left = rest.endsAt - Date.now();
    const t = setTimeout(() => {
      if (settings.restSound) beep();
      setTimeout(() => setRest((r) => (r && r.endsAt <= Date.now() ? null : r)), 2500);
    }, Math.max(0, left));
    return () => clearTimeout(t);
  }, [rest, settings.restSound]);

  return (
    <Ctx.Provider value={{ loaded, active, start, update, discard, finish, rest, startRest, adjustRest, stopRest }}>
      {children}
    </Ctx.Provider>
  );
}

export function useActiveWorkout(): ActiveCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('useActiveWorkout must be used inside <ActiveWorkoutProvider>');
  return v;
}

/** Re-render every `ms` while `on` is true (clocks, timers). */
export function useTicker(on: boolean, ms = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return;
    const i = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(i);
  }, [on, ms]);
  return now;
}
