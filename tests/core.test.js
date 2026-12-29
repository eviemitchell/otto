const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../js/core.js');
const { DEFAULT_PLAN, STARTING_DATA } = require('../js/default-plan.js');

const day = key => core.dateFromKey(key);
const setsOf = (...done) => done.map(d => ({ done: d, weight: '', reps: '', seconds: '' }));

test('parseRepTarget reads fixed reps and ranges', () => {
  assert.deepEqual(core.parseRepTarget('8'), { reps: 8 });
  assert.deepEqual(core.parseRepTarget(' 6 – 8 '), { repRange: '6-8', repHint: 8 });
  assert.deepEqual(core.parseRepTarget(''), {});
  assert.equal(core.parseRepTarget('8-6'), null);
  assert.equal(core.parseRepTarget('lots'), null);
});

test('parseClock reads seconds and m:ss', () => {
  assert.equal(core.parseClock('90'), 90);
  assert.equal(core.parseClock('1:30'), 90);
  assert.equal(core.parseClock(''), null);
  assert.equal(core.parseClock('1:3x'), null);
});

test('migrating format 1 data keeps custom exercises and uses the plan names', () => {
  const legacy = {
    completions: { '2026-12-07': { 'mon-strength': '2026-12-07' } },
    sessions: { '2026-12-07|mon-strength': { exerciseSets: { 'strength-pullups': setsOf(true) } } },
    customExercises: { 'tue-legs-core': [{ id: 'custom-1', name: 'calf raises', kind: 'weight-reps', sets: 1 }], 'climbing-a': [{ id: 'custom-2', name: 'old', kind: 'reps', sets: 1 }] },
    exerciseNames: { 'tue-legs-core': { rdls: 'RDL' } },
    routineNames: { 'mon-strength': 'strength day' },
  };
  const data = core.migrateWorkoutData(legacy, DEFAULT_PLAN);
  assert.equal(data.version, 2);
  assert.equal(data.routines.find(r => r.id === 'mon-strength').name, 'climb: max strength, projecting');
  assert.equal(data.library.rdls.name, 'romanian deadlift');
  assert.equal(data.library['custom-1'].setRest, core.NEW_EXERCISE_REST);
  assert.ok(data.routines.find(r => r.id === 'tue-legs-core').exerciseIds.includes('custom-1'));
  assert.ok(data.library['custom-2'], 'custom exercises from archived routines stay in the library');
  assert.deepEqual(data.sessions, legacy.sessions);
  assert.equal(data.customExercises, undefined);
});

test('migration of current data converts restAfterCheck and drops unknown exercise ids', () => {
  const data = core.migrateWorkoutData({
    library: { a: { name: 'a', kind: 'reps', sets: 2, restAfterCheck: 30 } },
    routines: [{ id: 'r', name: 'r', days: [1, 9], exerciseIds: ['a', 'missing'] }],
    completions: {}, sessions: {},
  }, DEFAULT_PLAN);
  assert.equal(data.library.a.setRest, 30);
  assert.equal(data.library.a.restAfterCheck, undefined);
  assert.deepEqual(data.routines[0].days, [1]);
  assert.deepEqual(data.routines[0].exerciseIds, ['a']);
});

test('default plan is valid and schedules four training days', () => {
  const data = core.validateWorkoutData(core.emptyWorkoutData(DEFAULT_PLAN));
  for (const routine of data.routines) for (const id of routine.exerciseIds) assert.ok(data.library[id], `${routine.id} uses ${id}`);
  assert.equal(core.trainingDaysPerWeek(data.routines), 4);
});

test('routines scheduled for the day come first, done ones last', () => {
  const routines = [{ id: 'a', days: [1] }, { id: 'b', days: [2] }, { id: 'c', daily: true, days: [] }];
  const tuesday = day('2026-12-08');
  assert.deepEqual(core.orderRoutinesForDate(routines, tuesday, () => false).map(r => r.id), ['b', 'c', 'a']);
  assert.deepEqual(core.orderRoutinesForDate(routines, tuesday, r => r.id === 'b').map(r => r.id), ['c', 'a', 'b']);
});

