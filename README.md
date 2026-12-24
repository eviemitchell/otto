# Otto

A small, mobile-friendly habit and training tracker. Otto shows a week of check-in spaces for each habit, a training log with timers for your workout plan, and a progress view.

## Features

- **Habits:** daily habits, a number of days each week, several check-ins per day, or an amount (like a weigh-in). Check in from a weekly grid, reorder by dragging, and switch between light and dark themes.
- **Workouts:** routines from your plan, with set logging, hang/interval/circuit timers and a rest timer after every set. Routines scheduled for the selected day are listed first.
- **Plan editor** (Workouts › edit plan): add, rename, reorder and delete routines; pick their weekdays; add, remove and reorder exercises; and edit an exercise's sets, reps or rep range, timers, circuit steps, rest, notes and weight progression. Exercises live in one shared library, so an exercise used by several routines has one history.
- **Weight suggestions:** when an exercise's progression rule is met (every set hit the top of the rep range, or every set was finished), Otto suggests the next weight. Ticking a set off with blank fields logs the hinted reps and weight.
- **Workout summary:** finishing a workout shows its time, sets, volume, new personal bests and a comparison with the last time you did that routine.
- **Progress tab:** a year heatmap of training days, habit streaks with the last 7 days' completion, charts for amount habits, and a chart, personal bests and recent sessions for every exercise.
- **Backup:** everything is kept in this browser with `localStorage`; Home › Backup exports and imports a JSON file to move it between devices.

The "train" habit's weekly target follows the number of weekdays your routines are scheduled on.

## Run locally

Serve this folder with any static web server. For example:

```sh
python3 -m http.server 8765
```

Then open [http://localhost:8765](http://localhost:8765). There is no build step.

## Tests

The plan format, timer engine, progress maths, suggestions and streaks are unit-tested with Node's built-in test runner (Node 18+, no dependencies):

```sh
npm test
```

## Code layout

`index.html` holds the markup and `styles.css` the styles. The scripts in `js/` are plain classic scripts loaded in order and share one global scope:

| File | What it does |
| --- | --- |
| `core.js` | Pure logic with no DOM: dates, the plan/storage format and its migrations, the timer engine, exercise history, suggestions, session summaries and streaks. Also loaded by the tests. |
| `default-plan.js` | The starting workout plan, used on a fresh install and when upgrading older saved data. |
| `ui.js` | Small DOM and formatting helpers. |
| `store.js` | `localStorage`, the habit presets, backup export and import. |
| `habits.js`, `home.js`, `workouts.js`, `plan-editor.js`, `progress.js` | One file per screen. |
| `main.js` | Tab navigation and start-up. |

Old workout plans are kept in `archive/` for reference.

## Next direction

RFID/NFC tap-to-check-in is a planned extension. Check-ins currently use the on-screen controls; tag reading is not implemented yet.
