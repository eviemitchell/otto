// Pure logic shared by the UI scripts and the tests: no DOM or localStorage here.
// In the browser these are globals (classic script); in Node they are exported.

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const EXERCISE_KINDS = ['weight-reps', 'reps', 'timer', 'timer-weight', 'interval', 'interval-weight', 'circuit'];
const WEIGHT_KINDS = ['weight-reps', 'interval-weight', 'timer-weight'];
const TIMER_KINDS = ['timer', 'interval', 'interval-weight', 'timer-weight', 'circuit'];
const DEFAULT_SET_REST = 60;
const NEW_EXERCISE_REST = 90;
const DEFAULT_INCREMENT = 2.5;
/** Weight hint for a weighted exercise with no history and no starting weight. */
const DEFAULT_START_WEIGHT = 5;

/* ---------- dates ---------- */

function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dateFromKey(key) { return new Date(`${key}T12:00:00`); }
function addDays(date, days) { const d = new Date(date); d.setDate(d.getDate() + days); d.setHours(12, 0, 0, 0); return d; }
function weekStart(d) { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); x.setHours(12, 0, 0, 0); return x; }
function weekDates(d) { const start = weekStart(d); return Array.from({ length: 7 }, (_, i) => addDays(start, i)); }
/** ISO weekday: Monday = 1 … Sunday = 7. */
function isoWeekday(d) { return ((d.getDay() + 6) % 7) + 1; }
function formatClock(seconds) { const n = Math.max(0, Math.ceil(seconds)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; }
/** Parses "90", "1:30" or "1:30.0" into seconds; returns null when blank or invalid. */
function parseClock(text) {
  const value = String(text ?? '').trim();
  if (!value) return null;
  const match = value.match(/^(\d+)(?::(\d{1,2}))?$/);
  if (!match) return null;
  return match[2] == null ? Number(match[1]) : Number(match[1]) * 60 + Number(match[2]);
}

/* ---------- exercises ---------- */

/** "8" → {reps:8}; "6-8" → {repRange:'6-8', repHint:8}; blank → {}. Returns null if invalid. */
function parseRepTarget(text) {
  const value = String(text ?? '').trim().replace(/\s+/g, '').replace(/[–—]/g, '-');
  if (!value) return {};
  if (/^\d+$/.test(value)) return { reps: Number(value) };
  const range = value.match(/^(\d+)-(\d+)$/);
  if (range && Number(range[1]) <= Number(range[2])) return { repRange: `${range[1]}-${range[2]}`, repHint: Number(range[2]) };
  return null;
}
function repTargetText(exercise) { return exercise.repRange || (exercise.reps ? String(exercise.reps) : ''); }
/** The rep count a set should reach: the top of the range, or the fixed rep count. */
function repTarget(exercise) { return Number(exercise.repHint || exercise.reps) || 0; }
function hasWeight(exercise) { return WEIGHT_KINDS.includes(exercise.kind); }
function isTimed(exercise) { return TIMER_KINDS.includes(exercise.kind); }
function setRestSeconds(exercise) { return exercise.setRest == null ? DEFAULT_SET_REST : Math.max(0, Number(exercise.setRest) || 0); }
function defaultProgression(exercise) { return exercise.kind === 'weight-reps' && repTarget(exercise) ? 'reps' : 'off'; }
function progressionRule(exercise) { return exercise.progression || defaultProgression(exercise); }

/** Brings an exercise from any earlier format to the current one. */
function normalizeExercise(source) {
  const exercise = { ...source };
  if (exercise.restAfterCheck != null && exercise.setRest == null) exercise.setRest = exercise.restAfterCheck;
  delete exercise.restAfterCheck;
  if (!EXERCISE_KINDS.includes(exercise.kind)) exercise.kind = 'weight-reps';
  exercise.sets = Math.max(1, Math.round(Number(exercise.sets) || 1));
  if (exercise.kind === 'circuit') exercise.steps = Array.isArray(exercise.steps) ? exercise.steps.map(step => ({ label: String(step.label || 'Step'), seconds: Math.max(1, Number(step.seconds) || 1), ...(step.rest ? { rest: true } : {}) })) : [];
  return exercise;
}
function exerciseSummary(exercise) {
  const parts = [];
  const reps = repTargetText(exercise);
  if (exercise.kind === 'circuit') parts.push(`${exercise.sets} rounds · ${(exercise.steps || []).filter(s => !s.rest).length} steps`);
  else if (exercise.kind === 'timer') parts.push(`${exercise.sets} × ${formatClock(exercise.duration || 60)}`);
  else if (exercise.kind === 'timer-weight') parts.push(`${exercise.sets} × ${formatClock(exercise.work || 10)}`);
  else if (exercise.kind === 'interval' || exercise.kind === 'interval-weight') parts.push(`${exercise.sets} × ${exercise.reps || 1} × ${formatClock(exercise.work || 10)}`);
  else parts.push(reps ? `${exercise.sets} × ${reps}` : `${exercise.sets} sets`);
  if (exercise.sets > 1) parts.push(`rest ${formatClock(setRestSeconds(exercise))}`);
  return parts.join(' · ');
}

/* ---------- plan / storage format ---------- */

function emptyWorkoutData(defaultPlan) {
  return { version: 2, library: clone(defaultPlan.library), routines: clone(defaultPlan.routines), completions: {}, sessions: {} };
}
function clone(value) { return JSON.parse(JSON.stringify(value)); }
const isObject = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/**
 * Converts stored workout data from any earlier format into the current one:
 * { version:2, library:{id:exercise}, routines:[{id,name,days,exerciseIds,...}], completions, sessions }.
 * Format 1 kept the plan in code, with per-routine custom exercises and renames stored beside the history.
 */
function migrateWorkoutData(raw, defaultPlan) {
  const source = isObject(raw) ? raw : {};
  const data = {
    version: 2,
    completions: isObject(source.completions) ? source.completions : {},
    sessions: isObject(source.sessions) ? source.sessions : {},
  };
  if (isObject(source.library) && Array.isArray(source.routines)) {
    data.library = {};
    for (const [id, exercise] of Object.entries(source.library)) if (isObject(exercise)) data.library[id] = normalizeExercise({ ...exercise, id });
    data.routines = source.routines.filter(isObject).map(routine => ({
      ...routine,
      days: Array.isArray(routine.days) ? routine.days.filter(day => day >= 1 && day <= 7) : [],
      exerciseIds: Array.isArray(routine.exerciseIds) ? routine.exerciseIds.filter(id => data.library[id]) : [],
    }));
    return data;
  }
  data.library = clone(defaultPlan.library);
  data.routines = clone(defaultPlan.routines);
  // Names saved by the old rename feature are not carried over: the default plan's names were chosen after them.
  const customExercises = isObject(source.customExercises) ? source.customExercises : {};
  for (const [routineId, items] of Object.entries(customExercises)) {
    if (!Array.isArray(items)) continue;
    const routine = data.routines.find(item => item.id === routineId);
    for (const item of items) {
      if (!isObject(item) || typeof item.id !== 'string' || typeof item.name !== 'string') continue;
      data.library[item.id] = normalizeExercise({ ...item, setRest: item.setRest ?? item.restAfterCheck ?? NEW_EXERCISE_REST });
      if (routine && !routine.exerciseIds.includes(item.id)) routine.exerciseIds.push(item.id);
    }
  }
  return data;
}

/** Throws if the workout data (already migrated) is malformed. */
function validateWorkoutData(data) {
  if (!isObject(data) || !isObject(data.library) || !Array.isArray(data.routines) || !isObject(data.completions) || !isObject(data.sessions)) throw new Error('The backup contains invalid workout data.');
  if (Object.keys(data.library).length > 500 || data.routines.length > 50) throw new Error('The backup contains too many exercises or routines.');
  for (const exercise of Object.values(data.library)) if (typeof exercise.name !== 'string' || !exercise.name.trim() || exercise.name.length > 60) throw new Error('The backup contains invalid exercises.');
  for (const routine of data.routines) if (typeof routine.id !== 'string' || typeof routine.name !== 'string' || !routine.name.trim()) throw new Error('The backup contains invalid routines.');
  for (const session of Object.values(data.sessions)) {
    if (!isObject(session) || !isObject(session.exerciseSets) || Object.values(session.exerciseSets).some(sets => !Array.isArray(sets) || sets.some(set => !isObject(set)))) throw new Error('The backup contains invalid workout history.');
  }
  return data;
}

function routineExercises(data, routine) { return routine.exerciseIds.map(id => data.library[id]).filter(Boolean); }
function routinesUsing(data, exerciseId) { return data.routines.filter(routine => routine.exerciseIds.includes(exerciseId)); }
function routineDaysLabel(routine) {
  if (routine.daily) return 'Daily';
  const days = [...(routine.days || [])].sort((a, b) => a - b);
  return days.length ? days.map(day => WEEKDAYS[day - 1]).join(' · ') : 'Any day';
}
/** Number of distinct weekdays with a scheduled (non-daily) routine: the weekly training target. */
function trainingDaysPerWeek(routines) {
  return new Set(routines.filter(routine => !routine.daily).flatMap(routine => routine.days || [])).size;
}
/** Routines in display order for a date: not done first; among those, scheduled for that weekday first. */
function orderRoutinesForDate(routines, date, isDone) {
  const weekday = isoWeekday(date);
  const rank = routine => (isDone(routine) ? 2 : 0) + (routine.daily || (routine.days || []).includes(weekday) ? 0 : 1);
  return routines.map((routine, index) => ({ routine, index })).sort((a, b) => rank(a.routine) - rank(b.routine) || a.index - b.index).map(item => item.routine);
}
function isScheduledOn(routine, date) { return Boolean(routine.daily) || (routine.days || []).includes(isoWeekday(date)); }

/**
 * Adds starting records to saved data without overwriting anything already logged:
 * habit entries only on empty days, and starting sessions only for exercises not yet in them.
 */
function applyStartingData(habits, data, starting) {
  let changed = false;
  for (const [habitId, entries] of Object.entries(starting.habitEntries || {})) {
    const habit = habits.find(item => item.id === habitId); if (!habit) continue;
    for (const [day, value] of Object.entries(entries)) if (habit.entries[day] == null) { habit.entries[day] = value; changed = true; }
  }
  for (const [key, exercises] of Object.entries(starting.sessions || {})) {
    for (const [exerciseId, sets] of Object.entries(exercises)) {
      if (!data.library[exerciseId]) continue;
      const session = data.sessions[key] ||= { startedAt: null, finishedAt: null, exerciseSets: {} };
      if (session.exerciseSets[exerciseId]) continue;
      session.exerciseSets[exerciseId] = sets.map(([weight, reps]) => ({ done: true, weight: String(weight), reps: String(reps), seconds: '' }));
      changed = true;
    }
  }
  return changed;
}
function isStartingSession(key) { return /\|starting-/.test(key); }

/* ---------- sessions ---------- */

function blankSet(exercise) {
  return { done: false, weight: '', reps: exercise.reps || '', seconds: exercise.duration || exercise.work || '' };
}
function newSets(exercise) { return Array.from({ length: Math.max(1, exercise.sets || 1) }, () => blankSet(exercise)); }
function sessionKey(date, routineId) { return `${dateKey(date)}|${routineId}`; }
function sessionDate(key) { return key.split('|', 1)[0]; }

/* ---------- timer engine ---------- */
// A timer is { routineId, date, exerciseId, setIndex, phase, round, endsAt, paused, pausedRemainingMs }.
// Phases: 'work' (a hang, hold or circuit step), 'rest' (between reps of an interval set),
// 'set-rest' (between sets while the timer runs the exercise) and 'check-rest' (after you tick a set off).

function timerStepSeconds(exercise, record, step) {
  if (exercise.kind === 'circuit') return Number(exercise.steps?.[step]?.seconds) || 1;
  return (exercise.kind === 'timer' ? Number(record?.seconds) || exercise.duration : exercise.work) || 1;
}
function nextUndoneSet(sets, afterIndex) { return sets.findIndex((set, index) => index > afterIndex && !set.done); }
function startWork(base, exercise, sets, setIndex, now) {
  return { ...base, setIndex, phase: 'work', round: 0, paused: false, pausedRemainingMs: undefined, endsAt: now + timerStepSeconds(exercise, sets[setIndex], 0) * 1000 };
}
/** Rest timer after ticking a set off by hand, or null when no rest applies. */
function startCheckRest(base, exercise, sets, setIndex, now) {
  const seconds = setRestSeconds(exercise);
  if (!seconds || sets.length < 2 || !sets.some(set => !set.done)) return null;
  return { ...base, setIndex, phase: 'check-rest', round: 0, paused: false, endsAt: now + seconds * 1000 };
}
function circuitStep(exercise, timer) { return exercise.kind === 'circuit' && timer.phase === 'work' ? exercise.steps?.[timer.round] || null : null; }
function isRestPhase(exercise, timer) { return ['rest', 'set-rest', 'check-rest'].includes(timer.phase) || Boolean(circuitStep(exercise, timer)?.rest); }

/**
 * Moves an expired timer to its next phase. Does not mutate its inputs.
 * Returns { timer: next timer or null when finished, completedSet: set index to mark done, or null }.
 */
function advanceTimer(timer, exercise, sets, now) {
  if (timer.phase === 'check-rest') return { timer: null, completedSet: null };
  if (timer.phase === 'set-rest') {
    const next = nextUndoneSet(sets, timer.setIndex);
    return { timer: next >= 0 ? startWork(timer, exercise, sets, next, now) : null, completedSet: null };
  }
  if (timer.phase === 'rest') return { timer: { ...timer, phase: 'work', endsAt: now + (Number(exercise.work) || 1) * 1000 }, completedSet: null };
  // work phase
  let finished = exercise.kind === 'timer';
  if (exercise.kind === 'circuit') {
    const round = timer.round + 1;
    if (round < (exercise.steps || []).length) return { timer: { ...timer, round, endsAt: now + timerStepSeconds(exercise, null, round) * 1000 }, completedSet: null };
    finished = true;
  } else if (!finished) {
    const round = timer.round + 1;
    if (round < (Number(exercise.reps) || 1)) {
      const rest = Number(exercise.rest) || 0;
      return { timer: { ...timer, round, phase: rest ? 'rest' : 'work', endsAt: now + (rest || Number(exercise.work) || 1) * 1000 }, completedSet: null };
    }
    finished = true;
  }
  const after = sets.map((set, index) => (index === timer.setIndex ? { ...set, done: true } : set));
  const next = nextUndoneSet(after, timer.setIndex);
  if (next < 0) return { timer: null, completedSet: timer.setIndex };
  const rest = setRestSeconds(exercise);
  const nextTimer = rest ? { ...timer, phase: 'set-rest', endsAt: now + rest * 1000 } : startWork(timer, exercise, after, next, now);
  return { timer: nextTimer, completedSet: timer.setIndex };
}

/* ---------- progress ---------- */

const num = value => (value === '' || value == null || !Number.isFinite(Number(value)) ? null : Number(value));

/** One entry per session (oldest first) in which the exercise has at least one completed set. */
function exerciseHistory(sessions, exercise) {
  const entries = [];
  for (const [key, session] of Object.entries(sessions)) {
    const sets = (session?.exerciseSets?.[exercise.id] || []).filter(set => set?.done);
    if (!sets.length) continue;
    const entered = sets.map(set => num(set.weight)).filter(weight => weight != null);
    const weights = sets.map(set => num(set.weight) ?? 0);
    const reps = sets.map(set => num(set.reps) ?? 0);
    entries.push({
      date: sessionDate(key),
      key,
      setsDone: sets.length,
      // Blank weight means bodyweight: it adds nothing to volume and is left out of the heaviest set.
      topWeight: hasWeight(exercise) && entered.length ? Math.max(...entered) : null,
      volume: exercise.kind === 'weight-reps' ? sets.reduce((sum, _, i) => sum + Math.max(0, weights[i]) * reps[i], 0) : null,
      totalReps: ['weight-reps', 'reps'].includes(exercise.kind) ? reps.reduce((a, b) => a + b, 0) : null,
      minReps: ['weight-reps', 'reps'].includes(exercise.kind) ? Math.min(...reps) : null,
    });
  }
  return entries.sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
}

const METRICS = {
  topWeight: { label: 'Heaviest set', unit: 'lb' },
  volume: { label: 'Volume', unit: 'lb' },
  totalReps: { label: 'Total reps', unit: 'reps' },
  setsDone: { label: 'Sets done', unit: 'sets' },
};
function metricsFor(exercise) {
  if (exercise.kind === 'weight-reps') return exercise.assisted ? ['topWeight', 'totalReps'] : ['topWeight', 'volume', 'totalReps'];
  if (hasWeight(exercise)) return ['topWeight', 'setsDone'];
  if (exercise.kind === 'reps') return ['totalReps', 'setsDone'];
  return ['setsDone'];
}
/** Marks entries that beat every earlier entry for the metric (the first entry is not a best). */
function markBests(history, metric) {
  let best = null;
  return history.map((entry, index) => {
    const value = entry[metric];
    const isBest = value != null && index > 0 && best != null && value > best;
    if (value != null && (best == null || value > best)) best = value;
    return { ...entry, isBest };
  });
}
function bestValue(history, metric) {
  const values = history.map(entry => entry[metric]).filter(value => value != null);
  return values.length ? Math.max(...values) : null;
}

/** Most recent logged weight before a date, as a string ('' when none). */
/**
 * The weight to suggest for an exercise before a date: the progression suggestion, else the last logged weight,
 * else the exercise's starting weight, else DEFAULT_START_WEIGHT. '' for exercises without a weight.
 */
function hintWeight(sessions, exercise, beforeDate) {
  if (!hasWeight(exercise)) return '';
  const suggestion = suggestWeight(sessions, exercise, beforeDate);
  if (suggestion) return String(suggestion.weight);
  const previous = previousWeight(sessions, exercise, beforeDate);
  if (previous !== '') return previous;
  return String(num(exercise.startWeight) ?? DEFAULT_START_WEIGHT);
}
function previousWeight(sessions, exercise, beforeDate) {
  const earlier = exerciseHistory(sessions, exercise).filter(entry => entry.date < beforeDate);
  for (let i = earlier.length - 1; i >= 0; i--) {
    const sets = sessions[earlier[i].key].exerciseSets[exercise.id];
    for (let j = sets.length - 1; j >= 0; j--) if (num(sets[j].weight) != null) return String(Number(sets[j].weight));
  }
  return '';
}

/**
 * Suggests the next weight from the exercise's progression rule and its last session before a date:
 * 'reps' – every planned set was done and reached the rep target; 'complete' – every planned set was done.
 * Returns { weight, previous, reason } or null.
 */
function suggestWeight(sessions, exercise, beforeDate) {
  const rule = progressionRule(exercise);
  if (rule === 'off' || !hasWeight(exercise)) return null;
  const earlier = exerciseHistory(sessions, exercise).filter(entry => entry.date < beforeDate);
  const last = earlier.at(-1);
  if (!last || last.setsDone < exercise.sets) return null;
  const target = repTarget(exercise);
  if (rule === 'reps' && (!target || last.minReps == null || last.minReps < target)) return null;
  const increment = Number(exercise.increment) || DEFAULT_INCREMENT;
  const base = last.topWeight ?? 0;
  const weight = Math.round((base + increment) * 100) / 100;
  const reason = rule === 'reps' ? `every set hit ${target} reps last time` : 'you finished every set last time';
  return { weight, previous: base, reason };
}

function sessionTotals(data, routine, key) {
  const session = data.sessions[key] || { exerciseSets: {} };
  let setsDone = 0, setsTotal = 0, volume = 0;
  for (const exercise of routineExercises(data, routine)) {
    const sets = session.exerciseSets?.[exercise.id] || [];
    setsTotal += sets.length;
    for (const set of sets) {
      if (!set.done) continue;
      setsDone++;
      if (exercise.kind === 'weight-reps') volume += Math.max(0, num(set.weight) ?? 0) * (num(set.reps) ?? 0);
    }
  }
  const durationMs = session.startedAt && session.finishedAt ? Math.max(0, Date.parse(session.finishedAt) - Date.parse(session.startedAt)) : null;
  return { setsDone, setsTotal, volume, durationMs };
}

/** Totals for one routine session, plus new bests and a comparison with the routine's previous session. */
function summarizeSession(data, routine, date) {
  const key = sessionKey(date, routine.id);
  const totals = sessionTotals(data, routine, key);
  const bests = [];
  for (const exercise of routineExercises(data, routine)) {
    const history = exerciseHistory(data.sessions, exercise);
    const today = history.find(entry => entry.key === key);
    const before = history.filter(entry => entry.date < dateKey(date));
    if (!today || !before.length) continue;
    for (const metric of metricsFor(exercise).filter(m => m !== 'setsDone')) {
      const previous = bestValue(before, metric);
      if (previous != null && today[metric] != null && today[metric] > previous) bests.push({ exerciseId: exercise.id, name: exercise.name, metric, value: today[metric], previous });
    }
  }
  const previousKey = Object.keys(data.sessions)
    .filter(other => other.endsWith(`|${routine.id}`) && sessionDate(other) < dateKey(date))
    .filter(other => sessionTotals(data, routine, other).setsDone > 0)
    .sort().at(-1);
  const previous = previousKey ? { date: sessionDate(previousKey), ...sessionTotals(data, routine, previousKey) } : null;
  return { ...totals, bests, previous };
}

/* ---------- habits ---------- */

function habitCount(habit, key) { return Number(habit.entries?.[key] || 0); }
function habitDayAchieved(habit, key) {
  if (habit.type === 'amount') return Object.hasOwn(habit.entries || {}, key);
  if (habit.type === 'times') return habitCount(habit, key) >= habit.target;
  return habitCount(habit, key) > 0;
}
function habitWeekAchieved(habit, date) {
  return weekDates(date).filter(day => habitCount(habit, dateKey(day)) > 0).length >= Math.max(1, Number(habit.target) || 1);
}
/**
 * Current and best streaks. Weekly habits count weeks that met the target; others count days.
 * A streak stays current until a whole day (or week) is missed, so today not being done yet does not break it.
 */
function habitStreaks(habit, today) {
  const weekly = habit.type === 'weekly';
  const step = weekly ? 7 : 1;
  const start = weekly ? weekStart(today) : addDays(today, 0);
  const achieved = date => (weekly ? habitWeekAchieved(habit, date) : habitDayAchieved(habit, dateKey(date)));
  const keys = Object.keys(habit.entries || {}).sort();
  const unit = weekly ? 'weeks' : 'days';
  if (!keys.length) return { current: 0, best: 0, unit };
  const first = weekly ? weekStart(dateFromKey(keys[0])) : dateFromKey(keys[0]);
  let current = 0;
  let cursor = achieved(start) ? start : addDays(start, -step);
  while (cursor >= first && achieved(cursor)) { current++; cursor = addDays(cursor, -step); }
  let best = 0, run = 0;
  for (let d = first; d <= start; d = addDays(d, step)) { run = achieved(d) ? run + 1 : 0; best = Math.max(best, run); }
  return { current, best: Math.max(best, current), unit };
}

/** Workouts completed per date key, from the weekly completion records. Daily routines (ids "routine:date") are left out. */
function trainingDayCounts(completions) {
  const counts = {};
  for (const week of Object.values(completions || {})) {
    for (const [id, value] of Object.entries(week || {})) if (typeof value === 'string' && !id.includes(':')) counts[value] = (counts[value] || 0) + 1;
  }
  return counts;
}

const OTTO_CORE = {
  WEEKDAYS, EXERCISE_KINDS, WEIGHT_KINDS, TIMER_KINDS, DEFAULT_SET_REST, NEW_EXERCISE_REST, DEFAULT_INCREMENT, DEFAULT_START_WEIGHT, METRICS,
  dateKey, dateFromKey, addDays, weekStart, weekDates, isoWeekday, formatClock, parseClock,
  parseRepTarget, repTargetText, repTarget, hasWeight, isTimed, setRestSeconds, progressionRule, normalizeExercise, exerciseSummary,
  emptyWorkoutData, migrateWorkoutData, validateWorkoutData, routineExercises, routinesUsing, routineDaysLabel, trainingDaysPerWeek, orderRoutinesForDate, isScheduledOn,
  applyStartingData, isStartingSession,
  blankSet, newSets, sessionKey, sessionDate,
  timerStepSeconds, nextUndoneSet, startWork, startCheckRest, circuitStep, isRestPhase, advanceTimer,
  exerciseHistory, metricsFor, markBests, bestValue, previousWeight, hintWeight, suggestWeight, sessionTotals, summarizeSession,
  habitCount, habitDayAchieved, habitStreaks, trainingDayCounts,
};
if (typeof module === 'object' && module.exports) module.exports = OTTO_CORE;
