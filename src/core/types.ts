/**
 * Domain model. Plain data only: no React, no storage, no network.
 *
 * Every stored record is `Syncable` so a server-backed store can be added later
 * without migrating the shape: stable ids, timestamps for last-write-wins merges,
 * soft deletes so deletions can be synced, and an owner id for multi-user/friends.
 */

export type ID = string;
export type Unit = 'lb' | 'kg';
/** Milliseconds since the Unix epoch. */
export type Timestamp = number;

export interface Syncable {
  id: ID;
  /** Owner. `null` until the user has an account; filled in when local data is first synced. */
  ownerId: ID | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  /** Soft delete. Lists hide these; a sync layer sends them so other devices delete too. */
  deletedAt: Timestamp | null;
}

export type Category = 'Chest' | 'Back' | 'Legs' | 'Shoulders' | 'Arms' | 'Core' | 'Full body' | 'Cardio';
export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight' | 'kettlebell' | 'other';

export interface ExerciseDef {
  /** Built-in ids are stable strings (`b-bench-press-barbell`) shared by every user, so friends' PRs line up. */
  id: ID;
  name: string;
  category: Category;
  equipment: Equipment;
  /** Single-leg / single-arm: sets log reps for the left and right side separately. */
  unilateral?: boolean;
}

/** A user-created exercise. Built-ins are not stored. */
export interface CustomExercise extends ExerciseDef, Syncable {}

export type SetType = 'working' | 'warmup';

export interface WorkoutSet {
  id: ID;
  type: SetType;
  weight: number | null;
  /** Reps, or the LEFT side's reps when `repsRight` is set (single-leg / single-arm exercises). */
  reps: number | null;
  /** Right side's reps for single-leg / single-arm sets. Absent for two-sided exercises. */
  repsRight?: number | null;
  done: boolean;
  /** Which suggestion option the user picked while logging (0 = primary). UI state; not used for stats. */
  suggestionIndex?: number;
  /** Set when this set beat the user's previous best estimated 1RM for the exercise. */
  isPR?: boolean;
}

export interface WorkoutExercise {
  id: ID;
  exerciseId: ID;
  sets: WorkoutSet[];
  notes?: string;
}

export interface Workout extends Syncable {
  name: string;
  templateId: ID | null;
  startedAt: Timestamp;
  /** `null` while the workout is in progress. */
  finishedAt: Timestamp | null;
  /** Unit the weights in this workout were entered in. Stats convert as needed. */
  unit: Unit;
  notes: string;
  exercises: WorkoutExercise[];
}

export interface TemplateItem {
  exerciseId: ID;
  sets: number;
}

export interface Template extends Syncable {
  name: string;
  items: TemplateItem[];
}

export interface ExercisePrefs {
  repMin: number;
  repMax: number;
  restSec: number;
  /** Overrides the exercise's own single-leg / single-arm setting. */
  unilateral?: boolean;
}

export interface Settings {
  unit: Unit;
  defaultRepMin: number;
  defaultRepMax: number;
  defaultRestSec: number;
  /** Reps added per progression step (1 or 2). */
  repStep: number;
  /** Smallest available weight jump, per unit. */
  incrementLb: number;
  incrementKg: number;
  restSound: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  unit: 'lb',
  defaultRepMin: 8,
  defaultRepMax: 12,
  defaultRestSec: 90,
  repStep: 1,
  incrementLb: 5,
  incrementKg: 2.5,
  restSound: true,
};

/** Everything a user owns, as one portable object (backups, first sync, import). */
export interface Snapshot {
  format: 'overload-snapshot';
  version: 2;
  exportedAt: Timestamp;
  settings: Settings;
  prefs: Record<ID, ExercisePrefs>;
  customExercises: CustomExercise[];
  templates: Template[];
  /** Finished and in-progress workouts. */
  workouts: Workout[];
}
