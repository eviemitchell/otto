// The Habits tab: the weekly check-in grid, the habit dialog, amounts and reordering.

let selectedDate = new Date(today);
let editingId = null, target = 3, amountEntry = null, nativeDragId = null, touchDrag = null, skipEditUntil = 0;

function getCount(h, key = dateKey(selectedDate)) { return habitCount(h, key); }
function render() { renderHeader(); renderDays(); renderHabits(); }
function renderHeader() {
  const days = weekDates(selectedDate);
  $('#weekRange').textContent = `${days[0].toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${days[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  $('#nextWeek').disabled = weekStart(selectedDate) >= weekStart(today);
}
function renderDays() {
  $('#days').innerHTML = weekDates(selectedDate).map(d => `<div class="day-header ${dateKey(d) === dateKey(today) ? 'today' : ''}">${d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 1)}<span>${d.getDate()}</span></div>`).join('');
}
function habitCell(h, d, weeklyDone) {
  const key = dateKey(d), count = getCount(h, key), goal = h.type === 'times' ? h.target : 1, complete = count >= goal, partial = count > 0 && !complete, disabled = d > today;
  const dayLabel = dateLabel(d);
  if (h.type === 'amount') {
    const hasAmount = Object.hasOwn(h.entries || {}, key);
    const value = hasAmount ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 2, notation: 'compact' }).format(count) : '';
    const label = `${h.name}, ${dayLabel}: ${hasAmount ? `amount ${count}` : 'no amount recorded'}`;
    return `<button class="check-cell amount-cell ${hasAmount ? 'has-amount' : ''}" type="button" data-action="record-amount" data-id="${safe(h.id)}" data-date="${key}" aria-label="${safe(label)}" aria-pressed="${hasAmount}" ${disabled ? 'disabled' : ''}>${safe(value)}</button>`;
  }
  const state = h.type === 'times' ? `${Math.min(count, goal)} of ${goal} check-ins` : `${complete ? 'complete' : 'not complete'}${h.type === 'weekly' ? `, ${weeklyDone} of ${h.target} days this week` : ''}`;
  return `<button class="check-cell ${complete ? 'complete' : partial ? 'partial' : ''}" type="button" data-action="cycle" data-id="${safe(h.id)}" data-date="${key}" aria-label="${safe(`${h.name}, ${dayLabel}: ${state}`)}" aria-pressed="${complete}" ${disabled ? 'disabled' : ''}>${complete ? checkIcon() : partial ? count : ''}</button>`;
}
function renderHabits() {
  const list = $('#habitList');
  if (!habits.length) { list.innerHTML = '<div class="empty"><strong>No habits yet</strong>Add a habit to start checking in.</div>'; return; }
  list.innerHTML = habits.map((h, index) => {
    const week = weekDates(selectedDate), weeklyDone = h.type === 'weekly' ? week.filter(d => getCount(h, dateKey(d)) > 0).length : 0;
    const cells = week.map(d => habitCell(h, d, weeklyDone)).join('');
    return `<article class="habit" role="group" data-habit-id="${safe(h.id)}" aria-label="${safe(h.name)}" style="--habit-color:${rainbow[index % rainbow.length]}"><div class="habit-identity"><button class="habit-icon" type="button" draggable="true" data-edit="${safe(h.id)}" aria-label="Edit ${safe(h.name)}; drag to reorder" title="Drag to reorder · click to edit">${h.icon || '🌱'}</button><span class="habit-name">${safe(h.name)}</span></div>${cells}<span class="week-divider" aria-hidden="true"></span></article>`;
  }).join('');
  list.querySelectorAll('[data-action="cycle"]').forEach(b => b.addEventListener('click', () => changeEntry(b.dataset.id, b.dataset.date)));
  list.querySelectorAll('[data-action="record-amount"]').forEach(b => b.addEventListener('click', () => openAmountEntry(b.dataset.id, b.dataset.date)));
  list.querySelectorAll('[data-edit]').forEach(icon => {
    const row = icon.closest('.habit');
    icon.addEventListener('click', () => { if (Date.now() < skipEditUntil) return; openEdit(icon.dataset.edit); });
    icon.addEventListener('keydown', e => { if (!e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return; e.preventDefault(); moveHabit(icon.dataset.edit, e.key === 'ArrowUp' ? -1 : 1); });
    icon.addEventListener('dragstart', e => { nativeDragId = icon.dataset.edit; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', nativeDragId); row.classList.add('dragging'); });
    icon.addEventListener('dragend', () => { nativeDragId = null; clearDropMarkers(); row.classList.remove('dragging'); });
    row.addEventListener('dragover', e => { if (!nativeDragId) return; e.preventDefault(); markDropTarget(row, e.clientY); });
    row.addEventListener('drop', e => { if (!nativeDragId) return; e.preventDefault(); const rect = row.getBoundingClientRect(); moveHabitTo(nativeDragId, row.dataset.habitId, e.clientY > rect.top + rect.height / 2); nativeDragId = null; });
  });
}
function clearDropMarkers() { document.querySelectorAll('.habit.drop-before,.habit.drop-after').forEach(row => row.classList.remove('drop-before', 'drop-after')); }
function markDropTarget(row, y) { clearDropMarkers(); const rect = row.getBoundingClientRect(), after = y > rect.top + rect.height / 2; row.classList.add(after ? 'drop-after' : 'drop-before'); return after; }
function moveHabitTo(fromId, toId, after) {
  if (fromId === toId) return;
  const from = habits.findIndex(h => h.id === fromId); if (from < 0) return;
  const [item] = habits.splice(from, 1);
  const to = habits.findIndex(h => h.id === toId);
  if (to < 0) { habits.splice(from, 0, item); return; }
  habits.splice(to + (after ? 1 : 0), 0, item); persist(); render();
}
function moveHabit(id, offset) {
  const from = habits.findIndex(h => h.id === id), to = from + offset;
  if (from < 0 || to < 0 || to >= habits.length) return;
  [habits[from], habits[to]] = [habits[to], habits[from]]; persist(); render();
  $(`#habitList [data-edit="${CSS.escape(id)}"]`)?.focus();
}
function finishTouchDrag(e, cancelled = false) {
  if (!touchDrag || e.pointerId !== touchDrag.pointerId) return;
  if (touchDrag.dragging && !cancelled) { moveHabitTo(touchDrag.id, touchDrag.targetId, touchDrag.after); skipEditUntil = Date.now() + 500; }
  clearDropMarkers();
  $('#habitList').querySelectorAll('.habit.dragging').forEach(row => row.classList.remove('dragging'));
  touchDrag = null;
}
function changeEntry(id, key) {
  const h = habits.find(x => x.id === id); if (!h) return;
  h.entries ||= {};
  const goal = h.type === 'times' ? h.target : 1;
  let n = getCount(h, key); n = n >= goal ? 0 : n + 1;
  if (n) h.entries[key] = n; else delete h.entries[key];
  persist(); render();
}
function setTheme(theme) {
  document.documentElement.dataset.theme = theme; localStorage.setItem(THEME_KEY, theme);
  $('#themeToggle').innerHTML = theme === 'dark'
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.2 15.5A8.5 8.5 0 0 1 8.5 3.8 8.6 8.6 0 1 0 20.2 15.5Z"/></svg>';
  $('#themeToggle').setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#282a29' : '#f8f7f2';
}
function openNew() { editingId = null; $('#dialogTitle').textContent = 'Add a habit'; $('#habitForm').reset(); $('#targetRow').hidden = true; $('#deleteHabit').hidden = true; $('#habitDialog').showModal(); $('#habitName').focus(); }
function openEdit(id) {
  const h = habits.find(x => x.id === id); if (!h) return;
  editingId = id; $('#dialogTitle').textContent = 'Edit a habit'; $('#habitName').value = h.name; $('#habitIcon').value = h.icon || '🌱';
  document.querySelector(`input[name="goalType"][value="${h.type}"]`).checked = true;
  target = h.target || 3; updateTarget();
  $('#targetRow').hidden = !['weekly', 'times'].includes(h.type); $('#deleteHabit').hidden = false; $('#habitDialog').showModal();
}
function updateTarget() { const type = document.querySelector('input[name="goalType"]:checked').value; $('#targetLabel').textContent = type === 'weekly' ? 'Days per week' : 'Times per day'; $('#targetValue').textContent = target; }
function openAmountEntry(id, key) {
  const h = habits.find(x => x.id === id); if (!h) return;
  amountEntry = { id, key };
  $('#amountDescription').textContent = `${h.name} · ${dateLabel(dateFromKey(key))}`;
  $('#amountValue').value = Object.hasOwn(h.entries || {}, key) ? h.entries[key] : '';
  $('#amountDialog').showModal(); $('#amountValue').focus();
}

