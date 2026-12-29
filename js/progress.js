// The Progress tab: training heatmap, habit streaks, amount charts and per-exercise history.

let progressExerciseId = null, progressMetric = null;

/* ---------- charts ---------- */

/**
 * Line chart as an SVG string. points: [{ x: ms, y, label, highlight }].
 * Highlighted points (personal bests) are drawn larger in the accent colour.
 */
function lineChart(points, { format = formatNumber, label = 'Chart' } = {}) {
  if (!points.length) return '<p class="plan-note">Nothing logged yet.</p>';
  const width = 340, height = 170, left = 44, right = 12, top = 14, bottom = 26;
  const ys = points.map(p => p.y), xs = points.map(p => p.x);
  let minY = Math.min(...ys), maxY = Math.max(...ys);
  if (minY === maxY) { const pad = Math.abs(minY) * 0.1 || 1; minY -= pad; maxY += pad; }
  const padY = (maxY - minY) * 0.12; minY -= padY; maxY += padY;
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const px = x => (maxX === minX ? left + (width - left - right) / 2 : left + ((x - minX) / (maxX - minX)) * (width - left - right));
  const py = y => top + (1 - (y - minY) / (maxY - minY)) * (height - top - bottom);
  const ticks = [0, 0.5, 1].map(t => minY + padY + t * (maxY - minY - 2 * padY));
  const grid = ticks.map(t => `<line class="chart-grid" x1="${left}" x2="${width - right}" y1="${py(t)}" y2="${py(t)}"/><text class="chart-label" x="${left - 6}" y="${py(t) + 3.5}" text-anchor="end">${safe(format(t))}</text>`).join('');
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join(' ');
  const dots = points.map(p => `<circle class="chart-dot ${p.highlight ? 'is-best' : ''}" cx="${px(p.x).toFixed(1)}" cy="${py(p.y).toFixed(1)}" r="${p.highlight ? 5 : 3.5}"><title>${safe(p.label)}</title></circle>`).join('');
  const xLabels = `<text class="chart-label" x="${left}" y="${height - 6}">${safe(shortDate(dateKey(new Date(minX))))}</text>${maxX !== minX ? `<text class="chart-label" x="${width - right}" y="${height - 6}" text-anchor="end">${safe(shortDate(dateKey(new Date(maxX))))}</text>` : ''}`;
  const summary = `${label}: ${points.length} entries, from ${format(points[0].y)} to ${format(points.at(-1).y)}.`;
  return `<svg class="line-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${safe(summary)}">${grid}${points.length > 1 ? `<path class="chart-line" d="${path}"/>` : ''}${dots}${xLabels}</svg>`;
}
function trainingHeatmap(counts) {
  const cell = 11, gap = 2, weeks = 53, labelTop = 14;
  const start = addDays(weekStart(today), -(weeks - 1) * 7);
  let cells = '', months = '', lastMonth = -1;
  for (let w = 0; w < weeks; w++) {
    const monday = addDays(start, w * 7);
    if (monday.getMonth() !== lastMonth && w < weeks - 2) { lastMonth = monday.getMonth(); months += `<text class="chart-label" x="${w * (cell + gap)}" y="10">${safe(monday.toLocaleDateString(undefined, { month: 'short' }))}</text>`; }
    for (let d = 0; d < 7; d++) {
      const day = addDays(monday, d); if (day > today) continue;
      const key = dateKey(day), count = counts[key] || 0;
      cells += `<rect class="hm-${Math.min(count, 2)}" x="${w * (cell + gap)}" y="${labelTop + d * (cell + gap)}" width="${cell}" height="${cell}" rx="2.5"><title>${safe(`${dateLabel(day, { weekday: 'short', month: 'short', day: 'numeric' })}: ${count ? `${count} workout${count > 1 ? 's' : ''}` : 'rest day'}`)}</title></rect>`;
    }
  }
  const width = weeks * (cell + gap) - gap, height = labelTop + 7 * (cell + gap) - gap;
  return `<div class="heatmap-scroll"><svg class="heatmap" viewBox="0 0 ${width} ${height}" role="img" aria-label="Training days over the last year">${months}${cells}</svg></div>`;
}

/* ---------- overview ---------- */

