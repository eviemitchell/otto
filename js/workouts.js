// The Workouts tab: the week calendar, the routine list, workout mode, set logging and timers.

let selectedWorkoutDate = new Date(today);
let activeRoutineId = null, activeTimer = null, workoutTimerInterval = null;
let setContextTarget = null, setTouchGesture = null, renameTarget = null, renamePress = null, renamePressTimer = 0, suppressRoutineOpenUntil = 0;

/* ---------- data helpers ---------- */

function findRoutine(id) { return workoutData.routines.find(routine => routine.id === id); }
function activeRoutine() { return findRoutine(activeRoutineId); }
function exercisesOf(routine) { return routineExercises(workoutData, routine); }
function getWorkoutSession(routine, date = selectedWorkoutDate) {
  const key = sessionKey(date, routine.id);
  const session = workoutData.sessions[key] ||= { startedAt: null, finishedAt: null, exerciseSets: {} };
  session.exerciseSets ||= {};
  for (const exercise of exercisesOf(routine)) if (!Array.isArray(session.exerciseSets[exercise.id])) session.exerciseSets[exercise.id] = newSets(exercise);
  return session;
}
function workoutWeekKey(date = selectedWorkoutDate) { return dateKey(weekStart(date)); }
function completionId(routine, date) { return routine.daily ? `${routine.id}:${dateKey(date)}` : routine.id; }
function routineCompletionDate(routine, date = selectedWorkoutDate) {
  const completedDate = (workoutData.completions[workoutWeekKey(date)] || {})[completionId(routine, date)];
  return typeof completedDate === 'string' ? completedDate : null;
}
function setWorkoutCompletion(routineId, done, date = selectedWorkoutDate) {
  const routine = findRoutine(routineId); if (!routine) return;
  const week = workoutData.completions[workoutWeekKey(date)] ||= {};
  if (done) {
    week[completionId(routine, date)] = dateKey(date);
    for (const id of new Set([TRAINING_HABIT_ID, routine.habitId].filter(Boolean))) {
      const habit = habits.find(item => item.id === id); if (!habit) continue;
      habit.entries ||= {};
      habit.entries[dateKey(date)] = Math.max(1, Number(habit.entries[dateKey(date)]) || 0);
    }
    persist(); selectedDate = new Date(date); render();
  } else delete week[completionId(routine, date)];
  persistWorkouts();
}
function weightHint(exercise) {
  const suggestion = suggestWeight(workoutData.sessions, exercise, dateKey(selectedWorkoutDate));
  if (suggestion) return String(suggestion.weight);
  const previous = previousWeight(workoutData.sessions, exercise, dateKey(selectedWorkoutDate));
  return previous !== '' && previous != null ? previous : (exercise.startWeight != null ? String(exercise.startWeight) : '');
}
/** Weight hint for one set: the weight of an earlier set today, else the suggestion or last session's weight. */
function setWeightHint(exercise, sets, index, fallback = weightHint(exercise)) {
  for (let i = index - 1; i >= 0; i--) if (sets[i].weight !== '' && sets[i].weight != null) return String(sets[i].weight);
  return fallback;
}
/** When a set is completed with blank fields, log the hinted values (planned reps, weight hint). */
function applyHints(exercise, sets, index) {
  const record = sets[index];
  if (['weight-reps', 'reps'].includes(exercise.kind) && (record.reps === '' || record.reps == null) && repTarget(exercise)) record.reps = String(repTarget(exercise));
  if (hasWeight(exercise) && (record.weight === '' || record.weight == null)) { const hint = setWeightHint(exercise, sets, index); if (hint !== '') record.weight = hint; }
}

/* ---------- browse ---------- */

