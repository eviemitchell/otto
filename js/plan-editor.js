// The plan editor: routines (name, weekdays, exercise order) and the shared exercise library.

let planView = { screen: 'routines' };
let exerciseEditor = null; // { exerciseId, routineId }

const KIND_LABELS = {
  'weight-reps': 'Weight and reps',
  reps: 'Reps',
  timer: 'Timer',
  'timer-weight': 'Timed hang with weight',
  interval: 'Interval timer',
  'interval-weight': 'Interval timer with weight',
  circuit: 'Circuit (timed steps)',
};

function afterPlanChange() {
  persistWorkouts();
  syncTrainingTarget();
  render();
  if (!$('#planEditor').hidden) renderPlanEditor();
  if (activeRoutineId && !$('#workoutMode').hidden) renderWorkoutMode();
}
function openPlanEditor() { planView = { screen: 'routines' }; showWorkoutSection('plan'); renderPlanEditor(); }
function closePlanEditor() {
  if (planView.screen === 'routine') { planView = { screen: 'routines' }; renderPlanEditor(); $('#workoutsPage').scrollTop = 0; return; }
  showWorkoutSection('browse'); renderWorkouts();
}
function moveItem(list, index, offset) {
  const to = index + offset;
  if (index < 0 || to < 0 || to >= list.length) return false;
  [list[index], list[to]] = [list[to], list[index]];
  return true;
}
function arrowButtons(attr, id, index, length, name) {
  return `<button class="icon-btn" type="button" ${attr}="${safe(id)}" data-offset="-1" aria-label="Move ${safe(name)} up" ${index === 0 ? 'disabled' : ''}>↑</button><button class="icon-btn" type="button" ${attr}="${safe(id)}" data-offset="1" aria-label="Move ${safe(name)} down" ${index === length - 1 ? 'disabled' : ''}>↓</button>`;
}

function renderPlanEditor() {
  if (planView.screen === 'routine' && !findRoutine(planView.routineId)) planView = { screen: 'routines' };
  if (planView.screen === 'routine') renderRoutineEditor(findRoutine(planView.routineId)); else renderRoutinesEditor();
}
function renderRoutinesEditor() {
  $('#planTitle').textContent = 'edit plan';
  $('#planBack').setAttribute('aria-label', 'Back to workouts');
  const routines = workoutData.routines;
  const days = trainingDaysPerWeek(routines);
  const exercises = Object.values(workoutData.library).sort((a, b) => a.name.localeCompare(b.name));
  $('#planBody').innerHTML = `
    <section class="plan-section"><div class="section-head"><h2>routines</h2></div>
      <div class="plan-list">${routines.map((routine, index) => `<div class="plan-row"><button class="plan-row-main" type="button" data-edit-routine="${safe(routine.id)}"><strong>${safe(routine.name)}</strong><span>${safe(routineDaysLabel(routine))} · ${routine.exerciseIds.length} ${routine.exerciseIds.length === 1 ? 'exercise' : 'exercises'}</span></button><div class="plan-row-actions">${arrowButtons('data-move-routine', routine.id, index, routines.length, routine.name)}</div></div>`).join('')}</div>
      <button class="add-set-btn" type="button" id="addRoutine">＋ Add routine</button>
      <p class="plan-note">${days ? `${days} training ${days === 1 ? 'day' : 'days'} a week, so the train habit aims for ${days}.` : 'Pick weekdays for your routines to set the train habit’s weekly target.'}</p>
    </section>
    <section class="plan-section"><div class="section-head"><h2>exercise library</h2><span class="eyebrow">${exercises.length} exercises</span></div>
      <div class="plan-list">${exercises.map(exercise => {
        const used = routinesUsing(workoutData, exercise.id);
        return `<div class="plan-row"><button class="plan-row-main" type="button" data-edit-exercise="${safe(exercise.id)}"><strong>${safe(exercise.name)}</strong><span>${safe(exerciseSummary(exercise))} · ${used.length ? safe(used.map(r => r.name).join(', ')) : 'not in a routine'}</span></button></div>`;
      }).join('')}</div>
      <button class="add-set-btn" type="button" id="newLibraryExercise">＋ New exercise</button>
    </section>`;
}
function renderRoutineEditor(routine) {
  $('#planTitle').textContent = routine.name;
  $('#planBack').setAttribute('aria-label', 'Back to plan');
  const exercises = routine.exerciseIds.map(id => workoutData.library[id]).filter(Boolean);
  $('#planBody').innerHTML = `
    <section class="plan-section">
      <label class="field-label" for="routineNameInput">Routine name</label>
      <input class="name-input" id="routineNameInput" maxlength="48" value="${safe(routine.name)}">
      <span class="field-label" id="routineDaysLabel">Days</span>
      <div class="weekday-chips" role="group" aria-labelledby="routineDaysLabel">
        ${WEEKDAYS.map((name, i) => `<button class="chip" type="button" data-weekday="${i + 1}" aria-pressed="${!routine.daily && (routine.days || []).includes(i + 1)}" ${routine.daily ? 'disabled' : ''}>${name}</button>`).join('')}
        <button class="chip" type="button" id="routineDaily" aria-pressed="${Boolean(routine.daily)}">Every day</button>
      </div>
    </section>
    <section class="plan-section"><div class="section-head"><h2>exercises</h2><span class="eyebrow">${exercises.length}</span></div>
      <div class="plan-list">${exercises.length ? exercises.map((exercise, index) => `<div class="plan-row"><button class="plan-row-main" type="button" data-edit-exercise="${safe(exercise.id)}"><strong>${safe(exercise.name)}</strong><span>${safe(exerciseSummary(exercise))}</span></button><div class="plan-row-actions">${arrowButtons('data-move-exercise', exercise.id, index, exercises.length, exercise.name)}<button class="icon-btn danger" type="button" data-remove-exercise="${safe(exercise.id)}" aria-label="Remove ${safe(exercise.name)} from this routine">×</button></div></div>`).join('') : '<div class="empty"><strong>No exercises</strong>Add one below.</div>'}</div>
      <button class="add-set-btn" type="button" id="addRoutineExercise">＋ Add exercise</button>
    </section>
    <button class="delete-btn wide" type="button" id="deleteRoutine">Delete routine</button>
    <p class="plan-note">Deleting a routine or removing an exercise keeps everything you have logged.</p>`;
}