function renderProgress() {
  if (progressExerciseId && workoutData.library[progressExerciseId]) { renderExerciseProgress(); return; }
  progressExerciseId = null;
  $('#progressBrowse').hidden = false; $('#progressDetail').hidden = true;
  const counts = trainingDayCounts(workoutData.completions);
  const sumFrom = fromKey => Object.entries(counts).filter(([key]) => key >= fromKey && key <= dateKey(today)).reduce((sum, [, n]) => sum + n, 0);
  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1), firstOfYear = new Date(today.getFullYear(), 0, 1);
  const weekTarget = trainingDaysPerWeek(workoutData.routines);
  const stats = [
    { label: 'This week', value: weekTarget ? `${sumFrom(dateKey(weekStart(today)))} of ${weekTarget}` : sumFrom(dateKey(weekStart(today))) },
    { label: dateLabel(today, { month: 'long' }), value: sumFrom(dateKey(firstOfMonth)) },
    { label: String(today.getFullYear()), value: sumFrom(dateKey(firstOfYear)) },
  ];
  $('#trainingCard').innerHTML = `<div class="progress-card-head"><h2>training</h2><span class="eyebrow">workouts</span></div><div class="stat-row">${stats.map(s => `<div class="summary-stat"><span>${safe(s.label)}</span><strong>${safe(s.value)}</strong></div>`).join('')}</div>${trainingHeatmap(counts)}<div class="heatmap-key" aria-hidden="true"><span>rest</span><i class="hm-0"></i><i class="hm-1"></i><i class="hm-2"></i><span>2+</span></div>`;

  $('#habitStreaks').innerHTML = habits.length ? habits.map(habit => {
    const streak = habitStreaks(habit, today), week = Math.round(habitConsistency(habit, lastSevenDays()) * 100);
    const unit = n => `${n} ${streak.unit === 'weeks' ? (n === 1 ? 'week' : 'weeks') : (n === 1 ? 'day' : 'days')}`;
    return `<div class="streak-row"><span class="streak-icon" aria-hidden="true">${habit.icon || '🌱'}</span><div class="streak-copy"><strong>${safe(habit.name)}</strong><span>${streak.current ? `${unit(streak.current)} in a row` : 'no current streak'} · best ${unit(streak.best)}</span></div><div class="streak-meter" role="img" aria-label="${week}% of the last 7 days"><span style="--fill:${week}%"></span><b>${week}%</b></div></div>`;
  }).join('') : '<div class="empty"><strong>No habits yet</strong>Add habits on the Habits tab.</div>';

  $('#amountCharts').innerHTML = habits.filter(h => h.type === 'amount').map(habit => {
    const points = Object.entries(habit.entries || {}).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => ({ x: dateFromKey(key).getTime(), y: value, label: `${shortDate(key)}: ${formatNumber(value)}` }));
    const latest = points.at(-1);
    return `<section class="progress-card"><div class="progress-card-head"><h2>${safe(habit.icon || '')} ${safe(habit.name)}</h2>${latest ? `<span class="eyebrow">latest ${safe(formatNumber(latest.y))}</span>` : ''}</div>${lineChart(points, { label: habit.name })}</section>`;
  }).join('');

  const entries = Object.values(workoutData.library).map(exercise => ({ exercise, history: exerciseHistory(workoutData.sessions, exercise), used: routinesUsing(workoutData, exercise.id) }))
    .filter(item => item.history.length || item.used.length);
  const logged = entries.filter(item => item.history.length).sort((a, b) => b.history.at(-1).date.localeCompare(a.history.at(-1).date));
  const unlogged = entries.filter(item => !item.history.length).sort((a, b) => a.exercise.name.localeCompare(b.exercise.name));
  const row = ({ exercise, history, used }) => {
    const last = history.at(-1), metric = metricsFor(exercise).find(m => last?.[m] != null) || metricsFor(exercise)[0];
    const value = last && last[metric] != null ? (metric === 'topWeight' || metric === 'volume' ? formatWeight(last[metric]) : `${formatNumber(last[metric])} ${METRICS[metric].unit}`) : '';
    return `<button class="plan-row-main progress-exercise" type="button" data-progress-exercise="${safe(exercise.id)}"><strong>${safe(exercise.name)}</strong><span>${safe(used.map(routine => routineDaysLabel(routine)).join(' · ') || 'not in a routine')}${last ? ` · ${history.length} ${history.length === 1 ? 'session' : 'sessions'}` : ''}</span>${last ? `<em>${safe(value)}<small>${safe(shortDate(last.date))}</small></em>` : ''}</button>`;
  };
  $('#exerciseProgressList').innerHTML = (logged.length ? logged.map(row).join('') : '<p class="plan-note">Finish a few sets and your exercises will show up here.</p>')
    + (unlogged.length ? `<h3 class="progress-subhead">not logged yet</h3>${unlogged.map(row).join('')}` : '');
}

/* ---------- exercise detail ---------- */

