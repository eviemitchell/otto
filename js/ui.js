// Small DOM helpers shared by every screen.

const $ = selector => document.querySelector(selector);
const today = new Date(); today.setHours(12, 0, 0, 0);
const rainbow = ['#cf7d88', '#d29465', '#c6ae57', '#7c9b69', '#62a6a5', '#698dcc', '#967ac1', '#bb78a4'];

function safe(value) { return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function checkIcon() { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4.5 4.5L19 7"/></svg>'; }
const restartIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5"/><path d="M19.2 12A7.5 7.5 0 1 1 17 6.7L20 12"/></svg>';
function dateLabel(date, options = { weekday: 'long', month: 'long', day: 'numeric' }) { return date.toLocaleDateString(undefined, options); }
function shortDate(key) { return dateLabel(dateFromKey(key), { month: 'short', day: 'numeric' }); }
function formatNumber(value) { return new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value); }
function formatWeight(value) { return `${formatNumber(value)} lb`; }
function formatDuration(ms) {
  const minutes = Math.round(ms / 60000);
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
}
/** Closes a dialog when its backdrop is clicked. */
function closeOnBackdrop(dialog, onClose = () => dialog.close()) { dialog.addEventListener('click', e => { if (e.target === dialog) onClose(); }); }