test('interval timer runs reps, rests between reps, then rests between sets', () => {
  const exercise = { kind: 'interval', sets: 2, reps: 2, work: 10, rest: 5, setRest: 60 };
  const sets = setsOf(false, false);
  let timer = core.startWork({ exerciseId: 'x' }, exercise, sets, 0, 0);
  assert.equal(timer.endsAt, 10000);
  let step = core.advanceTimer(timer, exercise, sets, 10000);
  assert.equal(step.timer.phase, 'rest');
  step = core.advanceTimer(step.timer, exercise, sets, 15000);
  assert.equal(step.timer.phase, 'work');
  step = core.advanceTimer(step.timer, exercise, sets, 25000);
  assert.equal(step.completedSet, 0);
  assert.equal(step.timer.phase, 'set-rest');
  assert.equal(step.timer.endsAt, 85000);
  sets[0].done = true;
  step = core.advanceTimer(step.timer, exercise, sets, 85000);
  assert.equal(step.timer.phase, 'work');
  assert.equal(step.timer.setIndex, 1);
});

test('circuit timer walks its steps and finishes the last round without a rest', () => {
  const exercise = { kind: 'circuit', sets: 2, setRest: 45, steps: [{ label: 'A', seconds: 30 }, { label: 'Rest', seconds: 10, rest: true }, { label: 'B', seconds: 20 }] };
  const sets = setsOf(true, false);
  let timer = core.startWork({}, exercise, sets, 1, 0);
  assert.equal(core.circuitStep(exercise, timer).label, 'A');
  let step = core.advanceTimer(timer, exercise, sets, 30000);
  assert.ok(core.isRestPhase(exercise, step.timer));
  step = core.advanceTimer(step.timer, exercise, sets, 40000);
  assert.equal(core.circuitStep(exercise, step.timer).label, 'B');
  step = core.advanceTimer(step.timer, exercise, sets, 60000);
  assert.equal(step.completedSet, 1);
  assert.equal(step.timer, null);
});

test('a plain timer with no set rest goes straight to the next set', () => {
  const exercise = { kind: 'timer', sets: 2, duration: 20, setRest: 0 };
  const step = core.advanceTimer(core.startWork({}, exercise, setsOf(false, false), 0, 0), exercise, setsOf(false, false), 20000);
  assert.equal(step.completedSet, 0);
  assert.equal(step.timer.phase, 'work');
  assert.equal(step.timer.setIndex, 1);
});

test('rest after ticking a set off', () => {
  const exercise = { kind: 'weight-reps', sets: 3, setRest: 90 };
  const timer = core.startCheckRest({}, exercise, setsOf(true, false, false), 0, 1000);
  assert.equal(timer.phase, 'check-rest');
  assert.equal(timer.endsAt, 91000);
  assert.equal(core.startCheckRest({}, exercise, setsOf(true, true, true), 2, 0), null, 'no rest after the last set');
  assert.equal(core.advanceTimer(timer, exercise, setsOf(true, false, false), 91000).timer, null);
  assert.equal(core.startCheckRest({}, { kind: 'timer', sets: 1 }, setsOf(true), 0, 0), null, 'single-set exercises never rest');
});

const liftSessions = {
  '2026-12-01|tue': { exerciseSets: { rdls: [{ done: true, weight: '100', reps: '8' }, { done: true, weight: '100', reps: '8' }, { done: true, weight: '100', reps: '7' }] } },
  '2026-12-08|tue': { exerciseSets: { rdls: [{ done: true, weight: '105', reps: '8' }, { done: true, weight: '105', reps: '8' }, { done: true, weight: '105', reps: '8' }] } },
  '2026-12-10|tue': { exerciseSets: { rdls: [{ done: false, weight: '200', reps: '8' }] } },
};
const rdl = { id: 'rdls', kind: 'weight-reps', sets: 3, repRange: '5-8', repHint: 8 };