function setSummary(exercise, set) {
  const weight = set.weight === '' || set.weight == null ? null : Number(set.weight);
  if (exercise.kind === 'weight-reps') return `${weight ?? 0}×${set.reps || 0}`;
  if (exercise.kind === 'reps') return String(set.reps || 0);
  if (hasWeight(exercise)) return weight == null ? '✓' : `${weight > 0 ? '+' : ''}${formatNumber(weight)}`;
  return '✓';
}
function openExerciseProgress(exerciseId) { progressExerciseId = exerciseId; progressMetric = null; renderExerciseProgress(); $('#progressPage').scrollTop = 0; }
/** One chart point per day: the heaviest set of the day, or the day's totals for volume and reps. */
function chartDays(history, metric) {
  const days = [];
  for (const entry of history) {
    const day = days.at(-1);
    if (day?.date !== entry.date) { days.push({ date: entry.date, value: entry[metric], isBest: entry.isBest }); continue; }
    day.value = metric === 'topWeight' ? Math.max(day.value, entry[metric]) : day.value + entry[metric];
    day.isBest ||= entry.isBest;
  }
  return days;
}
function renderExerciseProgress() {
  const exercise = workoutData.library[progressExerciseId]; if (!exercise) return;
  $('#progressBrowse').hidden = true; $('#progressDetail').hidden = false;
  const metrics = metricsFor(exercise);
  if (!metrics.includes(progressMetric)) progressMetric = metrics[0];
  const allHistory = exerciseHistory(workoutData.sessions, exercise);
  const history = markBests(allHistory.filter(entry => entry[progressMetric] != null), progressMetric);
  const isWeight = progressMetric === 'topWeight' || progressMetric === 'volume';
  const format = value => (isWeight ? formatWeight(value) : `${formatNumber(value)} ${METRICS[progressMetric].unit}`);
  const used = routinesUsing(workoutData, exercise.id);
  $('#progressExerciseName').textContent = exercise.name;
  $('#progressExerciseMeta').textContent = [exerciseSummary(exercise), used.map(r => r.name).join(', ')].filter(Boolean).join(' · ');
  const best = bestValue(history, progressMetric), bestEntry = history.find(entry => entry[progressMetric] === best), last = history.at(-1);
  const suggestion = suggestWeight(workoutData.sessions, exercise, dateKey(addDays(today, 1)));
  const sessions = markBests(allHistory, progressMetric).slice(-12).reverse().map(entry => {
    const sets = (workoutData.sessions[entry.key].exerciseSets[exercise.id] || []).filter(set => set.done);
    const routine = findRoutine(entry.key.split('|')[1]);
    return `<li><span>${safe(shortDate(entry.date))}${routine ? `<small>${safe(routine.name)}</small>` : isStartingSession(entry.key) ? '<small>starting point</small>' : ''}</span><span class="session-sets">${safe(sets.map(set => setSummary(exercise, set)).join(' · '))}</span>${entry.isBest ? '<b class="best-tag">best</b>' : ''}</li>`;
  }).join('');
  $('#progressDetailBody').innerHTML = `
    ${metrics.length > 1 ? `<div class="weekday-chips metric-chips" role="group" aria-label="Chart">${metrics.map(m => `<button class="chip" type="button" data-metric="${m}" aria-pressed="${m === progressMetric}">${safe(METRICS[m].label)}</button>`).join('')}</div>` : ''}
    <section class="progress-card">${lineChart(chartDays(history, progressMetric).map(entry => ({ x: dateFromKey(entry.date).getTime(), y: entry.value, highlight: entry.isBest, label: `${shortDate(entry.date)}: ${format(entry.value)}${entry.isBest ? ' (new best)' : ''}` })), { label: METRICS[progressMetric].label })}${history.some(entry => entry.isBest) ? '<p class="chart-legend"><i></i>new best</p>' : ''}</section>
    <div class="stat-row">
      <div class="summary-stat"><span>Best</span><strong>${best == null ? '–' : safe(format(best))}</strong>${bestEntry ? `<small>${safe(shortDate(bestEntry.date))}</small>` : ''}</div>
      <div class="summary-stat"><span>Last</span><strong>${last ? safe(format(last[progressMetric])) : '–'}</strong>${last ? `<small>${safe(shortDate(last.date))}</small>` : ''}</div>
      <div class="summary-stat"><span>Sessions</span><strong>${allHistory.length}</strong></div>
    </div>
    ${suggestion ? `<p class="exercise-suggestion">Next time, try ${safe(formatWeight(suggestion.weight))}: ${safe(suggestion.reason)}.</p>` : ''}
    <section class="progress-card"><div class="progress-card-head"><h2>recent sessions</h2></div>${sessions ? `<ul class="session-list">${sessions}</ul>` : '<p class="plan-note">Nothing logged yet.</p>'}</section>`;
}

$('#exerciseProgressList').addEventListener('click', e => { const row = e.target.closest('[data-progress-exercise]'); if (row) openExerciseProgress(row.dataset.progressExercise); });
$('#progressDetailBody').addEventListener('click', e => { const chip = e.target.closest('[data-metric]'); if (chip) { progressMetric = chip.dataset.metric; renderExerciseProgress(); } });
$('#progressBack').addEventListener('click', () => { progressExerciseId = null; renderProgress(); $('#progressPage').scrollTop = 0; });