$('#habitList').addEventListener('pointerdown', e => { const icon = e.target.closest('.habit-icon'); if (!icon || e.pointerType !== 'touch') return; touchDrag = { id: icon.dataset.edit, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, dragging: false, targetId: icon.dataset.edit, after: false }; });
window.addEventListener('pointermove', e => {
  if (!touchDrag || e.pointerId !== touchDrag.pointerId) return;
  if (!touchDrag.dragging && Math.hypot(e.clientX - touchDrag.startX, e.clientY - touchDrag.startY) > 9) { touchDrag.dragging = true; $(`#habitList [data-edit="${CSS.escape(touchDrag.id)}"]`)?.closest('.habit')?.classList.add('dragging'); }
  if (!touchDrag.dragging) return;
  e.preventDefault();
  const row = document.elementFromPoint(e.clientX, e.clientY)?.closest('.habit');
  if (row) { touchDrag.targetId = row.dataset.habitId; touchDrag.after = markDropTarget(row, e.clientY); }
}, { passive: false });
window.addEventListener('pointerup', e => finishTouchDrag(e));
window.addEventListener('pointercancel', e => finishTouchDrag(e, true));
$('#addHabit').addEventListener('click', openNew);
$('#closeDialog').addEventListener('click', () => $('#habitDialog').close());
closeOnBackdrop($('#habitDialog'));
document.querySelectorAll('input[name="goalType"]').forEach(r => r.addEventListener('change', () => { $('#targetRow').hidden = !['weekly', 'times'].includes(r.value); target = r.value === 'weekly' ? 3 : 2; updateTarget(); }));
$('#targetMinus').addEventListener('click', () => { target = Math.max(1, target - 1); updateTarget(); });
$('#targetPlus').addEventListener('click', () => { const type = document.querySelector('input[name="goalType"]:checked').value; target = Math.min(type === 'weekly' ? 7 : 20, target + 1); updateTarget(); });
$('#habitForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('#habitName').value.trim(); if (!name) return;
  const type = document.querySelector('input[name="goalType"]:checked').value, icon = $('#habitIcon').value.trim() || '🌱', savedTarget = ['weekly', 'times'].includes(type) ? target : 1;
  if (editingId) Object.assign(habits.find(x => x.id === editingId), { name, icon, type, target: savedTarget });
  else habits.push({ id: crypto.randomUUID(), name, type, target: savedTarget, icon, color: palettes[Math.floor(Math.random() * palettes.length)], entries: {} });
  persist(); $('#habitDialog').close(); render();
});
$('#closeAmountDialog').addEventListener('click', () => $('#amountDialog').close());
$('#cancelAmount').addEventListener('click', () => $('#amountDialog').close());
closeOnBackdrop($('#amountDialog'));
$('#amountForm').addEventListener('submit', e => {
  e.preventDefault(); if (!amountEntry) return;
  const value = Number($('#amountValue').value); if (!Number.isFinite(value)) return;
  const h = habits.find(x => x.id === amountEntry.id); if (!h) return;
  h.entries ||= {}; h.entries[amountEntry.key] = value;
  persist(); $('#amountDialog').close(); amountEntry = null; render();
});
$('#deleteHabit').addEventListener('click', () => { if (!editingId) return; habits = habits.filter(h => h.id !== editingId); persist(); $('#habitDialog').close(); render(); });
$('#themeToggle').addEventListener('click', () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
$('#prevWeek').addEventListener('click', () => { selectedDate.setDate(selectedDate.getDate() - 7); render(); });
$('#nextWeek').addEventListener('click', () => { if (weekStart(selectedDate) < weekStart(today)) { selectedDate.setDate(selectedDate.getDate() + 7); render(); } });