test('exercise history totals completed sets only', () => {
  const history = core.exerciseHistory(liftSessions, rdl);
  assert.equal(history.length, 2);
  assert.deepEqual(history.map(h => h.topWeight), [100, 105]);
  assert.equal(history[0].volume, 100 * 23);
  assert.equal(history[1].totalReps, 24);
  const marked = core.markBests(history, 'topWeight');
  assert.deepEqual(marked.map(h => h.isBest), [false, true]);
});

test('weight suggestions follow the progression rule', () => {
  assert.equal(core.suggestWeight(liftSessions, rdl, '2026-12-08'), null, 'one set missed the target');
  assert.deepEqual(core.suggestWeight(liftSessions, rdl, '2026-12-15'), { weight: 107.5, previous: 105, reason: 'every set hit 8 reps last time' });
  assert.equal(core.suggestWeight(liftSessions, { ...rdl, progression: 'off' }, '2026-12-15'), null);
  const assisted = { id: 'p', kind: 'weight-reps', sets: 1, reps: 6, assisted: true, progression: 'reps' };
  const sessions = { '2026-12-01|x': { exerciseSets: { p: [{ done: true, weight: '-15', reps: '6' }] } } };
  assert.equal(core.suggestWeight(sessions, assisted, '2026-12-02').weight, -12.5, 'assistance goes down');
  const hangs = { id: 'h', kind: 'timer-weight', sets: 2, progression: 'complete', increment: 2.5 };
  const hangSessions = { '2026-12-01|x': { exerciseSets: { h: [{ done: true, weight: '5' }, { done: true, weight: '5' }] } } };
  assert.equal(core.suggestWeight(hangSessions, hangs, '2026-12-02').weight, 7.5);
  assert.equal(core.previousWeight(liftSessions, rdl, '2026-12-09'), '105');
});

test('session summary finds new bests and compares with last time', () => {
  const data = { library: { rdls: rdl }, routines: [], sessions: {
    ...liftSessions,
    '2026-12-08|tue': { ...liftSessions['2026-12-08|tue'], startedAt: '2026-12-08T10:00:00Z', finishedAt: '2026-12-08T10:45:00Z' },
  } };
  const routine = { id: 'tue', exerciseIds: ['rdls'] };
  const summary = core.summarizeSession(data, routine, day('2026-12-08'));
  assert.equal(summary.setsDone, 3);
  assert.equal(summary.durationMs, 45 * 60000);
  assert.deepEqual(summary.bests.map(b => b.metric), ['topWeight', 'volume', 'totalReps']);
  assert.equal(summary.previous.date, '2026-12-01');
  assert.equal(summary.previous.volume, 2300);
});

test('daily streaks survive an unfinished today', () => {
  const habit = { type: 'daily', target: 1, entries: { '2026-12-01': 1, '2026-12-02': 1, '2026-12-03': 1, '2026-12-05': 1, '2026-12-06': 1 } };
  assert.deepEqual(core.habitStreaks(habit, day('2026-12-07')), { current: 2, best: 3, unit: 'days' });
  assert.equal(core.habitStreaks(habit, day('2026-12-08')).current, 0);
});

test('weekly streaks count weeks that met the target', () => {
  const habit = { type: 'weekly', target: 2, entries: { '2026-11-24': 1, '2026-11-26': 1, '2026-12-01': 1, '2026-12-03': 1, '2026-12-08': 1 } };
  assert.deepEqual(core.habitStreaks(habit, day('2026-12-09')), { current: 2, best: 2, unit: 'weeks' });
});

test('times habits need the full count for a day to count', () => {
  const habit = { type: 'times', target: 2, entries: { '2026-12-01': 2, '2026-12-02': 1 } };
  assert.equal(core.habitStreaks(habit, day('2026-12-02')).current, 1);
});

test('training day counts come from weekly routine completions', () => {
  const counts = core.trainingDayCounts({ '2026-12-07': { a: '2026-12-08', b: '2026-12-08', 'c:2026-12-09': '2026-12-09' } });
  assert.deepEqual(counts, { '2026-12-08': 2 }, 'daily routines are not training days');
});

