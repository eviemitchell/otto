// The starting workout plan. Once Otto has saved a plan in the browser, edits happen in the
// in-app plan editor and this file is only used for fresh installs and to upgrade older saved data.
//
// Exercises live in one library and routines list them by id, so an exercise shared by several
// routines (like the core work on Tuesday and Friday) keeps a single history.
// Days use ISO weekday numbers: Monday = 1 … Sunday = 7.
//
// Exercise fields: kind (see EXERCISE_KINDS in core.js), sets, reps (fixed) or repRange + repHint (top of the range),
// setRest (seconds between sets), work / rest / duration (timers, in seconds), steps (circuits),
// assisted (weight may be negative), progression ('reps' | 'complete' | 'off') and increment (lb),
// startWeight (weight hint before any history: a logged working max, a weight from the notes, else 5 lb), details (notes).

const DEFAULT_PLAN = {
  library: {
    "wrist-curls": { id: "wrist-curls", name: "wrist curls", kind: "timer-weight", sets: 4, work: 60, setRest: 60, startWeight: 12, progression: "off", details: "4 x 1 min at 12 lb." },
    "half-crimp-hangs": { id: "half-crimp-hangs", name: "max hangs", kind: "timer-weight", sets: 5, setRest: 120, work: 10, progression: "complete", increment: 2.5, startWeight: 5, details: "5 x 10 sec on a 20mm edge, max weight." },
    "strength-pullups": { id: "strength-pullups", name: "weighted pull-ups", kind: "weight-reps", sets: 5, setRest: 150, repRange: "3-5", repHint: 5, progression: "reps", increment: 2.5, startWeight: 9, details: "5x3 starting at +5lbs. build to 5x5, then add weight." },
    "hard-bouldering": { id: "hard-bouldering", name: "projecting", kind: "timer", sets: 1, setRest: 60, duration: 2700, details: "45-60 min, favoring small holds." },
    "rdls": { id: "rdls", name: "romanian deadlift", kind: "weight-reps", sets: 3, repRange: "5-8", repHint: 8, setRest: 90, startWeight: 110, details: "3 sets of 5-8 reps" },
    "split-squat": { id: "split-squat", name: "split squat", kind: "weight-reps", sets: 3, repRange: "6-8", repHint: 8, setRest: 90, startWeight: 5, details: "3 sets of 6-8 reps" },
    "leg-curls": { id: "leg-curls", name: "leg curls", kind: "weight-reps", sets: 3, repRange: "6-8", repHint: 8, setRest: 90, startWeight: 5, details: "3 sets of 6-8 reps" },
    "row": { id: "row", name: "row", kind: "weight-reps", sets: 3, repRange: "8-10", repHint: 10, setRest: 90, startWeight: 110, details: "3 sets of 8-10 reps" },
    "core-circuit": { id: "core-circuit", name: "body saw + side plank", kind: "circuit", sets: 3, setRest: 45, steps: [{"label": "Body saw", "seconds": 30}, {"label": "Rest", "seconds": 45, "rest": true}, {"label": "Side plank L", "seconds": 20}, {"label": "Switch", "seconds": 5, "rest": true}, {"label": "Side plank R", "seconds": 20}], details: "3 rounds: body saw 30 sec, then side plank 15-20 sec each side. The timer runs the whole round and moves on to the next one." },
    "hollow-hold": { id: "hollow-hold", name: "hollow hold", kind: "timer", sets: 3, duration: 20, setRest: 40, details: "3 x 15-20 sec." },
    "dead-bug-pullover": { id: "dead-bug-pullover", name: "dumbbell dead bug pullover", kind: "weight-reps", sets: 3, reps: 6, setRest: 45, startWeight: 8, details: "3x6 per side, starting at 8-10 lb. Lie on your back and hold one dumbbell over your chest with straight arms. Lower it behind your head as you extend one leg, keeping your lower back flat." },
    "tuck-front-lever": { id: "tuck-front-lever", name: "tuck front lever", kind: "reps", sets: 3, reps: 1, setRest: 45, details: "3 attempts, then hanging knee raises." },
    "hanging-knee-raises": { id: "hanging-knee-raises", name: "hanging knee raises", kind: "reps", sets: 3, reps: 8, setRest: 45, details: "3x8" },
    "open-hand-hangs": { id: "open-hand-hangs", name: "minimum edge hang", kind: "timer", sets: 3, setRest: 180, duration: 10, details: "3 x 10 sec, half-crimp or open-hand, 80% intensity or 3-second buffer to failure" },
    "hard-bouldering-30": { id: "hard-bouldering-30", name: "projecting", kind: "timer", sets: 1, setRest: 60, duration: 1800, details: "dynos, overhang, technique focus." },
    "four-by-fours": { id: "four-by-fours", name: "4x4s", kind: "reps", sets: 3, reps: 4, setRest: 240, details: "3 rounds of 4 problems around V3 back to back." },
    "assisted-pullups": { id: "assisted-pullups", name: "bw pull-ups", kind: "weight-reps", sets: 5, setRest: 180, repRange: "5-10", repHint: 10, progression: "off", increment: 2.5, startWeight: 0, details: "attempt 10 in a row, then attempt 5x5 set" },
    "bench": { id: "bench", name: "bench or push-ups", kind: "weight-reps", sets: 3, repRange: "6-10", repHint: 10, setRest: 90, startWeight: 60, details: "About 60 min total, no climbing. 3 sets of 6-10 reps." },
    "ohp": { id: "ohp", name: "overhead press", kind: "weight-reps", sets: 3, repRange: "6-8", repHint: 8, setRest: 90, startWeight: 40, details: "3 sets of 6-8 reps" },
    "straight-arm-pulldown": { id: "straight-arm-pulldown", name: "straight-arm cable pulldowns", kind: "weight-reps", sets: 3, repRange: "8-10", repHint: 10, setRest: 90, startWeight: 5, details: "3 sets of 8-10 reps" },
    "reverse-fly": { id: "reverse-fly", name: "reverse fly", kind: "weight-reps", sets: 2, reps: 12, setRest: 90, startWeight: 5, details: "Reverse fly machine or cable reverse flys, 2x12." },
    "tricep-pushdown": { id: "tricep-pushdown", name: "tricep pushdowns", kind: "weight-reps", sets: 3, repRange: "10-12", repHint: 12, setRest: 90, startWeight: 50, details: "3 sets of 10-12 reps" },
    "half-crimp": { id: "half-crimp", name: "half crimp", kind: "interval", sets: 1, reps: 20, work: 10, rest: 20, details: "Half crimp x6, open three x6, half crimp front two x2, half crimp middle two x2, open front two x2, open middle two x2." },
  },
  routines: [
    { id: "mon-strength", name: "climb: max strength, projecting", days: [1], exerciseIds: ["wrist-curls", "half-crimp-hangs", "strength-pullups", "hard-bouldering"] },
    { id: "tue-legs-core", name: "gym: legs, row, core", days: [2], exerciseIds: ["rdls", "leg-curls", "row", "core-circuit", "hollow-hold", "dead-bug-pullover", "tuck-front-lever", "hanging-knee-raises"] },
    { id: "thu-endurance", name: "climb: minimum edge, volume", days: [4], exerciseIds: ["wrist-curls", "open-hand-hangs", "assisted-pullups", "hard-bouldering-30", "four-by-fours"] },
    { id: "fri-push-core", name: "gym: push, core", days: [5], exerciseIds: ["bench", "ohp", "straight-arm-pulldown", "reverse-fly", "tricep-pushdown", "core-circuit", "hollow-hold", "dead-bug-pullover", "tuck-front-lever", "hanging-knee-raises"] },
    { id: "abrahangs", name: "abrahangs", daily: true, days: [], habitId: "seed-abrahangs", exerciseIds: ["half-crimp"] },
  ],
};

// Records from before Otto tracked them, added once to saved data (see applyStartingData in core.js).
// Undated ones are logged on 2026-12-29, the day they were entered. Sets are [weight, reps].
const STARTING_DATA = {
  habitEntries: { 'seed-weigh': { '2026-04-14': 121, '2026-09-15': 116, '2026-12-29': 120 } },
  sessions: {
    '2026-05-26|starting-point': { 'strength-pullups': [[9, 2]] },
    // Shoulder press one-rep max, logged before the working set so suggestions follow the working weight.
    '2026-12-29|starting-1rm': { ohp: [[45, 1]] },
    '2026-12-29|starting-point': { ohp: [[40, 8]], 'tricep-pushdown': [[50, 10]], row: [[110, 5]], rdls: [[110, 5]], bench: [[60, 5]] },
  },
};
if (typeof module === 'object' && module.exports) module.exports = { DEFAULT_PLAN, STARTING_DATA };
