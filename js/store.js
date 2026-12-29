// Everything Otto keeps in localStorage, plus backup export and import.

const KEY = 'otto-habits-v1';
const OLD_KEY = 'tend-habits-v1';
const THEME_KEY = 'otto-theme-v1';
const OLD_THEME_KEY = 'tend-theme-v1';
const WORKOUT_KEY = 'otto-workouts-v1';
const ARCHIVED_HABITS_KEY = 'otto-archived-habits-v1';
const SEED_VERSION_KEY = 'otto-seed-goals-v7';
const TRAINING_HABIT_ID = 'seed-workout';
const palettes = ['#e8eee4', '#f3eadb', '#e9e8f1', '#f2e4e1', '#e2eceb', '#efe8dc'];
const seed = [
  { id: 'seed-weigh', name: 'weigh', type: 'amount', target: 1, icon: '⚖️', color: palettes[2], entries: {} },
  { id: 'seed-cat-litter', name: 'litter', type: 'daily', target: 1, icon: '🐈‍⬛', color: palettes[1], entries: {} },
  { id: 'seed-bed', name: 'make bed', type: 'daily', target: 1, icon: '🛏️', color: palettes[0], entries: {} },
  { id: 'seed-abrahangs', name: 'abrahangs', type: 'daily', target: 1, icon: '👊', color: palettes[3], entries: {} },
  { id: 'seed-fit-check', name: 'fit check', type: 'daily', target: 1, icon: '🌷', color: palettes[3], entries: {} },
  { id: 'seed-creatine', name: 'creatine', type: 'daily', target: 1, icon: '🦆', color: palettes[2], entries: {} },
  { id: 'seed-draw', name: 'draw', type: 'weekly', target: 2, icon: '✏️', color: palettes[4], entries: {} },
  { id: TRAINING_HABIT_ID, name: 'train', type: 'weekly', target: 4, icon: '🧗🏻‍♀️', color: palettes[4], entries: {} },
];

resetSavedDataOnce();
let habits = loadHabits();
let workoutData = loadWorkoutData();
applyStartingRecords();
syncTrainingTarget();

/**
 * Clears everything saved before the plan editor and progress tracking, once per browser, so Otto
 * starts from the default plan, the preset habits and STARTING_DATA. The light/dark theme is kept.
 */
function resetSavedDataOnce() {
  const RESET_KEY = 'otto-reset-2026-12';
  try {
    if (localStorage.getItem(RESET_KEY)) return;
    [KEY, OLD_KEY, WORKOUT_KEY, ARCHIVED_HABITS_KEY, SEED_VERSION_KEY, 'otto-starting-data-v1'].forEach(key => localStorage.removeItem(key));
    localStorage.setItem(RESET_KEY, 'done');
  } catch {}
}
/** Adds STARTING_DATA once per browser; later edits and deletions are left alone. */
function applyStartingRecords() {
  const STARTING_DATA_KEY = 'otto-starting-data-v1';
  try {
    if (localStorage.getItem(STARTING_DATA_KEY)) return;
    if (applyStartingData(habits, workoutData, STARTING_DATA)) { persist(); persistWorkouts(); }
    localStorage.setItem(STARTING_DATA_KEY, 'done');
  } catch {}
}

function loadHabits() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? localStorage.getItem(OLD_KEY));
    if (!Array.isArray(saved)) { localStorage.setItem(SEED_VERSION_KEY, 'done'); return clone(seed); }
    if (!localStorage.getItem(SEED_VERSION_KEY)) {
      // One-time upgrade for browsers that saved habits before the current presets.
      const removed = saved.filter(h => h.id === 'seed-climb');
      if (removed.length) {
        const archiveById = new Map(readArchivedHabits().map(h => [h.id, h]));
        for (const habit of removed) archiveById.set(habit.id, { ...habit, archivedAt: new Date().toISOString() });
        localStorage.setItem(ARCHIVED_HABITS_KEY, JSON.stringify([...archiveById.values()]));
        for (let i = saved.length - 1; i >= 0; i--) if (saved[i].id === 'seed-climb') saved.splice(i, 1);
      }
      const byId = new Map(saved.map(h => [h.id, h]));
      for (const preset of seed) {
        const habit = byId.get(preset.id);
        if (habit) {
          Object.assign(habit, { name: preset.name, type: preset.type, target: preset.target, icon: preset.icon });
          if (!habit.entries || typeof habit.entries !== 'object') habit.entries = {};
        } else saved.push({ ...preset, entries: {} });
      }
      const seedOrder = new Map(seed.map((habit, index) => [habit.id, index]));
      const order = h => (seedOrder.has(h.id) ? seedOrder.get(h.id) : Infinity);
      saved.sort((a, b) => order(a) - order(b));
      localStorage.setItem(KEY, JSON.stringify(saved));
      localStorage.setItem(SEED_VERSION_KEY, 'done');
    }
    return saved;
  } catch { return clone(seed); }
}
function readArchivedHabits() {
  try { const archived = JSON.parse(localStorage.getItem(ARCHIVED_HABITS_KEY) || '[]'); return Array.isArray(archived) ? archived : []; } catch { return []; }
}
function persist() { localStorage.setItem(KEY, JSON.stringify(habits)); }

