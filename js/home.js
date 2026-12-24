// The Home tab: last-7-days habit consistency and the particle field around it.

function lastSevenDays() { return Array.from({ length: 7 }, (_, index) => addDays(today, index - 6)); }
function habitConsistency(h, days) {
  const counts = days.map(day => getCount(h, dateKey(day)));
  const target = Math.max(1, Number(h.target) || 1);
  if (h.type === 'weekly') return Math.min(counts.filter(count => count > 0).length, target) / target;
  if (h.type === 'times') return counts.reduce((sum, count) => sum + Math.min(count, target), 0) / (target * days.length);
  if (h.type === 'amount') return days.filter(day => Object.hasOwn(h.entries || {}, dateKey(day))).length / days.length;
  return counts.filter(count => count > 0).length / days.length;
}
function habitTaskTotals(days) {
  let completed = 0, possible = 0;
  for (const habit of habits) {
    const target = Math.max(1, Number(habit.target) || 1), counts = days.map(day => getCount(habit, dateKey(day)));
    if (habit.type === 'weekly') { possible += target; completed += Math.min(counts.filter(count => count > 0).length, target); }
    else if (habit.type === 'times') { possible += target * days.length; completed += counts.reduce((sum, count) => sum + Math.min(count, target), 0); }
    else if (habit.type === 'amount') { possible += days.length; completed += days.filter(day => Object.hasOwn(habit.entries || {}, dateKey(day))).length; }
    else { possible += days.length; completed += counts.filter(count => count > 0).length; }
  }
  return { completed, possible };
}
function updateConsistencyHero() {
  const days = lastSevenDays(), scores = habits.map(h => habitConsistency(h, days));
  const { completed, possible } = habitTaskTotals(days);
  $('#consistencyCount').textContent = `${completed}/${possible}`;
  const format = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric' });
  $('#consistencyDates').textContent = `${format.format(days[0])} – ${format.format(days[days.length - 1])}`;
  return scores;
}

const particleCanvas = $('#particleField'), particleContext = particleCanvas.getContext('2d'), consistencyOrb = $('#consistencyOrb'), reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let particles = [], particleFrame = 0, lastParticleTime = 0, canvasWidth = 0, canvasHeight = 0;
function resizeParticleCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvasWidth = window.innerWidth; canvasHeight = window.innerHeight;
  particleCanvas.width = Math.round(canvasWidth * dpr); particleCanvas.height = Math.round(canvasHeight * dpr);
  particleContext.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function seedParticles(scores) {
  const orb = consistencyOrb.getBoundingClientRect(), cx = canvasWidth / 2, cy = canvasHeight / 2;
  particles = scores.flatMap((score, index) => Array.from({ length: Math.round(score * 18) }, () => {
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.max(orb.width, orb.height) / 2 + 16 + Math.random() * Math.min(canvasWidth, canvasHeight) * 0.23;
    const speed = 12 + Math.random() * 28;
    return {
      x: Math.max(4, Math.min(canvasWidth - 4, cx + Math.cos(angle) * distance)),
      y: Math.max(4, Math.min(canvasHeight - 4, cy + Math.sin(angle) * distance)),
      vx: -Math.sin(angle) * speed + (Math.random() - 0.5) * 12,
      vy: Math.cos(angle) * speed + (Math.random() - 0.5) * 12,
      radius: 1.8 + score * 2 + Math.random() * 1.8,
      color: rainbow[index % rainbow.length],
      sparkle: Math.random() < 0.2,
      phase: Math.random() * Math.PI * 2,
    };
  }));
}
function drawSparkle(p, time) {
  const flicker = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 0.004 + p.phase));
  particleContext.save(); particleContext.globalAlpha = flicker; particleContext.strokeStyle = p.color; particleContext.lineWidth = 1.5; particleContext.shadowColor = p.color; particleContext.shadowBlur = 14;
  particleContext.beginPath(); particleContext.moveTo(p.x - p.radius * 1.8, p.y); particleContext.lineTo(p.x + p.radius * 1.8, p.y); particleContext.moveTo(p.x, p.y - p.radius * 1.8); particleContext.lineTo(p.x, p.y + p.radius * 1.8); particleContext.stroke(); particleContext.restore();
}
function paintParticles(time, animate = true) {
  particleContext.clearRect(0, 0, canvasWidth, canvasHeight);
  const orb = consistencyOrb.getBoundingClientRect(), cx = orb.left + orb.width / 2, cy = orb.top + orb.height / 2;
  const rx = orb.width * 0.51, ry = orb.height * 0.51, dt = lastParticleTime ? Math.min((time - lastParticleTime) / 1000, 0.04) : 0;
  lastParticleTime = time;
  for (const p of particles) {
    if (animate) {
      const dx = cx - p.x, dy = cy - p.y, distance = Math.max(1, Math.hypot(dx, dy));
      p.vx += (-dy / distance) * 17 * dt; p.vy += (dx / distance) * 17 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < p.radius) { p.x = p.radius; p.vx = Math.abs(p.vx); } else if (p.x > canvasWidth - p.radius) { p.x = canvasWidth - p.radius; p.vx = -Math.abs(p.vx); }
      if (p.y < p.radius) { p.y = p.radius; p.vy = Math.abs(p.vy); } else if (p.y > canvasHeight - p.radius) { p.y = canvasHeight - p.radius; p.vy = -Math.abs(p.vy); }
      const ox = p.x - cx, oy = p.y - cy, nx = ox / (rx + p.radius), ny = oy / (ry + p.radius), norm = Math.max(0.0001, Math.hypot(nx, ny));
      if (norm < 1) {
        p.x = cx + ox / norm; p.y = cy + oy / norm;
        const normalX = ox / ((rx + p.radius) ** 2), normalY = oy / ((ry + p.radius) ** 2), normalLength = Math.max(0.0001, Math.hypot(normalX, normalY));
        const nX = normalX / normalLength, nY = normalY / normalLength, dot = p.vx * nX + p.vy * nY;
        if (dot < 0) { p.vx -= 2 * dot * nX; p.vy -= 2 * dot * nY; }
        p.vx += -nY * 7; p.vy += nX * 7;
      }
    }
    if (p.sparkle) drawSparkle(p, time);
    else {
      particleContext.save(); particleContext.fillStyle = p.color; particleContext.globalAlpha = 0.76 + 0.24 * (0.5 + 0.5 * Math.sin(time * 0.003 + p.phase)); particleContext.shadowColor = p.color; particleContext.shadowBlur = 12;
      particleContext.beginPath(); particleContext.arc(p.x, p.y, p.radius, 0, Math.PI * 2); particleContext.fill(); particleContext.restore();
    }
  }
  if (animate && document.body.classList.contains('home-active')) particleFrame = requestAnimationFrame(paintParticles); else particleFrame = 0;
}
function startParticleScene() { stopParticleScene(); const scores = updateConsistencyHero(); resizeParticleCanvas(); seedParticles(scores); lastParticleTime = 0; paintParticles(performance.now(), !reduceMotion.matches); }
function stopParticleScene() { if (particleFrame) cancelAnimationFrame(particleFrame); particleFrame = 0; }
window.addEventListener('resize', () => { if (document.body.classList.contains('home-active')) startParticleScene(); else resizeParticleCanvas(); });