/* ---------- exercise picker ---------- */

function openExercisePicker(routineId) {
  const routine = findRoutine(routineId); if (!routine) return;
  const available = Object.values(workoutData.library).filter(exercise => !routine.exerciseIds.includes(exercise.id)).sort((a, b) => a.name.localeCompare(b.name));
  $('#exercisePickerList').innerHTML = available.length
    ? available.map(exercise => `<button class="plan-row-main picker-row" type="button" data-pick-exercise="${safe(exercise.id)}"><strong>${safe(exercise.name)}</strong><span>${safe(exerciseSummary(exercise))}</span></button>`).join('')
    : '<p class="plan-note">Every exercise in your library is already in this routine.</p>';
  $('#exercisePickerDialog').dataset.routineId = routineId;
  $('#exercisePickerDialog').showModal();
}

/* ---------- exercise editor ---------- */

function stepRowHtml(step = { label: '', seconds: 30 }) {
  return `<div class="step-row"><input class="name-input" data-step-label maxlength="32" placeholder="Step name" value="${safe(step.label)}" aria-label="Step name"><input class="name-input" data-step-seconds type="number" min="1" step="1" inputmode="numeric" value="${safe(step.seconds)}" aria-label="Seconds"><label class="step-rest"><input type="checkbox" data-step-rest ${step.rest ? 'checked' : ''}> rest</label><button class="icon-btn danger" type="button" data-remove-step aria-label="Remove step">×</button></div>`;
}
function updateEditorFields() {
  const kind = $('#exKind').value;
  document.querySelectorAll('#exerciseEditorForm [data-kinds]').forEach(field => { field.hidden = !field.dataset.kinds.split(' ').includes(kind); });
  const progression = $('#exProgression');
  const repsOption = progression.querySelector('option[value="reps"]');
  repsOption.disabled = kind !== 'weight-reps';
  if (repsOption.disabled && progression.value === 'reps') progression.value = 'complete';
}
function openExerciseEditor({ exerciseId = null, routineId = null } = {}) {
  const exercise = exerciseId ? workoutData.library[exerciseId] : { kind: 'weight-reps', sets: 3, setRest: NEW_EXERCISE_REST };
  if (!exercise) return;
  exerciseEditor = { exerciseId, routineId };
  $('#exerciseEditorTitle').textContent = exerciseId ? 'Edit exercise' : 'New exercise';
  const used = exerciseId ? routinesUsing(workoutData, exerciseId) : [];
  $('#exerciseEditorDescription').textContent = used.length > 1 ? `Used in ${used.map(r => r.name).join(', ')}. Changes apply to all of them.` : routineId && !exerciseId ? `Adds it to ${findRoutine(routineId)?.name || 'this routine'}.` : 'Set how it is logged and timed.';
  $('#exName').value = exercise.name || '';
  $('#exKind').value = exercise.kind;
  $('#exSets').value = exercise.sets || 1;
  $('#exReps').value = repTargetText(exercise);
  $('#exDuration').value = formatClock(exercise.duration || 60);
  $('#exWork').value = exercise.work || 10;
  $('#exIntervalReps').value = exercise.kind.startsWith('interval') ? exercise.reps || 1 : 6;
  $('#exIntervalRest').value = exercise.rest ?? 20;
  $('#exSetRest').value = formatClock(setRestSeconds(exercise));
  $('#exAssisted').checked = Boolean(exercise.assisted);
  $('#exProgression').value = progressionRule(exercise);
  $('#exIncrement').value = exercise.increment || DEFAULT_INCREMENT;
  $('#exStartWeight').value = exercise.startWeight ?? '';
  $('#exDetails').value = exercise.details || '';
  $('#exSteps').innerHTML = (exercise.steps?.length ? exercise.steps : [{ label: 'Work', seconds: 30 }, { label: 'Rest', seconds: 30, rest: true }]).map(stepRowHtml).join('');
  $('#exerciseEditorError').textContent = '';
  updateEditorFields();
  $('#exerciseEditorDialog').showModal();
  if (!exerciseId) $('#exName').focus();
}
/** Reads the editor form into an exercise, or throws an Error with a message for the user. */
function readExerciseEditor(id) {
  const kind = $('#exKind').value, name = $('#exName').value.trim();
  if (!name) throw new Error('Give the exercise a name.');
  const sets = Math.round(Number($('#exSets').value));
  if (!Number.isFinite(sets) || sets < 1 || sets > 20) throw new Error('Sets must be between 1 and 20.');
  const setRest = parseClock($('#exSetRest').value);
  if (setRest == null || setRest > 3600) throw new Error('Enter the rest between sets as seconds or m:ss, like 1:30.');
  const exercise = { id, name, kind, sets, setRest };
  if (kind === 'weight-reps' || kind === 'reps') {
    const target = parseRepTarget($('#exReps').value);
    if (!target) throw new Error('Enter reps as a number (8) or a range (6-8).');
    Object.assign(exercise, target);
  }
  if (kind === 'timer') {
    const duration = parseClock($('#exDuration').value);
    if (!duration) throw new Error('Enter the timer length as seconds or m:ss.');
    exercise.duration = duration;
  }
  if (kind === 'timer-weight' || kind.startsWith('interval')) {
    const work = Math.round(Number($('#exWork').value));
    if (!(work >= 1)) throw new Error('Enter how many seconds each hang lasts.');
    exercise.work = work;
  }
  if (kind.startsWith('interval')) {
    exercise.reps = Math.max(1, Math.round(Number($('#exIntervalReps').value)) || 1);
    exercise.rest = Math.max(0, Math.round(Number($('#exIntervalRest').value)) || 0);
  }
  if (kind === 'circuit') {
    exercise.steps = [...document.querySelectorAll('#exSteps .step-row')].map(row => ({
      label: row.querySelector('[data-step-label]').value.trim() || 'Step',
      seconds: Math.max(1, Math.round(Number(row.querySelector('[data-step-seconds]').value)) || 1),
      ...(row.querySelector('[data-step-rest]').checked ? { rest: true } : {}),
    }));
    if (!exercise.steps.some(step => !step.rest)) throw new Error('A circuit needs at least one step that is not a rest.');
  }
  if (hasWeight(exercise)) {
    exercise.assisted = $('#exAssisted').checked || undefined;
    exercise.progression = $('#exProgression').value;
    const increment = Number($('#exIncrement').value);
    if (!(increment > 0)) throw new Error('The weight increase must be more than 0.');
    exercise.increment = increment;
    const start = $('#exStartWeight').value.trim();
    if (start !== '') {
      if (!Number.isFinite(Number(start))) throw new Error('Enter the starting weight as a number.');
      exercise.startWeight = Number(start);
    }
  }
  const details = $('#exDetails').value.trim();
  if (details) exercise.details = details;
  return JSON.parse(JSON.stringify(exercise));
}
function saveExerciseEditor() {
  if (!exerciseEditor) return;
  const id = exerciseEditor.exerciseId || `ex-${crypto.randomUUID()}`;
  let exercise;
  try { exercise = readExerciseEditor(id); } catch (error) { $('#exerciseEditorError').textContent = error.message; return; }
  workoutData.library[id] = exercise;
  if (!exerciseEditor.exerciseId && exerciseEditor.routineId) findRoutine(exerciseEditor.routineId)?.exerciseIds.push(id);
  $('#exerciseEditorDialog').close();
  exerciseEditor = null;
  afterPlanChange();
}

