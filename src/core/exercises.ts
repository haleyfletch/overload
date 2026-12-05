import type { Category, Equipment, ExerciseDef, ID } from './types.ts';

export const CATEGORIES: Category[] = ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core', 'Full body', 'Cardio'];

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  machine: 'Machine',
  cable: 'Cable',
  bodyweight: 'Bodyweight',
  kettlebell: 'Kettlebell',
  other: 'Other',
};

const LIB: [string, Category, Equipment, boolean?][] = [
  ['Bench Press', 'Chest', 'barbell'], ['Incline Bench Press', 'Chest', 'barbell'], ['Decline Bench Press', 'Chest', 'barbell'],
  ['Bench Press', 'Chest', 'dumbbell'], ['Incline Bench Press', 'Chest', 'dumbbell'], ['Chest Fly', 'Chest', 'dumbbell'],
  ['Chest Fly', 'Chest', 'machine'], ['Cable Crossover', 'Chest', 'cable'], ['Chest Press', 'Chest', 'machine'],
  ['Push Up', 'Chest', 'bodyweight'], ['Chest Dip', 'Chest', 'bodyweight'],
  ['Deadlift', 'Back', 'barbell'], ['Bent Over Row', 'Back', 'barbell'], ['Pendlay Row', 'Back', 'barbell'],
  ['Row', 'Back', 'dumbbell'], ['Seated Row', 'Back', 'cable'], ['Lat Pulldown', 'Back', 'cable'],
  ['Pull Up', 'Back', 'bodyweight'], ['Chin Up', 'Back', 'bodyweight'], ['T-Bar Row', 'Back', 'machine'],
  ['Back Extension', 'Back', 'bodyweight'], ['Shrug', 'Back', 'dumbbell'], ['Face Pull', 'Back', 'cable'],
  ['Single Arm Row', 'Back', 'dumbbell', true], ['Single Arm Lat Pulldown', 'Back', 'cable', true],
  ['Squat', 'Legs', 'barbell'], ['Front Squat', 'Legs', 'barbell'], ['Romanian Deadlift', 'Legs', 'barbell'],
  ['Romanian Deadlift', 'Legs', 'dumbbell'], ['Hip Thrust', 'Legs', 'barbell'], ['Leg Press', 'Legs', 'machine'],
  ['Hack Squat', 'Legs', 'machine'], ['Leg Extension', 'Legs', 'machine'], ['Lying Leg Curl', 'Legs', 'machine'],
  ['Seated Leg Curl', 'Legs', 'machine'], ['Bulgarian Split Squat', 'Legs', 'dumbbell', true], ['Walking Lunge', 'Legs', 'dumbbell', true],
  ['Goblet Squat', 'Legs', 'dumbbell'], ['Standing Calf Raise', 'Legs', 'machine'], ['Seated Calf Raise', 'Legs', 'machine'],
  ['Hip Abduction', 'Legs', 'machine'], ['Hip Adduction', 'Legs', 'machine'], ['Glute Kickback', 'Legs', 'cable', true],
  ['Single Leg Romanian Deadlift', 'Legs', 'dumbbell', true], ['Step Up', 'Legs', 'dumbbell', true], ['Reverse Lunge', 'Legs', 'dumbbell', true],
  ['Single Leg Press', 'Legs', 'machine', true], ['Single Leg Extension', 'Legs', 'machine', true], ['Single Leg Curl', 'Legs', 'machine', true],
  ['Pistol Squat', 'Legs', 'bodyweight', true], ['Single Leg Glute Bridge', 'Legs', 'bodyweight', true], ['Single Leg Calf Raise', 'Legs', 'bodyweight', true],
  ['Overhead Press', 'Shoulders', 'barbell'], ['Shoulder Press', 'Shoulders', 'dumbbell'], ['Shoulder Press', 'Shoulders', 'machine'],
  ['Arnold Press', 'Shoulders', 'dumbbell'], ['Lateral Raise', 'Shoulders', 'dumbbell'], ['Lateral Raise', 'Shoulders', 'cable'],
  ['Front Raise', 'Shoulders', 'dumbbell'], ['Single Arm Shoulder Press', 'Shoulders', 'dumbbell', true], ['Reverse Fly', 'Shoulders', 'dumbbell'], ['Reverse Fly', 'Shoulders', 'machine'],
  ['Upright Row', 'Shoulders', 'barbell'],
  ['Bicep Curl', 'Arms', 'barbell'], ['Bicep Curl', 'Arms', 'dumbbell'], ['Hammer Curl', 'Arms', 'dumbbell'],
  ['Preacher Curl', 'Arms', 'machine'], ['Bicep Curl', 'Arms', 'cable'], ['Triceps Pushdown', 'Arms', 'cable'],
  ['Overhead Triceps Extension', 'Arms', 'cable'], ['Skullcrusher', 'Arms', 'barbell'], ['Triceps Dip', 'Arms', 'bodyweight'],
  ['Close Grip Bench Press', 'Arms', 'barbell'],
  ['Plank', 'Core', 'bodyweight'], ['Crunch', 'Core', 'bodyweight'], ['Hanging Leg Raise', 'Core', 'bodyweight'],
  ['Cable Crunch', 'Core', 'cable'], ['Russian Twist', 'Core', 'bodyweight'], ['Ab Wheel Rollout', 'Core', 'other'],
  ['Kettlebell Swing', 'Full body', 'kettlebell'], ['Clean and Press', 'Full body', 'barbell'], ['Thruster', 'Full body', 'barbell'],
  ['Farmers Walk', 'Full body', 'dumbbell'],
  ['Rowing Machine', 'Cardio', 'machine'], ['Treadmill', 'Cardio', 'machine'], ['Stationary Bike', 'Cardio', 'machine'],
  ['Jump Rope', 'Cardio', 'other'],
];

/** Stable id scheme. Must never change: ids are stored in workouts and shared between friends. */
export const builtInId = (name: string, equipment: Equipment): ID =>
  'b-' + `${name}-${equipment}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export const BUILT_IN_EXERCISES: readonly ExerciseDef[] = Object.freeze(
  LIB.map(([name, category, equipment, unilateral]) => ({ id: builtInId(name, equipment), name, category, equipment, ...(unilateral ? { unilateral: true } : {}) })),
);

export function exerciseLabel(x: ExerciseDef): string {
  return x.equipment === 'other' || x.equipment === 'bodyweight' ? x.name : `${x.name} (${EQUIPMENT_LABEL[x.equipment]})`;
}
