# Architecture

Overload is an Expo (React Native) app written in TypeScript. One codebase runs on the web today
(hosted on GitHub Pages) and can be built as a native iPhone app later.

## Layers

```
app/            Screens (Expo Router). UI only. Talks to storage through useStore().
src/data/       Persistence. DataStore interface + implementations.
src/core/       Pure domain logic. No React, no storage, no network. Fully unit-tested.
tests/          node:test tests for core and data (run with `npm test`, no install needed).
```

Rules that keep porting and swapping storage cheap:

1. **`src/core` imports nothing from React Native, Expo or storage.** Progression suggestions,
   1RM math, personal records and leaderboards live here. They would run unchanged on a server.
2. **Screens never import a concrete store.** They call `useStore()` / `useStoreQuery()`, which
   return whatever `createStore()` built. Switching to server storage is a change in one file.
3. **Records are derived, not stored.** PRs are computed from the workout log, so they can't drift.

## Data model (sync-ready from day one)

Every stored record (`Workout`, `Template`, `CustomExercise`) extends `Syncable`:

| Field       | Why it exists now                                                        |
|-------------|--------------------------------------------------------------------------|
| `id`        | UUID made on the device, so records can be created offline and synced.   |
| `ownerId`   | `null` until the user has an account; set when local data is first uploaded. |
| `updatedAt` | Last-write-wins merging between devices.                                 |
| `deletedAt` | Soft delete, so a deletion on one device reaches the others.             |

Built-in exercise ids are stable strings (`b-bench-press-barbell`) shared by all users. That is what
lets friends' records line up for leaderboards. Never rename them; add new ones instead.

Weights are stored as entered, with the workout's `unit`. Records and leaderboards convert to kg
internally so people using lb and kg can be compared.

## Moving to accounts and a server (later)

`DataStore` is already async and event-based, so a network store fits the same interface.
The likely path:

1. **Pick a backend.** Supabase (Postgres + auth + row-level security) fits well: workouts, templates
   and exercises map to tables, each row with `owner_id`. Firebase would also work.
2. **Add `SyncedStore`** implementing `DataStore`: reads and writes go to `LocalStore` first (fast,
   works offline), then a background sync pushes records whose `updatedAt` is newer than the last
   sync and pulls remote changes, merging by `updatedAt`. Soft-deleted rows sync like any other change.
3. **First sign-in:** `exportSnapshot()` from the local store, set `ownerId` on every record, upload.
4. **`createStore()`** returns `SyncedStore` when signed in, `LocalStore` otherwise.

The active (in-progress) workout is saved on every edit; a synced store should debounce remote writes
for it and only push the finished workout eagerly.

## Friends and PR competition (later)

The pieces already in `src/core/records.ts`:

- `computeRecords(workouts)`: best estimated 1RM, heaviest set, most reps and best set volume per exercise.
- `markPRs(workout, earlier)`: flags new PRs when a workout is finished.
- `SharedRecords` / `toShared(...)`: what a user shares with friends, which is **derived records only, never the raw log**.
- `leaderboard(people, exerciseId, metric)`: ranks friends on one exercise and metric, handling units and ties.

Server side this needs: profiles (display name), a friendships table (request/accept), and either
a `records` table updated when a workout is finished or a view computing records from workouts.
Row-level security lets a user read friends' records but never their workouts.

Ideas for later: weekly challenges (most volume, most sessions), bodyweight-relative strength
(needs an optional bodyweight field), and PR notifications.

## Native iPhone build (later)

Everything in `app/` uses React Native components, so `npx expo run:ios` or an EAS Build produces a
native app. The rest timer would move to local notifications so it fires when the app is in the background.
