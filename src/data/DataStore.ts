/**
 * The one interface the UI talks to for persistence.
 *
 * Today: `LocalStore` (on-device). Later: a store backed by an API/database
 * (see docs/ARCHITECTURE.md). Screens never import a concrete store; they get one
 * from `createStore()` via React context, so swapping storage is a one-line change.
 *
 * Rules every implementation follows:
 * - All methods are async (a network store needs that; the local one doesn't mind).
 * - `save*` stamps `updatedAt`; deletes are soft (`deletedAt`) so they can sync.
 * - `list*` and `get*` hide soft-deleted records.
 * - `subscribe` fires after any change, including ones from another device once syncing exists.
 */
import type { CustomExercise, ExercisePrefs, ID, Settings, Snapshot, Template, Workout } from '../core/index.ts';

export type StoreEvent =
  | { type: 'settings' }
  | { type: 'prefs' }
  | { type: 'templates' }
  | { type: 'exercises' }
  | { type: 'workouts' }
  | { type: 'active' }
  | { type: 'all' };

export interface DataStore {
  getSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<void>;

  getPrefs(): Promise<Record<ID, ExercisePrefs>>;
  savePrefs(exerciseId: ID, prefs: ExercisePrefs): Promise<void>;

  listCustomExercises(): Promise<CustomExercise[]>;
  saveCustomExercise(ex: CustomExercise): Promise<void>;
  deleteCustomExercise(id: ID): Promise<void>;

  listTemplates(): Promise<Template[]>;
  saveTemplate(t: Template): Promise<void>;
  deleteTemplate(id: ID): Promise<void>;

  /** Finished workouts, newest first. */
  listWorkouts(): Promise<Workout[]>;
  getWorkout(id: ID): Promise<Workout | null>;
  /** Saves a finished workout (or edits one). */
  saveWorkout(w: Workout): Promise<void>;
  deleteWorkout(id: ID): Promise<void>;

  /** The in-progress workout, if any. Saved often (every edit), so implementations should debounce remote writes. */
  getActiveWorkout(): Promise<Workout | null>;
  saveActiveWorkout(w: Workout | null): Promise<void>;

  exportSnapshot(): Promise<Snapshot>;
  /** Merges a snapshot in: records newer than what is stored win (by `updatedAt`). */
  importSnapshot(s: Snapshot): Promise<void>;

  subscribe(listener: (e: StoreEvent) => void): () => void;
}
