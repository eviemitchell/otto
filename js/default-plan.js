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
// startWeight (weight hint before any history), details (notes).

const DEFAULT_PLAN = {
  library: {
    'wrist-curls': { id: 'wrist-curls', name: 'wrist curls', kind: 'timer-weight', sets: 4, work: 60, setRest: 60, startWeight: 12, progression: 'off', details: '4 x 1 min at 12 lb.' },
    'half-crimp-hangs': { id: 'half-crimp-hangs', name: 'half-crimp hangs', kind: 'timer-weight', sets: 5, work: 10, setRest: 120, progression: 'complete', increment: 2.5, details: 'Warm up fully first. 5 x 10 sec on a 20mm edge, starting at +5 lb. Stop each hang with about 3 sec left in the tank. Add 2.5 lb once every set feels solid.' },
    'strength-pullups': { id: 'strength-pullups', name: 'pull-ups', kind: 'weight-reps', sets: 5, reps: 3, setRest: 150, progression: 'reps', increment: 2.5, details: '5x3 at bodyweight from a dead hang. Add 2.5 lb once every set feels solid.' },
    'hard-bouldering': { id: 'hard-bouldering', name: 'hard bouldering', kind: 'timer', sets: 1, duration: 2700, details: '45-60 min, favoring small holds.' },
    'rdls': { id: 'rdls', name: 'romanian deadlift', kind: 'weight-reps', sets: 3, repRange: '5-8', repHint: 8, setRest: 90, details: '3 sets of 5-8 reps' },
    'split-squat': { id: 'split-squat', name: 'split squat', kind: 'weight-reps', sets: 3, repRange: '6-8', repHint: 8, setRest: 90, details: '3 sets of 6-8 reps' },
    'leg-curls': { id: 'leg-curls', name: 'leg curls', kind: 'weight-reps', sets: 3, repRange: '6-8', repHint: 8, setRest: 90, details: '3 sets of 6-8 reps' },
    'row': { id: 'row', name: 'row', kind: 'weight-reps', sets: 3, repRange: '8-10', repHint: 10, setRest: 90, details: '3 sets of 8-10 reps' },
    'core-circuit': { id: 'core-circuit', name: 'body saw + side plank', kind: 'circuit', sets: 3, setRest: 45, steps: [{ label: 'Body saw', seconds: 30 }, { label: 'Rest', seconds: 45, rest: true }, { label: 'Side plank L', seconds: 20 }, { label: 'Switch', seconds: 5, rest: true }, { label: 'Side plank R', seconds: 20 }], details: '3 rounds: body saw 30 sec, then side plank 15-20 sec each side. The timer runs the whole round and moves on to the next one.' },
    'hollow-hold': { id: 'hollow-hold', name: 'hollow hold', kind: 'timer', sets: 3, duration: 20, setRest: 40, details: '3 x 15-20 sec.' },
    'dead-bug-pullover': { id: 'dead-bug-pullover', name: 'dumbbell dead bug pullover', kind: 'weight-reps', sets: 3, reps: 6, setRest: 45, details: '3x6 per side, starting at 8-10 lb. Lie on your back and hold one dumbbell over your chest with straight arms. Lower it behind your head as you extend one leg, keeping your lower back flat.' },
    'tuck-front-lever': { id: 'tuck-front-lever', name: 'tuck front lever', kind: 'reps', sets: 3, reps: 1, setRest: 45, details: '3 attempts, then hanging knee raises.' },
    'hanging-knee-raises': { id: 'hanging-knee-raises', name: 'hanging knee raises', kind: 'reps', sets: 3, reps: 8, setRest: 45, details: '3x8' },
    'open-hand-hangs': { id: 'open-hand-hangs', name: 'open-hand hangs', kind: 'timer-weight', sets: 3, work: 10, setRest: 60, assisted: true, progression: 'off', details: '3 x 10 sec, easy effort.' },
    'hard-bouldering-30': { id: 'hard-bouldering-30', name: 'hard bouldering', kind: 'timer', sets: 1, duration: 1800, details: '30 min' },
    'four-by-fours': { id: 'four-by-fours', name: '4x4s', kind: 'reps', sets: 3, reps: 4, setRest: 240, details: '3 rounds of 4 problems around V3 back to back.' },
    'assisted-pullups': { id: 'assisted-pullups', name: 'pull-ups', kind: 'weight-reps', sets: 3, repRange: '6-8', repHint: 8, setRest: 150, assisted: true, progression: 'reps', increment: 2.5, details: '3 sets of 6-8 reps with 15-20 lb of assistance.' },
    'bench': { id: 'bench', name: 'bench or push-ups', kind: 'weight-reps', sets: 3, repRange: '6-10', repHint: 10, setRest: 90, details: 'About 60 min total, no climbing. 3 sets of 6-10 reps.' },
    'ohp': { id: 'ohp', name: 'overhead press', kind: 'weight-reps', sets: 3, repRange: '6-8', repHint: 8, setRest: 90, details: '3 sets of 6-8 reps' },
    'straight-arm-pulldown': { id: 'straight-arm-pulldown', name: 'straight-arm cable pulldowns', kind: 'weight-reps', sets: 3, repRange: '8-10', repHint: 10, setRest: 90, details: '3 sets of 8-10 reps' },
    'reverse-fly': { id: 'reverse-fly', name: 'reverse fly', kind: 'weight-reps', sets: 2, reps: 12, setRest: 90, details: 'Reverse fly machine or cable reverse flys, 2x12.' },
    'tricep-pushdown': { id: 'tricep-pushdown', name: 'tricep pushdowns', kind: 'weight-reps', sets: 3, repRange: '10-12', repHint: 12, setRest: 90, details: '3 sets of 10-12 reps' },
    'half-crimp': { id: 'half-crimp', name: 'half crimp', kind: 'interval', sets: 1, reps: 20, work: 10, rest: 20, details: 'Half crimp x6, open three x6, half crimp front two x2, half crimp middle two x2, open front two x2, open middle two x2.' },
  },
  routines: [
    { id: 'mon-strength', name: 'mon · strength', days: [1], exerciseIds: ['wrist-curls', 'half-crimp-hangs', 'strength-pullups', 'hard-bouldering'] },
    { id: 'tue-legs-core', name: 'tue · legs + row, core', days: [2], exerciseIds: ['rdls', 'split-squat', 'leg-curls', 'row', 'core-circuit', 'hollow-hold', 'dead-bug-pullover', 'tuck-front-lever', 'hanging-knee-raises'] },
    { id: 'thu-endurance', name: 'thu · endurance + pulling', days: [4], exerciseIds: ['wrist-curls', 'open-hand-hangs', 'hard-bouldering-30', 'four-by-fours', 'assisted-pullups'] },
    { id: 'fri-push-core', name: 'fri · push + shoulders, core', days: [5], exerciseIds: ['bench', 'ohp', 'straight-arm-pulldown', 'reverse-fly', 'tricep-pushdown', 'core-circuit', 'hollow-hold', 'dead-bug-pullover', 'tuck-front-lever', 'hanging-knee-raises'] },
    { id: 'abrahangs', name: 'abrahangs', daily: true, days: [], habitId: 'seed-abrahangs', exerciseIds: ['half-crimp'] },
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