/* ---------- events ---------- */

$('#editPlan').addEventListener('click', openPlanEditor);
$('#planBack').addEventListener('click', closePlanEditor);
$('#planBody').addEventListener('click', e => {
  const target = e.target.closest('button'); if (!target) return;
  const routine = planView.screen === 'routine' ? findRoutine(planView.routineId) : null;
  if (target.dataset.editRoutine) { planView = { screen: 'routine', routineId: target.dataset.editRoutine }; renderPlanEditor(); $('#workoutsPage').scrollTop = 0; return; }
  if (target.dataset.editExercise) { openExerciseEditor({ exerciseId: target.dataset.editExercise, routineId: routine?.id }); return; }
  if (target.dataset.moveRoutine) { const list = workoutData.routines; if (moveItem(list, list.findIndex(r => r.id === target.dataset.moveRoutine), Number(target.dataset.offset))) afterPlanChange(); return; }
  if (target.id === 'addRoutine') {
    const created = { id: `routine-${crypto.randomUUID()}`, name: 'new routine', days: [], exerciseIds: [] };
    workoutData.routines.push(created); planView = { screen: 'routine', routineId: created.id }; afterPlanChange();
    $('#routineNameInput').focus(); $('#routineNameInput').select(); return;
  }
  if (target.id === 'newLibraryExercise') { openExerciseEditor(); return; }
  if (!routine) return;
  if (target.dataset.weekday) {
    const day = Number(target.dataset.weekday);
    routine.days = routine.days?.includes(day) ? routine.days.filter(d => d !== day) : [...(routine.days || []), day].sort((a, b) => a - b);
    afterPlanChange(); return;
  }
  if (target.id === 'routineDaily') { routine.daily = !routine.daily; if (!routine.daily) delete routine.daily; afterPlanChange(); return; }
  if (target.dataset.moveExercise) { if (moveItem(routine.exerciseIds, routine.exerciseIds.indexOf(target.dataset.moveExercise), Number(target.dataset.offset))) afterPlanChange(); return; }
  if (target.dataset.removeExercise) { routine.exerciseIds = routine.exerciseIds.filter(id => id !== target.dataset.removeExercise); afterPlanChange(); return; }
  if (target.id === 'addRoutineExercise') { openExercisePicker(routine.id); return; }
  if (target.id === 'deleteRoutine' && confirm(`Delete ${routine.name}? Anything you logged stays in your history.`)) {
    workoutData.routines = workoutData.routines.filter(r => r.id !== routine.id);
    if (activeRoutineId === routine.id) activeRoutineId = null;
    planView = { screen: 'routines' }; afterPlanChange();
  }
});
$('#planBody').addEventListener('input', e => {
  if (e.target.id !== 'routineNameInput') return;
  const routine = findRoutine(planView.routineId), name = e.target.value.trim(); if (!routine || !name) return;
  routine.name = name; $('#planTitle').textContent = name; persistWorkouts();
});
$('#planBody').addEventListener('change', e => { if (e.target.id === 'routineNameInput') afterPlanChange(); });
$('#exercisePickerList').addEventListener('click', e => {
  const pick = e.target.closest('[data-pick-exercise]'); if (!pick) return;
  findRoutine($('#exercisePickerDialog').dataset.routineId)?.exerciseIds.push(pick.dataset.pickExercise);
  $('#exercisePickerDialog').close(); afterPlanChange();
});
$('#pickerNewExercise').addEventListener('click', () => { const routineId = $('#exercisePickerDialog').dataset.routineId; $('#exercisePickerDialog').close(); openExerciseEditor({ routineId }); });
$('#closeExercisePicker').addEventListener('click', () => $('#exercisePickerDialog').close());
closeOnBackdrop($('#exercisePickerDialog'));
$('#exKind').addEventListener('change', updateEditorFields);
$('#addStep').addEventListener('click', () => $('#exSteps').insertAdjacentHTML('beforeend', stepRowHtml()));
$('#exSteps').addEventListener('click', e => { if (e.target.closest('[data-remove-step]') && $('#exSteps').children.length > 1) e.target.closest('.step-row').remove(); });
$('#exerciseEditorForm').addEventListener('submit', e => { e.preventDefault(); saveExerciseEditor(); });
$('#closeExerciseEditor').addEventListener('click', () => { $('#exerciseEditorDialog').close(); exerciseEditor = null; });
closeOnBackdrop($('#exerciseEditorDialog'), () => { $('#exerciseEditorDialog').close(); exerciseEditor = null; });
