# Overload

A workout tracker with progressive overload built in. You log sets and it suggests the next one:
one more rep, or a small weight jump once you reach the top of your rep range.
It's modeled on Strong and built with Expo / React Native + TypeScript, so it runs on the web now and can ship as an iPhone app later.

## Status

- [x] Core logic: progression suggestions, 1RM, personal records, friend leaderboards (tested)
- [x] Storage layer: on-device storage behind a swappable `DataStore` interface (tested)
- [x] Import from the first web version's backup
- [x] CI: tests, typecheck, web build and deploy to GitHub Pages
- [x] Screens: active workout with suggestions, templates, history, exercises, settings, rest timer
- [x] Home-screen install (icon, name, full screen)
- [x] CI smoke test: clicks through a full workout in an iPhone-sized browser on every push
- [x] Accounts: sign in with Google or an email code; data stored in your account (setup: [docs/ACCOUNTS.md](docs/ACCOUNTS.md))
- [ ] Friends and PR leaderboards (see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md))

## Run it

Requires Node 22.18 or newer.

```sh
npm install
npm run setup        # installs Expo-managed packages at versions matching the Expo SDK
npm run web          # open in a browser
npm start            # or scan the QR code with Expo Go on your iPhone
```

After the first `npm run setup`, commit `package-lock.json` so builds are reproducible.

## Tests

```sh
npm test             # core + storage tests, no install needed
npm run typecheck
```

## How suggestions work

Each exercise has a target rep range (default 8–12, editable per exercise). After each session:

| Last time            | Suggestion (primary)                  | Alternative               |
|----------------------|----------------------------------------|---------------------------|
| Inside the range     | Same weight, +1 rep                    | ~5% heavier, same reps    |
| Top of the range     | ~5% heavier at the reps your estimated 1RM predicts | Same weight, +1 rep |
| 2+ reps over the top | ~10% heavier                           | Same weight, +1 rep       |
| Below the range      | Same weight, +1 rep                    | ~5% lighter               |
| Below it twice       | Deload ~10%                            | Retry same weight         |

This follows the ACSM 2009 position stand on progression: add 2–10% load once you can do 1–2 reps
beyond your target. The logic is in `src/core/progression.ts`.

## Deploying

Pushing to `main` runs `.github/workflows/ci.yml`, which tests, builds and publishes the web app to
GitHub Pages. One-time setup: in the repo go to **Settings → Pages → Source: GitHub Actions**.
If the repo isn't named `overload`, change `experiments.baseUrl` in `app.json` to `/<repo-name>`.