function loadWorkoutData() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(WORKOUT_KEY)); } catch {}
  const data = raw ? migrateWorkoutData(raw, DEFAULT_PLAN) : emptyWorkoutData(DEFAULT_PLAN);
  if (!raw || raw.version !== data.version) localStorage.setItem(WORKOUT_KEY, JSON.stringify(data));
  return data;
}
function persistWorkouts() { localStorage.setItem(WORKOUT_KEY, JSON.stringify(workoutData)); }

/** Keeps the "train" habit's weekly target equal to the number of scheduled training days. */
function syncTrainingTarget() {
  const habit = habits.find(h => h.id === TRAINING_HABIT_ID);
  const days = trainingDaysPerWeek(workoutData.routines);
  if (!habit || habit.type !== 'weekly' || !days || habit.target === days) return;
  habit.target = days;
  persist();
}

function exportBackup() {
  const backup = { app: 'otto', formatVersion: 3, exportedAt: new Date().toISOString(), theme: document.documentElement.dataset.theme || 'dark', habits, archivedHabits: readArchivedHabits(), workouts: workoutData };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = `otto-backup-${dateKey(today)}.json`;
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function parseHabit(h, ids, archived = false) {
  const types = new Set(['daily', 'weekly', 'times', 'amount']);
  const what = archived ? 'archived habit' : 'habit';
  if (!h || typeof h.id !== 'string' || !h.id || h.id.length > 100 || (ids && ids.has(h.id)) || typeof h.name !== 'string' || !h.name.trim() || h.name.length > 48 || !types.has(h.type) || !Number.isInteger(h.target) || h.target < 1 || !h.entries || typeof h.entries !== 'object' || Array.isArray(h.entries)) throw new Error(`The backup contains invalid ${what} data.`);
  ids?.add(h.id);
  const entries = {};
  for (const [day, value] of Object.entries(h.entries)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(value) || value < 0) throw new Error(`The backup contains an invalid ${archived ? 'archived ' : ''}check-in.`);
    entries[day] = value;
  }
  const habit = { id: h.id, name: h.name.trim(), type: h.type, target: h.target, icon: typeof h.icon === 'string' ? h.icon.slice(0, 16) : '🌱', entries };
  if (archived) habit.archivedAt = typeof h.archivedAt === 'string' ? h.archivedAt : null;
  return habit;
}
function parseBackup(data) {
  if (!data || data.app !== 'otto' || ![1, 2, 3].includes(data.formatVersion) || !Array.isArray(data.habits) || data.habits.length > 100) throw new Error('This file is not a supported Otto backup.');
  const ids = new Set();
  const restored = data.habits.map(h => parseHabit(h, ids));
  const archivedHabits = Array.isArray(data.archivedHabits) ? data.archivedHabits.map(h => parseHabit(h, null, true)) : [];
  if (archivedHabits.length > 100) throw new Error('The backup contains too many archived habits.');
  if (data.workouts != null && (typeof data.workouts !== 'object' || Array.isArray(data.workouts))) throw new Error('The backup contains invalid workout data.');
  const workouts = validateWorkoutData(migrateWorkoutData(data.workouts || {}, DEFAULT_PLAN));
  return { habits: restored, archivedHabits, theme: ['light', 'dark'].includes(data.theme) ? data.theme : null, workouts };
}
function importBackup(restored) {
  const archived = [...restored.archivedHabits];
  const climb = restored.habits.find(h => h.id === 'seed-climb');
  if (climb) archived.push({ ...climb, archivedAt: new Date().toISOString() });
  habits = restored.habits.filter(h => h.id !== 'seed-climb');
  workoutData = restored.workouts;
  localStorage.setItem(KEY, JSON.stringify(habits));
  localStorage.setItem(ARCHIVED_HABITS_KEY, JSON.stringify(archived));
  localStorage.setItem(SEED_VERSION_KEY, 'done');
  persistWorkouts();
  syncTrainingTarget();
}