test('blank weights count as bodyweight', () => {
  const pullups = { id: 'p', kind: 'weight-reps', sets: 2, reps: 3, progression: 'reps' };
  const sessions = { '2026-12-01|x': { exerciseSets: { p: [{ done: true, weight: '', reps: '3' }, { done: true, weight: '', reps: '3' }] } } };
  const [entry] = core.exerciseHistory(sessions, pullups);
  assert.equal(entry.topWeight, null, 'no heaviest set without a weight');
  assert.equal(entry.volume, 0);
  assert.equal(entry.totalReps, 6);
  assert.equal(core.suggestWeight(sessions, pullups, '2026-12-02').weight, 2.5, 'first added weight after bodyweight');
});

test('starting data is added once without overwriting logged records', () => {
  const data = core.emptyWorkoutData(DEFAULT_PLAN);
  const habits = [{ id: 'seed-weigh', entries: { '2026-09-15': 117 } }];
  data.sessions['2026-12-29|starting-point'] = { exerciseSets: { rdls: [{ done: true, weight: '115', reps: '5' }] } };
  assert.equal(core.applyStartingData(habits, data, STARTING_DATA), true);
  assert.deepEqual(habits[0].entries, { '2026-04-14': 121, '2026-09-15': 117, '2026-12-29': 120 });
  assert.equal(data.sessions['2026-12-29|starting-point'].exerciseSets.rdls[0].weight, '115', 'logged set kept');
  assert.equal(data.sessions['2026-12-29|starting-point'].exerciseSets.bench[0].weight, '60');
  assert.equal(core.applyStartingData(habits, data, STARTING_DATA), false, 'second run changes nothing');
  core.validateWorkoutData(data);
  const ohp = data.library.ohp;
  assert.equal(core.exerciseHistory(data.sessions, ohp).at(-1).topWeight, 40, 'working set is the latest entry');
  assert.equal(core.previousWeight(data.sessions, ohp, '2026-12-30'), '40', 'hint is the working weight, not the max');
  assert.equal(core.previousWeight(data.sessions, data.library['strength-pullups'], '2026-12-30'), '9');
});

test('wrist curls open both climbing days', () => {
  const ids = id => DEFAULT_PLAN.routines.find(r => r.id === id).exerciseIds[0];
  assert.equal(ids('mon-strength'), 'wrist-curls');
  assert.equal(ids('thu-endurance'), 'wrist-curls');
  assert.equal(DEFAULT_PLAN.library['wrist-curls'].startWeight, 12);
});

test('every weighted exercise has a hint weight that logged weights override', () => {
  const sessions = {};
  core.applyStartingData([], { library: DEFAULT_PLAN.library, sessions }, STARTING_DATA);
  for (const routine of DEFAULT_PLAN.routines) for (const id of routine.exerciseIds) {
    const exercise = DEFAULT_PLAN.library[id];
    if (core.hasWeight(exercise)) assert.notEqual(core.hintWeight(sessions, exercise, '2026-12-30'), '', id);
  }
  const lib = DEFAULT_PLAN.library;
  assert.equal(core.hintWeight(sessions, lib.ohp, '2026-12-30'), '40', 'working max');
  assert.equal(core.hintWeight(sessions, lib['dead-bug-pullover'], '2026-12-30'), '8', 'weight from the notes');
  assert.equal(core.hintWeight(sessions, lib['leg-curls'], '2026-12-30'), '5', 'fallback');
  assert.equal(core.hintWeight({}, { id: 'n', kind: 'weight-reps', sets: 1 }, '2026-12-30'), '5', 'new exercise falls back to 5 lb');
  sessions['2027-01-05|tue-legs-core'] = { exerciseSets: { 'leg-curls': [{ done: true, weight: '30', reps: '6' }] } };
  assert.equal(core.hintWeight(sessions, lib['leg-curls'], '2027-01-12'), '30', 'logged weight replaces the starting weight');
  assert.equal(core.hintWeight(sessions, lib['hollow-hold'], '2026-12-30'), '', 'no weight for unweighted exercises');
});
