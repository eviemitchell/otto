// Tab navigation and start-up. Loaded last, after every screen has defined its functions.

const VIEWS = ['habits', 'home', 'workouts', 'progress'];
const tabs = VIEWS.map(view => $(`#${view}Tab`));

function showView(view) {
  const index = VIEWS.indexOf(view);
  document.body.classList.toggle('home-active', view === 'home');
  document.body.classList.toggle('workouts-active', view === 'workouts');
  document.body.classList.toggle('progress-active', view === 'progress');
  $('#homePage').hidden = view !== 'home';
  $('#workoutsPage').hidden = view !== 'workouts';
  $('#progressPage').hidden = view !== 'progress';
  if (view === 'workouts') { renderWorkouts(); if (!$('#planEditor').hidden) renderPlanEditor(); }
  if (view === 'progress') renderProgress();
  renderActiveTimerFab();
  const toolbar = $('#bottomToolbar');
  toolbar.dataset.active = view;
  toolbar.style.setProperty('--tab-index', String(Math.max(0, index)));
  tabs.forEach((tab, i) => { tab.setAttribute('aria-selected', String(i === index)); tab.tabIndex = i === index ? 0 : -1; });
  if (view === 'home') startParticleScene(); else stopParticleScene();
}

tabs.forEach((tab, index) => tab.addEventListener('click', () => showView(VIEWS[index])));
$('#bottomToolbar').addEventListener('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  const current = tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
  const next = (current + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
  tabs[next].focus(); showView(VIEWS[next]);
});

$('#openBackup').addEventListener('click', () => $('#backupDialog').showModal());
$('#closeBackup').addEventListener('click', () => $('#backupDialog').close());
closeOnBackdrop($('#backupDialog'));
$('#exportBackup').addEventListener('click', exportBackup);
$('#chooseBackup').addEventListener('click', () => $('#backupFile').click());
$('#backupFile').addEventListener('change', async e => {
  const file = e.target.files?.[0]; if (!file) return;
  try {
    if (file.size > 2_000_000) throw new Error('That file is too large to be an Otto backup.');
    const restored = parseBackup(JSON.parse(await file.text()));
    if (!confirm('Import this backup and replace the habits, workouts and check-ins saved in this browser?')) return;
    importBackup(restored);
    if (restored.theme) setTheme(restored.theme);
    $('#backupDialog').close(); render();
    alert('Backup imported. Your habits and workouts are ready.');
  } catch (error) {
    alert(error instanceof SyntaxError ? 'Could not read that file as an Otto backup.' : error.message || 'Could not import that backup.');
  } finally { e.target.value = ''; }
});

setTheme(localStorage.getItem(THEME_KEY) || localStorage.getItem(OLD_THEME_KEY) || 'dark');
showView('habits');
render();