function renderWorkoutCalendar() {
  const days = weekDates(selectedWorkoutDate), done = workoutData.completions[workoutWeekKey(selectedWorkoutDate)] || {};
  $('#workoutWeekLabel').textContent = `${days[0].toLocaleDateString(undefined, { month: 'long' })} ${days[0].getFullYear()} · ${days[0].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${days[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
  $('#workoutCalendar').innerHTML = days.map(day => {
    const key = dateKey(day), count = Object.values(done).filter(value => value === key).length;
    const scheduled = workoutData.routines.some(routine => !routine.daily && (routine.days || []).includes(isoWeekday(day)));
    return `<button class="workout-day ${key === dateKey(today) ? 'today' : ''} ${scheduled ? 'scheduled' : ''}" type="button" data-workout-date="${key}" aria-pressed="${key === dateKey(selectedWorkoutDate)}" aria-label="${safe(dateLabel(day))}${scheduled ? ', training day' : ''}"><span class="workout-day-name">${day.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}</span><span class="workout-day-number">${day.getDate()}</span><span class="workout-day-dots" aria-hidden="true">${Array.from({ length: Math.min(count, 5) }, () => '<i></i>').join('')}</span></button>`;
  }).join('');
  $('#workoutNextWeek').disabled = weekStart(selectedWorkoutDate) >= weekStart(today);
}
function renderRoutineList() {
  const isDone = routine => Boolean(routineCompletionDate(routine));
  const ordered = orderRoutinesForDate(workoutData.routines, selectedWorkoutDate, isDone);
  const isToday = dateKey(selectedWorkoutDate) === dateKey(today);
  const weekly = workoutData.routines.filter(r => !r.daily).length, daily = workoutData.routines.length - weekly;
  $('#routineCount').textContent = [weekly && `${weekly} weekly`, daily && `${daily} daily`].filter(Boolean).join(' · ');
  if (!ordered.length) { $('#routineList').innerHTML = '<div class="empty"><strong>No routines yet</strong>Use edit plan to add one.</div>'; return; }
  $('#routineList').innerHTML = ordered.map(routine => {
    const date = routineCompletionDate(routine), done = Boolean(date), scheduled = isScheduledOn(routine, selectedWorkoutDate);
    const when = scheduled && !routine.daily ? (isToday ? 'Today' : dateLabel(selectedWorkoutDate, { weekday: 'long' })) : routineDaysLabel(routine);
    const label = done ? `Done ${dateLabel(dateFromKey(date), { month: 'short', day: 'numeric' })}` : `${when} · ${routine.exerciseIds.length} ${routine.exerciseIds.length === 1 ? 'exercise' : 'exercises'}`;
    return `<article class="workout-card ${done ? 'recently-done' : scheduled ? 'needs-work' : 'unscheduled'}"><button class="workout-card-open" type="button" data-open-routine="${safe(routine.id)}" aria-label="Open ${safe(routine.name)} workout"><div class="workout-card-copy"><h2 data-rename-routine="${safe(routine.id)}" title="Right-click or press and hold to rename">${safe(routine.name)}</h2><p>${safe(label)}</p></div></button><button class="workout-quick" type="button" data-quick-routine="${safe(routine.id)}" aria-label="${done ? 'Undo' : 'Quick complete'} ${safe(routine.name)}" aria-pressed="${done}">${checkIcon()}</button></article>`;
  }).join('');
}
function renderWorkouts() { renderWorkoutCalendar(); renderRoutineList(); }
function showWorkoutSection(section) {
  $('#workoutBrowse').hidden = section !== 'browse';
  $('#workoutMode').hidden = section !== 'mode';
  $('#planEditor').hidden = section !== 'plan';
  $('#workoutsPage').scrollTop = 0;
  renderActiveTimerFab();
}

/* ---------- workout mode ---------- */

function openWorkoutMode(routineId) {
  const routine = findRoutine(routineId); if (!routine) return;
  activeRoutineId = routineId;
  getWorkoutSession(routine).startedAt ||= new Date().toISOString();
  persistWorkouts();
  showWorkoutSection('mode');
  renderWorkoutMode();
}
function leaveWorkoutMode() { activeRoutineId = null; showWorkoutSection('browse'); renderWorkouts(); }
function timerIsFor(exerciseId, setIndex) {
  return activeTimer?.routineId === activeRoutineId && activeTimer.date === dateKey(selectedWorkoutDate) && activeTimer.exerciseId === exerciseId && (setIndex == null || activeTimer.setIndex === setIndex);
}
function renderSetRow(exercise, records, index, layout) {
  const { name, hasReps, timed, hasRepCounter, gridClass } = layout;
  const record = records[index], weightPlaceholder = hasWeight(exercise) ? setWeightHint(exercise, records, index, layout.weightHint) : '';
  const label = `${safe(name)} set ${index + 1}`;
  const fields = [];
  if (hasWeight(exercise)) fields.push(`<input type="number" step="any" inputmode="decimal" data-set-field="weight" data-exercise="${safe(exercise.id)}" data-set-index="${index}" value="${safe(record.weight ?? '')}" placeholder="${safe(weightPlaceholder || 'lb')}" class="${weightPlaceholder ? 'has-hint' : ''}" aria-label="${label} weight${weightPlaceholder ? `, hint ${safe(weightPlaceholder)} pounds` : ''}">`);
  if (timed) {
    const readout = exercise.kind === 'circuit'
      ? `${(exercise.steps || []).filter(step => !step.rest).length} steps · ${formatClock((exercise.steps || []).reduce((sum, step) => sum + (Number(step.seconds) || 0), 0))}`
      : exercise.kind === 'timer' ? formatClock(record.seconds || exercise.duration) : `${Number(exercise.reps) || 1} × ${formatClock(exercise.work)}`;
    fields.push(`<div class="timer-control"><span class="timer-readout" data-timer-readout="${safe(exercise.id)}:${index}">${readout}</span></div>`);
  } else if (hasReps) {
    const hint = repTarget(exercise) ? String(repTarget(exercise)) : '';
    fields.push(`<input type="number" step="1" min="0" inputmode="numeric" data-set-field="reps" data-exercise="${safe(exercise.id)}" data-set-index="${index}" value="${safe(record.reps ?? '')}" placeholder="${safe(hint || 'reps')}" class="${hint ? 'has-hint' : ''}" aria-label="${label} reps${exercise.repRange ? `, target ${safe(exercise.repRange)}` : ''}">`);
  }
  if (hasRepCounter) fields.push(`<span class="rep-counter" data-rep-counter="${safe(exercise.id)}:${index}">${record.done ? exercise.reps : 0}/${exercise.reps}</span>`);
  const check = `<button class="set-check ${record.done ? 'done' : ''}" type="button" data-set-done="${safe(exercise.id)}" data-set-index="${index}" aria-label="${record.done ? 'Uncheck' : 'Complete'} ${label}" aria-pressed="${record.done}">✓</button>`;
  const deleteAction = `<button class="swipe-delete-action" type="button" data-delete-set="${safe(exercise.id)}" data-set-index="${index}" aria-label="Delete ${label}">Delete</button>`;
  return `<div class="set-row ${gridClass} ${timed ? 'timer-set' : ''} ${record.done ? 'is-done' : ''}" data-set-row="${safe(exercise.id)}" data-set-index="${index}" tabindex="-1" aria-label="${label}">${deleteAction}<span class="set-number">${index + 1}</span>${fields.join('')}${check}</div>`;
}
function renderExerciseCard(exercise, session) {
  const records = session.exerciseSets[exercise.id] || [];
  const timed = isTimed(exercise), hasReps = ['weight-reps', 'reps'].includes(exercise.kind);
  const hasRepCounter = ['interval', 'interval-weight'].includes(exercise.kind) && Number(exercise.reps) > 1;
  const fieldLabels = [...(hasWeight(exercise) ? ['Weight'] : []), ...(timed ? ['Timer'] : hasReps ? ['Reps'] : []), ...(hasRepCounter ? ['Reps'] : [])];
  const gridClass = `set-fields-${fieldLabels.length}`;
  const suggestion = suggestWeight(workoutData.sessions, exercise, dateKey(selectedWorkoutDate));
  const layout = { name: exercise.name, weightHint: hasWeight(exercise) ? weightHint(exercise) : '', hasReps, timed, hasRepCounter, gridClass };
  const notes = [exercise.details, exercise.assisted ? 'Weight can be negative for assistance.' : ''].filter(Boolean).join(' ');
  const suggestionLine = suggestion ? `<p class="exercise-suggestion">Try ${safe(formatWeight(suggestion.weight))} (${suggestion.weight > suggestion.previous ? '+' : ''}${formatNumber(suggestion.weight - suggestion.previous)}): ${safe(suggestion.reason)}.</p>` : '';
  const running = timerIsFor(exercise.id), allDone = records.length > 0 && records.every(record => record.done);
  const startButton = timed ? `<button class="exercise-timer-start ${running ? 'is-running' : ''}" type="button" data-start-exercise-timer="${safe(exercise.id)}" aria-label="${running ? `Restart ${safe(exercise.name)} set ${activeTimer.setIndex + 1}` : `Start ${safe(exercise.name)}`}" ${allDone && !running ? 'disabled' : ''}>${running ? restartIcon : allDone ? 'Done' : 'Start'}</button>` : '';
  return `<article class="exercise-card" data-exercise-card="${safe(exercise.id)}"><div class="exercise-top"><div><h2 class="exercise-title" data-rename-exercise="${safe(exercise.id)}" title="Right-click or press and hold to rename">${safe(exercise.name)}</h2>${notes ? `<p class="exercise-detail">${safe(notes)}</p>` : ''}${suggestionLine}</div>${startButton}</div><div class="set-head ${gridClass}"><span>Set</span>${fieldLabels.map(label => `<span>${label}</span>`).join('')}<span></span></div>${records.map((_, index) => renderSetRow(exercise, records, index, layout)).join('')}<button class="add-set-btn" type="button" data-add-set="${safe(exercise.id)}">＋ Add set</button></article>`;
}
function renderWorkoutMode() {
  const routine = activeRoutine(); if (!routine) return;
  const session = getWorkoutSession(routine);
  const title = $('#activeWorkoutTitle');
  title.textContent = routine.name; title.dataset.renameRoutine = routine.id; title.title = 'Right-click or press and hold to rename';
  $('#exerciseList').innerHTML = exercisesOf(routine).map(exercise => renderExerciseCard(exercise, session)).join('');
  tickWorkoutTimers();
}

/* ---------- timers ---------- */

function ensureTimerLoop() { if (!workoutTimerInterval) workoutTimerInterval = setInterval(tickWorkoutTimers, 250); }
function startExerciseTimer(exerciseId, setIndex) {
  const routine = activeRoutine(), exercise = workoutData.library[exerciseId]; if (!routine || !exercise) return;
  const sets = getWorkoutSession(routine).exerciseSets[exercise.id];
  if (!sets[setIndex] || sets[setIndex].done) return;
  activeTimer = startWork({ routineId: routine.id, date: dateKey(selectedWorkoutDate), exerciseId }, exercise, sets, setIndex, Date.now());
  ensureTimerLoop(); renderWorkoutMode();
}
function toggleExerciseTimerPause() {
  const timer = activeTimer; if (!timer) return;
  if (timer.paused) { timer.endsAt = Date.now() + timer.pausedRemainingMs; delete timer.pausedRemainingMs; timer.paused = false; }
  else { timer.pausedRemainingMs = Math.max(0, timer.endsAt - Date.now()); timer.paused = true; }
  tickWorkoutTimers();
}
/** Closing a paused timer. A rest just goes away; a running exercise timer also clears that exercise's sets. */
function discardCurrentTimer() {
  const timer = activeTimer; if (!timer?.paused) return;
  activeTimer = null;
  if (timer.phase !== 'check-rest') {
    const routine = findRoutine(timer.routineId), exercise = workoutData.library[timer.exerciseId];
    if (routine && exercise) {
      const records = getWorkoutSession(routine, dateFromKey(timer.date)).exerciseSets[exercise.id] || [];
      records.splice(0, records.length, ...records.map(() => blankSet(exercise)));
      persistWorkouts();
    }
  }
  if (activeRoutineId === timer.routineId) renderWorkoutMode(); else tickWorkoutTimers();
}
function tickWorkoutTimers() {
  const routine = activeTimer && findRoutine(activeTimer.routineId), exercise = activeTimer && workoutData.library[activeTimer.exerciseId];
  if (activeTimer && (!routine || !exercise)) activeTimer = null;
  if (activeTimer) {
    const sets = getWorkoutSession(routine, dateFromKey(activeTimer.date)).exerciseSets[exercise.id];
    const record = sets?.[activeTimer.setIndex];
    if (!record || (record.done && ['work', 'rest'].includes(activeTimer.phase))) activeTimer = null;
    let changed = false;
    while (activeTimer && !activeTimer.paused && Date.now() >= activeTimer.endsAt) {
      const result = advanceTimer(activeTimer, exercise, sets, Date.now());
      if (result.completedSet != null) { sets[result.completedSet].done = true; applyHints(exercise, sets, result.completedSet); changed = true; }
      if (result.timer?.setIndex !== activeTimer.setIndex) changed = true;
      activeTimer = result.timer;
    }
    if (changed) { persistWorkouts(); if (activeRoutineId === routine.id) { renderWorkoutMode(); return; } }
    if (activeTimer && activeRoutineId === routine.id && activeTimer.date === dateKey(selectedWorkoutDate)) updateTimerReadout(exercise);
  }
  renderActiveTimerFab();
  if (!activeTimer && workoutTimerInterval) { clearInterval(workoutTimerInterval); workoutTimerInterval = null; }
}
function timerRemaining(timer) { return Math.max(0, (timer.paused ? timer.pausedRemainingMs : timer.endsAt - Date.now()) / 1000); }
function updateTimerReadout(exercise) {
  const timer = activeTimer, remaining = timerRemaining(timer), step = circuitStep(exercise, timer), resting = isRestPhase(exercise, timer);
  const name = step ? step.label : resting ? 'Rest' : 'Hang';
  const selector = `${CSS.escape(timer.exerciseId)}:${timer.setIndex}`;
  const readout = document.querySelector(`[data-timer-readout="${selector}"]`);
  if (readout) { readout.textContent = step || resting ? `${name} · ${formatClock(remaining)}` : formatClock(remaining); readout.setAttribute('aria-label', `${name}, ${formatClock(remaining)} remaining`); }
  const counter = document.querySelector(`[data-rep-counter="${selector}"]`);
  if (counter) counter.textContent = `${resting ? timer.round : Math.min(timer.round + 1, Number(exercise.reps) || 1)}/${exercise.reps}`;
}
function renderActiveTimerFab() {
  const widget = $('#activeTimerWidget'), fab = $('#activeTimerFab'), timer = activeTimer;
  const workoutOpen = Boolean(activeRoutineId && !$('#workoutsPage').hidden && !$('#workoutMode').hidden);
  const exercise = timer && workoutData.library[timer.exerciseId];
  if (!workoutOpen || !timer || !exercise) { widget.hidden = true; return; }
  const remaining = timerRemaining(timer), repTotal = Number(exercise.reps) || 1, isPaused = Boolean(timer.paused), step = circuitStep(exercise, timer);
  const phaseLabel = isRestPhase(exercise, timer) ? 'rest' : step ? step.label : ['interval', 'interval-weight'].includes(exercise.kind) ? `rep ${Math.min(timer.round + 1, repTotal)}/${repTotal}` : 'timer';
  $('#activeTimerFabLabel').textContent = formatClock(remaining); $('#activeTimerFabPhase').textContent = phaseLabel;
  widget.classList.toggle('timer-phase-rest', !isPaused && phaseLabel === 'rest');
  widget.classList.toggle('timer-phase-work', !isPaused && phaseLabel !== 'rest');
  widget.classList.toggle('timer-phase-paused', isPaused);
  fab.setAttribute('aria-label', `${formatClock(remaining)}, ${phaseLabel}, ${exercise.name}, set ${timer.setIndex + 1}. Tap to return to timer`);
  fab.title = `${exercise.name} · set ${timer.setIndex + 1}`;
  const pause = $('#activeTimerPause');
  pause.innerHTML = isPaused ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
  pause.setAttribute('aria-label', isPaused ? 'Resume timer' : 'Pause timer'); pause.title = isPaused ? 'Resume timer' : 'Pause timer';
  const close = $('#activeTimerClose');
  close.hidden = !isPaused;
  const closeLabel = timer.phase === 'check-rest' ? 'Close rest timer' : 'Discard current exercise progress and close timer';
  close.setAttribute('aria-label', closeLabel); close.title = closeLabel;
  widget.hidden = false;
}
function focusRunningSet() {
  const timer = activeTimer; if (!timer) return;
  selectedWorkoutDate = dateFromKey(timer.date);
  showView('workouts');
  if (activeRoutineId !== timer.routineId || $('#workoutMode').hidden) openWorkoutMode(timer.routineId); else renderWorkoutMode();
  requestAnimationFrame(() => {
    const row = document.querySelector(`[data-set-row="${CSS.escape(timer.exerciseId)}"][data-set-index="${timer.setIndex}"]`); if (!row) return;
    const rect = row.getBoundingClientRect(), visibleBottom = Math.min(window.innerHeight, $('#bottomToolbar').getBoundingClientRect().top - 12);
    if (rect.top < 0 || rect.bottom > visibleBottom) row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    row.focus({ preventScroll: true });
  });
}

/* ---------- set actions ---------- */

function toggleSetDone(exerciseId, setIndex) {
  const routine = activeRoutine(), exercise = workoutData.library[exerciseId]; if (!routine || !exercise) return;
  const sets = getWorkoutSession(routine).exerciseSets[exerciseId], record = sets?.[setIndex]; if (!record) return;
  record.done = !record.done;
  if (timerIsFor(exerciseId, setIndex) || (timerIsFor(exerciseId) && activeTimer.phase === 'check-rest')) activeTimer = null;
  if (record.done) {
    applyHints(exercise, sets, setIndex);
    const rest = startCheckRest({ routineId: routine.id, date: dateKey(selectedWorkoutDate), exerciseId }, exercise, sets, setIndex, Date.now());
    if (rest) { activeTimer = rest; ensureTimerLoop(); }
  }
  persistWorkouts(); renderWorkoutMode();
}
function deleteWorkoutSet(exerciseId, setIndex) {
  const routine = activeRoutine(); if (!routine) return;
  const records = getWorkoutSession(routine).exerciseSets[exerciseId]; if (!records || setIndex < 0 || setIndex >= records.length) return;
  records.splice(setIndex, 1);
  if (timerIsFor(exerciseId)) { if (activeTimer.setIndex === setIndex) activeTimer = null; else if (activeTimer.setIndex > setIndex) activeTimer.setIndex--; }
  closeSetContextMenu(); persistWorkouts(); renderWorkoutMode();
}
function addWorkoutSet(exerciseId) {
  const routine = activeRoutine(), exercise = workoutData.library[exerciseId]; if (!routine || !exercise) return;
  const records = getWorkoutSession(routine).exerciseSets[exercise.id], last = records.at(-1) || {};
  records.push({ ...blankSet(exercise), weight: last.weight ?? '', reps: exercise.reps || last.reps || '' });
  persistWorkouts(); renderWorkoutMode();
}
function closeSetContextMenu() { $('#setContextMenu').hidden = true; setContextTarget = null; }
function showSetContextMenu(event, row) {
  event.preventDefault();
  setContextTarget = { exerciseId: row.dataset.setRow, setIndex: Number(row.dataset.setIndex) };
  const menu = $('#setContextMenu'); menu.hidden = false;
  menu.style.left = `${Math.max(8, Math.min(event.clientX, window.innerWidth - 168))}px`;
  menu.style.top = `${Math.max(8, Math.min(event.clientY, window.innerHeight - 58))}px`;
  $('#deleteSetFromMenu').focus();
}

/* ---------- renaming ---------- */

function openRenameDialog(target) {
  if ($('#renameExerciseDialog').open) return;
  const isRoutine = target.kind === 'routine';
  const item = isRoutine ? findRoutine(target.id) : workoutData.library[target.id]; if (!item) return;
  renameTarget = target;
  $('#renameDialogTitle').textContent = isRoutine ? 'Rename routine' : 'Rename exercise';
  const shared = !isRoutine && routinesUsing(workoutData, item.id).length > 1;
  $('#renameDialogDescription').textContent = isRoutine ? 'Update the name shown for this routine.' : shared ? 'This exercise is in more than one routine; the new name shows in all of them.' : 'Update the name of this exercise.';
  $('#renameDialogLabel').textContent = isRoutine ? 'Routine name' : 'Exercise name';
  $('#renameExerciseName').value = item.name;
  $('#renameExerciseDialog').showModal(); $('#renameExerciseName').focus(); $('#renameExerciseName').select();
}
function closeRenameDialog() { $('#renameExerciseDialog').close(); renameTarget = null; }
function clearRenamePress() { if (renamePressTimer) clearTimeout(renamePressTimer); renamePressTimer = 0; renamePress = null; }
function startRenamePress(e) {
  if (e.pointerType !== 'touch') return;
  const routineTitle = e.target.closest('[data-rename-routine]'), exerciseTitle = e.target.closest('[data-rename-exercise]');
  if (!routineTitle && !exerciseTitle) return;
  renamePress = { kind: routineTitle ? 'routine' : 'exercise', id: routineTitle?.dataset.renameRoutine || exerciseTitle.dataset.renameExercise, pointerId: e.pointerId, x: e.clientX, y: e.clientY };
  renamePressTimer = setTimeout(() => {
    const pending = renamePress; clearRenamePress(); if (!pending) return;
    if (pending.kind === 'routine') suppressRoutineOpenUntil = Date.now() + 1200;
    openRenameDialog(pending);
  }, 550);
}

/* ---------- finishing ---------- */

function finishWorkout() {
  const routine = activeRoutine(); if (!routine) return;
  const session = getWorkoutSession(routine);
  session.finishedAt = new Date().toISOString();
  setWorkoutCompletion(routine.id, true, selectedWorkoutDate);
  showWorkoutSummary(routine, selectedWorkoutDate);
  leaveWorkoutMode();
}
function comparison(current, previous, format) {
  if (previous == null || current == null) return '';
  const diff = current - previous;
  if (Math.abs(diff) < 1e-9) return 'same as last time';
  return `${diff > 0 ? '+' : '−'}${format(Math.abs(diff))} vs last time`;
}
function showWorkoutSummary(routine, date) {
  const summary = summarizeSession(workoutData, routine, date), previous = summary.previous;
  $('#summaryTitle').textContent = routine.name;
  $('#summaryDate').textContent = dateLabel(date);
  const stats = [
    summary.durationMs != null && { label: 'Time', value: formatDuration(summary.durationMs), note: comparison(summary.durationMs, previous?.durationMs, formatDuration) },
    { label: 'Sets', value: `${summary.setsDone} of ${summary.setsTotal}`, note: comparison(summary.setsDone, previous?.setsDone, formatNumber) },
    summary.volume > 0 && { label: 'Volume', value: formatWeight(summary.volume), note: comparison(summary.volume, previous?.volume || null, formatWeight) },
  ].filter(Boolean);
  $('#summaryStats').innerHTML = stats.map(stat => `<div class="summary-stat"><span>${safe(stat.label)}</span><strong>${safe(stat.value)}</strong>${stat.note ? `<small>${safe(stat.note)}</small>` : ''}</div>`).join('');
  const bestText = best => best.metric === 'topWeight' ? `${formatWeight(best.value)} heaviest set (was ${formatWeight(best.previous)})` : best.metric === 'volume' ? `${formatWeight(best.value)} volume (was ${formatWeight(best.previous)})` : `${formatNumber(best.value)} total reps (was ${formatNumber(best.previous)})`;
  $('#summaryBests').innerHTML = summary.bests.length
    ? `<h3>New bests</h3><ul>${summary.bests.map(best => `<li><b>${safe(best.name)}</b> ${safe(bestText(best))}</li>`).join('')}</ul>`
    : '';
  $('#summaryPrevious').textContent = previous ? `Compared with ${dateLabel(dateFromKey(previous.date), { weekday: 'long', month: 'short', day: 'numeric' })}.` : 'This is the first time you have logged this routine.';
  $('#summaryDialog').showModal();
}

/* ---------- events ---------- */

$('#workoutPrevWeek').addEventListener('click', () => { selectedWorkoutDate.setDate(selectedWorkoutDate.getDate() - 7); renderWorkouts(); });
$('#workoutNextWeek').addEventListener('click', () => { if (weekStart(selectedWorkoutDate) < weekStart(today)) { selectedWorkoutDate.setDate(selectedWorkoutDate.getDate() + 7); renderWorkouts(); } });
$('#workoutCalendar').addEventListener('click', e => { const day = e.target.closest('[data-workout-date]'); if (!day) return; selectedWorkoutDate = dateFromKey(day.dataset.workoutDate); renderWorkouts(); });
$('#routineList').addEventListener('click', e => {
  if (e.target.closest('[data-rename-routine]') && Date.now() < suppressRoutineOpenUntil) { e.preventDefault(); e.stopPropagation(); suppressRoutineOpenUntil = 0; return; }
  const quick = e.target.closest('[data-quick-routine]');
  if (quick) { e.stopPropagation(); const routine = findRoutine(quick.dataset.quickRoutine); if (routine) setWorkoutCompletion(routine.id, !routineCompletionDate(routine)); renderWorkouts(); return; }
  const card = e.target.closest('[data-open-routine]'); if (card) openWorkoutMode(card.dataset.openRoutine);
});
$('#routineList').addEventListener('contextmenu', e => { const title = e.target.closest('[data-rename-routine]'); if (title) { e.preventDefault(); openRenameDialog({ kind: 'routine', id: title.dataset.renameRoutine }); } });
$('#leaveWorkout').addEventListener('click', leaveWorkoutMode);
$('#finishWorkout').addEventListener('click', finishWorkout);
$('#closeSummary').addEventListener('click', () => $('#summaryDialog').close());
$('#summaryDone').addEventListener('click', () => $('#summaryDialog').close());
closeOnBackdrop($('#summaryDialog'));
$('#activeTimerFab').addEventListener('click', focusRunningSet);
$('#activeTimerPause').addEventListener('click', toggleExerciseTimerPause);
$('#activeTimerClose').addEventListener('click', discardCurrentTimer);
$('#exerciseList').addEventListener('input', e => {
  const input = e.target.closest('[data-set-field]'); if (!input) return;
  const routine = activeRoutine(); if (!routine) return;
  const record = getWorkoutSession(routine).exerciseSets[input.dataset.exercise]?.[Number(input.dataset.setIndex)]; if (!record) return;
  record[input.dataset.setField] = input.value; persistWorkouts();
  if (input.dataset.setField !== 'weight') return;
  const exercise = workoutData.library[input.dataset.exercise], sets = getWorkoutSession(routine).exerciseSets[exercise.id], fallback = weightHint(exercise);
  document.querySelectorAll(`[data-set-field="weight"][data-exercise="${CSS.escape(exercise.id)}"]`).forEach(field => {
    const hint = setWeightHint(exercise, sets, Number(field.dataset.setIndex), fallback);
    field.placeholder = hint || 'lb'; field.classList.toggle('has-hint', Boolean(hint));
  });
});
$('#workoutMode').addEventListener('contextmenu', e => {
  const routineTitle = e.target.closest('[data-rename-routine]');
  if (routineTitle) { e.preventDefault(); openRenameDialog({ kind: 'routine', id: routineTitle.dataset.renameRoutine }); return; }
  const exerciseTitle = e.target.closest('[data-rename-exercise]');
  if (exerciseTitle) { e.preventDefault(); openRenameDialog({ kind: 'exercise', id: exerciseTitle.dataset.renameExercise }); return; }
  const row = e.target.closest('[data-set-row]'); if (row) showSetContextMenu(e, row);
});
$('#routineList').addEventListener('pointerdown', startRenamePress);
$('#workoutMode').addEventListener('pointerdown', startRenamePress);
window.addEventListener('pointermove', e => { if (renamePress?.pointerId === e.pointerId && Math.hypot(e.clientX - renamePress.x, e.clientY - renamePress.y) > 10) clearRenamePress(); });
window.addEventListener('pointerup', e => { if (renamePress?.pointerId === e.pointerId) clearRenamePress(); });
window.addEventListener('pointercancel', e => { if (renamePress?.pointerId === e.pointerId) clearRenamePress(); });
$('#exerciseList').addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  const row = e.target.closest('[data-set-row]');
  const list = $('#exerciseList');
  if (!row || e.target.closest('button')) { if (!e.target.closest('[data-delete-set]')) list.querySelectorAll('.swipe-delete-ready').forEach(item => item.classList.remove('swipe-delete-ready')); setTouchGesture = null; return; }
  list.querySelectorAll('.swipe-delete-ready').forEach(item => { if (item !== row) item.classList.remove('swipe-delete-ready'); });
  setTouchGesture = { pointerId: e.pointerId, row, startX: e.clientX, startY: e.clientY };
});
window.addEventListener('pointerup', e => {
  if (!setTouchGesture || setTouchGesture.pointerId !== e.pointerId) return;
  const dx = e.clientX - setTouchGesture.startX, dy = e.clientY - setTouchGesture.startY;
  if (dx > 64 && Math.abs(dy) < 42) setTouchGesture.row.classList.add('swipe-delete-ready'); else if (dx < -32) setTouchGesture.row.classList.remove('swipe-delete-ready');
  setTouchGesture = null;
});
window.addEventListener('pointercancel', e => { if (setTouchGesture?.pointerId === e.pointerId) setTouchGesture = null; });
document.addEventListener('pointerdown', e => { if (!e.target.closest('#setContextMenu')) closeSetContextMenu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#setContextMenu').hidden) closeSetContextMenu(); });
$('#deleteSetFromMenu').addEventListener('click', () => { if (setContextTarget) deleteWorkoutSet(setContextTarget.exerciseId, setContextTarget.setIndex); });
$('#exerciseList').addEventListener('click', e => {
  const exerciseTimer = e.target.closest('[data-start-exercise-timer]');
  if (exerciseTimer) {
    const routine = activeRoutine(), id = exerciseTimer.dataset.startExerciseTimer, records = routine && getWorkoutSession(routine).exerciseSets[id];
    if (!records) return;
    const running = timerIsFor(id) && activeTimer.phase !== 'check-rest';
    const setIndex = running ? activeTimer.setIndex : records.findIndex(record => !record.done);
    if (setIndex < 0) return;
    if (running) records[setIndex].done = false;
    startExerciseTimer(id, setIndex); return;
  }
  const deleteAction = e.target.closest('[data-delete-set]'); if (deleteAction) { deleteWorkoutSet(deleteAction.dataset.deleteSet, Number(deleteAction.dataset.setIndex)); return; }
  const check = e.target.closest('[data-set-done]'); if (check) { toggleSetDone(check.dataset.setDone, Number(check.dataset.setIndex)); return; }
  const add = e.target.closest('[data-add-set]'); if (add) addWorkoutSet(add.dataset.addSet);
});
$('#addExercise').addEventListener('click', () => { const routine = activeRoutine(); if (routine) openExerciseEditor({ routineId: routine.id }); });
$('#closeRenameExercise').addEventListener('click', closeRenameDialog);
closeOnBackdrop($('#renameExerciseDialog'), closeRenameDialog);
$('#renameExerciseForm').addEventListener('submit', e => {
  e.preventDefault(); if (!renameTarget) return;
  const item = renameTarget.kind === 'routine' ? findRoutine(renameTarget.id) : workoutData.library[renameTarget.id];
  const name = $('#renameExerciseName').value.trim(); if (!item || !name) return;
  item.name = name; persistWorkouts(); closeRenameDialog(); renderWorkouts(); if (activeRoutineId) renderWorkoutMode();
});
